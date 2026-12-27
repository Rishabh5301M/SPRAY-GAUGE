import { z } from "zod";

const positiveNumber = (label: string) =>
  z
    .number({ invalid_type_error: `${label} must be a valid number.` })
    .finite(`${label} must be a finite number.`)
    .gt(0, `${label} must be greater than 0.`);

const nonNegativeNumber = (label: string) =>
  z
    .number({ invalid_type_error: `${label} must be a valid number.` })
    .finite(`${label} must be a finite number.`)
    .gte(0, `${label} must be 0 or greater.`);

export type NozzleWearStatus = "healthy" | "warning" | "replace";

export interface NozzleWearResult {
  percent: number;
  status: NozzleWearStatus;
}

export type LabelRateUnit = "L/ha" | "mL/ha" | "kg/ha" | "g/ha";

/**
 * Returns true when a unit represents solid dry mass (powders/granules),
 * where liquid bottle-cap (mL) measurements are physically inaccurate.
 */
export function isSolidMassUnit(unit: string): boolean {
  const normalized = unit.trim().toLowerCase();
  return (
    normalized === "g" ||
    normalized === "g/ha" ||
    normalized === "kg" ||
    normalized === "kg/ha" ||
    normalized === "oz" ||
    normalized === "oz/ac"
  );
}

export interface MixPlanInput {
  labelRatePerHa: number;
  unit: LabelRateUnit;
  plotAreaHa: number;
  tankLiters: number;
  applicationRateLha: number;
  capSizeMl: number;
  pricePerLiterOrKg: number;
  measuredLpm?: number;
  ratedLpm?: number;
  uncalibratedBaselineOverdosePct?: number;
}

export interface MixPlanResult {
  totalSprayLiters: number;
  fullTanks: number;
  partialTankLiters: number;
  partialTankPercent: number;
  chemicalPerFullTank: number;
  chemicalForPartialTank: number;
  totalChemicalNeeded: number;
  unit: LabelRateUnit;
  /** Number of whole bottle caps per full tank (meaningful for liquid mL/L units; rounded for g/kg equivalent). */
  fullCapsPerTank: number;
  /** Remainder fraction of a bottle cap in [0, 1). */
  partialCapFraction: number;
  /** Exact number of caps per full tank. */
  totalCapsPerFullTank: number;
  /** Chemical volume in mL per full tank (for liquid units) or grams per full tank (for dry units). */
  chemicalPerFullTankSmallUnit: number;
  /** Amount of chemical waste prevented (in the same unit as `unit`). */
  wastePreventedAmount: number;
  /** Money saved in the selected currency based on `pricePerLiterOrKg`. */
  moneySaved: number;
  /** Percentage of over-application prevented vs uncalibrated/worn nozzle baseline. */
  overApplicationPercentPrevented: number;
  /** True when the last tank is a partial tank (requires less than a full tank). */
  hasPartialTank: boolean;
  /** Total number of tank loads (full + 1 if partial). */
  totalTankLoads: number;
}

const mixPlanSchema = z.object({
  labelRatePerHa: positiveNumber("Label rate"),
  unit: z.enum(["L/ha", "mL/ha", "kg/ha", "g/ha"]),
  plotAreaHa: positiveNumber("Plot area (ha)"),
  tankLiters: positiveNumber("Tank size (L)"),
  applicationRateLha: positiveNumber("Application rate (L/ha)"),
  capSizeMl: positiveNumber("Cap size (mL)"),
  pricePerLiterOrKg: nonNegativeNumber("Price per L/kg"),
  measuredLpm: positiveNumber("Measured flow rate (L/min)").optional(),
  ratedLpm: positiveNumber("Rated flow rate (L/min)").optional(),
  uncalibratedBaselineOverdosePct: nonNegativeNumber(
    "Uncalibrated baseline overdose (%)"
  ).optional(),
});

/**
 * Flow rate in liters per minute (L/min) from a timed bucket catch test.
 * Formula: Q = (collectedLiters / durationSec) * 60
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
 * Nozzle wear percentage vs manufacturer rated flow rate.
 * Formula: ((measuredLpm - ratedLpm) / ratedLpm) * 100
 * Thresholds:
 *  - healthy: <= 10%
 *  - warning: > 10% to <= 15%
 *  - replace: > 15%
 */
export function calcNozzleWearPercent(
  measuredLpm: number,
  ratedLpm: number
): NozzleWearResult {
  positiveNumber("Measured flow rate (L/min)").parse(measuredLpm);
  positiveNumber("Rated flow rate (L/min)").parse(ratedLpm);

  const percent = ((measuredLpm - ratedLpm) / ratedLpm) * 100;
  let status: NozzleWearStatus = "healthy";
  if (percent > 15) {
    status = "replace";
  } else if (percent > 10) {
    status = "warning";
  }
  return { percent, status };
}

