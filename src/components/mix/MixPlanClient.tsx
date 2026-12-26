"use client";

import React, { useMemo, useState } from "react";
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
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Beaker,
  Info,
  X,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import { formatCurrency } from "@/lib/currencies";
import { getWhoClassInfo, detectRestrictedChemical, type PpeRequirement } from "@/lib/safety";
import { getDictionary, getLanguageMeta } from "@/lib/i18n";
import { getLandUnit, litersToGallons, mlToFlOz } from "@/lib/units";
import { BottleCapGuide } from "@/components/mix/BottleCapGuide";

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

  const saveCurrentSessionToHistory = useCalibrationStore(
    (s) => s.saveCurrentSessionToHistory
  );
  const deleteHistoryRecord = useCalibrationStore((s) => s.deleteHistoryRecord);
  const clearHistory = useCalibrationStore((s) => s.clearHistory);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const dict = getDictionary(language);
  const langMeta = getLanguageMeta(language);
  const whoInfo = getWhoClassInfo(scan.whoClass);

  const hhpMatch = useMemo(
    () =>
      detectRestrictedChemical(
        `${scan.productName} ${scan.activeIngredient} ${scan.rawLabelText}`
      ),
    [scan.productName, scan.activeIngredient, scan.rawLabelText]
  );

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const mix = telemetry.mixPlan;
  const activeLandUnit = useMemo(() => {
    try {
      return getLandUnit(field.areaUnitId);
    } catch {
      return { label: "Hectare", shortLabel: "ha" };
    }
  }, [field.areaUnitId]);

  const isDry = scan.rateUnit === "kg/ha" || scan.rateUnit === "g/ha";
  const smallUnitLabel = isDry ? "g" : unitSystem === "imperial" ? "fl oz" : "mL";

  const formatDose = (amountInSmallMetric: number) => {
    if (isDry) return `${Math.round(amountInSmallMetric)} g`;
    if (unitSystem === "imperial") return `${mlToFlOz(amountInSmallMetric).toFixed(1)} fl oz`;
    return `${Math.round(amountInSmallMetric)} mL`;
  };

  const formatWater = (liters: number) =>
    unitSystem === "imperial"
      ? `${litersToGallons(liters).toFixed(1)} gal`
      : `${liters.toFixed(1)} L`;

  const partialDoseSmall = mix
    ? mix.chemicalPerFullTankSmallUnit * (mix.partialTankLiters / field.tankLiters)
    : 0;

  const wastePreventedSmall = mix
    ? isDry
      ? (scan.rateUnit === "kg/ha" ? mix.wastePreventedAmount * 1000 : mix.wastePreventedAmount)
      : (scan.rateUnit === "L/ha" ? mix.wastePreventedAmount * 1000 : mix.wastePreventedAmount)
    : 0;

  // Precision Shield Score (0–100 based on wear check + label verified + partial tank precision)
  const precisionScore = useMemo(() => {
    let score = 78;
    if (scan.labelVerified) score += 8;
    if (mix?.hasPartialTank) score += 6;
    if (telemetry.wear.status === "healthy") score += 8;
    else if (telemetry.wear.status === "warning") score += 4;
    else score += 6; // recalibrated worn nozzle saves huge waste
    return Math.min(99, score);
  }, [scan.labelVerified, mix?.hasPartialTank, telemetry.wear.status]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleSpeakMix = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Voice readout is not supported in this browser.");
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

    const capLine = `${mix.fullCapsPerTank} full ${Math.round(scan.capSizeMl)} mL caps per tank.`;
    const phiLine = `Wait ${scan.preHarvestIntervalDays ?? 14} days after spraying before harvest.`;
    const safetyLine = hhpMatch
      ? `Warning: ${hhpMatch.name} is restricted globally.`
      : `WHO Class ${whoInfo.code}. Wear protective gloves, mask, and boots.`;

    const utterance = new SpeechSynthesisUtterance(
      `${scan.productName}. ${baseSentence} ${capLine} ${safetyLine} ${phiLine}`
    );
    utterance.lang = langMeta.speechLang;
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      showToast("Could not play TTS voice — check device volume or voices.");
    };

    try {
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      if (voices.length === 0) {
        showToast("No TTS voices detected in this browser — share or print your mix card below.");
        setIsSpeaking(false);
        return;
      }
      setIsSpeaking(true);
    } catch {
      setIsSpeaking(false);
      showToast("Voice readout unavailable on this device.");
    }
  };

  const handleWhatsAppShare = () => {
    if (!mix) return;
    const savedStr = formatCurrency(mix.moneySaved, currencyCode, customCurrencySymbol);
    const text = [
      `🌿 *SprayGauge Calibrated Mix Card*`,
      `Product: ${scan.productName} (WHO Class ${whoInfo.code})`,
      `Plot: ${field.areaValue} ${activeLandUnit.label} (${telemetry.plotAreaHa.toFixed(2)} ha)`,
      `App Rate: ${telemetry.applicationRateLha.toFixed(0)} L/ha | Flow: ${telemetry.flowRateLpm.toFixed(2)} L/min`,
      ``,
      `✅ *${mix.fullTanks} Full Tank${mix.fullTanks === 1 ? "" : "s"}*: ${formatDose(mix.chemicalPerFullTankSmallUnit)} per ${formatWater(field.tankLiters)} tank`,
      `📏 Caps per Full Tank: ${mix.fullCapsPerTank} full ${Math.round(scan.capSizeMl)}mL caps${mix.partialCapFraction >= 0.05 ? ` + ${Math.round(mix.partialCapFraction * 100)}% cap` : ""}`,
      mix.hasPartialTank
        ? `🪣 *Final Partial Tank*: ${formatWater(mix.partialTankLiters)} water (${Math.round(mix.partialTankPercent)}%) + ${formatDose(partialDoseSmall)}`
        : `🪣 Exact full-tank fit (0 L leftover!)`,
      ``,
      `💰 Waste Prevented: ${formatDose(wastePreventedSmall)} (${savedStr} saved)`,
      `🛡️ Pre-Harvest Wait (PHI): ${scan.preHarvestIntervalDays ?? 14} days`,
      hhpMatch ? `⚠️ HHP ALERT: ${hhpMatch.name} — ${hhpMatch.reason}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSaveHistory = () => {
    saveCurrentSessionToHistory();
    showToast("Saved calibration to offline IndexedDB history.");
  };

  if (!mix) {
    return (
      <div className="glass-card p-8 text-center space-y-2">
        <h1 className="text-xl font-bold text-[#111615]">Complete Previous Steps</h1>
        <p className="text-sm text-[#111615]/65">
          Check that dosage rate, nozzle flow, walking pace, and field area are all greater than 0.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 print-mix-card">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1 print:mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] text-[11px] font-bold telemetry-num mb-2 print:hidden">
            <Beaker className="w-3.5 h-3.5" aria-hidden="true" />
            <span>STEP 5 OF 5 • ZERO-WASTE MIX CARD</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111615]">
            Final Calibrated Tank Mix
          </h1>
          <p className="text-xs sm:text-sm text-[#111615]/65 hc-muted">
            {scan.productName} • {field.areaValue} {activeLandUnit.label} (
            {telemetry.plotAreaHa.toFixed(2)} ha) •{" "}
            {telemetry.applicationRateLha.toFixed(0)} L/ha
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          className="print:hidden min-h-[44px] px-4 rounded-full bg-white/85 border border-[#111615]/12 text-xs font-bold text-[#111615] inline-flex items-center gap-2 hover:bg-white cursor-pointer self-start"
        >
          <History className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>Saved History ({history.length})</span>
        </button>
      </div>

      {/* Inline Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="status"
            aria-live="polite"
            className="print:hidden rounded-2xl bg-[#0B2E25] text-[#D5F549] px-4 py-3 text-xs font-bold flex items-center gap-2 shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP ROW — 2 Hero Cards Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Card A — Obsidian Precision Mix Hero */}
        <section
          aria-live="polite"
          className="lg:col-span-7 obsidian-card p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-white/55">
                Calibrated Knapsack Recipe
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {scan.productName}
              </h2>
              <p dir="ltr" className="text-xs text-white/65 telemetry-num mt-0.5 text-start">
                {field.areaValue} {activeLandUnit.shortLabel} ({telemetry.plotAreaHa.toFixed(2)} ha)
                {" · "}Total water {formatWater(mix.totalSprayLiters)}
              </p>
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap"
              style={{ backgroundColor: whoInfo.hex, color: whoInfo.textHex }}
            >
              WHO {whoInfo.code}
            </span>
          </div>

          {/* Giant Electric-Lime KPI Pair */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[22px] bg-white/8 border border-white/12 p-4 space-y-1">
              <div className="text-xs font-semibold text-white/65">
                Full Tanks to Mix
              </div>
              <div dir="ltr" className="telemetry-num text-4xl sm:text-[44px] font-extrabold text-[#D5F549] leading-none">
                {mix.fullTanks} Full
              </div>
              <div dir="ltr" className="text-xs text-white/75 telemetry-num">
                Each filled to {formatWater(field.tankLiters)}
              </div>
            </div>

            <div className="rounded-[22px] bg-white/8 border border-white/12 p-4 space-y-1">
              <div className="text-xs font-semibold text-white/65">
                Dose per Full Tank
              </div>
              <div dir="ltr" className="telemetry-num text-4xl sm:text-[44px] font-extrabold text-[#D5F549] leading-none">
                {formatDose(mix.chemicalPerFullTankSmallUnit)}
              </div>
              <div dir="ltr" className="text-xs text-white/75 telemetry-num">
                {mix.fullCapsPerTank} full caps
                {mix.partialCapFraction >= 0.05
                  ? ` + ${Math.round(mix.partialCapFraction * 100)}% cap`
                  : ""}
              </div>
            </div>
          </div>

          {/* Final Partial Tank — Animated Zero-Leftover Fill Bar */}
          <div className="rounded-[22px] bg-white/6 border border-white/12 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white">
                Final Partial Tank (Zero-Leftover Mix)
              </span>
              <span dir="ltr" className="telemetry-num font-extrabold text-[#B9F3CC]">
                {mix.hasPartialTank
                  ? `${formatWater(mix.partialTankLiters)} / ${formatWater(field.tankLiters)} · ${Math.round(mix.partialTankPercent)}%`
                  : "Exact Fit · 0 L Leftover"}
              </span>
            </div>

            <div className="h-5 rounded-full bg-white/12 overflow-hidden relative">
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${mix.hasPartialTank ? Math.max(4, mix.partialTankPercent) : 100}%`,
                }}
                transition={{ duration: 0.75, ease: "easeOut" }}
                className="h-full rounded-full"
                style={{
                  background: mix.hasPartialTank
                    ? "linear-gradient(90deg, #22C55E 0%, #D5F549 100%)"
                    : "linear-gradient(90deg, #16A34A 0%, #34D399 100%)",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
              <span>
                {mix.hasPartialTank
                  ? `Add exactly ${formatDose(partialDoseSmall)} of chemical to that last partial tank.`
                  : "All tank loads fill completely to 100% with zero leftover spray."}
              </span>
            </div>
          </div>
        </section>

        {/* Card B — Sunset Peach-to-Mint "Waste Prevented" Wallet Card */}
        <section className="lg:col-span-5 savings-wallet p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#111615]/65">
                Waste Prevented Wallet
              </div>
              <div dir="ltr" className="telemetry-num text-4xl sm:text-[48px] font-extrabold text-[#111615] leading-tight mt-1">
                {formatCurrency(mix.moneySaved, currencyCode, customCurrencySymbol)}
              </div>
              <div className="text-sm font-bold text-[#111615]/80">
                Estimated savings on this single plot
              </div>
            </div>

            {/* Compact Semicircular "Precision Shield" Score Gauge */}
            <div className="flex flex-col items-center shrink-0">
              <svg viewBox="0 0 100 58" className="w-24 h-14" aria-hidden="true">
                <path
                  d="M 10 50 A 40 40 0 0 1 90 50"
                  fill="none"
                  stroke="rgba(17,22,21,0.14)"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                <path
                  d="M 10 50 A 40 40 0 0 1 90 50"
                  fill="none"
                  stroke="#0B2E25"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={125.6}
                  strokeDashoffset={125.6 * (1 - precisionScore / 100)}
                />
                <text
                  x="50"
                  y="48"
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  fontFamily="monospace"
                  fill="#111615"
                >
                  {precisionScore}
                </text>
              </svg>
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#0B2E25] flex items-center gap-0.5 -mt-0.5">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Shield Score
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/65 border border-[#111615]/10 p-3.5 space-y-0.5">
              <div className="text-[11px] font-bold text-[#111615]/65">
                Chemical Waste Prevented
              </div>
              <div dir="ltr" className="telemetry-num text-xl font-extrabold text-[#0B2E25]">
                {formatDose(wastePreventedSmall)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#111615] text-white p-3.5 space-y-0.5">
              <div className="text-[11px] font-semibold text-white/70">
                Over-Application Avoided
              </div>
              <div dir="ltr" className="telemetry-num text-xl font-extrabold text-[#D5F549]">
                -{Math.round(mix.overApplicationPercentPrevented)}%
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold text-[#111615]/75 leading-relaxed">
            Calculated against worn-nozzle discharge ({telemetry.wear.percent >= 0 ? "+" : ""}
            {telemetry.wear.percent.toFixed(1)}% vs. rated) and uncalibrated partial-tank rounding waste.
          </p>
        </section>
      </div>

      {/* MIDDLE ROW — Visual Bottle-Cap Guide (Low-Literacy Hero Feature) */}
      <section className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
              Visual Bottle-Cap Measuring Guide
            </h2>
            <p className="text-xs text-[#111615]/65 hc-muted">
              Pour using your {Math.round(scan.capSizeMl)} mL cap — graduated lines mark 1/4, 1/2, and 3/4 fill levels.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#113F32]/10 text-[#113F32] text-xs font-bold">
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            Cap size: {Math.round(scan.capSizeMl)} mL
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <BottleCapGuide
            title="For Each Full Tank"
            subtitle={`Fill tank to ${formatWater(field.tankLiters)} clean water`}
            doseSmallUnit={mix.chemicalPerFullTankSmallUnit}
            unitLabel={smallUnitLabel}
            capSizeMl={scan.capSizeMl}
            accentColor="#22C55E"
          />

          {mix.hasPartialTank ? (
            <BottleCapGuide
              title="For Final Partial Tank"
              subtitle={`Fill tank to ${formatWater(mix.partialTankLiters)} (${Math.round(mix.partialTankPercent)}%) water`}
              doseSmallUnit={partialDoseSmall}
              unitLabel={smallUnitLabel}
              capSizeMl={scan.capSizeMl}
              accentColor="#F59E0B"
            />
          ) : (
            <div className="rounded-[22px] bg-[#F0FDF4] border border-[#16A34A]/25 p-5 flex flex-col justify-center items-start gap-2">
              <CheckCircle2 className="w-7 h-7 text-[#16A34A]" aria-hidden="true" />
              <div className="font-extrabold text-sm text-[#0B2E25]">
                No Partial Tank Needed!
              </div>
              <p className="text-xs text-[#111615]/70">
                Your plot matches an exact number of full {formatWater(field.tankLiters)} knapsack loads.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* WHO / FAO SAFETY & PRE-HARVEST STRIP */}
      <section
        className="rounded-[28px] border-2 p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: hhpMatch ? "#FEF2F2" : whoInfo.bgSoftHex,
          borderColor: hhpMatch ? "#DC2626" : whoInfo.borderHex,
        }}
      >
        {hhpMatch && (
          <div className="flex items-start gap-3 pb-3 border-b border-[#DC2626]/25 text-[#7F1D1D]">
            <ShieldAlert className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm space-y-0.5">
              <div className="font-extrabold">
                Global HHP Warning: {hhpMatch.name}
              </div>
              <p>{hhpMatch.reason}</p>
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="px-3 py-1 rounded-full text-xs font-extrabold"
                style={{ backgroundColor: whoInfo.hex, color: whoInfo.textHex }}
              >
                {whoInfo.bandLabel}
              </span>
              <span className="text-xs font-bold text-[#111615]">
                Mandatory PPE Checklist
              </span>
            </div>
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
          </div>

          {/* Pre-Harvest Interval Countdown Badge */}
          <div className="rounded-2xl bg-[#111615] text-white px-5 py-4 flex items-center gap-3.5 shrink-0">
            <CalendarClock className="w-7 h-7 text-[#D5F549] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/65">
                Pre-Harvest Wait (PHI)
              </div>
              <div className="telemetry-num text-2xl font-extrabold text-[#D5F549] leading-tight">
                {scan.preHarvestIntervalDays ?? 14} Days
              </div>
              <div className="text-[11px] text-white/75">
                Wait after spraying before harvest
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACTION DOCK */}
      <section className="print:hidden glass-card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={handleSpeakMix}
          className={`min-h-[54px] px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
            isSpeaking
              ? "bg-[#F97316] text-white shadow-md"
              : "bg-[#111615] text-[#D5F549] hover:bg-[#0B2E25]"
          }`}
        >
          {isSpeaking ? (
            <>
              <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span>Stop Voice Guide</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Listen to Mix Recipe</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="min-h-[54px] px-4 rounded-2xl bg-[#16A34A] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#15803D] cursor-pointer transition-colors"
        >
          <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="min-h-[54px] px-4 rounded-2xl bg-white/90 border border-[#111615]/15 text-[#111615] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-white cursor-pointer transition-colors"
        >
          <Printer className="w-4 h-4 text-[#113F32] shrink-0" aria-hidden="true" />
          <span>Print / Save PDF</span>
        </button>

        <button
          type="button"
          onClick={handleSaveHistory}
          className="min-h-[54px] px-4 rounded-2xl bg-[#D5F549] text-[#111615] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-95 cursor-pointer transition-all"
        >
          <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Save to History</span>
        </button>
      </section>

      {/* LOCAL INDEXEDDB CALIBRATION HISTORY DRAWER */}
      <AnimatePresence initial={false}>
        {historyOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="print:hidden overflow-hidden"
          >
            <div className="glass-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#111615]">
                    Offline Calibration History
                  </h2>
                  <p className="text-xs text-[#111615]/65 hc-muted">
                    Stored privately in your browser (IndexedDB / localStorage) — zero login required.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="min-h-[38px] px-3 rounded-full text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close history"
                    className="min-w-[40px] min-h-[40px] rounded-full hover:bg-[#111615]/5 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {history.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#111615]/20 p-6 text-center text-xs text-[#111615]/60">
                  No saved calibrations yet. Tap <strong>Save to History</strong> to log this plot and track nozzle wear over time.
                </div>
              ) : (
                <ul className="space-y-2">
                  {history.map((rec) => (
                    <li
                      key={rec.id}
                      className="rounded-2xl bg-white/85 border border-[#111615]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm text-[#111615]">
                          {rec.chemicalName} — {rec.label}
                        </div>
                        <div className="text-xs telemetry-num text-[#111615]/65">
                          {new Date(rec.createdAt).toLocaleDateString()} ·{" "}
                          {rec.fullTanks} full
                          {rec.partialTankLiters > 0 ? " + 1 partial" : ""} · Wear{" "}
                          {rec.nozzleWearPercent >= 0 ? "+" : ""}
                          {rec.nozzleWearPercent.toFixed(1)}% · Saved{" "}
                          {formatCurrency(rec.moneySaved, rec.currencyCode)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteHistoryRecord(rec.id)}
                        aria-label={`Delete history record ${rec.chemicalName}`}
                        className="min-w-[40px] min-h-[40px] rounded-full text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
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
