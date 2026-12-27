import { z } from "zod";
import { HECTARES_PER_ACRE } from "@/lib/units";

export const ENGINE_VERSION = "2.0.0" as const;

const positiveNumber = (label: string) =>
  z
    .number({ invalid_type_error: `${label} must be a valid number.` })
    .finite(`${label} must be a finite number.`)
    .gt(0, `${label} must be greater than 0.`);

export type NozzleWearStatus = "healthy" | "warning" | "replace" | "not_measured";

export interface NozzleWearThresholds {
  warningPercent: number;
  replacePercent: number;
}

export const DEFAULT_WEAR_THRESHOLDS: NozzleWearThresholds = {
  warningPercent: 10,
  replacePercent: 15,
};

export interface NozzleWearResult {
  percent: number;
  status: NozzleWearStatus;
}

export type LabelRateUnit =
  | "L/ha"
  | "mL/ha"
  | "kg/ha"
  | "g/ha"
  | "mL/ac"
  | "fl oz/ac"
  | "g/ac"
  | "L"
  | "mL"
  | "kg"
  | "g"
  | "fl oz"
  | "oz";

export type RateBasis =
  | "per_hectare"
  | "per_acre"
  | "per_100l_water"
  | "per_l_water"
  | "per_tank"
  | "seed_treatment"
  | "concentration_only"
  | "unknown";

export type ApplicationMethod = "broadcast" | "band" | "spot";

export type MixBlocker =
  | "label_not_verified"
  | "missing_rate"
  | "unsupported_rate_basis"
  | "nozzle_not_measured"
  | "pace_not_measured"
  | "unsupported_application_method"
  | "missing_field_area";

export function isSolidMassUnit(unit: string): boolean {
  const normalized = unit.trim().toLowerCase();
  return (
    normalized === "g" ||
    normalized === "g/ha" ||
    normalized === "g/ac" ||
    normalized === "kg" ||
    normalized === "kg/ha" ||
    normalized === "oz" ||
    normalized === "oz/ac"
  );
}

export interface BottleCapBreakdown {
  capGuideSupported: boolean;
  fullCaps: number;
  remainderMl: number;
  remainderPercent: number; // exact to 1 decimal place
  exactDoseSmallUnit: number;
}

/**
 * Exact bottle-cap math for liquid formulations.
 * Never approximates fractions to "3/4"; reports exact mL and exact 1-decimal %.
 * Solid formulations (`g`, `kg`, `oz`) return `capGuideSupported: false`.
 */
export function calcBottleCapBreakdown(
  doseSmallUnit: number,
  capSizeMl: number,
  unit: string
): BottleCapBreakdown {
  if (isSolidMassUnit(unit) || !Number.isFinite(doseSmallUnit) || doseSmallUnit <= 0 || capSizeMl <= 0) {
    return {
      capGuideSupported: false,
      fullCaps: 0,
      remainderMl: 0,
      remainderPercent: 0,
      exactDoseSmallUnit: Math.max(0, doseSmallUnit),
    };
  }

  const fullCaps = Math.floor((doseSmallUnit + 1e-9) / capSizeMl);
  const rawRemainder = Math.max(0, doseSmallUnit - fullCaps * capSizeMl);
  const remainderMl = rawRemainder < 1e-4 ? 0 : Number(rawRemainder.toFixed(2));
  const remainderPercent =
    remainderMl === 0 ? 0 : Number(((remainderMl / capSizeMl) * 100).toFixed(1));

  return {
    capGuideSupported: true,
    fullCaps,
    remainderMl,
    remainderPercent,
    exactDoseSmallUnit: Number(doseSmallUnit.toFixed(2)),
  };
}

export interface TrialRepeatabilityResult {
  count: number;
  min: number;
  max: number;
  mean: number;
  spreadPercent: number;
  inconsistent: boolean;
}

/**
 * Computes repeatability across saved nozzle catch-test trials.
 * Flags `inconsistent: true` when variation spread exceeds 10% of the mean.
 */
