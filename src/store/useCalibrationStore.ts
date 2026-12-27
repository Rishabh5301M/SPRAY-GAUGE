"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  calcApplicationRateLha,
  calcFlowRateLpm,
  calcMixPlan,
  calcNozzleWearPercent,
  calcStepsPerMin,
  calcTrialRepeatability,
  calcWalkingSpeedMpm,
  DEFAULT_WEAR_THRESHOLDS,
  type ApplicationMethod,
  type LabelRateUnit,
  type MixPlanDetails,
  type MixPlanResult,
  type NozzleWearResult,
  type RateBasis,
  type TrialRepeatabilityResult,
} from "@/lib/agronomy";
import type { LanguageCode } from "@/lib/i18n";
import type { WhoHazardClass } from "@/lib/safety";
import type { LabelFieldStatuses } from "@/lib/label-validation";
import { toHectares, type UnitSystem } from "@/lib/units";
import { CHEMICAL_PRESETS } from "@/lib/presets";
import { localAppStorage } from "@/lib/storage";

export interface CalibrationHistoryRecord {
  id: string;
  createdAt: string;
  label: string;
  chemicalName: string;
  plotAreaHa: number;
  applicationRateLha: number;
  totalSprayLiters: number;
  fullTanks: number;
  partialTankLiters: number;
  moneySaved: number;
  currencyCode: string;
  nozzleWearPercent: number;
  isSimulatedDemo: boolean;
}

export interface ScanState {
  productName: string;
  activeIngredient: string | null;
  formulation?: string | null;
  cropContext: string;
  labelRatePerHa: number | null;
  rateUnit: LabelRateUnit;
  rateBasis: RateBasis;
  whoClass: WhoHazardClass | null;
  countryCode: string;
  pricePerLiterOrKg: number;
  capSizeMl: number;
  preHarvestIntervalDays: number | null;
  fieldStatuses: LabelFieldStatuses;
  warnings?: string[];
  labelImageDataUrl?: string;
  labelVerified: boolean;
  scanSource?: "gemini" | "tesseract" | "preset" | "manual";
  rawLabelText: string;
}

export interface NozzleTrial {
  id: string;
  collectedLiters: number;
  durationSec: number;
  flowLpm: number;
}

export interface NozzleState {
  collectedLiters: number;
  /** `null` means Not measured yet — NEVER use a fabricated nominal fallback flow. */
  durationSec: number | null;
  ratedLpm: number;
  manufacturerModel: string;
  nozzleType: string;
  referencePressureBar: number | null;
  pumpingCadenceNote: string;
  wearWarningPct: number;
  wearReplacePct: number;
  trials: NozzleTrial[];
}

export interface PaceState {
  distanceMeters: number;
  durationSec: number;
  strideMeters: number;
  applicationMethod: ApplicationMethod;
}

export interface FieldState {
  areaValue: number;
  areaUnitId: string;
  tankLiters: number;
  swathMeters: number;
}

export interface CalibrationStoreState {
  // Preferences
  language: LanguageCode;
  currencyCode: string;
  customCurrencySymbol: string;
  unitSystem: UnitSystem;
  highContrast: boolean;
  largeText: boolean;
  demoModeActive: boolean;
  isSimulatedDemo: boolean;

  // 5-page calibration state
  scan: ScanState;
  nozzle: NozzleState;
  pace: PaceState;
  field: FieldState;

  // Saved local history
  history: CalibrationHistoryRecord[];

  // Actions
  setLanguage: (language: LanguageCode) => void;
  setCurrency: (code: string, customSymbol?: string) => void;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  toggleHighContrast: () => void;
  setHighContrast: (enabled: boolean) => void;
  toggleLargeText: () => void;

  updateScan: (patch: Partial<ScanState>) => void;
  applyPreset: (presetId: string) => void;
  updateNozzle: (patch: Partial<NozzleState>) => void;
  resetNozzleMeasurement: () => void;
  updatePace: (patch: Partial<PaceState>) => void;
  updateField: (patch: Partial<FieldState>) => void;

  saveCurrentSessionToHistory: (label?: string) => void;
  deleteHistoryRecord: (id: string) => void;
  clearHistory: () => void;
  clearAllLocalData: () => Promise<void>;
  loadJudgeDemoScenario: () => void;
  resetToDefaults: () => void;
}

