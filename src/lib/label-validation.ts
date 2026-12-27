import type { WhoHazardClass } from "@/lib/safety";

export type ExtractionStatus =
  | "detected"
  | "needs_review"
  | "unreadable"
  | "user_confirmed";

export interface LabelFieldStatuses {
  labelRatePerHa: ExtractionStatus;
  activeIngredient: ExtractionStatus;
  whoClass: ExtractionStatus;
  preHarvestIntervalDays: ExtractionStatus;
}

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_LABEL_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export type ImageValidationResult =
  | { ok: true }
  | { ok: false; status: 413; code: "PAYLOAD_TOO_LARGE" }
  | { ok: false; status: 415; code: "UNSUPPORTED_MEDIA_TYPE" };

export function validateImageUpload(
  mimeType: string,
  byteLength: number
): ImageValidationResult {
  const normalizedMime = mimeType.trim().toLowerCase();
  if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(normalizedMime)) {
    return {
      ok: false,
      status: 415,
      code: "UNSUPPORTED_MEDIA_TYPE",
    };
  }
  if (!Number.isFinite(byteLength) || byteLength > MAX_LABEL_IMAGE_BYTES) {
    return {
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
    };
  }
  return { ok: true };
}

export interface RateLimitCheck {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export function createRateLimiter({
  maxRequests = 12,
  windowMs = 60_000,
}: {
  maxRequests?: number;
  windowMs?: number;
} = {}) {
  const buckets = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): RateLimitCheck {
      const cutoff = now - windowMs;
      const existing = buckets.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        const oldest = active[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        buckets.set(key, active);
        return { allowed: false, retryAfterSec, remaining: 0 };
      }

      active.push(now);
      buckets.set(key, active);
      return {
        allowed: true,
        retryAfterSec: 0,
        remaining: Math.max(0, maxRequests - active.length),
      };
    },
  };
}

export function evaluateLabelReadiness(params: {
  labelRatePerHa: number | null;
  whoClass: WhoHazardClass | null;
  preHarvestIntervalDays: number | null;
  labelVerified: boolean;
}): boolean {
  const { labelRatePerHa, whoClass, preHarvestIntervalDays, labelVerified } = params;
  if (!labelVerified) return false;
  if (labelRatePerHa === null || !Number.isFinite(labelRatePerHa) || labelRatePerHa <= 0) {
    return false;
  }
  if (whoClass === null) return false;
  if (
    preHarvestIntervalDays === null ||
    !Number.isFinite(preHarvestIntervalDays) ||
    preHarvestIntervalDays < 0
  ) {
    return false;
  }
  return true;
}
