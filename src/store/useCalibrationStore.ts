"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  calcApplicationRateLha,
  calcFlowRateLpm,
  calcMixPlan,
  calcNozzleWearPercent,
  calcStepsPerMin,
  calcWalkingSpeedMpm,
  type LabelRateUnit,
  type MixPlanResult,
  type NozzleWearResult,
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
}

export interface ScanState {
  productName: string;
  activeIngredient: string | null;
  formulation?: string | null;
  cropContext: string;
  labelRatePerHa: number | null;
  rateUnit: LabelRateUnit;
  whoClass: WhoHazardClass | null;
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
  durationSec: number;
  ratedLpm: number;
  trials?: NozzleTrial[];
}

export interface PaceState {
  distanceMeters: number;
  durationSec: number;
  strideMeters: number;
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
  whoClass: CHEMICAL_PRESETS[0].whoClass,
  pricePerLiterOrKg: CHEMICAL_PRESETS[0].pricePerLiterOrKg,
  capSizeMl: CHEMICAL_PRESETS[0].capSizeMl,
  preHarvestIntervalDays: 21,
  fieldStatuses: {
    labelRatePerHa: "needs_review",
    activeIngredient: "needs_review",
    whoClass: "needs_review",
    preHarvestIntervalDays: "needs_review",
  },
  warnings: [],
  labelImageDataUrl: "",
  labelVerified: false,
  scanSource: "preset",
  rawLabelText: "",
};

const DEFAULT_NOZZLE: NozzleState = {
  collectedLiters: 0.82,
  durationSec: 60,
  ratedLpm: 0.8,
  trials: [],
};

const DEFAULT_PACE: PaceState = {
  distanceMeters: 50,
  durationSec: 60,
  strideMeters: 0.72,
};

const DEFAULT_FIELD: FieldState = {
  areaValue: 1.5,
  areaUnitId: "acre",
  tankLiters: 16,
  swathMeters: 0.5,
};

export interface DerivedTelemetry {
  flowRateLpm: number;
  wear: NozzleWearResult;
  speedMpm: number;
  stepsPerMin: number;
  applicationRateLha: number;
  plotAreaHa: number;
  mixPlan: MixPlanResult | null;
}

