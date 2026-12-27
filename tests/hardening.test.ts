import { describe, it, expect, beforeEach } from "vitest";
import { parseOcrLabelText } from "@/lib/ocr";
import { isSolidMassUnit, calcMixPlan } from "@/lib/agronomy";
import { WHO_SAFETY_PROVENANCE } from "@/lib/safety";
import { LANGUAGES, TRANSLATIONS } from "@/lib/i18n";
import {
  ALLOWED_IMAGE_MIMES,
  MAX_LABEL_IMAGE_BYTES,
  validateImageUpload,
  createRateLimiter,
  evaluateLabelReadiness,
} from "@/lib/label-validation";
import { useCalibrationStore } from "@/store/useCalibrationStore";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("P0 Honest Extraction — OCR & Readability States", () => {
  it("returns null for unreadable/missing OCR fields instead of fabricated defaults", () => {
    const parsed = parseOcrLabelText("blurry smudge 123 ###");
    expect(parsed.labelRatePerHa).toBeNull();
    expect(parsed.unit).toBeNull();
    expect(parsed.rateUnit).toBeNull();
    expect(parsed.activeIngredient).toBeNull();
    expect(parsed.whoClass).toBeNull();
    expect(parsed.preHarvestIntervalDays).toBeNull();
    expect(parsed.fieldStatuses.labelRatePerHa).toBe("unreadable");
    expect(parsed.fieldStatuses.activeIngredient).toBe("unreadable");
    expect(parsed.fieldStatuses.whoClass).toBe("unreadable");
    expect(parsed.fieldStatuses.preHarvestIntervalDays).toBe("unreadable");
  });

  it("marks detected fields honestly when present in OCR text", () => {
    const parsed = parseOcrLabelText(
      "Atraguard 500 SC\nAtrazine 500 g/L\nRate: 1.5 L/ha\nClass III Caution\nPHI: 21 days\nMaize"
    );
    expect(parsed.labelRatePerHa).toBeCloseTo(1500, 1);
    expect(parsed.unit).toBe("mL");
    expect(parsed.rateUnit).toBe("mL/ha");
    expect(parsed.activeIngredient).toBe("Atrazine");
    expect(parsed.whoClass).toBe("III");
    expect(parsed.preHarvestIntervalDays).toBe(21);
    expect(parsed.fieldStatuses.labelRatePerHa).toBe("detected");
    expect(parsed.fieldStatuses.activeIngredient).toBe("detected");
    expect(parsed.fieldStatuses.whoClass).toBe("detected");
    expect(parsed.fieldStatuses.preHarvestIntervalDays).toBe("detected");
  });

  it("blocks progression when any required field is null or checkbox is unchecked", () => {
    expect(
      evaluateLabelReadiness({
        labelRatePerHa: null,
        whoClass: "II",
        preHarvestIntervalDays: 14,
        labelVerified: true,
      })
    ).toBe(false);

    expect(
      evaluateLabelReadiness({
        labelRatePerHa: 1.5,
        whoClass: "II",
        preHarvestIntervalDays: 14,
        labelVerified: false,
      })
    ).toBe(false);

    expect(
      evaluateLabelReadiness({
        labelRatePerHa: 1.5,
        whoClass: null,
        preHarvestIntervalDays: 14,
        labelVerified: true,
      })
    ).toBe(false);

    expect(
      evaluateLabelReadiness({
        labelRatePerHa: 1.5,
        whoClass: "II",
        preHarvestIntervalDays: 14,
        labelVerified: true,
      })
    ).toBe(true);
  });
});

