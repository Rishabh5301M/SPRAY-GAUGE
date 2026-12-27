"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, AlertTriangle, ShieldAlert, CheckCircle2 } from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import { getDictionary } from "@/lib/i18n";
import { detectRestrictedChemical, getWhoClassInfo } from "@/lib/safety";
import { formatCurrency } from "@/lib/currencies";
import { CHEMICAL_PRESETS } from "@/lib/presets";

interface StepPlaceholderShellProps {
  stepNumber: number;
  titleKey: "scanTitle" | "nozzleTitle" | "paceTitle" | "fieldTitle" | "mixTitle";
  subtitleKey:
    | "scanSubtitle"
    | "nozzleSubtitle"
    | "paceSubtitle"
    | "fieldSubtitle"
    | "mixSubtitle";
  nextHref?: string;
  nextLabel?: string;
  showPresetPreview?: boolean;
}

export function StepPlaceholderShell({
  stepNumber,
  titleKey,
  subtitleKey,
  nextHref,
  nextLabel,
  showPresetPreview = false,
}: StepPlaceholderShellProps) {
  const language = useCalibrationStore((s) => s.language);
  const currencyCode = useCalibrationStore((s) => s.currencyCode);
  const customCurrencySymbol = useCalibrationStore((s) => s.customCurrencySymbol);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const applyPreset = useCalibrationStore((s) => s.applyPreset);

  const dict = getDictionary(language);
  const who = getWhoClassInfo(scan.whoClass ?? "II");
  const hhpWarning = useMemo(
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

  return (
    <div className="space-y-6">
      {/* HHP Warning Banner Preview */}
      {hhpWarning && (
        <div
          role="alert"
          className="rounded-[24px] border-2 border-[#DC2626] bg-[#FEF2F2] px-5 py-4 flex items-start gap-3.5 text-[#7F1D1D]"
        >
          <ShieldAlert className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <div className="font-bold">
              {dict.safety.restrictedBannerTitle}: {hhpWarning.name}
            </div>
            <p>{hhpWarning.reason}</p>
            <p className="font-medium">{hhpWarning.saferGuidance}</p>
          </div>
        </div>
      )}

      {/* Hero Instrument Card */}
      <section className="forest-instrument p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 text-[#D5F549] text-xs font-bold telemetry-num">
            STEP {stepNumber} OF 5
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            {dict.pages[titleKey]}
          </h1>
          <p className="text-white/80 text-base leading-relaxed">
            {dict.pages[subtitleKey]}
          </p>
        </div>

        {nextHref && nextLabel && (
          <Link
            href={nextHref}
            className="min-h-[48px] px-6 rounded-full bg-[#D5F549] text-[#111615] font-bold text-sm inline-flex items-center justify-center gap-2 hover:brightness-95 transition-all shrink-0"
          >
            <span>{nextLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
      </section>

      {/* Live Telemetry Verification Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 space-y-1.5">
          <div className="text-xs font-semibold text-[#111615]/60 hc-muted">
            Nozzle Flow & Wear
          </div>
          <div className="telemetry-num text-2xl font-bold text-[#111615]">
            {telemetry.flowRateLpm !== null ? `${telemetry.flowRateLpm.toFixed(2)} L/min` : "Not measured"}
          </div>
          <div
            className={`inline-flex items-center gap-1 text-xs font-bold ${
              telemetry.wear.status === "replace"
                ? "text-[#DC2626]"
                : telemetry.wear.status === "warning"
                  ? "text-[#B45309]"
                  : "text-[#16A34A]"
            }`}
          >
            {telemetry.wear.status === "healthy" ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="telemetry-num">
              {telemetry.wear.percent >= 0 ? "+" : ""}
              {telemetry.wear.percent.toFixed(1)}% ({telemetry.wear.status})
            </span>
          </div>
        </div>

        <div className="glass-card p-5 space-y-1.5">
          <div className="text-xs font-semibold text-[#111615]/60 hc-muted">
            Application Rate
          </div>
          <div className="telemetry-num text-2xl font-bold text-[#111615]">
            {telemetry.applicationRateLha !== null ? `${telemetry.applicationRateLha.toFixed(0)} L/ha` : "Not measured"}
          </div>
          <div className="text-xs text-[#111615]/65 hc-muted telemetry-num">
            {telemetry.speedMpm !== null ? `${telemetry.speedMpm.toFixed(0)} m/min` : "—"} • {telemetry.stepsPerMin.toFixed(0)} spm
          </div>
        </div>

        <div className="glass-card p-5 space-y-1.5">
          <div className="text-xs font-semibold text-[#111615]/60 hc-muted">
            WHO Hazard Band
          </div>
          <div className="flex items-center gap-2">
            <span
              className="px-2.5 py-1 rounded-full text-xs font-bold"
              style={{ backgroundColor: who.hex, color: who.textHex }}
            >
              Class {who.code}
            </span>
            <span className="text-sm font-semibold text-[#111615] truncate">
              {scan.productName}
            </span>
          </div>
          <div className="text-xs text-[#111615]/65 hc-muted truncate">
            {who.name}
          </div>
        </div>

        <div className="savings-wallet p-5 space-y-1.5">
          <div className="text-xs font-bold text-[#111615]/75">
            Estimated Savings
          </div>
          <div className="telemetry-num text-2xl font-extrabold text-[#111615]">
            {telemetry.mixPlan
              ? formatCurrency(
                  telemetry.mixPlan.moneySaved,
                  currencyCode,
                  customCurrencySymbol
                )
              : "—"}
          </div>
          <div className="text-xs font-semibold text-[#111615]/75 telemetry-num">
            {telemetry.mixPlan
              ? `${telemetry.mixPlan.fullTanks} full + ${Math.round(
                  telemetry.mixPlan.partialTankPercent
                )}% partial`
              : "—"}
          </div>
        </div>
      </section>

      {/* Preset Sample Labels (shown on Scan route shell for immediate offline testing) */}
      {showPresetPreview && (
        <section className="glass-card p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#111615]">
              Offline Sample Labels (Step 1 Engine Ready)
            </h2>
            <p className="text-sm text-[#111615]/65 hc-muted">
              Select a global preset below to test live WHO hazard bands, HHP regulatory alerts, and mix math across all 5 route shells.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CHEMICAL_PRESETS.map((preset) => {
              const pWho = getWhoClassInfo(preset.whoClass);
              const isSelected = scan.productName === preset.productName;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`text-start p-4 rounded-[20px] border transition-all min-h-[48px] cursor-pointer ${
                    isSelected
                      ? "bg-[#0B2E25] text-white border-[#0B2E25]"
                      : "bg-white/75 text-[#111615] border-[#111615]/10 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm">{preset.productName}</span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0"
                      style={{ backgroundColor: pWho.hex, color: pWho.textHex }}
                    >
                      Class {pWho.code}
                    </span>
                  </div>
                  <div
                    className={`text-xs telemetry-num ${
                      isSelected ? "text-[#D5F549]" : "text-[#113F32]"
                    }`}
                  >
                    {preset.labelRatePerHa} {preset.unit} • {preset.cropContext}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