export function computeDerivedTelemetry(
  state: Pick<CalibrationStoreState, "scan" | "nozzle" | "pace" | "field">
): DerivedTelemetry {
  const safeFlow =
    state.nozzle.collectedLiters > 0 && state.nozzle.durationSec > 0
      ? calcFlowRateLpm(state.nozzle.collectedLiters, state.nozzle.durationSec)
      : 0.8;

  const wear: NozzleWearResult =
    state.nozzle.ratedLpm > 0
      ? calcNozzleWearPercent(safeFlow, state.nozzle.ratedLpm)
      : { percent: 0, status: "healthy" };

  const speedMpm =
    state.pace.distanceMeters > 0 && state.pace.durationSec > 0
      ? calcWalkingSpeedMpm(state.pace.distanceMeters, state.pace.durationSec)
      : 50;

  const stepsPerMin =
    state.pace.strideMeters > 0
      ? calcStepsPerMin(speedMpm, state.pace.strideMeters)
      : calcStepsPerMin(speedMpm, 0.72);

  const applicationRateLha =
    state.field.swathMeters > 0
      ? calcApplicationRateLha(safeFlow, speedMpm, state.field.swathMeters)
      : 200;

  let plotAreaHa = 0.5;
  try {
    plotAreaHa = Math.max(0.0001, toHectares(Math.max(0, state.field.areaValue), state.field.areaUnitId));
  } catch {
    plotAreaHa = 0.5;
  }

  let mixPlan: MixPlanResult | null = null;
  if (state.scan.labelRatePerHa !== null && state.scan.labelRatePerHa > 0) {
    try {
      mixPlan = calcMixPlan({
        labelRatePerHa: state.scan.labelRatePerHa,
        unit: state.scan.rateUnit,
        plotAreaHa,
        tankLiters: state.field.tankLiters,
        applicationRateLha,
        capSizeMl: state.scan.capSizeMl,
        pricePerLiterOrKg: state.scan.pricePerLiterOrKg,
        measuredLpm: state.nozzle.durationSec > 0 ? safeFlow : undefined,
        ratedLpm: state.nozzle.ratedLpm,
        uncalibratedBaselineOverdosePct: 0,
      });
    } catch {
      mixPlan = null;
    }
  }

  return {
    flowRateLpm: safeFlow,
    wear,
    speedMpm,
    stepsPerMin,
    applicationRateLha,
    plotAreaHa,
    mixPlan,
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
          scan: { ...state.scan, ...patch },
        })),

      applyPreset: (presetId) => {
        const preset = CHEMICAL_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        set({
          demoModeActive: false,
          scan: {
            productName: preset.productName,
            activeIngredient: preset.activeIngredient,
            formulation: preset.productName.match(/\b(SC|WP|EC|SL|WDG|WG|SG|CS)\b/i)?.[1]?.toUpperCase() || "SC",
            cropContext: preset.cropContext,
            labelRatePerHa: preset.labelRatePerHa,
            rateUnit: preset.unit,
            whoClass: preset.whoClass,
            pricePerLiterOrKg: preset.pricePerLiterOrKg,
            capSizeMl: preset.capSizeMl,
            preHarvestIntervalDays: preset.whoClass === "U" ? 3 : preset.whoClass === "III" ? 14 : 21,
            fieldStatuses: {
              labelRatePerHa: "needs_review",
              activeIngredient: "needs_review",
              whoClass: "needs_review",
              preHarvestIntervalDays: "needs_review",
            },
            warnings: preset.isRestrictedHhpExample
              ? ["Matches global Highly Hazardous Pesticide (HHP) watchlist."]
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
          nozzle: { ...state.nozzle, ...patch },
        })),

      resetNozzleMeasurement: () =>
        set((state) => ({
          demoModeActive: false,
          nozzle: {
            ...state.nozzle,
            durationSec: 0,
            trials: [],
          },
        })),

      updatePace: (patch) =>
        set((state) => ({
          demoModeActive: false,
          pace: { ...state.pace, ...patch },
        })),

      updateField: (patch) =>
        set((state) => ({
          demoModeActive: false,
          field: { ...state.field, ...patch },
        })),

      saveCurrentSessionToHistory: (label) => {
        const state = get();
        const derived = computeDerivedTelemetry(state);
        if (!derived.mixPlan) return;

        const record: CalibrationHistoryRecord = {
          id: `sg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          label: label?.trim() || `${state.scan.cropContext} • ${state.field.areaValue} ${state.field.areaUnitId}`,
          chemicalName: state.scan.productName,
          plotAreaHa: derived.plotAreaHa,
          applicationRateLha: derived.applicationRateLha,
          totalSprayLiters: derived.mixPlan.totalSprayLiters,
          fullTanks: derived.mixPlan.fullTanks,
          partialTankLiters: derived.mixPlan.partialTankLiters,
          moneySaved: derived.mixPlan.moneySaved,
          currencyCode: state.currencyCode,
          nozzleWearPercent: derived.wear.percent,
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
        await localAppStorage.removeItem("spray-gauge-storage-v1");
        set({
          language: "en",
          currencyCode: "USD",
          customCurrencySymbol: "",
          unitSystem: "metric",
          highContrast: false,
          largeText: false,
          demoModeActive: false,
          scan: { ...DEFAULT_SCAN, labelImageDataUrl: "", labelVerified: false },
          nozzle: { ...DEFAULT_NOZZLE, trials: [] },
          pace: { ...DEFAULT_PACE },
          field: { ...DEFAULT_FIELD },
          history: [],
        });
      },

      /**
       * 1-click judge demo scenario:
       * Smallholder farmer with a 28% worn nozzle (1.024 L/min vs 0.80 L/min rated),
       * 2.2 acres of maize, 16L knapsack tank, showing dramatic chemical waste & cost savings.
       */
      loadJudgeDemoScenario: () =>
        set({
          demoModeActive: true,
          scan: {
            productName: "Atraguard 500 SC (Demo)",
            activeIngredient: "Atrazine 500 g/L",
            formulation: "SC",
            cropContext: "Smallholder Maize Plot",
            labelRatePerHa: 2.0,
            rateUnit: "L/ha",
            whoClass: "II",
            pricePerLiterOrKg: 28,
            capSizeMl: 40,
            preHarvestIntervalDays: 21,
            fieldStatuses: {
              labelRatePerHa: "user_confirmed",
              activeIngredient: "user_confirmed",
              whoClass: "user_confirmed",
              preHarvestIntervalDays: "user_confirmed",
            },
            warnings: ["28% worn nozzle detected in demo — replace nozzle tip soon."],
            labelImageDataUrl: "",
            labelVerified: true,
            scanSource: "preset",
            rawLabelText: "Atraguard 500 SC Maize Herbicide 2.0 L/ha WHO Class II",
          },
          nozzle: {
            collectedLiters: 1.024,
            durationSec: 60,
            ratedLpm: 0.8,
          },
          pace: {
            distanceMeters: 48,
            durationSec: 60,
            strideMeters: 0.72,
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
          scan: DEFAULT_SCAN,
          nozzle: DEFAULT_NOZZLE,
          pace: DEFAULT_PACE,
          field: DEFAULT_FIELD,
        }),
    }),
    {
      name: "spray-gauge-storage-v1",
      storage: createJSONStorage(() => localAppStorage),
      partialize: (state) => {
        // Strip uploaded photo data URL out of persistence so images stay strictly in-memory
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
