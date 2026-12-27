import {
  detectRestrictedChemical,
  RESTRICTED_HHP_LIST,
  type WhoHazardClass,
} from "@/lib/safety";
import { flOzToMl, HECTARES_PER_ACRE } from "@/lib/units";
import type { LabelRateUnit } from "@/lib/agronomy";
import type { LabelFieldStatuses } from "@/lib/label-validation";

export interface OcrParsedLabel {
  productName: string | null;
  activeIngredient: string | null;
  formulation: string | null;
  labelRatePerHa: number | null;
  unit: "mL" | "g" | "fl oz" | null;
  rateUnit: LabelRateUnit | null;
  targetCrop: string | null;
  whoClass: WhoHazardClass | null;
  preHarvestIntervalDays: number | null;
  fieldStatuses: LabelFieldStatuses;
  warnings: string[];
  rawText: string;
}

const KNOWN_ACTIVE_KEYWORDS = [
  "atrazine",
  "glyphosate",
  "tricyclazole",
  "azadirachtin",
  "mancozeb",
  "imidacloprid",
  "cypermethrin",
  "lambda-cyhalothrin",
  "copper oxychloride",
  "carbendazim",
  "deltamethrin",
  "abamectin",
  "spinosad",
  "neem",
  "2,4-d",
  ...RESTRICTED_HHP_LIST.map((e) => e.name.toLowerCase()),
  ...RESTRICTED_HHP_LIST.flatMap((e) => [...e.aliases]),
];

const KNOWN_CROPS = [
  "maize",
  "corn",
  "rice",
  "paddy",
  "wheat",
  "coffee",
  "tomato",
  "potato",
  "onion",
  "cotton",
  "soybean",
  "cassava",
  "vegetables",
  "banana",
  "tea",
];

/**
 * Enhances a base64 image on an HTML canvas so blurry or low-light bottle labels
 * read more clearly in OCR and Vision API.
 */
