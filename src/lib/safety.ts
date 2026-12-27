export type WhoHazardClass = "Ia" | "Ib" | "II" | "III" | "U";

export const WHO_SAFETY_PROVENANCE = {
  reference:
    "WHO Recommended Classification of Pesticides by Hazard (2019 edition) & FAO/WHO Rotterdam/Stockholm Convention HHP summaries",
  applicabilityNote:
    "Hazard bands and PPE guidance are general educational references compiled from international standards. Regulatory status varies by country.",
  lastVerifiedDate: "2026-12-27",
  disclaimer:
    "This tool does NOT replace national pesticide law, local extension guidance, or the physical product label.",
} as const;

export interface PpeRequirement {
  id: string;
  label: string;
  icon: "shield" | "glasses" | "wind" | "hand" | "footprints" | "shirt" | "droplets";
}

export interface WhoClassInfo {
  code: WhoHazardClass;
  name: string;
  bandLabel: string;
  hex: string;
  textHex: string;
  bgSoftHex: string;
  borderHex: string;
  summary: string;
  ppe: readonly PpeRequirement[];
}

export const WHO_HAZARD_CLASSES: Record<WhoHazardClass, WhoClassInfo> = {
  Ia: {
    code: "Ia",
    name: "Extremely Hazardous",
    bandLabel: "WHO Class Ia • Very Toxic",
    hex: "#DC2626",
    textHex: "#FFFFFF",
    bgSoftHex: "#FEF2F2",
    borderHex: "#DC2626",
    summary:
      "Severe acute toxicity. Use only if strictly authorized with full chemical-resistant PPE and closed transfer.",
    ppe: [
      { id: "respirator", label: "Organic vapor respirator", icon: "wind" },
      { id: "gloves", label: "Nitrile chemical gloves", icon: "hand" },
      { id: "goggles", label: "Sealed splash goggles", icon: "glasses" },
      { id: "coverall", label: "Waterproof Tyvek suit", icon: "shirt" },
      { id: "boots", label: "Rubber chemical boots", icon: "footprints" },
      { id: "apron", label: "Chemical apron", icon: "shield" },
    ],
  },
  Ib: {
    code: "Ib",
    name: "Highly Hazardous",
    bandLabel: "WHO Class Ib • Toxic",
    hex: "#EF4444",
    textHex: "#FFFFFF",
    bgSoftHex: "#FEF2F2",
    borderHex: "#EF4444",
    summary:
      "High acute toxicity. Full skin, eye, and respiratory protection required during mixing and spraying.",
    ppe: [
      { id: "respirator", label: "Chemical cartridge mask", icon: "wind" },
      { id: "gloves", label: "Heavy nitrile gloves", icon: "hand" },
      { id: "goggles", label: "Indirect-vent goggles", icon: "glasses" },
      { id: "coverall", label: "Full-body spray suit", icon: "shirt" },
      { id: "boots", label: "Waterproof rubber boots", icon: "footprints" },
    ],
  },
  II: {
    code: "II",
    name: "Moderately Hazardous",
    bandLabel: "WHO Class II • Harmful",
    hex: "#EAB308",
    textHex: "#111615",
    bgSoftHex: "#FEFCE8",
    borderHex: "#CA8A04",
    summary:
      "Moderate acute hazard. Wear gloves, eye protection, long sleeves, mask, and boots. Avoid spray drift.",
    ppe: [
      { id: "gloves", label: "Chemical-resistant gloves", icon: "hand" },
      { id: "goggles", label: "Face shield / goggles", icon: "glasses" },
      { id: "mask", label: "Protective mist mask", icon: "wind" },
      { id: "long_sleeve", label: "Long sleeves & trousers", icon: "shirt" },
      { id: "boots", label: "Closed rubber boots", icon: "footprints" },
    ],
  },
  III: {
    code: "III",
    name: "Slightly Hazardous",
    bandLabel: "WHO Class III • Caution",
    hex: "#2563EB",
    textHex: "#FFFFFF",
    bgSoftHex: "#EFF6FF",
    borderHex: "#2563EB",
    summary:
      "Lower acute hazard, still irritates skin and eyes. Wear basic gloves, eye shield, long clothing, and boots.",
    ppe: [
      { id: "gloves", label: "Protective gloves", icon: "hand" },
      { id: "glasses", label: "Safety glasses", icon: "glasses" },
      { id: "long_sleeve", label: "Long-sleeve work clothes", icon: "shirt" },
      { id: "boots", label: "Closed work boots", icon: "footprints" },
    ],
  },
  U: {
    code: "U",
    name: "Unlikely to present acute hazard",
    bandLabel: "WHO Class U • Low Hazard",
    hex: "#16A34A",
    textHex: "#FFFFFF",
    bgSoftHex: "#F0FDF4",
    borderHex: "#16A34A",
    summary:
      "Unlikely to cause acute harm in normal use. Maintain standard hygiene: gloves, long sleeves, and wash hands after spraying.",
    ppe: [
      { id: "gloves", label: "Light utility gloves", icon: "hand" },
      { id: "long_sleeve", label: "Long-sleeve shirt", icon: "shirt" },
      { id: "wash", label: "Soap & clean wash water", icon: "droplets" },
    ],
  },
};

export interface RestrictedHhpEntry {
  name: string;
  aliases: readonly string[];
  whoClass: WhoHazardClass;
  status: "banned_widely" | "severely_restricted" | "phase_out";
  reason: string;
  saferGuidance: string;
}