const DEFAULT_SCAN: ScanState = {
  productName: CHEMICAL_PRESETS[0].productName,
  activeIngredient: CHEMICAL_PRESETS[0].activeIngredient,
  formulation: "SC",
  cropContext: CHEMICAL_PRESETS[0].cropContext,
  labelRatePerHa: CHEMICAL_PRESETS[0].labelRatePerHa,
  rateUnit: CHEMICAL_PRESETS[0].unit,
  rateBasis: "per_hectare",
  whoClass: CHEMICAL_PRESETS[0].whoClass,
  countryCode: "GLOBAL",
  pricePerLiterOrKg: CHEMICAL_PRESETS[0].pricePerLiterOrKg,
  capSizeMl: CHEMICAL_PRESETS[0].capSizeMl,
  preHarvestIntervalDays: null, // Never infer PHI from WHO hazard class
  fieldStatuses: {
    labelRatePerHa: "needs_review",
    activeIngredient: "needs_review",
    whoClass: "needs_review",
    preHarvestIntervalDays: "unreadable",
  },
  warnings: [],
  labelImageDataUrl: "",
  labelVerified: false,
  scanSource: "preset",
  rawLabelText: "",
};

const DEFAULT_NOZZLE: NozzleState = {
  collectedLiters: 1.0,
  durationSec: null, // Default MUST be null ("Not measured")
  ratedLpm: 0.8,
  manufacturerModel: "",
  nozzleType: "Flat Fan",
  referencePressureBar: 2.0,
  pumpingCadenceNote: "",
  wearWarningPct: DEFAULT_WEAR_THRESHOLDS.warningPercent,
  wearReplacePct: DEFAULT_WEAR_THRESHOLDS.replacePercent,
  trials: [],
};

const DEFAULT_PACE: PaceState = {
  distanceMeters: 10,
  durationSec: 12.5,
  strideMeters: 0.72,
  applicationMethod: "broadcast",
};

const DEFAULT_FIELD: FieldState = {
  areaValue: 1.5,
  areaUnitId: "acre",
  tankLiters: 16,
  swathMeters: 0.5,
};

export interface DerivedTelemetry {
  flowRateLpm: number | null;
  wear: NozzleWearResult;
  repeatability: TrialRepeatabilityResult;
  speedMpm: number | null;
  stepsPerMin: number;
  applicationRateLha: number | null;
  plotAreaHa: number;
  mixResult: MixPlanResult;
  mixPlan: MixPlanDetails | null;
}

export function computeDerivedTelemetry(
  state: Pick<CalibrationStoreState, "scan" | "nozzle" | "pace" | "field">
): DerivedTelemetry {
  const trials = state.nozzle.trials ?? [];
  const repeatability = calcTrialRepeatability(trials.map((t) => t.flowLpm));

  const flowRateLpm =
    state.nozzle.collectedLiters > 0 &&
    state.nozzle.durationSec !== null &&
    state.nozzle.durationSec > 0
      ? calcFlowRateLpm(state.nozzle.collectedLiters, state.nozzle.durationSec)
      : null;

  const wear: NozzleWearResult =
    flowRateLpm !== null && state.nozzle.ratedLpm > 0
      ? calcNozzleWearPercent(flowRateLpm, state.nozzle.ratedLpm, {
          warningPercent: state.nozzle.wearWarningPct ?? DEFAULT_WEAR_THRESHOLDS.warningPercent,
          replacePercent: state.nozzle.wearReplacePct ?? DEFAULT_WEAR_THRESHOLDS.replacePercent,
        })
      : { percent: 0, status: "not_measured" };

  const speedMpm =
    state.pace.distanceMeters > 0 && state.pace.durationSec > 0
      ? calcWalkingSpeedMpm(state.pace.distanceMeters, state.pace.durationSec)
      : null;

  const stepsPerMin =
    speedMpm !== null && state.pace.strideMeters > 0
      ? calcStepsPerMin(speedMpm, state.pace.strideMeters)
      : 67;

  const applicationRateLha =
    flowRateLpm !== null && speedMpm !== null && state.field.swathMeters > 0
      ? calcApplicationRateLha(flowRateLpm, speedMpm, state.field.swathMeters)
      : null;

  let plotAreaHa = 0;
  try {
    plotAreaHa = toHectares(Math.max(0, state.field.areaValue), state.field.areaUnitId);
  } catch {
    plotAreaHa = 0;
  }

  const mixResult = calcMixPlan({
    labelVerified: state.scan.labelVerified,
    labelRateValue: state.scan.labelRatePerHa,
    unit: state.scan.rateUnit,
    rateBasis: state.scan.rateBasis ?? "per_hectare",
    plotAreaHa: plotAreaHa > 0 ? plotAreaHa : null,
    tankLiters: state.field.tankLiters,
    applicationRateLha,
    capSizeMl: state.scan.capSizeMl,
    pricePerLiterOrKg: state.scan.pricePerLiterOrKg,
    measuredLpm: flowRateLpm,
    ratedLpm: state.nozzle.ratedLpm,
    paceMpm: speedMpm,
    applicationMethod: state.pace.applicationMethod ?? "broadcast",
  });

  return {
    flowRateLpm,
    wear,
    repeatability,
    speedMpm,
    stepsPerMin,
    applicationRateLha,
    plotAreaHa,
    mixResult,
    mixPlan: mixResult.status === "ready" ? mixResult.plan : null,
  };
}

