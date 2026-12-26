export type LandUnitRegion =
  | "Standard"
  | "Americas & Caribbean"
  | "Middle East & Africa"
  | "Asia";

export interface LandAreaUnit {
  id: string;
  label: string;
  shortLabel: string;
  region: LandUnitRegion;
  sqMeters: number;
  countriesHint: string;
}

export const LAND_AREA_UNITS: readonly LandAreaUnit[] = [
  // Standard
  {
    id: "hectare",
    label: "Hectare",
    shortLabel: "ha",
    region: "Standard",
    sqMeters: 10000,
    countriesHint: "Global",
  },
  {
    id: "acre",
    label: "Acre",
    shortLabel: "ac",
    region: "Standard",
    sqMeters: 4046.8564,
    countriesHint: "US, UK, India, East Africa",
  },
  {
    id: "sqm",
    label: "Square Meter",
    shortLabel: "m²",
    region: "Standard",
    sqMeters: 1,
    countriesHint: "Global",
  },
  {
    id: "sqft",
    label: "Square Foot",
    shortLabel: "ft²",
    region: "Standard",
    sqMeters: 0.092903,
    countriesHint: "US, UK, South Asia",
  },

  // Americas & Caribbean
  {
    id: "manzana",
    label: "Manzana",
    shortLabel: "mz",
    region: "Americas & Caribbean",
    sqMeters: 6987,
    countriesHint: "Central America",
  },
  {
    id: "tarea",
    label: "Tarea",
    shortLabel: "ta",
    region: "Americas & Caribbean",
    sqMeters: 628.86,
    countriesHint: "Dominican Republic, Caribbean",
  },
  {
    id: "alqueire_paulista",
    label: "Alqueire Paulista",
    shortLabel: "alq-P",
    region: "Americas & Caribbean",
    sqMeters: 24200,
    countriesHint: "Brazil (São Paulo)",
  },
  {
    id: "alqueire_mineiro",
    label: "Alqueire Mineiro",
    shortLabel: "alq-M",
    region: "Americas & Caribbean",
    sqMeters: 48400,
    countriesHint: "Brazil (Minas Gerais)",
  },

  // Middle East & Africa
  {
    id: "feddan",
    label: "Feddan",
    shortLabel: "fed",
    region: "Middle East & Africa",
    sqMeters: 4200.83,
    countriesHint: "Egypt, Sudan, Syria",
  },
  {
    id: "metric_dunam",
    label: "Metric Dunam",
    shortLabel: "dn",
    region: "Middle East & Africa",
    sqMeters: 1000,
    countriesHint: "Levant, Turkey, Middle East",
  },

  // Asia
  {
    id: "rai",
    label: "Rai",
    shortLabel: "rai",
    region: "Asia",
    sqMeters: 1600,
    countriesHint: "Thailand",
  },
  {
    id: "mu",
    label: "Mu",
    shortLabel: "mu",
    region: "Asia",
    sqMeters: 666.67,
    countriesHint: "China",
  },
  {
    id: "sao_north_vn",
    label: "Sao (North Vietnam)",
    shortLabel: "sao",
    region: "Asia",
    sqMeters: 360,
    countriesHint: "Northern Vietnam",
  },
  {
    id: "kanal",
    label: "Kanal",
    shortLabel: "kanal",
    region: "Asia",
    sqMeters: 505.86,
    countriesHint: "India, Pakistan",
  },
  {
    id: "marla",
    label: "Marla",
    shortLabel: "marla",
    region: "Asia",
    sqMeters: 25.29,
    countriesHint: "India, Pakistan",
  },
  {
    id: "guntha",
    label: "Guntha",
    shortLabel: "guntha",
    region: "Asia",
    sqMeters: 101.17,
    countriesHint: "India (Maharashtra, Karnataka)",
  },
  {
    id: "cent",
    label: "Cent",
    shortLabel: "cent",
    region: "Asia",
    sqMeters: 40.47,
    countriesHint: "South India",
  },
  {
    id: "bigha_bengal",
    label: "Bigha (Bengal/Assam)",
    shortLabel: "bigha-BA",
    region: "Asia",
    sqMeters: 1337.8,
    countriesHint: "India (Bengal, Assam)",
  },
  {
    id: "bigha_up_pucca",
    label: "Bigha (UP/Bihar Pucca)",
    shortLabel: "bigha-UP",
    region: "Asia",
    sqMeters: 2529.28,
    countriesHint: "India (UP, Bihar)",
  },
] as const;