export async function enhanceLabelImage(
  dataUrl: string,
  highContrastBoost: boolean
): Promise<string> {
  if (!highContrastBoost || typeof window === "undefined") {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.filter = "contrast(1.45) brightness(1.06) saturate(0.2)";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Honest deterministic regex parser for raw OCR text from a pesticide label.
 * NEVER fabricates defaults: any field that is missing or unreadable returns `null`.
 */
export function parseOcrLabelText(rawText: string): OcrParsedLabel {
  const clean = rawText.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  const warnings: string[] = [];

  // 1. Dosage rate extraction (null if not found)
  let labelRatePerHa: number | null = null;
  let unit: "mL" | "g" | "fl oz" | null = null;
  let rateUnit: LabelRateUnit | null = null;

  const mlHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:ml|mL)\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const lHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:l|lt|ltr|liter|litre)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const gHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gm|gram)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const kgHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const flOzAcMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:fl\.?\s*oz|oz)\s*(?:\/|per)\s*(?:ac|acre)/i);

  if (mlHaMatch) {
    const val = parseFloat(mlHaMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      labelRatePerHa = val;
      unit = "mL";
      rateUnit = "mL/ha";
    }
  } else if (lHaMatch) {
    const liters = parseFloat(lHaMatch[1].replace(",", "."));
    if (Number.isFinite(liters) && liters > 0) {
      labelRatePerHa = liters * 1000;
      unit = "mL";
      rateUnit = "mL/ha";
    }
  } else if (gHaMatch) {
    const val = parseFloat(gHaMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      labelRatePerHa = val;
      unit = "g";
      rateUnit = "g/ha";
    }
  } else if (kgHaMatch) {
    const kg = parseFloat(kgHaMatch[1].replace(",", "."));
    if (Number.isFinite(kg) && kg > 0) {
      labelRatePerHa = kg * 1000;
      unit = "g";
      rateUnit = "g/ha";
    }
  } else if (flOzAcMatch) {
    const flOzPerAc = parseFloat(flOzAcMatch[1].replace(",", "."));
    if (Number.isFinite(flOzPerAc) && flOzPerAc > 0) {
      labelRatePerHa = Math.round(flOzToMl(flOzPerAc) / HECTARES_PER_ACRE);
      unit = "fl oz";
      rateUnit = "mL/ha";
    }
  }

  if (labelRatePerHa === null) {
    warnings.push("Dosage rate unreadable — enter directly from physical bottle label.");
  }

  // 2. Formulation code (null if not found)
  const formMatch = clean.match(/\b(SC|EC|WP|SL|WDG|WG|SG|CS|EW|GR)\b/);
  const formulation = formMatch ? formMatch[1].toUpperCase() : null;

  // 3. Active ingredient keyword detection (null if not matched)
  let activeIngredient: string | null = null;
  for (const kw of KNOWN_ACTIVE_KEYWORDS) {
    if (lower.includes(kw)) {
      activeIngredient = kw
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      break;
    }
  }
  if (activeIngredient === null) {
    warnings.push("Active ingredient unreadable — enter directly from physical bottle label.");
  }

  // 4. Product name heuristic (null if no readable text line)
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 48 && /[a-zA-Z]{2,}/.test(l));
  const productName = lines.length > 0 ? lines[0] : null;

  // 5. Crop keyword detection (null if not found)
  let targetCrop: string | null = null;
  for (const crop of KNOWN_CROPS) {
    if (lower.includes(crop)) {
      targetCrop = crop.charAt(0).toUpperCase() + crop.slice(1);
      break;
    }
  }

  // 6. WHO hazard class hint (null if not stated — NEVER default to II)
  let whoClass: WhoHazardClass | null = null;
  if (/\b(class\s*ia|extremely\s*hazardous|very\s*toxic)\b/i.test(clean)) {
    whoClass = "Ia";
  } else if (/\b(class\s*ib|highly\s*hazardous|toxic)\b/i.test(clean)) {
    whoClass = "Ib";
  } else if (/\b(class\s*iii|slightly\s*hazardous|caution)\b/i.test(clean)) {
    whoClass = "III";
  } else if (/\b(class\s*u|unlikely|green\s*band|low\s*hazard)\b/i.test(clean)) {
    whoClass = "U";
  } else if (/\b(class\s*ii|moderately\s*hazardous|harmful)\b/i.test(clean)) {
    whoClass = "II";
  }

  // 7. Pre-harvest interval (PHI) (null if not stated — NEVER default to 14)
  let preHarvestIntervalDays: number | null = null;
  const phiMatch = clean.match(
    /(?:phi|pre[-\s]?harvest(?:\s*interval)?)\D{0,12}(\d{1,3})\s*(?:day|d\b)/i
  );
  if (phiMatch) {
    const parsedPhi = parseInt(phiMatch[1], 10);
    if (Number.isFinite(parsedPhi) && parsedPhi >= 0 && parsedPhi <= 365) {
      preHarvestIntervalDays = parsedPhi;
    }
  }

  // 8. Check global HHP watchlist
  const hhpMatch = detectRestrictedChemical(
    `${productName ?? ""} ${activeIngredient ?? ""} ${clean}`
  );
  if (hhpMatch) {
    whoClass = whoClass ?? hhpMatch.whoClass;
    warnings.unshift(
      `GLOBAL HHP ALERT: ${hhpMatch.name} (${hhpMatch.status.replace("_", " ")}) — ${hhpMatch.reason}`
    );
  }

  if (whoClass === null) {
    warnings.push("WHO hazard class unreadable — check the colored band on the bottle.");
  }
  if (preHarvestIntervalDays === null) {
    warnings.push("Pre-harvest wait (PHI) unreadable — enter days from physical bottle.");
  }

  const fieldStatuses: LabelFieldStatuses = {
    labelRatePerHa: labelRatePerHa !== null ? "detected" : "unreadable",
    activeIngredient: activeIngredient !== null ? "detected" : "unreadable",
    whoClass: whoClass !== null ? "detected" : "unreadable",
    preHarvestIntervalDays: preHarvestIntervalDays !== null ? "detected" : "unreadable",
  };

  return {
    productName,
    activeIngredient,
    formulation,
    labelRatePerHa,
    unit,
    rateUnit,
    targetCrop,
    whoClass,
    preHarvestIntervalDays,
    fieldStatuses,
    warnings,
    rawText: clean.slice(0, 600),
  };
}

/**
 * Runs client-side Tesseract.js OCR dynamically (lazy-loads language data on demand).
 */
export async function runClientOcr(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<OcrParsedLabel> {
  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(imageDataUrl, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });

  return parseOcrLabelText(result.data.text || "");
}
