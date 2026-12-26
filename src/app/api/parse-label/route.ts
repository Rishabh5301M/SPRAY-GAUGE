import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { detectRestrictedChemical } from "@/lib/safety";

const ParsedLabelSchema = z.object({
  productName: z.string().min(1).default("Unknown Agrochemical"),
  activeIngredient: z.string().default("Not clearly visible"),
  formulation: z.string().default("SC"),
  labelRatePerHa: z.number().finite().positive().default(1000),
  unit: z.enum(["mL", "g", "fl oz"]).default("mL"),
  targetCrop: z.string().default("General Crop"),
  whoClass: z.enum(["Ia", "Ib", "II", "III", "U"]).default("II"),
  preHarvestIntervalDays: z.number().finite().nonnegative().default(14),
  confidence: z.number().finite().min(0).max(100).default(70),
  warnings: z.array(z.string()).default([]),
});

const GEMINI_SYSTEM_PROMPT = `You are SprayGauge Vision, an agricultural pesticide label extraction engine.
Extract the structured dosage and safety details from the bottle label image.
Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):
{
  "productName": string,
  "activeIngredient": string (include concentration if visible, e.g. "Atrazine 500 g/L"),
  "formulation": string (e.g. "SC", "EC", "WP", "SL", "WDG"),
  "labelRatePerHa": number (positive number; if given in L/ha multiply by 1000 and set unit to "mL"; if kg/ha multiply by 1000 and set unit to "g"; if fl oz/ac multiply by 2.471 and set unit to "fl oz"),
  "unit": "mL" | "g" | "fl oz",
  "targetCrop": string,
  "whoClass": "Ia" | "Ib" | "II" | "III" | "U" (infer from WHO color band: red=Ia/Ib, yellow=II, blue=III, green=U; default "II" if unclear),
  "preHarvestIntervalDays": number (0 if not stated),
  "confidence": number (0 to 100 integer reflecting readability),
  "warnings": string[] (safety notes, unreadable fields, or restriction hints)
}
If a field is unreadable, provide a safe conservative default, lower confidence, and add a clear note in warnings.`;

function extractBase64AndMime(dataUrlOrRaw: string, fallbackMime = "image/jpeg"): {
  base64: string;
  mimeType: string;
} {
  const trimmed = dataUrlOrRaw.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    return { mimeType: dataUrlMatch[1], base64: dataUrlMatch[2] };
  }
  return { mimeType: fallbackMime, base64: trimmed };
}

function safeParseJsonFromText(text: string): unknown {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model output did not contain valid JSON.");
  }
}

export async function POST(req: NextRequest) {
  try {
    let base64 = "";
    let mimeType = "image/jpeg";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") ?? formData.get("image");
      if (file instanceof File) {
        mimeType = file.type || "image/jpeg";
        const buffer = Buffer.from(await file.arrayBuffer());
        base64 = buffer.toString("base64");
      } else if (typeof file === "string" && file.length > 0) {
        const extracted = extractBase64AndMime(file);
        base64 = extracted.base64;
        mimeType = extracted.mimeType;
      }
    } else {
      const body = (await req.json().catch(() => null)) as {
        image?: string;
        base64?: string;
        mimeType?: string;
      } | null;
      const raw = body?.image ?? body?.base64 ?? "";
      if (raw) {
        const extracted = extractBase64AndMime(raw, body?.mimeType || "image/jpeg");
        base64 = extracted.base64;
        mimeType = extracted.mimeType;
      }
    }

    if (!base64) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToOcr: false,
          error: "No label image provided.",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToOcr: true,
          reason: "GEMINI_API_KEY is not configured — switching to offline browser OCR.",
        },
        { status: 200 }
      );
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);

    let geminiRes: Response;
    try {
      geminiRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: GEMINI_SYSTEM_PROMPT },
                {
                  inlineData: {
                    mimeType,
                    data: base64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!geminiRes.ok) {
      const reason =
        geminiRes.status === 429
          ? "Gemini API rate limit reached — switching to offline browser OCR."
          : `Gemini Vision unavailable (HTTP ${geminiRes.status}) — switching to offline browser OCR.`;
      return NextResponse.json(
        {
          ok: false,
          fallbackToOcr: true,
          reason,
        },
        { status: 200 }
      );
    }

    const payload = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("\n")
        .trim() ?? "";

    if (!rawText) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToOcr: true,
          reason: "Gemini returned an empty response — switching to offline browser OCR.",
        },
        { status: 200 }
      );
    }

    const jsonCandidate = safeParseJsonFromText(rawText);
    const parsed = ParsedLabelSchema.parse(jsonCandidate);

    // Run extracted active ingredient & product name against global HHP watchlist
    const hhpMatch = detectRestrictedChemical(
      `${parsed.productName} ${parsed.activeIngredient}`
    );

    const warnings = [...parsed.warnings];
    if (hhpMatch) {
      warnings.unshift(
        `GLOBAL HHP ALERT: ${hhpMatch.name} (${hhpMatch.status.replace("_", " ")}) — ${hhpMatch.reason}`
      );
    }

    return NextResponse.json(
      {
        ok: true,
        source: "gemini",
        model,
        data: {
          ...parsed,
          warnings,
        },
        hhpMatch,
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Label vision analysis failed.";
    return NextResponse.json(
      {
        ok: false,
        fallbackToOcr: true,
        reason: `${message} — switching to offline browser OCR.`,
      },
      { status: 200 }
    );
  }
}