export const LAND_UNIT_REGIONS: readonly LandUnitRegion[] = [
  "Standard",
  "Americas & Caribbean",
  "Middle East & Africa",
  "Asia",
] as const;

export const LAND_UNIT_MAP: Record<string, LandAreaUnit> = Object.fromEntries(
  LAND_AREA_UNITS.map((unit) => [unit.id, unit])
);

export function getLandUnit(unitId: string): LandAreaUnit {
  const unit = LAND_UNIT_MAP[unitId];
  if (!unit) {
    throw new Error(`Unknown land area unit: "${unitId}"`);
  }
  return unit;
}

export function getLandUnitsByRegion(): Record<LandUnitRegion, LandAreaUnit[]> {
  return {
    Standard: LAND_AREA_UNITS.filter((u) => u.region === "Standard"),
    "Americas & Caribbean": LAND_AREA_UNITS.filter(
      (u) => u.region === "Americas & Caribbean"
    ),
    "Middle East & Africa": LAND_AREA_UNITS.filter(
      (u) => u.region === "Middle East & Africa"
    ),
    Asia: LAND_AREA_UNITS.filter((u) => u.region === "Asia"),
  };
}

export function toHectares(value: number, unitId: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Land area value must be a non-negative finite number.");
  }
  const unit = getLandUnit(unitId);
  return (value * unit.sqMeters) / 10000;
}

export function fromHectares(hectares: number, unitId: string): number {
  if (!Number.isFinite(hectares) || hectares < 0) {
    throw new Error("Hectares value must be a non-negative finite number.");
  }
  const unit = getLandUnit(unitId);
  return (hectares * 10000) / unit.sqMeters;
}

export function convertLandArea(
  value: number,
  fromUnitId: string,
  toUnitId: string
): number {
  return fromHectares(toHectares(value, fromUnitId), toUnitId);
}

// ---------------------------------------------------------------------------
// Metric <-> Imperial conversion constants & helpers
// ---------------------------------------------------------------------------
export const LITERS_PER_US_GALLON = 3.785411784;
export const ML_PER_US_FL_OZ = 29.5735295625;
export const METERS_PER_FOOT = 0.3048;
export const KM_PER_MILE = 1.609344;
export const HECTARES_PER_ACRE = 0.40468564;
/** 1 US gal/acre = 9.3539561996... L/ha */
export const LHA_PER_GPA = LITERS_PER_US_GALLON / HECTARES_PER_ACRE;

export type UnitSystem = "metric" | "imperial";

export function litersToGallons(liters: number): number {
  return liters / LITERS_PER_US_GALLON;
}

export function gallonsToLiters(gallons: number): number {
  return gallons * LITERS_PER_US_GALLON;
}

export function mlToFlOz(ml: number): number {
  return ml / ML_PER_US_FL_OZ;
}

export function flOzToMl(flOz: number): number {
  return flOz * ML_PER_US_FL_OZ;
}

export function metersToFeet(meters: number): number {
  return meters / METERS_PER_FOOT;
}

export function feetToMeters(feet: number): number {
  return feet * METERS_PER_FOOT;
}

export function lhaToGpa(lha: number): number {
  return lha / LHA_PER_GPA;
}

export function gpaToLha(gpa: number): number {
  return gpa * LHA_PER_GPA;
}

export function kmhToMph(kmh: number): number {
  return kmh / KM_PER_MILE;
}

export function mphToKmh(mph: number): number {
  return mph * KM_PER_MILE;
}