export function calcTrialRepeatability(
  flowsLpm: readonly number[],
  maxSpreadPercent = 10
): TrialRepeatabilityResult {
  const valid = flowsLpm.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) {
    return { count: 0, min: 0, max: 0, mean: 0, spreadPercent: 0, inconsistent: false };
  }
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const spreadPercent = valid.length < 2 ? 0 : ((max - min) / mean) * 100;
  return {
    count: valid.length,
    min,
    max,
    mean,
    spreadPercent,
    inconsistent: valid.length >= 2 && spreadPercent > maxSpreadPercent,
  };
}

export interface MixPlanInput {
  labelVerified: boolean;
  labelRateValue: number | null;
  unit: LabelRateUnit | null;
  rateBasis: RateBasis;
  plotAreaHa: number | null;
  tankLiters: number;
  applicationRateLha: number | null;
  capSizeMl: number;
  pricePerLiterOrKg?: number | null;
  measuredLpm: number | null;
  ratedLpm: number | null;
  paceMpm: number | null;
  applicationMethod: ApplicationMethod;
}

export interface MixPlanDetails {
  engineVersion: typeof ENGINE_VERSION;
  totalSprayLiters: number;
  fullTanks: number;
  partialTankLiters: number;
  partialTankPercent: number;
  chemicalPerFullTank: number;
  chemicalForPartialTank: number;
  totalChemicalNeeded: number;
  unit: LabelRateUnit;
  rateBasis: RateBasis;
  capGuideSupported: boolean;
  fullCapsPerTank: number;
  remainderMlPerTank: number;
  remainderPercentPerTank: number;
  chemicalPerFullTankSmallUnit: number;
  chemicalForPartialTankSmallUnit: number;
  /** Strictly from positive measured nozzle over-discharge (0 if measured <= reference). */
  measuredNozzleWasteAmount: number;
  /** Same as measuredNozzleWasteAmount — never double-counted with partial tank rounding. */
  wastePreventedAmount: number;
  /** Separate illustrative scenario showing extra chemical if the partial last tank were filled to 100%. */
  illustrativeFullLastTankDiff: number;
  /** Computed strictly when user entered a positive bottle price. */
  moneySaved: number;
  overApplicationPercentPrevented: number;
  hasPartialTank: boolean;
  totalTankLoads: number;
}

export type MixPlanResult =
  | {
      engineVersion: typeof ENGINE_VERSION;
      status: "blocked";
      blockers: MixBlocker[];
      plan: null;
    }
  | {
      engineVersion: typeof ENGINE_VERSION;
      status: "ready";
      blockers: [];
      plan: MixPlanDetails;
    };

/**
 * Flow rate in liters per minute (L/min) from a timed bucket catch test.
 */
export function calcFlowRateLpm(
  collectedLiters: number,
  durationSec: number
): number {
  positiveNumber("Collected volume (L)").parse(collectedLiters);
  positiveNumber("Duration (seconds)").parse(durationSec);
  return (collectedLiters / durationSec) * 60;
}

/**
 * Nozzle wear percentage vs reference flow rate.
 * Provisional default thresholds: <= 10% healthy, > 10% to 15% warning, > 15% replace.
 */
export function calcNozzleWearPercent(
  measuredLpm: number,
  ratedLpm: number,
  thresholds: NozzleWearThresholds = DEFAULT_WEAR_THRESHOLDS
): NozzleWearResult {
  positiveNumber("Measured flow rate (L/min)").parse(measuredLpm);
  positiveNumber("Reference flow rate (L/min)").parse(ratedLpm);

  const percent = ((measuredLpm - ratedLpm) / ratedLpm) * 100;
  let status: NozzleWearStatus = "healthy";
  if (percent > thresholds.replacePercent) {
    status = "replace";
  } else if (percent > thresholds.warningPercent) {
    status = "warning";
  }
  return { percent, status };
}

/**
 * Walking speed in meters per minute (m/min).
 */
export function calcWalkingSpeedMpm(
  distanceMeters: number,
  durationSec: number
): number {
  positiveNumber("Distance (m)").parse(distanceMeters);
  positiveNumber("Duration (seconds)").parse(durationSec);
  return (distanceMeters / durationSec) * 60;
}

/**
 * Metronome cadence in steps per minute.
 */
