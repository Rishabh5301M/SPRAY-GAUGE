"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Play,
  Square,
  RotateCcw,
  Plus,
  Trash2,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Gauge,
  Droplets,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
  type NozzleTrial,
} from "@/store/useCalibrationStore";
import { calcFlowRateLpm, rateAmountToBaseUnit } from "@/lib/agronomy";
import { litersToGallons, mlToFlOz } from "@/lib/units";
import { NozzleWearGauge } from "@/components/nozzle/NozzleWearGauge";

const ISO_NOZZLES: ReadonlyArray<{
  lpm: number;
  isoLabel: string;
  dotColor: string;
  ringColor: string;
}> = [
  { lpm: 0.4, isoLabel: "015", dotColor: "#22C55E", ringColor: "#15803D" },
  { lpm: 0.6, isoLabel: "02", dotColor: "#EAB308", ringColor: "#A16207" },
  { lpm: 0.8, isoLabel: "025", dotColor: "#8B5CF6", ringColor: "#6D28D9" },
  { lpm: 1.0, isoLabel: "03", dotColor: "#3B82F6", ringColor: "#1D4ED8" },
  { lpm: 1.2, isoLabel: "04", dotColor: "#EF4444", ringColor: "#B91C1C" },
];

const METRIC_CONTAINERS = [
  { liters: 0.5, label: "0.5 L" },
  { liters: 1.0, label: "1.0 L" },
  { liters: 2.0, label: "2.0 L" },
];

