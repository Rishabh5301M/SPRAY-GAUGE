"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  ArrowRight,
  Delete,
  Keyboard,
  Map as MapIcon,
  Search,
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

const REGION_OPTIONS: ReadonlyArray<{ id: RegionFilter; label: string }> = [
  { id: "All", label: "All regions (19 units)" },
  { id: "Standard", label: "Standard" },
  { id: "Americas & Caribbean", label: "Americas & Caribbean" },
  { id: "Middle East & Africa", label: "Middle East & Africa" },
  { id: "Asia", label: "Asia" },
];

export function FieldSetupClient() {
  const router = useRouter();
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const updateField = useCalibrationStore((s) => s.updateField);

  const [regionFilter, setRegionFilter] = useState<RegionFilter>("All");
  const [unitSearch, setUnitSearch] = useState("");
  const [keypadOpen, setKeypadOpen] = useState(false);

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return LAND_AREA_UNITS.filter((u) => {
      const regionMatch = regionFilter === "All" || u.region === regionFilter;
      const searchMatch =
        q.length === 0 ||
        u.label.toLowerCase().includes(q) ||
        u.shortLabel.toLowerCase().includes(q) ||
        u.countriesHint.toLowerCase().includes(q);
      return regionMatch && searchMatch;
    });
  }, [regionFilter, unitSearch]);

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
    const target = field.areaUnitId === "hectare" ? "acre" : "hectare";
    const converted = fromHectares(plotHa, target);
    updateField({
      areaUnitId: target,
      areaValue: Number(converted.toFixed(2)),
    });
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
      const str = String(current);
      if (!str.includes(".")) updateField({ areaValue: current + 0.1 });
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] text-[11px] font-bold telemetry-num mb-2">
            <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>STEP 04 · FIELD &amp; TANK</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111615]">
            Configure field area and tank
          </h1>
          <p className="text-xs sm:text-sm text-[#111615]/70 mt-1">
            Convert your local land unit to hectares and set your knapsack tank volume.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setKeypadOpen((o) => !o)}
          aria-expanded={keypadOpen}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615] inline-flex items-center gap-2 hover:bg-[#F4F6F1] cursor-pointer self-start"
        >
          <Keyboard className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
          <span>{keypadOpen ? "Hide keypad" : "Show keypad"}</span>
        </button>
      </div>

      {/* Card 1: Clean Region + Searchable Land-Unit Selector + Area Converter */}
      <section className="glass-card p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-[#111615]/75">Region</span>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value as RegionFilter)}
              aria-label="Filter land units by region"
              className="w-full min-h-[48px] px-3 rounded-xl bg-[#F4F6F1] border border-[#111615]/14 text-xs font-bold text-[#111615]"
            >
              {REGION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-bold text-[#111615]/75">Search land unit</span>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#111615]/50 absolute start-3 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="Search rai, bigha, feddan…"
                className="w-full min-h-[48px] ps-9 pe-3 rounded-xl bg-[#F4F6F1] border border-[#111615]/14 text-xs font-semibold text-[#111615]"
              />
            </div>
          </label>
        </div>

        {/* High-Contrast Split-Panel Converter */}
        <div className="relative rounded-[22px] overflow-hidden border border-[#111615]/12 shadow-sm">
          <div
            className="p-5 sm:p-6 text-white space-y-3"
            style={{ background: "linear-gradient(135deg, #124E3B 0%, #1E7A56 100%)" }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#D5F549] uppercase tracking-wider">
              <span>Your local plot size</span>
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
                className="min-h-[48px] px-3.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/30 text-sm font-bold text-white cursor-pointer [&>option]:text-[#111615]"
              >
                {(filteredUnits.length > 0 ? filteredUnits : LAND_AREA_UNITS).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.label} ({unit.shortLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="relative h-0 flex items-center justify-center z-20">
            <button
              type="button"
              onClick={handleSwapUnits}
              aria-label="Swap between local unit and standard hectares or acres"
              className="w-12 h-12 rounded-full bg-[#111615] text-[#D5F549] border-4 border-white shadow-md flex items-center justify-center cursor-pointer"
            >
              <ArrowUpDown className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-white p-5 sm:p-6 pt-8 space-y-3 text-[#111615]">
            <div className="text-[11px] font-bold text-[#111615]/75 uppercase tracking-wider">
              Converted area summary
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/10">
                <div className="text-[10px] font-bold text-[#111615]/75">Hectares</div>
                <div dir="ltr" className="telemetry-num text-base sm:text-xl font-extrabold text-[#0B2E25] text-start">
                  {plotHa.toFixed(2)}
                </div>
                <div className="text-[10px] font-semibold text-[#113F32]">ha</div>
              </div>
              <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/10">
                <div className="text-[10px] font-bold text-[#111615]/75">Acres</div>
                <div dir="ltr" className="telemetry-num text-base sm:text-xl font-extrabold text-[#0B2E25] text-start">
                  {plotAcres.toFixed(2)}
                </div>
                <div className="text-[10px] font-semibold text-[#113F32]">ac</div>
              </div>
              <div className="rounded-2xl bg-[#F4F6F1] p-2.5 sm:p-3 border border-[#111615]/10">
                <div className="text-[10px] font-bold text-[#111615]/75">Sq meters</div>
                <div dir="ltr" className="telemetry-num text-sm sm:text-lg font-extrabold text-[#0B2E25] text-start whitespace-nowrap">
                  {Math.round(plotSqMeters).toLocaleString("en-US")}
                </div>
                <div className="text-[10px] font-semibold text-[#113F32]">m²</div>
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Quick-Reference Converter Drawer */}
        <details className="rounded-2xl bg-[#F4F6F1] border border-[#111615]/10 px-4 text-xs text-[#111615]">
          <summary className="min-h-[48px] flex items-center font-bold cursor-pointer select-none">
            Quick-reference unit table (19 local units)
          </summary>
          <div className="pb-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {LAND_AREA_UNITS.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2 py-1 border-b border-[#111615]/8">
                <span className="font-semibold">{u.label}</span>
                <span dir="ltr" className="telemetry-num text-[#113F32]">
                  {u.sqMeters.toLocaleString("en-US")} m²
                </span>
              </div>
            ))}
          </div>
        </details>

        {keypadOpen && (
          <div className="obsidian-card p-3.5">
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
      </section>

      {/* Card 2: Knapsack Tank Capacity (Measuring cap selector moved to Step 05 /mix!) */}
      <section className="glass-card p-5 sm:p-6 space-y-5">
        <TankOrbRuler
          tankLiters={field.tankLiters}
          unitSystem={unitSystem}
          totalTankLoads={telemetry.mixPlan?.totalTankLoads ?? 0}
          fullTanks={telemetry.mixPlan?.fullTanks ?? 0}
          partialTankPercent={telemetry.mixPlan?.partialTankPercent ?? 0}
          onChangeTankLiters={(liters) => updateField({ tankLiters: liters })}
        />

        <button
          type="button"
          onClick={() => router.push("/mix")}
          className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 hover:bg-[#0B2E25] transition-colors cursor-pointer"
        >
          <span>Open mix card</span>
          <span className="w-11 h-11 rounded-full bg-[#D5F549] text-[#111615] flex items-center justify-center shrink-0">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </span>
        </button>
      </section>
    </div>
  );
}
