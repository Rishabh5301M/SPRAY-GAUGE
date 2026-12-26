import { detectRestrictedChemical, RESTRICTED_HHP_LIST, type WhoHazardClass } from "@/lib/safety";
import { flOzToMl, HECTARES_PER_ACRE } from "@/lib/units";
import type { LabelRateUnit } from "@/lib/agronomy";

export interface OcrParsedLabel {
  productName: string;
  activeIngredient: string;
  formulation: string;
  labelRatePerHa: number;
  unit: "mL" | "g" | "fl oz";
  rateUnit: LabelRateUnit;
  targetCrop: string;
  whoClass: WhoHazardClass;
  preHarvestIntervalDays: number;
  confidence: number;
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
 * Enhances a base64 image on an HTML canvas (grayscale + contrast boost + sharpen-like curve)
 * so blurry or low-light bottle labels read better in OCR and Vision API.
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
 * Pure deterministic regex parser for raw OCR text from a pesticide label.
 */
export function parseOcrLabelText(rawText: string, ocrConfidence = 58): OcrParsedLabel {
  const clean = rawText.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  const warnings: string[] = [];

  // 1. Dosage rate extraction
  let labelRatePerHa = 1000;
  let unit: "mL" | "g" | "fl oz" = "mL";
  let rateUnit: LabelRateUnit = "mL/ha";
  let foundRate = false;

  const mlHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:ml|mL)\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const lHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:l|lt|ltr|liter|litre)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const gHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gm|gram)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const kgHaMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)s?\s*(?:\/|per)\s*(?:ha|hectare)/i);
  const flOzAcMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:fl\.?\s*oz|oz)\s*(?:\/|per)\s*(?:ac|acre)/i);

  if (mlHaMatch) {
    labelRatePerHa = parseFloat(mlHaMatch[1].replace(",", "."));
    unit = "mL";
    rateUnit = "mL/ha";
    foundRate = true;
  } else if (lHaMatch) {
    const liters = parseFloat(lHaMatch[1].replace(",", "."));
    labelRatePerHa = liters * 1000;
    unit = "mL";
    rateUnit = "mL/ha";
    foundRate = true;
  } else if (gHaMatch) {
    labelRatePerHa = parseFloat(gHaMatch[1].replace(",", "."));
    unit = "g";
    rateUnit = "g/ha";
    foundRate = true;
  } else if (kgHaMatch) {
    const kg = parseFloat(kgHaMatch[1].replace(",", "."));
    labelRatePerHa = kg * 1000;
    unit = "g";
    rateUnit = "g/ha";
    foundRate = true;
  } else if (flOzAcMatch) {
    const flOzPerAc = parseFloat(flOzAcMatch[1].replace(",", "."));
    labelRatePerHa = Math.round(flOzToMl(flOzPerAc) / HECTARES_PER_ACRE);
    unit = "fl oz";
    rateUnit = "mL/ha";
    foundRate = true;
  } else {
    warnings.push("Could not detect dosage rate automatically — please verify and enter manually.");
  }

  // 2. Formulation code
  const formMatch = clean.match(/\b(SC|EC|WP|SL|WDG|WG|SG|CS|EW|GR)\b/);
  const formulation = formMatch ? formMatch[1].toUpperCase() : "SC";

  // 3. Active ingredient keyword detection
  let activeIngredient = "Check bottle label";
  for (const kw of KNOWN_ACTIVE_KEYWORDS) {
    if (lower.includes(kw)) {
      activeIngredient = kw
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      break;
    }
  }
  if (activeIngredient === "Check bottle label") {
    warnings.push("Active ingredient not matched — confirm directly against the bottle.");
  }

  // 4. Product name heuristic (first meaningful short line)
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 42);
  const productName = lines[0] || (activeIngredient !== "Check bottle label" ? `${activeIngredient} ${formulation}` : "Scanned Chemical Label");

  // 5. Crop keyword detection
  let targetCrop = "General Crop";
  for (const crop of KNOWN_CROPS) {
    if (lower.includes(crop)) {
      targetCrop = crop.charAt(0).toUpperCase() + crop.slice(1);
      break;
    }
  }

  // 6. WHO hazard class hint
  let whoClass: WhoHazardClass = "II";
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

  // 7. Pre-harvest interval (PHI)
  let preHarvestIntervalDays = 14;
  const phiMatch = clean.match(/(?:phi|pre[-\s]?harvest(?:\s*interval)?)\D{0,12}(\d{1,3})\s*(?:day|d\b)/i);
  if (phiMatch) {
    preHarvestIntervalDays = Math.min(365, parseInt(phiMatch[1], 10));
  }

  // 8. Check HHP watchlist
  const hhpMatch = detectRestrictedChemical(`${productName} ${activeIngredient} ${clean}`);
  if (hhpMatch) {
    warnings.unshift(
      `GLOBAL HHP ALERT: ${hhpMatch.name} (${hhpMatch.status.replace("_", " ")}) — ${hhpMatch.reason}`
    );
  }

  const adjustedConfidence = Math.round(
    Math.max(20, Math.min(92, (foundRate ? ocrConfidence + 10 : ocrConfidence - 12)))
  );

  return {
    productName,
    activeIngredient,
    formulation,
    labelRatePerHa: Math.max(0.01, labelRatePerHa),
    unit,
    rateUnit,
    targetCrop,
    whoClass: hhpMatch ? hhpMatch.whoClass : whoClass,
    preHarvestIntervalDays,
    confidence: adjustedConfidence,
    warnings,
    rawText: clean.slice(0, 600),
  };
}

/**
 * Runs client-side Tesseract.js OCR dynamically (keeps initial bundle lean).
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

  const text = result.data.text || "";
  const confidence = typeof result.data.confidence === "number" ? result.data.confidence : 55;
  return parseOcrLabelText(text, confidence);
}
