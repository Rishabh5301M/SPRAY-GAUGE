import type { LabelRateUnit } from "@/lib/agronomy";
import type { WhoHazardClass } from "@/lib/safety";

export interface ChemicalPreset {
  id: string;
  productName: string;
  activeIngredient: string;
  cropContext: string;
  regionHint: string;
  category: "herbicide" | "fungicide" | "insecticide" | "bio";
  labelRatePerHa: number;
  unit: LabelRateUnit;
  /** Explicit documented PHI days only — NEVER inferred from WHO hazard class. */
  phiDays: number | null;
  imperialHint: string;
  whoClass: WhoHazardClass;
  pricePerLiterOrKg: number;
  capSizeMl: number;
  recommendedWaterLha: number;
  isRestrictedHhpExample: boolean;
  notes: string;
}

export const CHEMICAL_PRESETS: readonly ChemicalPreset[] = [
  {
    id: "maize-herbicide-class-iii",
    productName: "Atraguard 500 SC (Sample)",
    activeIngredient: "Atrazine 500 g/L",
    cropContext: "Maize / Corn",
    regionHint: "East Africa & Latin America",
    category: "herbicide",
    labelRatePerHa: 1.5,
    unit: "L/ha",
    phiDays: null,
    imperialHint: "20.5 fl oz/ac",
    whoClass: "III",
    pricePerLiterOrKg: 14.5,
    capSizeMl: 40,
    recommendedWaterLha: 250,
    isRestrictedHhpExample: false,
    notes: "Pre-emergence broadleaf & annual grass control. Keep clean wash water nearby.",
  },
  {
    id: "rice-fungicide-class-ii",
    productName: "BlastShield 75 WP (Sample)",
    activeIngredient: "Tricyclazole 75% WP",
    cropContext: "Rice Paddy",
    regionHint: "South & Southeast Asia",
    category: "fungicide",
    labelRatePerHa: 300,
    unit: "g/ha",
    phiDays: null,
    imperialHint: "4.3 oz/ac",
    whoClass: "II",
    pricePerLiterOrKg: 38,
    capSizeMl: 25,
    recommendedWaterLha: 300,
    isRestrictedHhpExample: false,
    notes: "Protective fungicide for leaf and neck blast. Wear mist mask and nitrile gloves.",
  },
  {
    id: "coffee-bio-class-u",
    productName: "NeemPure Bio-Oil EC (Sample)",
    activeIngredient: "Azadirachtin 0.3% EC",
    cropContext: "Coffee & Vegetables",
    regionHint: "Global Smallholder IPM",
    category: "bio",
    labelRatePerHa: 2.0,
    unit: "L/ha",
    phiDays: null,
    imperialHint: "27.4 fl oz/ac",
    whoClass: "U",
    pricePerLiterOrKg: 22,
    capSizeMl: 30,
    recommendedWaterLha: 300,
    isRestrictedHhpExample: false,
    notes: "Low acute hazard botanical extract. Spray late afternoon to protect pollinators.",
  },
  {
    id: "veg-hhp-warning-example",
    productName: "MonoKill 36 SL (HHP Test Sample)",
    activeIngredient: "Monocrotophos 36% SL",
    cropContext: "Vegetables (Warning Test)",
    regionHint: "Restricted Globally",
    category: "insecticide",
    labelRatePerHa: 1.25,
    unit: "L/ha",
    phiDays: null,
    imperialHint: "17.1 fl oz/ac",
    whoClass: "Ib",
    pricePerLiterOrKg: 18,
    capSizeMl: 20,
    recommendedWaterLha: 320,
    isRestrictedHhpExample: true,
    notes:
      "Included solely to demonstrate SprayGauge's automatic global HHP regulatory warning banner.",
  },
] as const;

export function getPresetById(id: string): ChemicalPreset | undefined {
  return CHEMICAL_PRESETS.find((p) => p.id === id);
}