export function calcStepsPerMin(
  speedMpm: number,
  strideMeters: number = 0.72
): number {
  positiveNumber("Walking speed (m/min)").parse(speedMpm);
  positiveNumber("Stride length (m)").parse(strideMeters);
  return speedMpm / strideMeters;
}

/**
 * FAO broadcast knapsack application rate in liters per hectare (L/ha).
 * Formula: R = (10,000 * Q_lpm) / (W_m * V_mpm)
 */
export function calcApplicationRateLha(
  flowRateLpm: number,
  speedMpm: number,
  swathMeters: number
): number {
  positiveNumber("Flow rate (L/min)").parse(flowRateLpm);
  positiveNumber("Walking speed (m/min)").parse(speedMpm);
  positiveNumber("Swath width (m)").parse(swathMeters);
  return (10000 * flowRateLpm) / (swathMeters * speedMpm);
}

export function rateAmountToBaseUnit(amount: number, unit: LabelRateUnit): number {
  const u = unit.toLowerCase();
  if (u === "ml/ha" || u === "ml/ac" || u === "ml" || u === "g/ha" || u === "g/ac" || u === "g") {
    return amount / 1000;
  }
  if (u === "fl oz/ac" || u === "fl oz") {
    return (amount * 29.5735295625) / 1000;
  }
  if (u === "oz") {
    return (amount * 28.349523125) / 1000;
  }
  return amount;
}

export function rateAmountToSmallUnit(amount: number, unit: LabelRateUnit): number {
  const u = unit.toLowerCase();
  if (u === "l/ha" || u === "l" || u === "kg/ha" || u === "kg") {
    return amount * 1000;
  }
  if (u === "fl oz/ac" || u === "fl oz") {
    return amount * 29.5735295625;
  }
  if (u === "oz") {
    return amount * 28.349523125;
  }
  return amount;
}

const UNSUPPORTED_BASES: readonly RateBasis[] = [
  "seed_treatment",
  "concentration_only",
  "unknown",
];

/**
 * v2.0.0 deterministic knapsack mix planner with embedded safety gates.
 * Returns a discriminated union (`blocked` with exact blocker codes OR `ready` with exact plan).
 */
