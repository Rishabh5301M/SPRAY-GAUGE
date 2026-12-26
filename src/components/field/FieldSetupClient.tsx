"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  ArrowRight,
  Delete,
  Keyboard,
  Map as MapIcon,
  Beaker,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import {
  LAND_AREA_UNITS,
  fromHectares,
  getLandUnit,
  toHectares,
  type LandUnitRegion,
} from "@/lib/units";
import { TankOrbRuler } from "@/components/field/TankOrbRuler";

type RegionFilter = "All" | LandUnitRegion;

const REGION_CHIPS: ReadonlyArray<{ id: RegionFilter; label: string }> = [
  { id: "All", label: "Global" },
  { id: "Standard", label: "Standard" },
  { id: "Americas & Caribbean", label: "Americas" },
  { id: "Middle East & Africa", label: "Africa & MENA" },
  { id: "Asia", label: "Asia" },
];

const CAP_PRESETS_ML: ReadonlyArray<{ ml: number; label: string; sub?: string }> = [
  { ml: 10, label: "10 mL" },
  { ml: 15, label: "15 mL", sub: "0.5 fl oz" },
  { ml: 20, label: "20 mL", sub: "Common" },
  { ml: 25, label: "25 mL", sub: "Common" },
  { ml: 30, label: "30 mL", sub: "1 fl oz" },
  { ml: 50, label: "50 mL" },
];

