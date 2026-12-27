import { describe, it, expect, beforeEach } from "vitest";
import {
  ENGINE_VERSION,
  calcMixPlan,
  calcBottleCapBreakdown,
  calcTrialRepeatability,
} from "@/lib/agronomy";
import { toHectares } from "@/lib/units";
import { screenChemicalSafety } from "@/lib/safety";
import { useCalibrationStore } from "@/store/useCalibrationStore";

describe("v2.0.0 Engine — Safety Gates & Discriminated Result", () => {
  it("exports engineVersion 2.0.0", () => {
    expect(ENGINE_VERSION).toBe("2.0.0");
  });

  it("blocks calculation when label is unverified, nozzle unmeasured, or method unsupported", () => {
    const blocked = calcMixPlan({
      labelVerified: false,
      labelRateValue: 1.5,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 0.6,
      tankLiters: 16,
      applicationRateLha: 250,
      capSizeMl: 40,
      pricePerLiterOrKg: 20,
      measuredLpm: null,
      ratedLpm: 0.8,
      paceMpm: null,
      applicationMethod: "band",
    });

    expect(blocked.engineVersion).toBe("2.0.0");
    expect(blocked.status).toBe("blocked");
    if (blocked.status === "blocked") {
      expect(blocked.plan).toBeNull();
      expect(blocked.blockers).toContain("label_not_verified");
      expect(blocked.blockers).toContain("nozzle_not_measured");
      expect(blocked.blockers).toContain("pace_not_measured");
      expect(blocked.blockers).toContain("unsupported_application_method");
    }
  });

  it("blocks unsupported rate bases (seed_treatment, concentration_only, unknown)", () => {
    for (const basis of ["seed_treatment", "concentration_only", "unknown"] as const) {
      const res = calcMixPlan({
        labelVerified: true,
        labelRateValue: 100,
        unit: "mL/ha",
        rateBasis: basis,
        plotAreaHa: 1,
        tankLiters: 16,
        applicationRateLha: 250,
        capSizeMl: 20,
        measuredLpm: 0.8,
        ratedLpm: 0.8,
        paceMpm: 50,
        applicationMethod: "broadcast",
      });
      expect(res.status).toBe("blocked");
      if (res.status === "blocked") {
        expect(res.blockers).toContain("unsupported_rate_basis");
      }
    }
  });
});

describe("v2.0.0 Engine — Exact Waste Math (No Double-Counting)", () => {
  it("computes ~22.8 mL measured nozzle waste for 0.82 vs 0.80 L/min, 1.5 acres, 1.5 L/ha, 16 L tank", () => {
    const plotHa = toHectares(1.5, "acre"); // 0.60702846 ha
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 1.5,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: plotHa,
      tankLiters: 16,
      applicationRateLha: 250,
      capSizeMl: 40,
      pricePerLiterOrKg: 20,
      measuredLpm: 0.82,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });

    expect(res.status).toBe("ready");
    if (res.status === "ready") {
      expect(res.plan.engineVersion).toBe("2.0.0");
      // Total label chemical = 1.5 * 0.60702846 = 0.91054269 L = 910.54 mL
      // Excess fraction = (0.82 - 0.80) / 0.80 = 0.025 (2.5%)
      // Measured nozzle waste = 910.54 * 0.025 = 22.76 mL (~22.8 mL), NOT 63 mL!
      const wasteMl = res.plan.measuredNozzleWasteAmount * 1000;
      expect(wasteMl).toBeCloseTo(22.76, 1);
      expect(res.plan.wastePreventedAmount).toBeCloseTo(res.plan.measuredNozzleWasteAmount, 6);
      // Illustrative full last tank diff exists strictly as a separate field
      expect(res.plan.illustrativeFullLastTankDiff).toBeGreaterThanOrEqual(0);
    }
  });

  it("returns zero moneySaved when bottle price is null or 0", () => {
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 2,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 1,
      tankLiters: 16,
      applicationRateLha: 250,
      capSizeMl: 40,
      pricePerLiterOrKg: null,
      measuredLpm: 1.0,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(res.status).toBe("ready");
    if (res.status === "ready") {
      expect(res.plan.moneySaved).toBe(0);
    }
  });
});