export function calcMixPlan(input: MixPlanInput): MixPlanResult {
  const blockers: MixBlocker[] = [];

  if (!input.labelVerified) {
    blockers.push("label_not_verified");
  }
  if (
    input.labelRateValue === null ||
    !Number.isFinite(input.labelRateValue) ||
    input.labelRateValue <= 0 ||
    input.unit === null
  ) {
    blockers.push("missing_rate");
  }
  if (UNSUPPORTED_BASES.includes(input.rateBasis)) {
    blockers.push("unsupported_rate_basis");
  }
  if (input.measuredLpm === null || !Number.isFinite(input.measuredLpm) || input.measuredLpm <= 0) {
    blockers.push("nozzle_not_measured");
  }
  if (input.paceMpm === null || !Number.isFinite(input.paceMpm) || input.paceMpm <= 0) {
    blockers.push("pace_not_measured");
  }
  if (input.applicationMethod !== "broadcast") {
    blockers.push("unsupported_application_method");
  }
  if (input.plotAreaHa === null || !Number.isFinite(input.plotAreaHa) || input.plotAreaHa <= 0) {
    blockers.push("missing_field_area");
  }

  if (
    blockers.length > 0 ||
    input.labelRateValue === null ||
    input.unit === null ||
    input.plotAreaHa === null ||
    input.applicationRateLha === null ||
    input.applicationRateLha <= 0 ||
    input.measuredLpm === null ||
    input.tankLiters <= 0
  ) {
    return {
      engineVersion: ENGINE_VERSION,
      status: "blocked",
      blockers,
      plan: null,
    };
  }

  const {
    labelRateValue,
    unit,
    rateBasis,
    plotAreaHa,
    tankLiters,
    applicationRateLha,
    capSizeMl,
    measuredLpm,
    ratedLpm,
  } = input;

  const totalSprayLiters = plotAreaHa * applicationRateLha;

  const rawTanks = totalSprayLiters / tankLiters;
  const eps = 1e-6;
  let fullTanks = Math.floor(rawTanks + eps);
  let partialTankLiters = totalSprayLiters - fullTanks * tankLiters;

  if (partialTankLiters < eps) {
    partialTankLiters = 0;
  } else if (Math.abs(tankLiters - partialTankLiters) < eps) {
    fullTanks += 1;
    partialTankLiters = 0;
  }

  const partialTankPercent = (partialTankLiters / tankLiters) * 100;
  const hasPartialTank = partialTankLiters > 0;
  const totalTankLoads = fullTanks + (hasPartialTank ? 1 : 0);

  // Calculate total chemical needed using the explicit rate basis
  let totalChemicalNeeded = 0;
  switch (rateBasis) {
    case "per_hectare":
      totalChemicalNeeded = labelRateValue * plotAreaHa;
      break;
    case "per_acre":
      totalChemicalNeeded = labelRateValue * (plotAreaHa / HECTARES_PER_ACRE);
      break;
    case "per_100l_water":
      totalChemicalNeeded = labelRateValue * (totalSprayLiters / 100);
      break;
    case "per_l_water":
      totalChemicalNeeded = labelRateValue * totalSprayLiters;
      break;
    case "per_tank":
      totalChemicalNeeded = labelRateValue * (totalSprayLiters / tankLiters);
      break;
    default:
      return {
        engineVersion: ENGINE_VERSION,
        status: "blocked",
        blockers: ["unsupported_rate_basis"],
        plan: null,
      };
  }

  const chemicalPerLiter = totalChemicalNeeded / totalSprayLiters;
  const chemicalPerFullTank = chemicalPerLiter * tankLiters;
  const chemicalForPartialTank = chemicalPerLiter * partialTankLiters;

  const chemicalPerFullTankSmallUnit = rateAmountToSmallUnit(chemicalPerFullTank, unit);
  const chemicalForPartialTankSmallUnit = rateAmountToSmallUnit(chemicalForPartialTank, unit);

  const capBreakdown = calcBottleCapBreakdown(
    chemicalPerFullTankSmallUnit,
    capSizeMl,
    unit
  );

  // Exact measured nozzle waste — NEVER double-counted with partial-tank rounding!
  const overApplicationPercentPrevented =
    ratedLpm !== null && ratedLpm > 0 && measuredLpm > ratedLpm
      ? ((measuredLpm - ratedLpm) / ratedLpm) * 100
      : 0;

  const measuredNozzleWasteAmount =
    totalChemicalNeeded * (overApplicationPercentPrevented / 100);

  // Separate illustrative scenario: difference if someone filled the last partial tank to 100%
  const illustrativeFullLastTankDiff = hasPartialTank
    ? chemicalPerFullTank - chemicalForPartialTank
    : 0;

  const price =
    input.pricePerLiterOrKg !== null &&
    input.pricePerLiterOrKg !== undefined &&
    Number.isFinite(input.pricePerLiterOrKg) &&
    input.pricePerLiterOrKg > 0
      ? input.pricePerLiterOrKg
      : 0;

  const moneySaved =
    price > 0 ? rateAmountToBaseUnit(measuredNozzleWasteAmount, unit) * price : 0;

  return {
    engineVersion: ENGINE_VERSION,
    status: "ready",
    blockers: [],
    plan: {
      engineVersion: ENGINE_VERSION,
      totalSprayLiters,
      fullTanks,
      partialTankLiters,
      partialTankPercent,
      chemicalPerFullTank,
      chemicalForPartialTank,
      totalChemicalNeeded,
      unit,
      rateBasis,
      capGuideSupported: capBreakdown.capGuideSupported,
      fullCapsPerTank: capBreakdown.fullCaps,
      remainderMlPerTank: capBreakdown.remainderMl,
      remainderPercentPerTank: capBreakdown.remainderPercent,
      chemicalPerFullTankSmallUnit,
      chemicalForPartialTankSmallUnit,
      measuredNozzleWasteAmount,
      wastePreventedAmount: measuredNozzleWasteAmount,
      illustrativeFullLastTankDiff,
      moneySaved,
      overApplicationPercentPrevented,
      hasPartialTank,
      totalTankLoads,
    },
  };
}
