"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Volume2,
  Square,
  Share2,
  Printer,
  BookmarkPlus,
  History,
  Trash2,
  Shield,
  Glasses,
  Wind,
  Hand,
  Footprints,
  Shirt,
  Droplets,
  CalendarClock,
  ShieldAlert,
  CheckCircle2,
  Beaker,
  Download,
  ArrowRight,
  X,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import { formatCurrency } from "@/lib/currencies";
import {
  getWhoClassInfo,
  screenChemicalSafety,
  type PpeRequirement,
} from "@/lib/safety";
import { getDictionary, getLanguageMeta } from "@/lib/i18n";
import { getLandUnit, litersToGallons, mlToFlOz } from "@/lib/units";
import { ENGINE_VERSION, isSolidMassUnit } from "@/lib/agronomy";
import { BottleCapGuide } from "@/components/mix/BottleCapGuide";

const CAP_PRESETS_ML = [10, 15, 20, 25, 30, 50];

const BLOCKER_LINKS: Record<string, { label: string; href: string }> = {
  label_not_verified: { label: "Verify product label on Step 01", href: "/" },
  missing_rate: { label: "Enter valid label rate on Step 01", href: "/" },
  unsupported_rate_basis: { label: "Choose supported rate basis on Step 01", href: "/" },
  nozzle_not_measured: { label: "Run water catch test on Step 02", href: "/nozzle" },
  pace_not_measured: { label: "Measure walking pace on Step 03", href: "/pace" },
  unsupported_application_method: { label: "Select Broadcast spraying on Step 03", href: "/pace" },
  missing_field_area: { label: "Set field area on Step 04", href: "/field" },
};

const PRE_SPRAY_ITEMS = [
  { id: "wind", label: "Wind / drift check (avoid gusty spraying)" },
  { id: "rain", label: "Rain forecast checked (no rain expected soon)" },
  { id: "water", label: "Water-source buffer maintained" },
  { id: "clear", label: "People, animals, and pollinators clear of plot" },
  { id: "ppe", label: "Protective gear (PPE) worn" },
  { id: "phi", label: "Pre-harvest wait (PHI) and REI verified on physical label" },
] as const;

function PpeIcon({ name, className }: { name: PpeRequirement["icon"]; className?: string }) {
  switch (name) {
    case "shield":
      return <Shield className={className} aria-hidden="true" />;
    case "glasses":
      return <Glasses className={className} aria-hidden="true" />;
    case "wind":
      return <Wind className={className} aria-hidden="true" />;
    case "hand":
      return <Hand className={className} aria-hidden="true" />;
    case "footprints":
      return <Footprints className={className} aria-hidden="true" />;
    case "shirt":
      return <Shirt className={className} aria-hidden="true" />;
    case "droplets":
      return <Droplets className={className} aria-hidden="true" />;
  }
}

