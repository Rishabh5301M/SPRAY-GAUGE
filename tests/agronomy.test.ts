import { describe, it, expect } from "vitest";
import {
  LAND_AREA_UNITS,
  toHectares,
  fromHectares,
  convertLandArea,
  litersToGallons,
  gallonsToLiters,
  mlToFlOz,
  flOzToMl,
  metersToFeet,
  feetToMeters,
  lhaToGpa,
  gpaToLha,
  kmhToMph,
  mphToKmh,
} from "@/lib/units";
import {
  calcFlowRateLpm,
  calcNozzleWearPercent,
  calcWalkingSpeedMpm,
  calcStepsPerMin,
  calcApplicationRateLha,
  calcMixPlan,
} from "@/lib/agronomy";
import {
  detectRestrictedChemical,
  WHO_HAZARD_CLASSES,
  RESTRICTED_HHP_LIST,
} from "@/lib/safety";
import { formatCurrency } from "@/lib/currencies";
import { CHEMICAL_PRESETS } from "@/lib/presets";
import { LANGUAGES, TRANSLATIONS } from "@/lib/i18n";

describe("Global Land Area Units", () => {
  it("contains all 19 required global units with exact square-meter factors", () => {
    const expected: Record<string, number> = {
      hectare: 10000,
      acre: 4046.8564,
      sqm: 1,
      sqft: 0.092903,
      manzana: 6987,
      tarea: 628.86,
      alqueire_paulista: 24200,
      alqueire_mineiro: 48400,
      feddan: 4200.83,
      metric_dunam: 1000,
      rai: 1600,
      mu: 666.67,
      sao_north_vn: 360,
      kanal: 505.86,
      marla: 25.29,
      guntha: 101.17,
      cent: 40.47,
      bigha_bengal: 1337.8,
      bigha_up_pucca: 2529.28,
    };

    expect(LAND_AREA_UNITS.length).toBe(Object.keys(expected).length);

    for (const [id, sqMeters] of Object.entries(expected)) {
      const unit = LAND_AREA_UNITS.find((u) => u.id === id);
      expect(unit, `Missing unit ${id}`).toBeDefined();
      expect(unit?.sqMeters).toBe(sqMeters);
    }
  });

  it("converts regional units to hectares and back accurately", () => {
    expect(toHectares(1, "hectare")).toBeCloseTo(1, 6);
    expect(toHectares(1, "acre")).toBeCloseTo(0.40468564, 6);
    expect(toHectares(10, "metric_dunam")).toBeCloseTo(1, 6);
    expect(toHectares(1, "alqueire_mineiro")).toBeCloseTo(4.84, 6);
    expect(toHectares(1, "bigha_up_pucca")).toBeCloseTo(0.252928, 6);

    for (const unit of LAND_AREA_UNITS) {
      const ha = toHectares(2.5, unit.id);
      const back = fromHectares(ha, unit.id);
      expect(back).toBeCloseTo(2.5, 6);
    }

    expect(convertLandArea(1, "alqueire_mineiro", "alqueire_paulista")).toBeCloseTo(2, 6);
  });

  it("rejects negative or unknown land units", () => {
    expect(() => toHectares(-1, "acre")).toThrow();
    expect(() => toHectares(1, "nonexistent_unit")).toThrow();
  });
});

describe("Metric <-> Imperial Conversions", () => {
  it("round-trips liters/gallons, mL/fl oz, meters/feet, L/ha/GPA, and km/h/mph", () => {
    expect(gallonsToLiters(litersToGallons(16))).toBeCloseTo(16, 6);
    expect(litersToGallons(3.785411784)).toBeCloseTo(1, 6);

    expect(flOzToMl(mlToFlOz(250))).toBeCloseTo(250, 6);
    expect(mlToFlOz(29.5735295625)).toBeCloseTo(1, 6);

    expect(feetToMeters(metersToFeet(50))).toBeCloseTo(50, 6);
    expect(metersToFeet(0.3048)).toBeCloseTo(1, 6);

    expect(gpaToLha(lhaToGpa(250))).toBeCloseTo(250, 6);
    expect(lhaToGpa(9.353956)).toBeCloseTo(1, 4);

    expect(mphToKmh(kmhToMph(4.8))).toBeCloseTo(4.8, 6);
  });
});