export const RESTRICTED_HHP_LIST: readonly RestrictedHhpEntry[] = [
  {
    name: "Monocrotophos",
    aliases: ["monocrotophos", "azodrin", "nuvacron"],
    whoClass: "Ib",
    status: "banned_widely",
    reason: "Extremely toxic to humans, birds, and bees; banned in 60+ countries.",
    saferGuidance: "Check local extension advice for lower-toxicity IPM or targeted alternatives.",
  },
  {
    name: "Paraquat",
    aliases: ["paraquat", "gramoxone", "paraquat dichloride"],
    whoClass: "II",
    status: "banned_widely",
    reason: "Severe fatal poisoning risk with no antidote; banned in 50+ countries including EU.",
    saferGuidance: "Use mechanical weeding, cover crops, or less hazardous registered herbicides.",
  },
  {
    name: "Endosulfan",
    aliases: ["endosulfan", "thiodan"],
    whoClass: "II",
    status: "banned_widely",
    reason: "Stockholm Convention Persistent Organic Pollutant (POP); phased out globally.",
    saferGuidance: "Discontinue use immediately and consult national agricultural authorities for safe disposal.",
  },
  {
    name: "Carbofuran",
    aliases: ["carbofuran", "furadan"],
    whoClass: "Ib",
    status: "banned_widely",
    reason: "High acute oral/inhalation toxicity and severe wildlife hazard; banned in many regions.",
    saferGuidance: "Use seed treatments of lower toxicity, crop rotation, or biological pest control.",
  },
  {
    name: "Phorate",
    aliases: ["phorate", "thimet"],
    whoClass: "Ia",
    status: "banned_widely",
    reason: "WHO Class Ia extremely hazardous organophosphate; high fatal exposure risk.",
    saferGuidance: "Replace with lower-hazard registered products and monitor pest thresholds first.",
  },
  {
    name: "Methyl Parathion",
    aliases: ["methyl parathion", "parathion-methyl", "follidol"],
    whoClass: "Ia",
    status: "banned_widely",
    reason: "Rotterdam Convention listed HHP; extreme neurotoxicity to applicators.",
    saferGuidance: "Do not apply with a knapsack sprayer; consult local agricultural extension office.",
  },
  {
    name: "Chlorpyrifos",
    aliases: ["chlorpyrifos", "dursban", "lorsban"],
    whoClass: "II",
    status: "severely_restricted",
    reason: "Linked to neurodevelopmental harm and pollinator loss; banned or restricted in EU/US/many nations.",
    saferGuidance: "Verify local registration status and prefer WHO Class III/U or biological alternatives.",
  },
  {
    name: "Methamidophos",
    aliases: ["methamidophos", "monitor", "tamaron"],
    whoClass: "Ib",
    status: "banned_widely",
    reason: "Rotterdam Convention listed organophosphate; high acute toxicity.",
    saferGuidance: "Switch to approved lower-toxicity insecticides and follow IPM thresholds.",
  },
  {
    name: "Dichlorvos",
    aliases: ["dichlorvos", "ddvp", "nuvan"],
    whoClass: "Ib",
    status: "severely_restricted",
    reason: "High inhalation toxicity; severely restricted in multiple jurisdictions.",
    saferGuidance: "Avoid indoor or knapsack use without full respiratory protection; seek safer options.",
  },
] as const;

export function detectRestrictedChemical(
  inputText: string
): RestrictedHhpEntry | null {
  if (!inputText || inputText.trim().length === 0) return null;
  const normalized = inputText.toLowerCase();

  for (const entry of RESTRICTED_HHP_LIST) {
    for (const alias of entry.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "i");
      if (regex.test(normalized)) {
        return entry;
      }
    }
  }
  return null;
}

export function getWhoClassInfo(code: WhoHazardClass): WhoClassInfo {
  return WHO_HAZARD_CLASSES[code] ?? WHO_HAZARD_CLASSES.II;
}

export interface ThreePartSafetyScreening {
  whoHazard: {
    code: WhoHazardClass | null;
    label: string;
    source: string;
    lastUpdated: string;
  };
  internationalRestriction: {
    possibleMatch: boolean;
    matchedEntry: RestrictedHhpEntry | null;
    note: string;
    source: string;
    lastUpdated: string;
  };
  localRegistration: {
    countryCode: string;
    verified: boolean;
    note: string;
  };
}

/**
 * Separates chemical safety screening into 3 distinct, honest concepts:
 * 1. WHO Hazard Classification (acute toxicity reference)
 * 2. International Restriction Screening (possible match — never claims a universal global ban)
 * 3. Local Registration Status (explicitly unverified against national registry)
 */
export function screenChemicalSafety(params: {
  productName: string;
  activeIngredient: string | null;
  rawLabelText?: string;
  whoClass: WhoHazardClass | null;
  countryCode?: string;
}): ThreePartSafetyScreening {
  const { productName, activeIngredient, rawLabelText = "", whoClass, countryCode = "GLOBAL" } = params;
  const info = whoClass ? getWhoClassInfo(whoClass) : null;
  const match = detectRestrictedChemical(
    `${productName} ${activeIngredient ?? ""} ${rawLabelText}`
  );

  return {
    whoHazard: {
      code: whoClass,
      label: info ? info.bandLabel : "Not specified — verify on physical label",
      source: WHO_SAFETY_PROVENANCE.reference,
      lastUpdated: WHO_SAFETY_PROVENANCE.lastVerifiedDate,
    },
    internationalRestriction: {
      possibleMatch: match !== null,
      matchedEntry: match,
      note: match
        ? "Possible restricted-chemical match — verify with official local authority."
        : "No match found in this reference list. Always confirm legality locally.",
      source: "Rotterdam / Stockholm Convention reference summaries",
      lastUpdated: WHO_SAFETY_PROVENANCE.lastVerifiedDate,
    },
    localRegistration: {
      countryCode,
      verified: false,
      note: "Not verified against national registry — check local authority.",
    },
  };
}