describe("v2.0.0 Engine — Multi-Basis Rates", () => {
  it("supports per_100l_water and per_l_water calculated directly from spray water volume", () => {
    const per100 = calcMixPlan({
      labelVerified: true,
      labelRateValue: 200,
      unit: "mL",
      rateBasis: "per_100l_water",
      plotAreaHa: 0.5,
      tankLiters: 16,
      applicationRateLha: 400, // total spray = 200 L
      capSizeMl: 40,
      measuredLpm: 0.8,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(per100.status).toBe("ready");
    if (per100.status === "ready") {
      expect(per100.plan.totalSprayLiters).toBeCloseTo(200, 4);
      // 200 mL per 100 L * 200 L = 400 mL total
      expect(per100.plan.totalChemicalNeeded).toBeCloseTo(400, 4);
      // 16 L tank => 32 mL
      expect(per100.plan.chemicalPerFullTank).toBeCloseTo(32, 4);
    }

    const perL = calcMixPlan({
      labelVerified: true,
      labelRateValue: 2,
      unit: "mL",
      rateBasis: "per_l_water",
      plotAreaHa: 0.5,
      tankLiters: 16,
      applicationRateLha: 200, // total spray = 100 L
      capSizeMl: 40,
      measuredLpm: 0.8,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(perL.status).toBe("ready");
    if (perL.status === "ready") {
      expect(perL.plan.totalChemicalNeeded).toBeCloseTo(200, 4);
      expect(perL.plan.chemicalPerFullTank).toBeCloseTo(32, 4);
    }
  });

  it("supports per_acre rate basis accurately", () => {
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 500,
      unit: "mL",
      rateBasis: "per_acre",
      plotAreaHa: toHectares(2, "acre"),
      tankLiters: 16,
      applicationRateLha: 200,
      capSizeMl: 40,
      measuredLpm: 0.8,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(res.status).toBe("ready");
    if (res.status === "ready") {
      expect(res.plan.totalChemicalNeeded).toBeCloseTo(1000, 2);
    }
  });
});

describe("v2.0.0 Engine — Exact Bottle-Cap & Dry Formulation Guard", () => {
  it("reports exact 1 cap + 33 mL (82.5%) for 73 mL in a 40 mL cap", () => {
    const cap = calcBottleCapBreakdown(73, 40, "mL");
    expect(cap.capGuideSupported).toBe(true);
    expect(cap.fullCaps).toBe(1);
    expect(cap.remainderMl).toBeCloseTo(33, 2);
    expect(cap.remainderPercent).toBeCloseTo(82.5, 1);
  });

  it("disables liquid cap guide for solid mass formulations (g, kg, oz)", () => {
    const cap = calcBottleCapBreakdown(120, 40, "g");
    expect(cap.capGuideSupported).toBe(false);
    expect(cap.fullCaps).toBe(0);
    expect(cap.remainderMl).toBe(0);
  });
});

describe("v2.0.0 — Nozzle Trial Repeatability & Store Hardening", () => {
  beforeEach(() => {
    useCalibrationStore.getState().resetToDefaults();
  });

  it("flags >10% trial variation as inconsistent", () => {
    const consistent = calcTrialRepeatability([0.8, 0.82, 0.81]);
    expect(consistent.inconsistent).toBe(false);
    expect(consistent.spreadPercent).toBeLessThanOrEqual(10);

    const noisy = calcTrialRepeatability([0.75, 0.95]);
    expect(noisy.inconsistent).toBe(true);
    expect(noisy.spreadPercent).toBeGreaterThan(10);
  });

  it("never infers PHI from WHO hazard class when applying presets", () => {
    useCalibrationStore.getState().applyPreset("maize-herbicide-class-iii");
    const scan = useCalibrationStore.getState().scan;
    expect(scan.preHarvestIntervalDays).toBeNull();
  });

  it("resets nozzle durationSec to null (Not measured) and flags isSimulatedDemo on demo load", () => {
    const store = useCalibrationStore.getState();
    expect(store.nozzle.durationSec).toBeNull();
    expect(store.nozzle.collectedLiters).toBe(1.0);

    store.loadJudgeDemoScenario();
    expect(useCalibrationStore.getState().isSimulatedDemo).toBe(true);
    expect(useCalibrationStore.getState().nozzle.durationSec).not.toBeNull();

    useCalibrationStore.getState().resetNozzleMeasurement();
    expect(useCalibrationStore.getState().nozzle.durationSec).toBeNull();
    expect(useCalibrationStore.getState().nozzle.trials).toEqual([]);
  });

  it("separates safety screening into WHO hazard, international restriction, and local registration", () => {
    const screened = screenChemicalSafety({
      productName: "MonoKill 36 SL",
      activeIngredient: "Monocrotophos 36%",
      whoClass: "Ib",
      countryCode: "KE",
    });
    expect(screened.whoHazard?.code).toBe("Ib");
    expect(screened.internationalRestriction.possibleMatch).toBe(true);
    expect(screened.internationalRestriction.note).toMatch(/verify with official local authority/i);
    expect(screened.localRegistration.verified).toBe(false);
    expect(screened.localRegistration.note).toMatch(/not verified against national registry/i);
  });
});