/**
 * Walking speed in meters per minute (m/min).
 * Formula: v = (distanceMeters / durationSec) * 60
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
 * Formula: stepsPerMin = speedMpm / strideMeters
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
 * FAO knapsack application rate in liters per hectare (L/ha).
 * Formula: R = (600 * Q) / (W * V_kmh)
 * Using m/min where V_kmh = speedMpm * 0.06:
 *   R = (10,000 * Q) / (W * speedMpm)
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

/**
 * Converts a rate amount in `unit` to its base large unit (L or kg) for price math.
 */
export function rateAmountToBaseUnit(amount: number, unit: LabelRateUnit): number {
  if (unit === "mL/ha" || unit === "g/ha") {
    return amount / 1000;
  }
  return amount;
}

/**
 * Converts a rate amount in `unit` to its small unit (mL or g) for cap/scoop math.
 */
export function rateAmountToSmallUnit(amount: number, unit: LabelRateUnit): number {
  if (unit === "L/ha" || unit === "kg/ha") {
    return amount * 1000;
  }
  return amount;
}

/**
 * Complete zero-waste knapsack mixing plan.
 * Strictly validates all inputs > 0 (price may be >= 0).
 */
export function calcMixPlan(input: MixPlanInput): MixPlanResult {
  const parsed = mixPlanSchema.parse(input);

  const {
    labelRatePerHa,
    unit,
    plotAreaHa,
    tankLiters,
    applicationRateLha,
    capSizeMl,
    pricePerLiterOrKg,
    measuredLpm,
    ratedLpm,
    uncalibratedBaselineOverdosePct = 0,
  } = parsed;

  // Total spray volume required for the exact plot area
  const totalSprayLiters = plotAreaHa * applicationRateLha;

  // Full tanks + exact partial last tank (avoid floating point epsilon ghosts like 1.9999999999999998)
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

  // Chemical dose needed per liter of spray water
  const chemicalPerLiter = labelRatePerHa / applicationRateLha;
  const chemicalPerFullTank = chemicalPerLiter * tankLiters;
  const chemicalForPartialTank = chemicalPerLiter * partialTankLiters;
  const totalChemicalNeeded = labelRatePerHa * plotAreaHa;

  // Bottle-cap dosing per full tank
  const chemicalPerFullTankSmallUnit = rateAmountToSmallUnit(
    chemicalPerFullTank,
    unit
  );
  const totalCapsPerFullTank = chemicalPerFullTankSmallUnit / capSizeMl;
  const fullCapsPerTank = Math.floor(totalCapsPerFullTank + 1e-9);
  const rawFraction = totalCapsPerFullTank - fullCapsPerTank;
  const partialCapFraction = rawFraction < 1e-6 ? 0 : Math.min(rawFraction, 0.999999);

  // Waste prevented calculation strictly from measured physics:
  // Only count nozzle excess flow % (measuredLpm > ratedLpm) unless caller explicitly provides a baseline.
  let nozzleOverPct = 0;
  if (measuredLpm && ratedLpm && measuredLpm > ratedLpm) {
    nozzleOverPct = ((measuredLpm - ratedLpm) / ratedLpm) * 100;
  }
  const overApplicationPercentPrevented = Math.max(
    nozzleOverPct,
    uncalibratedBaselineOverdosePct
  );

  // Only include partial-tank rounding waste when there is actual measured nozzle over-discharge
  // OR an explicit baseline comparison requested by caller.
  const roundedUpPartialWaste =
    hasPartialTank && overApplicationPercentPrevented > 0
      ? chemicalPerFullTank - chemicalForPartialTank
      : 0;

  const overApplicationWaste =
    totalChemicalNeeded * (overApplicationPercentPrevented / 100);
  const wastePreventedAmount = overApplicationWaste + roundedUpPartialWaste;

  const wastePreventedBaseUnit = rateAmountToBaseUnit(wastePreventedAmount, unit);
  const moneySaved =
    pricePerLiterOrKg > 0 ? wastePreventedBaseUnit * pricePerLiterOrKg : 0;

  return {
    totalSprayLiters,
    fullTanks,
    partialTankLiters,
    partialTankPercent,
    chemicalPerFullTank,
    chemicalForPartialTank,
    totalChemicalNeeded,
    unit,
    fullCapsPerTank,
    partialCapFraction,
    totalCapsPerFullTank,
    chemicalPerFullTankSmallUnit,
    wastePreventedAmount,
    moneySaved,
    overApplicationPercentPrevented,
    hasPartialTank,
    totalTankLoads,
  };
}