describe("FAO Knapsack Calibration Math", () => {
  it("computes flow rate L/min from catch test and validates > 0", () => {
    expect(calcFlowRateLpm(0.8, 60)).toBeCloseTo(0.8, 6);
    expect(calcFlowRateLpm(0.45, 30)).toBeCloseTo(0.9, 6);
    expect(() => calcFlowRateLpm(0, 60)).toThrow();
    expect(() => calcFlowRateLpm(0.8, 0)).toThrow();
    expect(() => calcFlowRateLpm(-0.5, 30)).toThrow();
  });

  it("classifies nozzle wear thresholds accurately (<=10% healthy, >10-15% warning, >15% replace)", () => {
    const healthy = calcNozzleWearPercent(0.88, 0.8); // +10%
    expect(healthy.percent).toBeCloseTo(10, 5);
    expect(healthy.status).toBe("healthy");

    const warning = calcNozzleWearPercent(0.9, 0.8); // +12.5%
    expect(warning.percent).toBeCloseTo(12.5, 5);
    expect(warning.status).toBe("warning");

    const warningEdge = calcNozzleWearPercent(0.92, 0.8); // +15%
    expect(warningEdge.percent).toBeCloseTo(15, 5);
    expect(warningEdge.status).toBe("warning");

    const replace = calcNozzleWearPercent(1.024, 0.8); // +28%
    expect(replace.percent).toBeCloseTo(28, 5);
    expect(replace.status).toBe("replace");

    expect(() => calcNozzleWearPercent(0, 0.8)).toThrow();
    expect(() => calcNozzleWearPercent(0.8, 0)).toThrow();
  });

  it("calculates walking speed and metronome cadence steps/min", () => {
    const speed = calcWalkingSpeedMpm(50, 60);
    expect(speed).toBeCloseTo(50, 6);

    const steps = calcStepsPerMin(speed);
    expect(steps).toBeCloseTo(50 / 0.72, 5);

    const customSteps = calcStepsPerMin(60, 0.75);
    expect(customSteps).toBeCloseTo(80, 6);

    expect(() => calcWalkingSpeedMpm(0, 60)).toThrow();
    expect(() => calcStepsPerMin(50, 0)).toThrow();
  });

  it("calculates FAO application rate L/ha accurately", () => {
    // 1.0 L/min / (0.5 m * 50 m/min) * 10000 = 400 L/ha
    expect(calcApplicationRateLha(1.0, 50, 0.5)).toBeCloseTo(400, 6);
    // 0.8 L/min / (0.8 m * 50 m/min) * 10000 = 200 L/ha
    expect(calcApplicationRateLha(0.8, 50, 0.8)).toBeCloseTo(200, 6);
    expect(() => calcApplicationRateLha(0.8, 50, 0)).toThrow();
  });

  it("computes partial-tank zero-waste mix plan and exact bottle-cap math (v2.0.0)", () => {
    // Plot: 0.25 ha, App rate: 200 L/ha => 50 L total spray
    // Tank: 16 L => 3 full tanks (48 L) + 1 partial tank (2 L = 12.5%)
    // Label rate: 2.0 L/ha => total chemical 0.5 L
    // Per full 16L tank: 2.0 / 200 * 16 = 0.16 L = 160 mL
    // Cap size: 50 mL => 3 full caps + 10 mL (20.0%)
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 2.0,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 0.25,
      tankLiters: 16,
      applicationRateLha: 200,
      capSizeMl: 50,
      pricePerLiterOrKg: 20,
      measuredLpm: 1.024,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });

    expect(res.status).toBe("ready");
    if (res.status !== "ready") return;
    const plan = res.plan;

    expect(plan.totalSprayLiters).toBeCloseTo(50, 5);
    expect(plan.fullTanks).toBe(3);
    expect(plan.partialTankLiters).toBeCloseTo(2, 5);
    expect(plan.partialTankPercent).toBeCloseTo(12.5, 5);
    expect(plan.hasPartialTank).toBe(true);
    expect(plan.totalTankLoads).toBe(4);

    expect(plan.chemicalPerFullTank).toBeCloseTo(0.16, 6);
    expect(plan.chemicalForPartialTank).toBeCloseTo(0.02, 6);
    expect(plan.totalChemicalNeeded).toBeCloseTo(0.5, 6);

    expect(plan.fullCapsPerTank).toBe(3);
    expect(plan.remainderMlPerTank).toBeCloseTo(10, 2);
    expect(plan.remainderPercentPerTank).toBeCloseTo(20, 1);
    expect(plan.overApplicationPercentPrevented).toBeCloseTo(28, 4);
    // Strict measured nozzle waste only (no double-counting with partial tank!): 0.5 * 0.28 = 0.14 L
    expect(plan.measuredNozzleWasteAmount).toBeCloseTo(0.14, 5);
    expect(plan.wastePreventedAmount).toBeCloseTo(0.14, 5);
    expect(plan.illustrativeFullLastTankDiff).toBeCloseTo(0.14, 5);
    expect(plan.moneySaved).toBeCloseTo(2.8, 4);
  });

  it("handles exact full tanks with zero partial tank", () => {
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
    const plan = res.plan;

    expect(plan.totalSprayLiters).toBeCloseTo(80, 5);
    expect(plan.fullTanks).toBe(4);
    expect(plan.partialTankLiters).toBe(0);
    expect(plan.hasPartialTank).toBe(false);
    expect(plan.fullCapsPerTank).toBe(4);
    expect(plan.remainderMlPerTank).toBe(0);
  });

  it("blocks invalid zero or negative mix plan inputs", () => {
    const res = calcMixPlan({
      labelVerified: true,
      labelRateValue: 0,
      unit: "L/ha",
      rateBasis: "per_hectare",
      plotAreaHa: 1,
      tankLiters: 16,
      applicationRateLha: 200,
      capSizeMl: 40,
      pricePerLiterOrKg: 10,
      measuredLpm: 0.8,
      ratedLpm: 0.8,
      paceMpm: 50,
      applicationMethod: "broadcast",
    });
    expect(res.status).toBe("blocked");
    if (res.status === "blocked") {
      expect(res.blockers).toContain("missing_rate");
    }
  });
});