export const useCalibrationStore = create<CalibrationStoreState>()(
  persist(
    (set, get) => ({
      language: "en",
      currencyCode: "USD",
      customCurrencySymbol: "",
      unitSystem: "metric",
      highContrast: false,
      largeText: false,
      demoModeActive: false,
      isSimulatedDemo: false,

      scan: DEFAULT_SCAN,
      nozzle: DEFAULT_NOZZLE,
      pace: DEFAULT_PACE,
      field: DEFAULT_FIELD,

      history: [],

      setLanguage: (language) => set({ language }),
      setCurrency: (currencyCode, customSymbol = "") =>
        set({ currencyCode, customCurrencySymbol: customSymbol }),
      setUnitSystem: (unitSystem) => set({ unitSystem }),
      toggleHighContrast: () =>
        set((state) => ({ highContrast: !state.highContrast })),
      setHighContrast: (highContrast) => set({ highContrast }),
      toggleLargeText: () =>
        set((state) => ({ largeText: !state.largeText })),

      updateScan: (patch) =>
        set((state) => ({
          demoModeActive: false,
          isSimulatedDemo: false,
          scan: { ...state.scan, ...patch },
        })),

      applyPreset: (presetId) => {
        const preset = CHEMICAL_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        set({
          demoModeActive: false,
          isSimulatedDemo: false,
          scan: {
            productName: preset.productName,
            activeIngredient: preset.activeIngredient,
            formulation:
              preset.productName.match(/\b(SC|WP|EC|SL|WDG|WG|SG|CS)\b/i)?.[1]?.toUpperCase() ||
              "SC",
            cropContext: preset.cropContext,
            labelRatePerHa: preset.labelRatePerHa,
            rateUnit: preset.unit,
            rateBasis: "per_hectare",
            whoClass: preset.whoClass,
            countryCode: "GLOBAL",
            pricePerLiterOrKg: preset.pricePerLiterOrKg,
            capSizeMl: preset.capSizeMl,
            // NEVER infer PHI from WHO hazard class — only explicit documented value or null
            preHarvestIntervalDays: preset.phiDays,
            fieldStatuses: {
              labelRatePerHa: "needs_review",
              activeIngredient: "needs_review",
              whoClass: "needs_review",
              preHarvestIntervalDays: preset.phiDays !== null ? "needs_review" : "unreadable",
            },
            warnings: preset.isRestrictedHhpExample
              ? ["Possible restricted-chemical match — verify with official local authority."]
              : [],
            labelImageDataUrl: "",
            labelVerified: false,
            scanSource: "preset",
            rawLabelText: `${preset.productName} ${preset.activeIngredient}`,
          },
        });
      },

      updateNozzle: (patch) =>
        set((state) => ({
          demoModeActive: false,
          isSimulatedDemo: false,
          nozzle: { ...state.nozzle, ...patch },
        })),

      resetNozzleMeasurement: () =>
        set((state) => ({
          demoModeActive: false,
          isSimulatedDemo: false,
          nozzle: {
            ...state.nozzle,
            durationSec: null,
            trials: [],
          },
        })),

      updatePace: (patch) =>
        set((state) => ({
          demoModeActive: false,
          isSimulatedDemo: false,
          pace: { ...state.pace, ...patch },
        })),

      updateField: (patch) =>
        set((state) => ({
          demoModeActive: false,
          isSimulatedDemo: false,
          field: { ...state.field, ...patch },
        })),

      saveCurrentSessionToHistory: (label) => {
        const state = get();
        const derived = computeDerivedTelemetry(state);
        if (!derived.mixPlan || derived.applicationRateLha === null) return;

        const record: CalibrationHistoryRecord = {
          id: `sg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          label:
            label?.trim() ||
            `${state.scan.cropContext} · ${state.field.areaValue} ${state.field.areaUnitId}`,
          chemicalName: state.scan.productName,
          plotAreaHa: derived.plotAreaHa,
          applicationRateLha: derived.applicationRateLha,
          totalSprayLiters: derived.mixPlan.totalSprayLiters,
          fullTanks: derived.mixPlan.fullTanks,
          partialTankLiters: derived.mixPlan.partialTankLiters,
          moneySaved: derived.mixPlan.moneySaved,
          currencyCode: state.currencyCode,
          nozzleWearPercent: derived.wear.percent,
          isSimulatedDemo: state.isSimulatedDemo,
        };

        set((prev) => ({
          history: [record, ...prev.history].slice(0, 50),
        }));
      },

      deleteHistoryRecord: (id) =>
        set((state) => ({
          history: state.history.filter((r) => r.id !== id),
        })),

      clearHistory: () => set({ history: [] }),

      clearAllLocalData: async () => {
        await localAppStorage.removeItem("spray-gauge-storage-v2");
        set({
          language: "en",
          currencyCode: "USD",
          customCurrencySymbol: "",
          unitSystem: "metric",
          highContrast: false,
          largeText: false,
          demoModeActive: false,
          isSimulatedDemo: false,
          scan: { ...DEFAULT_SCAN, labelImageDataUrl: "", labelVerified: false },
          nozzle: { ...DEFAULT_NOZZLE, durationSec: null, trials: [] },
          pace: { ...DEFAULT_PACE },
          field: { ...DEFAULT_FIELD },
          history: [],
        });
      },

      loadJudgeDemoScenario: () =>
        set({
          demoModeActive: true,
          isSimulatedDemo: true,
          scan: {
            productName: "Atraguard 500 SC (Simulated Demo)",
            activeIngredient: "Atrazine 500 g/L",
            formulation: "SC",
            cropContext: "Maize Plot (Simulated)",
            labelRatePerHa: 2.0,
            rateUnit: "L/ha",
            rateBasis: "per_hectare",
            whoClass: "II",
            countryCode: "KE",
            pricePerLiterOrKg: 28,
            capSizeMl: 40,
            preHarvestIntervalDays: 21,
            fieldStatuses: {
              labelRatePerHa: "user_confirmed",
              activeIngredient: "user_confirmed",
              whoClass: "user_confirmed",
              preHarvestIntervalDays: "user_confirmed",
            },
            warnings: ["Simulated demo data — not a real physical bottle or catch test."],
            labelImageDataUrl: "",
            labelVerified: true,
            scanSource: "preset",
            rawLabelText: "Atraguard 500 SC Maize Herbicide 2.0 L/ha WHO Class II",
          },
          nozzle: {
            ...DEFAULT_NOZZLE,
            collectedLiters: 1.024,
            durationSec: 60,
            ratedLpm: 0.8,
            trials: [
              { id: "demo-1", collectedLiters: 1.024, durationSec: 60, flowLpm: 1.024 },
            ],
          },
          pace: {
            distanceMeters: 48,
            durationSec: 60,
            strideMeters: 0.72,
            applicationMethod: "broadcast",
          },
          field: {
            areaValue: 2.2,
            areaUnitId: "acre",
            tankLiters: 16,
            swathMeters: 0.65,
          },
        }),

      resetToDefaults: () =>
        set({
          demoModeActive: false,
          isSimulatedDemo: false,
          scan: { ...DEFAULT_SCAN, labelImageDataUrl: "", labelVerified: false },
          nozzle: { ...DEFAULT_NOZZLE, durationSec: null, trials: [] },
          pace: { ...DEFAULT_PACE },
          field: { ...DEFAULT_FIELD },
        }),
    }),
    {
      name: "spray-gauge-storage-v2",
      storage: createJSONStorage(() => localAppStorage),
      partialize: (state) => {
        const { labelImageDataUrl: _omitPhoto, ...persistedScan } = state.scan;
        void _omitPhoto;
        return {
          language: state.language,
          currencyCode: state.currencyCode,
          customCurrencySymbol: state.customCurrencySymbol,
          unitSystem: state.unitSystem,
          highContrast: state.highContrast,
          largeText: state.largeText,
          demoModeActive: state.demoModeActive,
          isSimulatedDemo: state.isSimulatedDemo,
          scan: persistedScan,
          nozzle: state.nozzle,
          pace: state.pace,
          field: state.field,
          history: state.history,
        };
      },
    }
  )
);