export function FieldSetupClient() {
  const router = useRouter();
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const updateField = useCalibrationStore((s) => s.updateField);
  const updateScan = useCalibrationStore((s) => s.updateScan);

  const [regionFilter, setRegionFilter] = useState<RegionFilter>("All");
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [swapTargetId, setSwapTargetId] = useState<"hectare" | "acre">("hectare");

  const filteredUnits = useMemo(() => {
    if (regionFilter === "All") return LAND_AREA_UNITS;
    return LAND_AREA_UNITS.filter((u) => u.region === regionFilter);
  }, [regionFilter]);

  const activeUnit = useMemo(() => {
    try {
      return getLandUnit(field.areaUnitId);
    } catch {
      return LAND_AREA_UNITS[0];
    }
  }, [field.areaUnitId]);

  const plotHa = useMemo(() => {
    try {
      return toHectares(Math.max(0, field.areaValue), activeUnit.id);
    } catch {
      return 0;
    }
  }, [field.areaValue, activeUnit.id]);

  const plotAcres = useMemo(() => fromHectares(plotHa, "acre"), [plotHa]);
  const plotSqMeters = useMemo(() => plotHa * 10000, [plotHa]);

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const handleSwapUnits = () => {
    const nextStandard = swapTargetId === "hectare" ? "hectare" : "acre";
    if (field.areaUnitId === "hectare" || field.areaUnitId === "acre") {
      // Flip between hectare and acre, keeping actual land area identical
      const target = field.areaUnitId === "hectare" ? "acre" : "hectare";
      const converted = fromHectares(plotHa, target);
      updateField({
        areaUnitId: target,
        areaValue: Number(converted.toFixed(2)),
      });
      setSwapTargetId(field.areaUnitId);
    } else {
      const converted = fromHectares(plotHa, nextStandard);
      updateField({
        areaUnitId: nextStandard,
        areaValue: Number(converted.toFixed(2)),
      });
      setSwapTargetId(nextStandard === "hectare" ? "acre" : "hectare");
    }
  };

  const handleKeypadPress = (key: string) => {
    const current = Number.isFinite(field.areaValue) ? field.areaValue : 0;
    if (key === "BACK") {
      const str = String(current);
      const nextStr = str.length > 1 ? str.slice(0, -1) : "0";
      const parsed = parseFloat(nextStr);
      updateField({ areaValue: Number.isFinite(parsed) ? parsed : 0 });
      return;
    }
    if (key === "+0.5") {
      updateField({ areaValue: Number((current + 0.5).toFixed(2)) });
      return;
    }
    if (key === "+1") {
      updateField({ areaValue: Number((current + 1).toFixed(2)) });
      return;
    }
    if (key === ".") {
      // Prevent duplicate decimal via direct numeric state
      const str = String(current);
      if (!str.includes(".")) {
        updateField({ areaValue: current + 0.1 });
      }
      return;
    }
    const baseStr = current === 0 ? "" : String(current);
    const nextVal = parseFloat(`${baseStr}${key}`);
    if (Number.isFinite(nextVal) && nextVal <= 9999) {
      updateField({ areaValue: nextVal });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] text-[11px] font-bold telemetry-num mb-2">
            <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>STEP 4 OF 5 • GLOBAL FIELD &amp; TANK SETUP</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111615]">
            Plot Area &amp; Equipment Setup
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setKeypadOpen((o) => !o)}
          aria-expanded={keypadOpen}
          className="min-h-[44px] px-4 rounded-full bg-white/85 border border-[#111615]/12 text-xs font-bold text-[#111615] inline-flex items-center gap-2 hover:bg-white cursor-pointer self-start"
        >
          <Keyboard className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>{keypadOpen ? "Hide Thumb Keypad" : "Show Thumb Keypad"}</span>
        </button>
      </div>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN — Split-Panel Global Land Area Converter */}
        <section className="lg:col-span-6 space-y-4">
          <div className="glass-card p-4 sm:p-5 space-y-4">
            {/* High-Contrast Split-Panel Converter */}
            <div className="relative rounded-[24px] overflow-hidden border border-[#111615]/10 shadow-md">
              {/* Top Vibrant Emerald Panel */}
              <div
                className="p-5 sm:p-6 text-white space-y-3"
                style={{
                  background: "linear-gradient(135deg, #124E3B 0%, #1E7A56 100%)",
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#D5F549] uppercase tracking-wider">
                  <span>Your Local Plot Size</span>
                  <span>{activeUnit.countriesHint}</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={field.areaValue}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateField({ areaValue: Number.isFinite(val) ? Math.max(0, val) : 0 });
                    }}
                    aria-label="Local plot area value"
                    className="w-full sm:w-44 telemetry-num text-5xl font-extrabold tracking-tight text-white bg-transparent border-b-2 border-white/30 focus-visible:outline-none focus-visible:border-[#D5F549] pb-1"
                  />

                  <select
                    value={field.areaUnitId}
                    onChange={(e) => updateField({ areaUnitId: e.target.value })}
                    aria-label="Select local land area unit"
                    className="min-h-[48px] px-3.5 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 text-sm font-bold text-white cursor-pointer [&>option]:text-[#111615]"
                  >
                    {LAND_AREA_UNITS.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.label} ({unit.shortLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Floating Centered ↑↓ Swap Pill */}
              <div className="relative h-0 flex items-center justify-center z-20">
                <button
                  type="button"
                  onClick={handleSwapUnits}
                  aria-label="Swap between local unit and standard hectares/acres"
                  className="w-12 h-12 rounded-full bg-[#111615] text-[#D5F549] border-4 border-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                >
                  <ArrowUpDown className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Bottom Crisp White Standard Equivalents Panel */}
              <div className="bg-white p-5 sm:p-6 pt-8 space-y-3 text-[#111615]">
                <div className="text-[11px] font-bold text-[#111615]/55 uppercase tracking-wider">
                  Instant Standard Equivalents
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/8">
                    <div className="text-[10px] font-bold text-[#111615]/55">Hectares</div>
                    <div dir="ltr" className="telemetry-num text-base sm:text-xl font-extrabold text-[#0B2E25] text-start">
                      {plotHa.toFixed(2)}
                    </div>
                    <div className="text-[10px] font-semibold text-[#113F32]">ha</div>
                  </div>
                  <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/8">
                    <div className="text-[10px] font-bold text-[#111615]/55">Acres</div>
                    <div dir="ltr" className="telemetry-num text-base sm:text-xl font-extrabold text-[#0B2E25] text-start">
                      {plotAcres.toFixed(2)}
                    </div>
                    <div className="text-[10px] font-semibold text-[#113F32]">ac</div>
                  </div>
                  <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/8">
                    <div className="text-[10px] font-bold text-[#111615]/55">Sq Meters</div>
                    <div dir="ltr" className="telemetry-num text-sm sm:text-lg font-extrabold text-[#0B2E25] text-start whitespace-nowrap">
                      {Math.round(plotSqMeters).toLocaleString("en-US")}
                    </div>
                    <div className="text-[10px] font-semibold text-[#113F32]">m²</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Region Quick-Filter Chips */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {REGION_CHIPS.map((chip) => {
                  const active = regionFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setRegionFilter(chip.id)}
                      className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#111615] text-[#D5F549] border-[#111615]"
                          : "bg-white/80 text-[#111615]/75 border-[#111615]/12 hover:bg-white"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* One-tap Local Unit Pills */}
              <div className="flex flex-wrap gap-1.5 max-h-[168px] overflow-y-auto pe-1">
                {filteredUnits.map((unit) => {
                  const active = field.areaUnitId === unit.id;
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => updateField({ areaUnitId: unit.id })}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? "bg-[#0B2E25] text-white border-[#0B2E25]"
                          : "bg-white/75 text-[#111615] border-[#111615]/10 hover:bg-white"
                      }`}
                    >
                      {unit.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Collapsible Tactile Obsidian Keypad */}
            {keypadOpen && (
              <div className="obsidian-card p-3.5 space-y-2">
                <div className="grid grid-cols-4 gap-2">
                  {["7", "8", "9", "+1", "4", "5", "6", "+0.5", "1", "2", "3", "BACK", "0", "."].map(
                    (k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleKeypadPress(k)}
                        className={`min-h-[48px] rounded-2xl telemetry-num font-bold text-sm flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                          k === "+1" || k === "+0.5"
                            ? "bg-[#D5F549] text-[#111615]"
                            : k === "BACK"
                              ? "bg-white/15 text-[#FCA5A5]"
                              : k === "0"
                                ? "col-span-2 bg-white/12 text-white hover:bg-white/20"
                                : "bg-white/12 text-white hover:bg-white/20"
                        }`}
                      >
                        {k === "BACK" ? <Delete className="w-5 h-5" aria-hidden="true" /> : k}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN — Knapsack Tank & Bottle-Cap Visual Setup */}
        <section className="lg:col-span-6 space-y-5">
          {/* Tank Orb & Graduated Ruler Card */}
          <div className="glass-card p-5 sm:p-6">
            <TankOrbRuler
              tankLiters={field.tankLiters}
              unitSystem={unitSystem}
              totalTankLoads={telemetry.mixPlan?.totalTankLoads ?? 0}
              fullTanks={telemetry.mixPlan?.fullTanks ?? 0}
              partialTankPercent={telemetry.mixPlan?.partialTankPercent ?? 0}
              onChangeTankLiters={(liters) => updateField({ tankLiters: liters })}
            />
          </div>

          {/* Measuring Cap / Scoop Selector Card */}
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#111615] flex items-center gap-2">
                  <Beaker className="w-5 h-5 text-[#113F32]" aria-hidden="true" />
                  <span>Measuring Cap / Scoop Size</span>
                </h2>
                <p className="text-xs text-[#111615]/65 hc-muted mt-0.5">
                  Most pesticide bottle caps hold 20 mL or 25 mL — check the embossed mark inside your cap.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {CAP_PRESETS_ML.map((cap) => {
                const active = Math.abs(scan.capSizeMl - cap.ml) < 0.5;
                return (
                  <button
                    key={cap.ml}
                    type="button"
                    onClick={() => updateScan({ capSizeMl: cap.ml })}
                    className={`min-h-[76px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                      active
                        ? "bg-[#0B2E25] text-white border-[#0B2E25] shadow-md"
                        : "bg-white/80 text-[#111615] border-[#111615]/12 hover:bg-white"
                    }`}
                  >
                    {/* Minimal visual SVG cap */}
                    <svg viewBox="0 0 36 24" className="w-8 h-5" aria-hidden="true">
                      <rect
                        x="4"
                        y="6"
                        width="28"
                        height="14"
                        rx="4"
                        fill={active ? "#D5F549" : "#113F32"}
                        fillOpacity={active ? 1 : 0.16}
                        stroke={active ? "#D5F549" : "#113F32"}
                        strokeWidth="1.5"
                      />
                      <line
                        x1="10"
                        y1="6"
                        x2="10"
                        y2="20"
                        stroke={active ? "#0B2E25" : "#113F32"}
                        strokeOpacity="0.35"
                        strokeWidth="1"
                      />
                      <line
                        x1="18"
                        y1="6"
                        x2="18"
                        y2="20"
                        stroke={active ? "#0B2E25" : "#113F32"}
                        strokeOpacity="0.35"
                        strokeWidth="1"
                      />
                      <line
                        x1="26"
                        y1="6"
                        x2="26"
                        y2="20"
                        stroke={active ? "#0B2E25" : "#113F32"}
                        strokeOpacity="0.35"
                        strokeWidth="1"
                      />
                    </svg>
                    <span className="telemetry-num text-xs font-extrabold whitespace-nowrap">
                      {cap.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/85 border border-[#111615]/12">
              <span className="text-xs font-bold text-[#111615]/70 hc-muted">
                Custom Cap Size (mL)
              </span>
              <input
                type="number"
                min="1"
                max="500"
                step="1"
                value={scan.capSizeMl}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v > 0) {
                    updateScan({ capSizeMl: v });
                  }
                }}
                className="w-24 text-end telemetry-num text-sm font-extrabold text-[#111615] bg-transparent focus-visible:outline-none"
              />
            </label>

            {/* Primary Obsidian CTA Pill */}
            <button
              type="button"
              onClick={() => router.push("/mix")}
              className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(17,22,21,0.28)] hover:bg-[#0B2E25] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Generate Final Calibrated Mix Card</span>
              <span className="w-11 h-11 rounded-full bg-[#D5F549] text-[#111615] flex items-center justify-center shrink-0">
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