describe("API Abuse Protection Helpers", () => {
  it("allows only jpeg, png, and webp under 4 MB", () => {
    expect([...ALLOWED_IMAGE_MIMES].sort()).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(MAX_LABEL_IMAGE_BYTES).toBe(4 * 1024 * 1024);

    expect(validateImageUpload("image/gif", 1024)).toEqual({
      ok: false,
      status: 415,
      code: "UNSUPPORTED_MEDIA_TYPE",
    });

    expect(validateImageUpload("image/jpeg", MAX_LABEL_IMAGE_BYTES + 1)).toEqual({
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
    });

    expect(validateImageUpload("image/png", 500_000)).toEqual({ ok: true });
  });

  it("enforces sliding-window per-IP rate limit of 12 req/min returning 429 + Retry-After", () => {
    const limiter = createRateLimiter({ maxRequests: 12, windowMs: 60_000 });
    const now = 1_000_000;
    for (let i = 0; i < 12; i++) {
      expect(limiter.check("1.2.3.4", now + i * 100).allowed).toBe(true);
    }
    const blocked = limiter.check("1.2.3.4", now + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP stays allowed
    expect(limiter.check("5.6.7.8", now + 2000).allowed).toBe(true);

    // After window passes, original IP allowed again
    expect(limiter.check("1.2.3.4", now + 61_000).allowed).toBe(true);
  });
});

describe("P0 Mass vs Volume Guard & Honest Impact Math", () => {
  it("distinguishes solid mass units from liquid volume units", () => {
    expect(isSolidMassUnit("g")).toBe(true);
    expect(isSolidMassUnit("g/ha")).toBe(true);
    expect(isSolidMassUnit("kg")).toBe(true);
    expect(isSolidMassUnit("kg/ha")).toBe(true);
    expect(isSolidMassUnit("oz")).toBe(true);
    expect(isSolidMassUnit("mL")).toBe(false);
    expect(isSolidMassUnit("mL/ha")).toBe(false);
    expect(isSolidMassUnit("L/ha")).toBe(false);
    expect(isSolidMassUnit("fl oz")).toBe(false);
  });

  it("defaults uncalibrated baseline overdose to 0 (no fabricated 20% assumption)", () => {
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 1.0,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 0.4,
      tankLiters: 20,
      applicationRateLha: 200,
      capSizeMl: 25,
      pricePerLiterOrKg: 10,
      measuredLpm: 0.8,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(res.status).toBe("ready");
    if (res.status !== "ready") return;
    expect(res.plan.overApplicationPercentPrevented).toBe(0);
    expect(res.plan.wastePreventedAmount).toBe(0);
    expect(res.plan.moneySaved).toBe(0);
  });

  it("returns zero monetary savings when price is 0 even with worn nozzle", () => {
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 2.0,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 0.25,
      tankLiters: 16,
      applicationRateLha: 200,
      capSizeMl: 40,
      pricePerLiterOrKg: 0,
      measuredLpm: 1.024,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(res.status).toBe("ready");
    if (res.status !== "ready") return;
    expect(res.plan.overApplicationPercentPrevented).toBeCloseTo(28, 4);
    expect(res.plan.moneySaved).toBe(0);
  });

  it("includes WHO/FAO safety provenance metadata", () => {
    expect(WHO_SAFETY_PROVENANCE.reference).toMatch(/WHO/i);
    expect(WHO_SAFETY_PROVENANCE.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(WHO_SAFETY_PROVENANCE.disclaimer).toMatch(/national|label/i);
  });
});

describe("State Management & Persistence Hardening", () => {
  beforeEach(() => {
    useCalibrationStore.getState().resetToDefaults();
  });

  it("excludes labelImageDataUrl from persisted state", () => {
    const persistApi = useCalibrationStore.persist;
    const partialize = persistApi.getOptions().partialize;
    expect(partialize).toBeDefined();

    useCalibrationStore.getState().updateScan({
      labelImageDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    });

    const persisted = partialize!(useCalibrationStore.getState()) as unknown as Record<
      string,
      Record<string, unknown>
    >;
    expect(persisted.scan.labelImageDataUrl).toBeUndefined();
  });

  it("resetNozzleMeasurement clears durationSec and saved trials cleanly", () => {
    const store = useCalibrationStore.getState();
    store.updateNozzle({
      durationSec: 46.8,
      trials: [{ id: "t1", collectedLiters: 1.0, durationSec: 46.8, flowLpm: 1.28 }],
    });
    useCalibrationStore.getState().resetNozzleMeasurement();
    const after = useCalibrationStore.getState().nozzle;
    expect(after.durationSec).toBeNull();
    expect(after.trials).toEqual([]);
  });

  it("clearAllLocalData resets store and clears history", async () => {
    useCalibrationStore.getState().loadJudgeDemoScenario();
    useCalibrationStore.getState().saveCurrentSessionToHistory("Test plot");
    expect(useCalibrationStore.getState().history.length).toBeGreaterThan(0);
    await useCalibrationStore.getState().clearAllLocalData();
    expect(useCalibrationStore.getState().history).toEqual([]);
    expect(useCalibrationStore.getState().scan.labelVerified).toBe(false);
  });
});

describe("Complete 8-Language Translation Key Parity", () => {
  it("matches English leaf key structure across all 8 languages", () => {
    const enKeys = collectLeafKeys(TRANSLATIONS.en as unknown as Record<string, unknown>);
    expect(LANGUAGES.length).toBe(8);
    for (const lang of LANGUAGES) {
      const langKeys = collectLeafKeys(
        TRANSLATIONS[lang.code] as unknown as Record<string, unknown>
      );
      expect(langKeys, `Key mismatch for language "${lang.code}"`).toEqual(enKeys);
    }
  });
});