const IMPERIAL_CONTAINERS = [
  { liters: 0.473176, label: "16 fl oz" },
  { liters: 0.946353, label: "32 fl oz" },
  { liters: 3.785412, label: "1 gal" },
];

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${tenths}`;
}

export function NozzleDiagnosticClient() {
  const router = useRouter();
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const updateNozzle = useCalibrationStore((s) => s.updateNozzle);
  const resetNozzleMeasurement = useCalibrationStore((s) => s.resetNozzleMeasurement);

  const trials: NozzleTrial[] = nozzle.trials ?? [];

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState<number>(nozzle.durationSec ?? 0);
  const startTimeRef = useRef<number | null>(null);
  const baseElapsedRef = useRef<number>(0);

  // Sync manual/store changes when stopwatch is stopped
  useEffect(() => {
    if (!isRunning) {
      setElapsedSec(nozzle.durationSec ?? 0);
    }
  }, [nozzle.durationSec, isRunning]);

  // Smooth high-frequency stopwatch tick
  useEffect(() => {
    if (!isRunning) return;
    startTimeRef.current = performance.now();
    baseElapsedRef.current = elapsedSec;
    const id = window.setInterval(() => {
      if (startTimeRef.current === null) return;
      const deltaSec = (performance.now() - startTimeRef.current) / 1000;
      setElapsedSec(baseElapsedRef.current + deltaSec);
    }, 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning]);

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  // Extra chemical dumped per hectare if uncalibrated (based on wear % above rated)
  const extraChemicalPerHa = useMemo(() => {
    if (telemetry.wear.percent <= 0 || scan.labelRatePerHa === null) return 0;
    return scan.labelRatePerHa * (telemetry.wear.percent / 100);
  }, [scan.labelRatePerHa, telemetry.wear.percent]);

  const extraChemicalDisplay = useMemo(() => {
    if (extraChemicalPerHa <= 0.0001) return "0";
    const base = rateAmountToBaseUnit(extraChemicalPerHa, scan.rateUnit);
    if (scan.rateUnit === "kg/ha" || scan.rateUnit === "g/ha") {
      return `+${Math.round(base * 1000)} g/ha`;
    }
    if (unitSystem === "imperial") {
      return `+${mlToFlOz(base * 1000).toFixed(1)} fl oz/ha`;
    }
    return `+${Math.round(base * 1000)} mL/ha`;
  }, [extraChemicalPerHa, scan.rateUnit, unitSystem]);

  const flowDisplay = (lpm: number | null) =>
    lpm === null
      ? "Not measured"
      : unitSystem === "imperial"
        ? `${litersToGallons(lpm).toFixed(2)} GPM`
        : `${lpm.toFixed(2)} L/min`;

  const containerOptions =
    unitSystem === "imperial" ? IMPERIAL_CONTAINERS : METRIC_CONTAINERS;

  const handleToggleStopwatch = () => {
    if (isRunning) {
      setIsRunning(false);
      const rounded = Math.max(0.5, Number(elapsedSec.toFixed(1)));
      setElapsedSec(rounded);
      updateNozzle({ durationSec: rounded });
    } else {
      if (nozzle.durationSec !== null && elapsedSec === nozzle.durationSec && elapsedSec >= 59.9) {
        setElapsedSec(0);
      }
      setIsRunning(true);
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSec(0);
    resetNozzleMeasurement();
  };

  const handleSimulateWornTest = () => {
    setIsRunning(false);
    // 1.0 L in 46.8 s => 1.28 L/min (+28% vs 1.0 L/min rated)
    updateNozzle({
      collectedLiters: 1.0,
      durationSec: 46.8,
      ratedLpm: 1.0,
    });
    setElapsedSec(46.8);
  };

  const handleSaveTrial = () => {
    if (trials.length >= 3) return;
    const safeSec = Math.max(0.5, Number(elapsedSec.toFixed(1)));
    const flowLpm = calcFlowRateLpm(nozzle.collectedLiters, safeSec);
    const nextTrials: NozzleTrial[] = [
      ...trials,
      {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        collectedLiters: nozzle.collectedLiters,
        durationSec: safeSec,
        flowLpm,
      },
    ];
    const avgSec =
      nextTrials.reduce((acc, t) => acc + t.durationSec, 0) / nextTrials.length;
    updateNozzle({
      trials: nextTrials,
      durationSec: Number(avgSec.toFixed(1)),
    });
  };

  const handleDeleteTrial = (id: string) => {
    const nextTrials = trials.filter((t) => t.id !== id);
    if (nextTrials.length > 0) {
      const avgSec =
        nextTrials.reduce((acc, t) => acc + t.durationSec, 0) / nextTrials.length;
      updateNozzle({ trials: nextTrials, durationSec: Number(avgSec.toFixed(1)) });
    } else {
      resetNozzleMeasurement();
    }
  };

  const ringProgress = Math.min(1, (elapsedSec % 60) / 60);

  // Barcode deviation meter (28 crisp vertical bars comparing rated vs measured)
  const barCount = 28;
  const maxBarLpm = Math.max(
    nozzle.ratedLpm * 1.5,
    (telemetry.flowRateLpm ?? nozzle.ratedLpm) * 1.15,
    1.5
  );
  const ratedIndex = Math.round((nozzle.ratedLpm / maxBarLpm) * (barCount - 1));
  const measuredIndex =
    telemetry.flowRateLpm !== null
      ? Math.round((telemetry.flowRateLpm / maxBarLpm) * (barCount - 1))
      : -1;

  return (
    <div className="space-y-6">
      {/* TOP HERO INSTRUMENT CARD (.forest-instrument) */}
      <section className="forest-instrument relative overflow-hidden p-5 sm:p-8 space-y-5">
        {/* Subtle ambient emerald highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 start-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, #D5F549, transparent 70%)" }}
        />

        {/* Top Bar: Title + Floating Frosted Diagnostic Toast */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#D5F549] text-[11px] font-bold telemetry-num">
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>STEP 2 OF 5 • NOZZLE DIAGNOSTIC</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Nozzle Flow &amp; Wear Diagnostic
            </h1>
          </div>

          {/* Floating Frosted Diagnostic Toast */}
          <div
            role="status"
            className="lg:max-w-sm rounded-2xl bg-white/12 backdrop-blur-xl border border-white/20 p-3.5 flex items-start gap-3 text-white shadow-lg"
          >
            {telemetry.wear.status === "healthy" ? (
              <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  telemetry.wear.status === "replace" ? "text-[#FCA5A5]" : "text-[#FDE68A]"
                }`}
                aria-hidden="true"
              />
            )}
            <div className="space-y-1.5 text-xs leading-relaxed">
              {telemetry.wear.status === "not_measured" ? (
                <p className="font-semibold">
                  Not measured yet. Run a timed water catch test or enter seconds manually to calculate real output.
                </p>
              ) : telemetry.wear.status === "replace" ? (
                <>
                  <p className="font-semibold">
                    Flow is{" "}
                    <span className="telemetry-num text-[#FCA5A5]">
                      +{telemetry.wear.percent.toFixed(1)}%
                    </span>{" "}
                    above the rated tip. This mix plan uses your measured flow; replace the nozzle tip when you can.
                  </p>
                  <button
                    type="button"
                    onClick={() => updateNozzle({ collectedLiters: nozzle.ratedLpm, durationSec: 60 })}
                    className="px-2.5 py-1 rounded-full bg-[#D5F549] text-[#111615] font-bold text-[11px] cursor-pointer hover:brightness-95"
                  >
                    Reset to rated flow
                  </button>
                </>
              ) : telemetry.wear.status === "warning" ? (
                <p className="font-semibold">
                  Flow is{" "}
                  <span className="telemetry-num text-[#FDE68A]">
                    +{telemetry.wear.percent.toFixed(1)}%
                  </span>{" "}
                  above rated output. Check the tip again soon — mix plan uses your measured flow.
                </p>
              ) : (
                <p className="font-semibold">
                  Flow is within 10% of the rated tip. Clean with a soft brush and water, never wire.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Flanked Telemetry Grid + Centerpiece Radial Tick-Mark Gauge */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Desktop Left KPIs */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-3">
            <div className="rounded-2xl bg-white/8 border border-white/15 p-4 space-y-1">
              <div className="text-[11px] font-semibold text-white/65">
                Measured Flow
              </div>
              <div className="telemetry-num text-2xl font-extrabold text-[#D5F549]">
                {flowDisplay(telemetry.flowRateLpm)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/8 border border-white/15 p-4 space-y-1">
              <div className="text-[11px] font-semibold text-white/65">
                Last Fill Time
              </div>
              <div className="telemetry-num text-2xl font-extrabold text-white">
                {nozzle.durationSec !== null ? `${nozzle.durationSec.toFixed(1)} s` : "Not measured"}
              </div>
            </div>
          </div>

          {/* Centerpiece Gauge */}
          <div className="lg:col-span-6">
            <NozzleWearGauge
              wearPercent={telemetry.wear.percent}
              status={telemetry.wear.status}
            />
          </div>

          {/* Desktop Right KPIs */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-3">
            <div className="rounded-2xl bg-white/8 border border-white/15 p-4 space-y-1">
              <div className="text-[11px] font-semibold text-white/65">
                Rated New Nozzle Flow
              </div>
              <div className="telemetry-num text-2xl font-extrabold text-white">
                {flowDisplay(nozzle.ratedLpm)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/8 border border-white/15 p-4 space-y-1">
              <div className="text-[11px] font-semibold text-white/65">
                Silent Extra Chemical / ha
              </div>
              <div
                className={`telemetry-num text-2xl font-extrabold ${
                  extraChemicalPerHa > 0 ? "text-[#FCA5A5]" : "text-[#34D399]"
                }`}
              >
                {extraChemicalDisplay}
              </div>
            </div>
          </div>

          {/* Mobile 2x2 Glass Grid below dial */}
          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-3 space-y-0.5">
              <div className="text-[10px] font-semibold text-white/70">Measured Flow</div>
              <div className="telemetry-num text-lg font-extrabold text-[#D5F549]">
                {flowDisplay(telemetry.flowRateLpm)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-3 space-y-0.5">
              <div className="text-[10px] font-semibold text-white/70">Last Fill Time</div>
              <div className="telemetry-num text-lg font-extrabold text-white">
                {nozzle.durationSec !== null ? `${nozzle.durationSec.toFixed(1)} s` : "—"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-3 space-y-0.5">
              <div className="text-[10px] font-semibold text-white/70">Rated Baseline</div>
              <div className="telemetry-num text-lg font-extrabold text-white">
                {flowDisplay(nozzle.ratedLpm)}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-3 space-y-0.5">
              <div className="text-[10px] font-semibold text-white/70">Extra Chem / ha</div>
              <div
                className={`telemetry-num text-lg font-extrabold ${
                  extraChemicalPerHa > 0 ? "text-[#FCA5A5]" : "text-[#34D399]"
                }`}
              >
                {extraChemicalDisplay}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LOWER FROSTED BENTO WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT CARD — Interactive Water-Test Stopwatch */}
        <section className="lg:col-span-6 glass-card p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                Water-Test Stopwatch
              </h2>
              <p className="text-xs text-[#111615]/65 hc-muted">
                Time how long your nozzle takes to fill a known container with clean water.
              </p>
            </div>
            <Droplets className="w-5 h-5 text-[#113F32] shrink-0" aria-hidden="true" />
          </div>

          {/* Circular Radial Progress Ring with Giant Timer */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                <circle
                  cx="90"
                  cy="90"
                  r="76"
                  fill="none"
                  stroke="rgba(17,22,21,0.08)"
                  strokeWidth="10"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="76"
                  fill="none"
                  stroke={isRunning ? "#16A34A" : "#0B2E25"}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 76}
                  strokeDashoffset={2 * Math.PI * 76 * (1 - ringProgress)}
                  style={{ transition: isRunning ? "stroke-dashoffset 60ms linear" : "stroke-dashoffset 250ms ease" }}
                />
              </svg>
              <motion.div
                animate={isRunning ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                transition={isRunning ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
                className="absolute inset-0 flex flex-col items-center justify-center text-center"
              >
                <div className="telemetry-num text-3xl font-extrabold tracking-tight text-[#111615]">
                  {formatTimer(elapsedSec)}
                </div>
                <span className="text-[11px] font-bold text-[#111615]/55 hc-muted mt-1">
                  {isRunning ? "MEASURING…" : "SECONDS"}
                </span>
              </motion.div>
            </div>
          </div>

          {/* Controls: Start/Stop (56px) + Reset */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleStopwatch}
              className={`flex-1 min-h-[56px] rounded-full font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-[0.98] ${
                isRunning
                  ? "bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                  : "bg-[#111615] text-[#D5F549] hover:bg-[#0B2E25]"
              }`}
            >
              {isRunning ? (
                <>
                  <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>Stop &amp; Calculate</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>Start Timer</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset stopwatch"
              className="min-w-[56px] min-h-[56px] rounded-full bg-white/85 border border-[#111615]/15 text-[#111615] flex items-center justify-center hover:bg-white cursor-pointer transition-colors"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* 1-Click Judge Simulation + Manual Seconds Fallback */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <button
              type="button"
              onClick={handleSimulateWornTest}
              className="min-h-[48px] px-4 rounded-2xl bg-[#D5F549] text-[#111615] font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer transition-all"
            >
              <Zap className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span>Simulate 1L Worn-Nozzle Test</span>
            </button>

            <label className="space-y-1 block">
              <span className="text-[11px] font-bold text-[#111615]/65 hc-muted">
                Manual Fill Time (sec)
              </span>
              <input
                type="number"
                step="0.1"
                min="1"
                placeholder="Not measured"
                value={nozzle.durationSec ?? ""}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v > 0) {
                    setIsRunning(false);
                    updateNozzle({ durationSec: v });
                    setElapsedSec(v);
                  } else if (e.target.value === "") {
                    setIsRunning(false);
                    updateNozzle({ durationSec: null });
                    setElapsedSec(0);
                  }
                }}
                className="w-full min-h-[48px] px-3.5 rounded-2xl bg-white/90 border border-[#111615]/15 telemetry-num text-sm font-bold text-[#111615]"
              />
            </label>
          </div>

          {/* Container Volume Pills */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#111615]/70 hc-muted">
              Test Container Volume
            </div>
            <div className="grid grid-cols-3 gap-2">
              {containerOptions.map((opt) => {
                const active = Math.abs(nozzle.collectedLiters - opt.liters) < 0.03;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => updateNozzle({ collectedLiters: opt.liters })}
                    className={`min-h-[48px] rounded-2xl telemetry-num text-sm font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                        : "bg-white/80 text-[#111615] border-[#111615]/12 hover:bg-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Standard ISO Color-Coded Nozzle Rating Selector */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#111615]/70 hc-muted">
              Rated New Nozzle Output (ISO Color-Coded)
            </div>
            <div className="grid grid-cols-5 gap-2">
              {ISO_NOZZLES.map((nz) => {
                const active = Math.abs(nozzle.ratedLpm - nz.lpm) < 0.02;
                return (
                  <button
                    key={nz.lpm}
                    type="button"
                    onClick={() => updateNozzle({ ratedLpm: nz.lpm })}
                    className={`min-h-[54px] px-1 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? "bg-[#111615] text-white border-[#111615] shadow-sm"
                        : "bg-white/80 text-[#111615] border-[#111615]/12 hover:bg-white"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border"
                      style={{ backgroundColor: nz.dotColor, borderColor: nz.ringColor }}
                      aria-hidden="true"
                    />
                    <span className="telemetry-num text-xs font-bold">
                      {nz.lpm.toFixed(1)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT CARD — Multi-Trial Averaging & Barcode Deviation Meter */}
        <section className="lg:col-span-6 glass-card p-5 sm:p-6 space-y-5">
          {/* Barcode-style Tick Deviation Meter */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                  Deviation Meter
                </h2>
                <p className="text-xs text-[#111615]/65 hc-muted">
                  Measured flow vs. ISO rated new-nozzle baseline.
                </p>
              </div>
              <span className="telemetry-num text-xs font-bold px-2.5 py-1 rounded-full bg-[#113F32]/10 text-[#113F32] whitespace-nowrap shrink-0">
                {flowDisplay(telemetry.flowRateLpm)}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111615] p-4 space-y-3">
              <div className="flex items-end justify-between gap-1 h-20" aria-hidden="true">
                {Array.from({ length: barCount }).map((_, idx) => {
                  const isRated = idx === ratedIndex;
                  const isMeasured = idx === measuredIndex;
                  const inGap =
                    idx >= Math.min(ratedIndex, measuredIndex) &&
                    idx <= Math.max(ratedIndex, measuredIndex);
                  const overBaseline = idx > ratedIndex && inGap;

                  let barColor = "rgba(255,255,255,0.22)";
                  if (isMeasured) barColor = "#D5F549";
                  else if (isRated) barColor = "#FFFFFF";
                  else if (overBaseline) {
                    barColor =
                      telemetry.wear.status === "replace"
                        ? "#EF4444"
                        : telemetry.wear.status === "warning"
                          ? "#F59E0B"
                          : "#34D399";
                  } else if (inGap) {
                    barColor = "#34D399";
                  }

                  const heightPct = isMeasured
                    ? 100
                    : isRated
                      ? 88
                      : idx % 4 === 0
                        ? 68
                        : 48;

                  return (
                    <span
                      key={idx}
                      className="flex-1 rounded-full transition-all duration-200"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] telemetry-num text-white/75">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  Rated: {flowDisplay(nozzle.ratedLpm)}
                </span>
                <span className="flex items-center gap-1.5 text-[#D5F549] font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D5F549]" />
                  Actual: {flowDisplay(telemetry.flowRateLpm)}
                </span>
              </div>
            </div>
          </div>

          {/* Multi-Trial Averaging Logs List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#111615]">
                  Multi-Trial Averaging ({trials.length}/3)
                </h3>
                <p className="text-xs text-[#111615]/60 hc-muted">
                  Log up to 3 runs — SprayGauge averages them automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveTrial}
                disabled={trials.length >= 3 || isRunning}
                className="min-h-[48px] px-4 rounded-full bg-[#0B2E25] text-[#D5F549] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Save Trial</span>
              </button>
            </div>

            {trials.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#111615]/20 bg-white/40 p-5 text-center text-xs font-medium text-[#111615]/70 hc-muted">
                No runs saved yet. Time a fill with clean water, then tap{" "}
                <strong className="text-[#111615]">Save trial</strong> (up to 3 runs).
              </div>
            ) : (
              <ul className="space-y-2">
                {trials.map((trial, index) => (
                  <li
                    key={trial.id}
                    className="rounded-2xl bg-white/85 border border-[#111615]/10 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#113F32]/10 text-[#113F32] font-extrabold text-xs telemetry-num flex items-center justify-center">
                        {index + 1}
                      </span>
                      <div className="text-xs sm:text-sm font-semibold text-[#111615] telemetry-num">
                        Trial {index + 1}: {trial.durationSec.toFixed(1)}s →{" "}
                        <span className="text-[#0B2E25] font-extrabold">
                          {flowDisplay(trial.flowLpm)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrial(trial.id)}
                      aria-label={`Delete trial ${index + 1}`}
                      className="min-w-[48px] min-h-[48px] rounded-full text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {trials.length >= 2 && (
              <div
                className={`rounded-2xl border px-4 py-2.5 text-xs font-bold space-y-1 ${
                  telemetry.repeatability.inconsistent
                    ? "bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]"
                    : "bg-[#B9F3CC]/45 border-[#16A34A]/30 text-[#0B2E25]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>Averaged Flow ({trials.length} trials)</span>
                  <span className="telemetry-num text-sm">
                    {flowDisplay(telemetry.flowRateLpm)}
                  </span>
                </div>
                <div className="telemetry-num text-[11px] font-semibold">
                  Range: {telemetry.repeatability.min.toFixed(2)}–{telemetry.repeatability.max.toFixed(2)} L/min · Spread:{" "}
                  {telemetry.repeatability.spreadPercent.toFixed(1)}%
                  {telemetry.repeatability.inconsistent &&
                    " — Inconsistent trials — re-test with steady pumping"}
                </div>
              </div>
            )}
          </div>

          {/* Optional Nozzle Metadata & Provisional Thresholds */}
          <details className="rounded-2xl bg-[#F4F6F1] border border-[#111615]/10 px-4 text-xs text-[#111615]">
            <summary className="min-h-[48px] flex items-center font-bold cursor-pointer select-none">
              Nozzle metadata &amp; wear thresholds (provisional guide)
            </summary>
            <div className="pb-4 space-y-3">
              <p className="text-[11px] text-[#111615]/75">
                Default 10% warning / 15% replace thresholds are a provisional guide, not a universal ISO 10625 rule.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 block">
                  <span className="font-bold">Manufacturer / Model</span>
                  <input
                    type="text"
                    value={nozzle.manufacturerModel}
                    onChange={(e) => updateNozzle({ manufacturerModel: e.target.value })}
                    placeholder="e.g. TeeJet XR11002"
                    className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 text-xs"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-bold">Reference pressure (bar)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={nozzle.referencePressureBar ?? ""}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateNozzle({ referencePressureBar: Number.isFinite(val) ? val : null });
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 telemetry-num text-xs"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-bold">Warning threshold (%)</span>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={nozzle.wearWarningPct}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0) updateNozzle({ wearWarningPct: val });
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 telemetry-num text-xs"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-bold">Replace threshold (%)</span>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={nozzle.wearReplacePct}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0) updateNozzle({ wearReplacePct: val });
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 telemetry-num text-xs"
                  />
                </label>
              </div>
              <label className="space-y-1 block">
                <span className="font-bold">Pumping cadence note</span>
                <input
                  type="text"
                  value={nozzle.pumpingCadenceNote}
                  onChange={(e) => updateNozzle({ pumpingCadenceNote: e.target.value })}
                  placeholder="e.g. 1 full stroke every 2 seconds"
                  className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 text-xs"
                />
              </label>
            </div>
          </details>

          {/* Expandable FAO Formula Reference */}
          <details className="rounded-2xl bg-[#F4F6F1] border border-[#111615]/10 px-4 py-2 text-xs text-[#111615]">
            <summary className="min-h-[48px] flex items-center font-bold cursor-pointer select-none">
              FAO formula reference
            </summary>
            <div className="pb-3 space-y-1 text-[#111615]/80 telemetry-num">
              <p>Flow (L/min) = (volume_L / seconds) × 60</p>
              <p>Wear (%) = ((measured − rated) / rated) × 100</p>
              <p>Replace tip when wear exceeds +15%.</p>
            </div>
          </details>

          {/* Bottom Obsidian CTA Pill */}
          <button
            type="button"
            onClick={() => router.push("/pace")}
            className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(17,22,21,0.28)] hover:bg-[#0B2E25] active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>Continue to walking pace</span>
            <span className="w-11 h-11 rounded-full bg-[#D5F549] text-[#111615] flex items-center justify-center shrink-0">
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </span>
          </button>
        </section>
      </div>
    </div>
  );
}