export function MixPlanClient() {
  const language = useCalibrationStore((s) => s.language);
  const currencyCode = useCalibrationStore((s) => s.currencyCode);
  const customCurrencySymbol = useCalibrationStore((s) => s.customCurrencySymbol);
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const history = useCalibrationStore((s) => s.history);
  const isSimulatedDemo = useCalibrationStore((s) => s.isSimulatedDemo);

  const updateScan = useCalibrationStore((s) => s.updateScan);
  const saveCurrentSessionToHistory = useCalibrationStore(
    (s) => s.saveCurrentSessionToHistory
  );
  const deleteHistoryRecord = useCalibrationStore((s) => s.deleteHistoryRecord);
  const clearHistory = useCalibrationStore((s) => s.clearHistory);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkedSafety, setCheckedSafety] = useState<Record<string, boolean>>({});

  const dict = getDictionary(language);
  const langMeta = getLanguageMeta(language);

  const screening = useMemo(
    () =>
      screenChemicalSafety({
        productName: scan.productName,
        activeIngredient: scan.activeIngredient,
        rawLabelText: scan.rawLabelText,
        whoClass: scan.whoClass,
        countryCode: scan.countryCode,
      }),
    [scan.productName, scan.activeIngredient, scan.rawLabelText, scan.whoClass, scan.countryCode]
  );

  const whoInfo = useMemo(
    () => getWhoClassInfo(scan.whoClass ?? "II"),
    [scan.whoClass]
  );
  const hhpMatch = screening.internationalRestriction.matchedEntry;

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const mix = telemetry.mixPlan;
  const blockers = telemetry.mixResult.status === "blocked" ? telemetry.mixResult.blockers : [];

  const activeLandUnit = useMemo(() => {
    try {
      return getLandUnit(field.areaUnitId);
    } catch {
      return { label: "Hectare", shortLabel: "ha" };
    }
  }, [field.areaUnitId]);

  const isDry = isSolidMassUnit(scan.rateUnit);
  const smallUnitLabel = isDry ? "g" : unitSystem === "imperial" ? "fl oz" : "mL";

  const formatDose = (amountInSmallMetric: number) => {
    if (isDry) return `${amountInSmallMetric.toFixed(1)} g`;
    if (unitSystem === "imperial") return `${mlToFlOz(amountInSmallMetric).toFixed(1)} fl oz`;
    return `${amountInSmallMetric.toFixed(1)} mL`;
  };

  const formatWater = (liters: number) =>
    unitSystem === "imperial"
      ? `${litersToGallons(liters).toFixed(1)} gal`
      : `${liters.toFixed(1)} L`;

  const wastePreventedSmall = mix
    ? isDry
      ? scan.rateUnit === "kg/ha" ? mix.wastePreventedAmount * 1000 : mix.wastePreventedAmount
      : scan.rateUnit === "L/ha" ? mix.wastePreventedAmount * 1000 : mix.wastePreventedAmount
    : 0;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleSpeakMix = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast(dict.voice.noVoicesNotice);
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!mix) return;

    const doseText = formatDose(mix.chemicalPerFullTankSmallUnit);
    const partialPct = Math.round(mix.partialTankPercent);
    const baseSentence = dict.voice.mixSummaryTemplate
      .replace("{fullTanks}", String(mix.fullTanks))
      .replace("{dose}", doseText)
      .replace("{partialPct}", String(partialPct));

    const utterance = new SpeechSynthesisUtterance(
      `${scan.productName}. ${baseSentence}`
    );
    utterance.lang = langMeta.speechLang;
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      showToast(dict.voice.noVoicesNotice);
    };

    try {
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      window.speechSynthesis.cancel();
      if (voices.length === 0) {
        showToast(dict.voice.noVoicesNotice);
        setIsSpeaking(false);
        return;
      }
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    } catch {
      setIsSpeaking(false);
      showToast(dict.voice.noVoicesNotice);
    }
  };

  const handleWhatsAppShare = () => {
    if (!mix) return;
    const savedStr = formatCurrency(mix.moneySaved, currencyCode, customCurrencySymbol);
    const text = [
      `SprayGauge Mix Plan (Engine v${ENGINE_VERSION})${isSimulatedDemo ? " [SIMULATED DEMO]" : ""}`,
      `Product: ${scan.productName}`,
      `Plot: ${field.areaValue} ${activeLandUnit.label} (${telemetry.plotAreaHa.toFixed(2)} ha)`,
      `${mix.fullTanks} Full Tanks: ${formatDose(mix.chemicalPerFullTankSmallUnit)} per ${formatWater(field.tankLiters)} tank`,
      mix.hasPartialTank
        ? `Last Partial Tank: ${formatWater(mix.partialTankLiters)} water (${Math.round(mix.partialTankPercent)}%) + ${formatDose(mix.chemicalForPartialTankSmallUnit)}`
        : `Exact full-tank fit (0 L leftover)`,
      `Measured Nozzle Excess Avoided: ${formatDose(wastePreventedSmall)}${scan.pricePerLiterOrKg > 0 ? ` (~${savedStr} est.)` : ""}`,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleExportJson = () => {
    if (!mix) return;
    const payload = {
      engineVersion: ENGINE_VERSION,
      exportedAt: new Date().toISOString(),
      isSimulatedDemo,
      scan: {
        productName: scan.productName,
        activeIngredient: scan.activeIngredient,
        rateBasis: scan.rateBasis,
        rateValue: scan.labelRatePerHa,
        rateUnit: scan.rateUnit,
        whoClass: scan.whoClass,
        countryCode: scan.countryCode,
        phiDays: scan.preHarvestIntervalDays,
      },
      plan: mix,
      safetyScreening: screening,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spraygauge-mix-v${ENGINE_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported calibration JSON.");
  };

  // BLOCKED STATE: crisp, helpful Calibration Locked card with 1-click jump links
  if (!mix) {
    return (
      <div className="glass-card p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3 text-[#991B1B]">
          <ShieldAlert className="w-7 h-7 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-extrabold text-[#111615]">Calibration locked</h1>
            <p className="text-sm text-[#111615]/75 mt-1">
              Engine v{ENGINE_VERSION} blocked mix calculations until these required checks are complete:
            </p>
          </div>
        </div>
        <div className="space-y-2">
          {blockers.map((code) => {
            const info = BLOCKER_LINKS[code] ?? { label: code.replaceAll("_", " "), href: "/" };
            return (
              <Link
                key={code}
                href={info.href}
                className="min-h-[48px] px-4 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/35 text-[#7F1D1D] text-sm font-bold flex items-center justify-between gap-3 hover:bg-[#FEE2E2]"
              >
                <span>{info.label}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 print-mix-card">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] text-[11px] font-bold telemetry-num mb-2 print:hidden">
          <Beaker className="w-3.5 h-3.5" aria-hidden="true" />
          <span>STEP 05 · ENGINE v{ENGINE_VERSION}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111615]">
          {dict.pages.mixTitle}
        </h1>
        <p dir="ltr" className="text-xs sm:text-sm text-[#111615]/70 text-start">
          {scan.productName} · {field.areaValue} {activeLandUnit.shortLabel} (
          {telemetry.plotAreaHa.toFixed(2)} ha) ·{" "}
          {telemetry.applicationRateLha !== null ? `${telemetry.applicationRateLha.toFixed(0)} L/ha` : "—"}
        </p>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="status"
            aria-live="polite"
            className="print:hidden rounded-2xl bg-[#0B2E25] text-[#D5F549] px-4 py-3 text-xs font-bold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* #1 VISUAL HERO: EXACT MIXING INSTRUCTIONS */}
      <section aria-live="polite" className="obsidian-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-white">Exact mixing instructions</h2>
          <span
            className="px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap"
            style={{ backgroundColor: whoInfo.hex, color: whoInfo.textHex }}
          >
            WHO {whoInfo.code}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-1">
            <div className="text-xs font-semibold text-white/70">1. Water per full tank</div>
            <div dir="ltr" className="telemetry-num text-3xl sm:text-4xl font-extrabold text-white">
              {formatWater(field.tankLiters)}
            </div>
            <div className="text-xs text-white/75 telemetry-num">
              Repeat for {mix.fullTanks} full tank{mix.fullTanks === 1 ? "" : "s"}
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-1">
            <div className="text-xs font-semibold text-white/70">2. Product per full tank</div>
            <div dir="ltr" className="telemetry-num text-3xl sm:text-4xl font-extrabold text-[#D5F549]">
              {formatDose(mix.chemicalPerFullTankSmallUnit)}
            </div>
            <div className="text-xs text-white/75 telemetry-num">
              {isDry
                ? "Weigh on scale / manufacturer scoop"
                : `${mix.fullCapsPerTank} full caps${
                    mix.remainderMlPerTank > 0
                      ? ` + ${mix.remainderMlPerTank.toFixed(1)} mL (${mix.remainderPercentPerTank.toFixed(1)}%)`
                      : ""
                  }`}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">3. Final partial tank</span>
            <span dir="ltr" className="telemetry-num font-extrabold text-[#B9F3CC]">
              {mix.hasPartialTank
                ? `${formatWater(mix.partialTankLiters)} water (${Math.round(mix.partialTankPercent)}%) + ${formatDose(mix.chemicalForPartialTankSmallUnit)}`
                : "Exact fit · 0 L leftover"}
            </span>
          </div>
          <div className="h-4 rounded-full bg-white/12 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{
                width: `${mix.hasPartialTank ? Math.max(4, mix.partialTankPercent) : 100}%`,
              }}
              transition={{ duration: 0.45 }}
              className="h-full rounded-full bg-[#D5F549]"
            />
          </div>
        </div>
      </section>

      {/* 4. APPROPRIATE MEASURING TOOL (Measuring Cap selector moved here from Page 4!) */}
      <section className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#111615]">
            4. {isDry ? "Weight measurement guide" : "Measuring cap guide (optional visual aid)"}
          </h2>
          {!isDry && (
            <div className="flex flex-wrap items-center gap-1.5">
              {CAP_PRESETS_ML.map((ml) => {
                const active = Math.abs(scan.capSizeMl - ml) < 0.5;
                return (
                  <button
                    key={ml}
                    type="button"
                    onClick={() => updateScan({ capSizeMl: ml })}
                    className={`min-h-[48px] px-3 rounded-xl border text-xs font-bold telemetry-num cursor-pointer ${
                      active
                        ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                        : "bg-white text-[#111615] border-[#111615]/14"
                    }`}
                  >
                    {ml} mL
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <BottleCapGuide
            title={dict.mix.dosePerFullTankLabel}
            subtitle={formatWater(field.tankLiters)}
            doseSmallUnit={mix.chemicalPerFullTankSmallUnit}
            unitLabel={smallUnitLabel}
            capSizeMl={scan.capSizeMl}
            solidMassNotice={dict.mix.solidMassNotice}
          />
          {mix.hasPartialTank ? (
            <BottleCapGuide
              title={dict.mix.partialTankLabel}
              subtitle={`${formatWater(mix.partialTankLiters)} (${Math.round(mix.partialTankPercent)}%)`}
              doseSmallUnit={mix.chemicalForPartialTankSmallUnit}
              unitLabel={smallUnitLabel}
              capSizeMl={scan.capSizeMl}
              solidMassNotice={dict.mix.solidMassNotice}
              accentColor="#F59E0B"
            />
          ) : (
            <div className="rounded-2xl bg-[#F0FDF4] border border-[#16A34A]/25 p-5 flex items-center gap-3 text-sm font-bold text-[#0B2E25]">
              <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>No partial tank needed (0 L leftover).</span>
            </div>
          )}
        </div>
      </section>

      {/* SECONDARY, QUALIFIED CARD: ESTIMATED NOZZLE-WEAR SAVINGS */}
      <section className="savings-wallet p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#111615]/75">
              {dict.mix.wasteCardTitle} (secondary estimate)
            </div>
            <div dir="ltr" className="telemetry-num text-2xl sm:text-3xl font-extrabold text-[#111615]">
              {formatDose(wastePreventedSmall)}
              {scan.pricePerLiterOrKg > 0 &&
                ` · ${formatCurrency(mix.moneySaved, currencyCode, customCurrencySymbol)}`}
            </div>
          </div>
          <span className="telemetry-num text-xs font-bold px-3 py-1.5 rounded-full bg-[#111615] text-[#D5F549]">
            +{mix.overApplicationPercentPrevented.toFixed(1)}% nozzle over-flow
          </span>
        </div>
        <p className="text-xs font-semibold text-[#111615]/80">
          {dict.mix.savingsEstimateNote}
        </p>
        {mix.hasPartialTank && mix.illustrativeFullLastTankDiff > 0 && (
          <p className="text-[11px] font-medium text-[#111615]/80 bg-white/60 rounded-xl px-3 py-2 border border-[#111615]/10">
            Illustrative scenario (not added to savings): filling the last partial tank to 100% would use an extra{" "}
            <span dir="ltr" className="telemetry-num font-bold">
              {formatDose(
                isDry
                  ? scan.rateUnit === "kg/ha" ? mix.illustrativeFullLastTankDiff * 1000 : mix.illustrativeFullLastTankDiff
                  : scan.rateUnit === "L/ha" ? mix.illustrativeFullLastTankDiff * 1000 : mix.illustrativeFullLastTankDiff
              )}
            </span>
            .
          </p>
        )}
      </section>

      {/* PRE-SPRAY ENVIRONMENTAL & SAFETY CHECKLIST */}
      <section className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#111615]">
            Pre-spray environmental &amp; safety checklist
          </h2>
          <div className="rounded-xl bg-[#111615] text-white px-3.5 py-2 flex items-center gap-2 text-xs">
            <CalendarClock className="w-4 h-4 text-[#D5F549]" aria-hidden="true" />
            <span dir="ltr" className="telemetry-num font-bold">
              PHI: {scan.preHarvestIntervalDays ?? "Not specified"} days
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {PRE_SPRAY_ITEMS.map((item) => (
            <label
              key={item.id}
              className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#F4F6F1] border border-[#111615]/10 flex items-center gap-3 text-xs font-semibold text-[#111615] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(checkedSafety[item.id])}
                onChange={(e) =>
                  setCheckedSafety((prev) => ({ ...prev, [item.id]: e.target.checked }))
                }
                className="w-5 h-5 accent-[#0B2E25] shrink-0"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        {hhpMatch && (
          <div className="rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] p-3 text-xs font-bold text-[#7F1D1D]">
            {screening.internationalRestriction.note} ({hhpMatch.name})
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {whoInfo.ppe.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#111615]/12 text-xs font-semibold text-[#111615]"
            >
              <PpeIcon name={item.icon} className="w-4 h-4 text-[#113F32]" />
              <span>{item.label}</span>
            </span>
          ))}
        </div>

        <details className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 text-xs text-[#111615]">
          <summary className="min-h-[48px] flex items-center font-bold cursor-pointer select-none">
            Safety screening provenance (3-part)
          </summary>
          <div className="pb-3 space-y-1 text-[11px] font-medium text-[#111615]/80">
            <p><strong>1. WHO Hazard:</strong> {screening.whoHazard.label} ({screening.whoHazard.lastUpdated})</p>
            <p><strong>2. International Restriction Screening:</strong> {screening.internationalRestriction.note}</p>
            <p><strong>3. Local Registration ({screening.localRegistration.countryCode}):</strong> {screening.localRegistration.note}</p>
          </div>
        </details>
      </section>

      {/* TIDY SECONDARY ACTION BAR */}
      <section className="print:hidden glass-card p-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSpeakMix}
          className={`min-h-[48px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
            isSpeaking ? "bg-[#F97316] text-white" : "bg-[#111615] text-[#D5F549]"
          }`}
        >
          {isSpeaking ? <Square className="w-4 h-4 fill-current" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
          <span>{isSpeaking ? dict.mix.stopListenButton : dict.mix.listenButton}</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615] inline-flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>{dict.mix.printButton}</span>
        </button>

        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="min-h-[48px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>{dict.mix.whatsappButton}</span>
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615] inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>Export JSON</span>
        </button>

        <button
          type="button"
          onClick={() => {
            saveCurrentSessionToHistory();
            showToast("Saved calibration to offline history.");
          }}
          className="min-h-[48px] px-4 rounded-xl bg-[#D5F549] text-[#111615] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
          <span>{dict.mix.saveHistoryButton}</span>
        </button>

        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615] inline-flex items-center gap-2 cursor-pointer"
        >
          <History className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>{dict.mix.savedHistoryButton} ({history.length})</span>
        </button>
      </section>

      <AnimatePresence initial={false}>
        {historyOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="print:hidden overflow-hidden"
          >
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#111615]">{dict.mix.savedHistoryButton}</h2>
                <div className="flex items-center gap-2">
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="min-h-[48px] px-3 rounded-xl text-xs font-bold text-[#DC2626] cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close history"
                    className="min-w-[48px] min-h-[48px] rounded-full hover:bg-[#111615]/5 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-[#111615]/70">No saved runs yet.</p>
              ) : (
                <ul className="space-y-2">
                  {history.map((rec) => (
                    <li
                      key={rec.id}
                      className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <div className="font-bold text-[#111615]">
                          {rec.chemicalName} {rec.isSimulatedDemo ? "(Simulated Demo)" : ""}
                        </div>
                        <div dir="ltr" className="telemetry-num text-[#111615]/70">
                          {new Date(rec.createdAt).toLocaleDateString()} · {rec.fullTanks} full ·{" "}
                          {rec.nozzleWearPercent >= 0 ? "+" : ""}
                          {rec.nozzleWearPercent.toFixed(1)}%
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteHistoryRecord(rec.id)}
                        aria-label={`Delete history record ${rec.chemicalName}`}
                        className="min-w-[48px] min-h-[48px] rounded-full text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
