import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { detectRestrictedChemical } from "@/lib/safety";
import {
  createRateLimiter,
  validateImageUpload,
  type LabelFieldStatuses,
} from "@/lib/label-validation";

// Strictly nullable schema — NEVER fabricate defaults for unreadable label fields
const ParsedLabelSchema = z.object({
  productName: z.string().min(1).nullable(),
  activeIngredient: z.string().min(1).nullable(),
  formulation: z.string().min(1).nullable(),
  labelRatePerHa: z.number().finite().positive().nullable(),
  unit: z.enum(["mL", "g", "fl oz"]).nullable(),
  targetCrop: z.string().min(1).nullable(),
  whoClass: z.enum(["Ia", "Ib", "II", "III", "U"]).nullable(),
  preHarvestIntervalDays: z.number().finite().nonnegative().max(365).nullable(),
  warnings: z.array(z.string()).default([]),
});

const labelRateLimiter = createRateLimiter({ maxRequests: 12, windowMs: 60_000 });

const GEMINI_SYSTEM_PROMPT = `You are SprayGauge Vision, an agricultural pesticide label extraction engine.
Extract ONLY clearly legible dosage and safety details from the bottle label image.
CRITICAL SAFETY RULE: NEVER guess, infer, or fabricate a default value. If ANY field is missing, blurry, obstructed, or uncertain, return JSON null for that field.
Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):
{
  "productName": string | null,
  "activeIngredient": string | null,
  "formulation": string | null,
  "labelRatePerHa": number | null (if given in L/ha multiply by 1000 and set unit to "mL"; if kg/ha multiply by 1000 and set unit to "g"; if fl oz/ac multiply by 2.471 and set unit to "fl oz"),
  "unit": "mL" | "g" | "fl oz" | null,
  "targetCrop": string | null,
  "whoClass": "Ia" | "Ib" | "II" | "III" | "U" | null,
  "preHarvestIntervalDays": number | null,
  "warnings": string[] (list unreadable/obstructed label sections or safety warnings)
}`;

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local-client";
}

function extractBase64AndMime(
  dataUrlOrRaw: string,
  fallbackMime = ""
): { base64: string; mimeType: string } {
  const trimmed = dataUrlOrRaw.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    return { mimeType: dataUrlMatch[1].toLowerCase(), base64: dataUrlMatch[2] };
  }
  return { mimeType: fallbackMime.toLowerCase(), base64: trimmed };
}

function estimateBase64Bytes(base64: string): number {
  const len = base64.length;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((len * 3) / 4) - padding);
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
  // 1. In-memory sliding-window per-IP rate limit (12 req/min)
  const ip = getClientIp(req);
  const limit = labelRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        error: "Too many photo scans in one minute. Wait a moment or enter values manually.",
        retryAfterSec: limit.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  try {
    let base64 = "";
    let mimeType = "";
    let byteLength = 0;

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") ?? formData.get("image");
      if (file instanceof File) {
        mimeType = file.type || "";
        byteLength = file.size;
        // Validate MIME & size BEFORE reading buffer into memory
        const check = validateImageUpload(mimeType, byteLength);
        if (!check.ok) {
          return NextResponse.json(
            {
              ok: false,
              code: check.code,
              error:
                check.status === 413
                  ? "Photo is larger than 4 MB. Take a smaller photo or crop the label."
                  : "File type not supported. Upload a JPEG, PNG, or WebP photo.",
            },
            { status: check.status }
          );
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        base64 = buffer.toString("base64");
      } else if (typeof file === "string" && file.length > 0) {
        const extracted = extractBase64AndMime(file);
        base64 = extracted.base64;
        mimeType = extracted.mimeType;
        byteLength = estimateBase64Bytes(base64);
      }
    } else {
      const body = (await req.json().catch(() => null)) as {
        image?: string;
        base64?: string;
        mimeType?: string;
      } | null;
      const raw = body?.image ?? body?.base64 ?? "";
      if (raw) {
        const extracted = extractBase64AndMime(raw, body?.mimeType || "");
        base64 = extracted.base64;
        mimeType = extracted.mimeType;
        byteLength = estimateBase64Bytes(base64);
      }
    }

    if (!base64) {
      return NextResponse.json(
        {
          ok: false,
          code: "MISSING_IMAGE",
          fallbackToOcr: false,
          error: "Attach a label photo before scanning.",
        },
        { status: 400 }
      );
    }

    // 2. Enforce MIME allowlist & 4 MB size limit
    const uploadCheck = validateImageUpload(mimeType, byteLength);
    if (!uploadCheck.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: uploadCheck.code,
          error:
            uploadCheck.status === 413
              ? "Photo is larger than 4 MB. Take a smaller photo or crop the label."
              : "File type not supported. Upload a JPEG, PNG, or WebP photo.",
        },
        { status: uploadCheck.status }
      );
    }

    // 3. Keep GEMINI_API_KEY strictly server-only
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_NOT_CONFIGURED",
          fallbackToOcr: true,
          reason: "AI photo scanning is not configured on this server. Using on-device text reading instead.",
        },
        { status: 200 }
      );
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18_000);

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
                { inlineData: { mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.0,
            responseMimeType: "application/json",
          },
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!geminiRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: geminiRes.status === 429 ? "UPSTREAM_RATE_LIMITED" : "UPSTREAM_ERROR",
          fallbackToOcr: true,
          reason:
            geminiRes.status === 429
              ? "Upstream Vision API rate limit reached — switching to local browser OCR."
              : `Vision API unavailable (HTTP ${geminiRes.status}) — switching to local browser OCR.`,
        },
        { status: 200 }
      );
    }

    const payload = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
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
          code: "EMPTY_MODEL_RESPONSE",
          fallbackToOcr: true,
          reason: "Vision model returned empty text — switching to local browser OCR.",
        },
        { status: 200 }
      );
    }

    const jsonCandidate = safeParseJsonFromText(rawText);
    const parsed = ParsedLabelSchema.parse(jsonCandidate);

    const hhpMatch = detectRestrictedChemical(
      `${parsed.productName ?? ""} ${parsed.activeIngredient ?? ""}`
    );

    const warnings = [...parsed.warnings];
    if (hhpMatch) {
      warnings.unshift(
        `GLOBAL HHP ALERT: ${hhpMatch.name} (${hhpMatch.status.replace("_", " ")}) — ${hhpMatch.reason}`
      );
    }

    const fieldStatuses: LabelFieldStatuses = {
      labelRatePerHa: parsed.labelRatePerHa !== null ? "needs_review" : "unreadable",
      activeIngredient: parsed.activeIngredient !== null ? "needs_review" : "unreadable",
      whoClass: parsed.whoClass !== null ? "needs_review" : "unreadable",
      preHarvestIntervalDays:
        parsed.preHarvestIntervalDays !== null ? "needs_review" : "unreadable",
    };

    return NextResponse.json(
      {
        ok: true,
        source: "gemini",
        model,
        data: {
          ...parsed,
          fieldStatuses,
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
        code: "PARSE_ERROR",
        fallbackToOcr: true,
        reason: `${message} — switching to local browser OCR.`,
      },
      { status: 200 }
    );
  }
}
