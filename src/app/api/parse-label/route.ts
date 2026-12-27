import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { screenChemicalSafety } from "@/lib/safety";
import {
  createRateLimiter,
  validateImageUpload,
} from "@/lib/label-validation";

// Expanded v2.0.0 schema: EVERY unreadable field MUST return null (zero fabricated defaults)
const ParsedLabelV2Schema = z.object({
  productName: z.string().min(1).nullable(),
  activeIngredientAndConcentration: z.string().min(1).nullable(),
  formulation: z.string().min(1).nullable(),
  applicationRateValue: z.number().finite().positive().nullable(),
  applicationRateUnit: z.string().min(1).nullable(),
  rateBasis: z
    .enum([
      "per_hectare",
      "per_acre",
      "per_100l_water",
      "per_l_water",
      "per_tank",
      "seed_treatment",
      "concentration_only",
      "unknown",
    ])
    .nullable(),
  targetCrop: z.string().min(1).nullable(),
  targetPest: z.string().min(1).nullable(),
  whoClass: z.enum(["Ia", "Ib", "II", "III", "U"]).nullable(),
  phiDays: z.number().finite().nonnegative().max(365).nullable(),
  reiHours: z.number().finite().nonnegative().max(720).nullable(),
  labelPpe: z.array(z.string()).nullable(),
  registrationNumber: z.string().min(1).nullable(),
  otherRestrictions: z.array(z.string()).nullable(),
});

type V2FieldStatus = "text_found" | "needs_verification" | "unreadable";

const labelRateLimiter = createRateLimiter({ maxRequests: 12, windowMs: 60_000 });

const GEMINI_SYSTEM_PROMPT = `You are SprayGauge Vision, an agricultural pesticide label extraction engine.
Extract ONLY clearly legible dosage and safety details from the bottle label image.
CRITICAL SAFETY RULE: NEVER guess, infer, or fabricate a default value. If ANY field is missing, blurry, obstructed, or uncertain, return JSON null.
Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "productName": string | null,
  "activeIngredientAndConcentration": string | null,
  "formulation": string | null,
  "applicationRateValue": number | null,
  "applicationRateUnit": string | null,
  "rateBasis": "per_hectare" | "per_acre" | "per_100l_water" | "per_l_water" | "per_tank" | "seed_treatment" | "concentration_only" | "unknown" | null,
  "targetCrop": string | null,
  "targetPest": string | null,
  "whoClass": "Ia" | "Ib" | "II" | "III" | "U" | null,
  "phiDays": number | null,
  "reiHours": number | null,
  "labelPpe": string[] | null,
  "registrationNumber": string | null,
  "otherRestrictions": string[] | null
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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_NOT_CONFIGURED",
          fallbackToOcr: true,
          reason:
            "AI photo scanning is not configured on this server. Using on-device text reading instead.",
        },
        { status: 200 }
      );
    }

    // Updated default Gemini model from deprecated gemini-2.5-flash to gemini-3.5-flash-lite
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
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
              ? "Upstream Vision API rate limit reached. Using on-device text reading instead."
              : `Vision API unavailable (HTTP ${geminiRes.status}). Using on-device text reading instead.`,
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
          reason: "Vision model returned empty text. Using on-device text reading instead.",
        },
        { status: 200 }
      );
    }

    const jsonCandidate = safeParseJsonFromText(rawText);
    const parsed = ParsedLabelV2Schema.parse(jsonCandidate);

    const fieldStatuses: Record<keyof typeof parsed, V2FieldStatus> = {
      productName: parsed.productName !== null ? "needs_verification" : "unreadable",
      activeIngredientAndConcentration:
        parsed.activeIngredientAndConcentration !== null ? "needs_verification" : "unreadable",
      formulation: parsed.formulation !== null ? "needs_verification" : "unreadable",
      applicationRateValue:
        parsed.applicationRateValue !== null ? "needs_verification" : "unreadable",
      applicationRateUnit:
        parsed.applicationRateUnit !== null ? "needs_verification" : "unreadable",
      rateBasis: parsed.rateBasis !== null ? "needs_verification" : "unreadable",
      targetCrop: parsed.targetCrop !== null ? "needs_verification" : "unreadable",
      targetPest: parsed.targetPest !== null ? "needs_verification" : "unreadable",
      whoClass: parsed.whoClass !== null ? "needs_verification" : "unreadable",
      phiDays: parsed.phiDays !== null ? "needs_verification" : "unreadable",
      reiHours: parsed.reiHours !== null ? "needs_verification" : "unreadable",
      labelPpe: parsed.labelPpe !== null ? "needs_verification" : "unreadable",
      registrationNumber:
        parsed.registrationNumber !== null ? "needs_verification" : "unreadable",
      otherRestrictions:
        parsed.otherRestrictions !== null ? "needs_verification" : "unreadable",
    };

    const safetyScreening = screenChemicalSafety({
      productName: parsed.productName ?? "",
      activeIngredient: parsed.activeIngredientAndConcentration,
      whoClass: parsed.whoClass,
    });

    return NextResponse.json(
      {
        ok: true,
        source: "gemini",
        model,
        data: parsed,
        fieldStatuses,
        safetyScreening,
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
        reason: `${message} — using on-device text reading instead.`,
      },
      { status: 200 }
    );
  }
}