describe("WHO Hazard Classification & HHP Detection", () => {
  it("defines all 5 WHO hazard classes with exact color bands and PPE requirements", () => {
    expect(WHO_HAZARD_CLASSES.Ia.hex).toBe("#DC2626");
    expect(WHO_HAZARD_CLASSES.Ib.hex).toBe("#EF4444");
    expect(WHO_HAZARD_CLASSES.II.hex).toBe("#EAB308");
    expect(WHO_HAZARD_CLASSES.III.hex).toBe("#2563EB");
    expect(WHO_HAZARD_CLASSES.U.hex).toBe("#16A34A");

    for (const cls of Object.values(WHO_HAZARD_CLASSES)) {
      expect(cls.ppe.length).toBeGreaterThan(0);
    }
  });

  it("detects banned/restricted HHP active ingredients and aliases", () => {
    expect(RESTRICTED_HHP_LIST.length).toBeGreaterThanOrEqual(7);
    expect(detectRestrictedChemical("Contains Monocrotophos 36% SL")?.name).toBe(
      "Monocrotophos"
    );
    expect(detectRestrictedChemical("gramoxone spray bottle")?.name).toBe("Paraquat");
    expect(detectRestrictedChemical("Chlorpyrifos 20 EC")?.name).toBe("Chlorpyrifos");
    expect(detectRestrictedChemical("Endosulfan 35")?.name).toBe("Endosulfan");
    expect(detectRestrictedChemical("Carbofuran granules")?.name).toBe("Carbofuran");
    expect(detectRestrictedChemical("Phorate 10G")?.name).toBe("Phorate");
    expect(detectRestrictedChemical("Methyl Parathion")?.name).toBe("Methyl Parathion");
    expect(detectRestrictedChemical("Neem oil botanical extract")).toBeNull();
  });
});

describe("Global Currencies, Presets & i18n", () => {
  it("formats global currencies and supports custom symbols", () => {
    expect(formatCurrency(42.5, "USD")).toBe("$42.50");
    expect(formatCurrency(1250, "INR")).toBe("₹1,250.00");
    expect(formatCurrency(1500, "KES")).toBe("KSh 1,500");
    expect(formatCurrency(99.9, "EUR", "CHF")).toBe("CHF 99.90");
    expect(formatCurrency(-12.3, "USD")).toBe("-$12.30");
  });

  it("includes 4 presets with 1 restricted HHP example and 8 languages including RTL Arabic", () => {
    expect(CHEMICAL_PRESETS.length).toBe(4);
    expect(CHEMICAL_PRESETS.some((p) => p.isRestrictedHhpExample)).toBe(true);

    expect(LANGUAGES.length).toBe(8);
    const ar = LANGUAGES.find((l) => l.code === "ar");
    expect(ar?.dir).toBe("rtl");
    for (const lang of LANGUAGES) {
      expect(TRANSLATIONS[lang.code].nav.mix.length).toBeGreaterThan(0);
    }
  });
});
