"use client";

import React from "react";
import { motion } from "framer-motion";
import { litersToGallons, type UnitSystem } from "@/lib/units";

interface TankOrbRulerProps {
  tankLiters: number;
  unitSystem: UnitSystem;
  totalTankLoads: number;
  fullTanks: number;
  partialTankPercent: number;
  onChangeTankLiters: (liters: number) => void;
}

const TANK_PRESETS: ReadonlyArray<{ liters: number; label: string }> = [
  { liters: 15, label: "15 L" },
  { liters: 16, label: "16 L" },
  { liters: 20, label: "20 L" },
  { liters: 15.1416, label: "4 gal" },
];

/**
 * Circular glass vessel orb with animated SVG liquid wave + horizontal graduated ruler picker (5L–25L).
 */
export function TankOrbRuler({
  tankLiters,
  unitSystem,
  totalTankLoads,
  fullTanks,
  partialTankPercent,
  onChangeTankLiters,
}: TankOrbRulerProps) {
  const minL = 5;
  const maxL = 25;
  const clamped = Math.max(minL, Math.min(maxL, tankLiters));
  const fillPct = 20 + ((clamped - minL) / (maxL - minL)) * 68; // keeps wave nicely visible inside orb
  const waveY = 180 - (fillPct / 100) * 165;

  const displayCap =
    unitSystem === "imperial"
      ? `${litersToGallons(tankLiters).toFixed(1)} gal`
      : `${tankLiters.toFixed(tankLiters % 1 === 0 ? 0 : 1)} L`;

  return (
    <div className="space-y-5">
      {/* Animated Liquid-Fill Glass Orb */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="relative w-44 h-44 shrink-0 rounded-full border-4 border-white shadow-[0_18px_44px_rgba(12,36,26,0.14),inset_0_2px_10px_rgba(255,255,255,0.8)] bg-gradient-to-b from-[#EBF5EC] to-[#D4E8D9] overflow-hidden flex items-center justify-center">
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="orbLiquid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22C55E" />
                <stop offset="100%" stopColor="#0B2E25" />
              </linearGradient>
              <clipPath id="orbClip">
                <circle cx="90" cy="90" r="88" />
              </clipPath>
            </defs>

            <g clipPath="url(#orbClip)">
              {/* Back soft translucent wave */}
              <motion.path
                d={`M -180 ${waveY - 4} Q -135 ${waveY - 14}, -90 ${waveY - 4} T 0 ${waveY - 4} T 90 ${waveY - 4} T 180 ${waveY - 4} T 270 ${waveY - 4} T 360 ${waveY - 4} L 360 200 L -180 200 Z`}
                fill="rgba(213,245,73,0.45)"
                animate={{ x: [0, 90] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
              />
              {/* Front rich emerald liquid wave */}
              <motion.path
                d={`M -180 ${waveY} Q -135 ${waveY + 11}, -90 ${waveY} T 0 ${waveY} T 90 ${waveY} T 180 ${waveY} T 270 ${waveY} T 360 ${waveY} L 360 200 L -180 200 Z`}
                fill="url(#orbLiquid)"
                animate={{ x: [0, -90] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
              />
            </g>
          </svg>

          {/* Subtle glass specular reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 start-5 w-14 h-7 rounded-full bg-white/45 blur-[2px] -rotate-12"
          />

          {/* Centered Vessel Readout with high-contrast pill backing */}
          <div className="relative z-10 text-center px-3.5 py-2 rounded-2xl bg-[#0B2E25]/72 backdrop-blur-sm border border-white/25 shadow-sm">
            <div dir="ltr" className="telemetry-num text-2xl font-extrabold text-white leading-none">
              {displayCap}
            </div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#D5F549] mt-1">
              Knapsack Tank
            </div>
          </div>
        </div>

        {/* Live Estimated Tanks Needed Callout */}
        <div className="flex-1 w-full rounded-[24px] bg-[#0B2E25] text-white p-4 space-y-2">
          <div className="text-[11px] font-bold text-white/65 uppercase tracking-wide">
            Estimated Tanks Needed
          </div>
          <div dir="ltr" className="telemetry-num text-3xl font-extrabold text-[#D5F549] text-start">
            {totalTankLoads} load{totalTankLoads === 1 ? "" : "s"}
          </div>
          <div dir="ltr" className="text-xs font-medium text-white/85 telemetry-num text-start">
            {fullTanks} full
            {partialTankPercent > 0
              ? ` + 1 partial (${Math.round(partialTankPercent)}%)`
              : " (exact fit)"}
          </div>
          <div className="pt-1 flex flex-wrap gap-1.5">
            {TANK_PRESETS.map((preset) => {
              const active = Math.abs(tankLiters - preset.liters) < 0.2;
              return (
                <button
                  key={preset.label}
                  type="button"
                  dir="ltr"
                  onClick={() => onChangeTankLiters(preset.liters)}
                  className={`min-h-[48px] px-3.5 rounded-full text-xs font-bold telemetry-num transition-all cursor-pointer ${
                    active
                      ? "bg-[#D5F549] text-[#111615]"
                      : "bg-white/12 text-white hover:bg-white/20"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Horizontal Graduated Ruler Picker (5L to 25L) */}
      <div className="rounded-2xl bg-[#111615] p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-bold text-white/70">
          <span>Graduated Tank Ruler</span>
          <span dir="ltr" className="telemetry-num px-2.5 py-0.5 rounded-full bg-[#D5F549] text-[#111615]">
            {displayCap}
          </span>
        </div>

        <div className="relative pt-2 pb-1" dir="ltr">
          {/* Vertical tick marks */}
          <div className="flex items-end justify-between h-9 px-1" aria-hidden="true">
            {Array.from({ length: 21 }).map((_, idx) => {
              const val = minL + idx;
              const isMajor = val % 5 === 0;
              const isActive = Math.round(clamped) === val;
              return (
                <div key={val} className="flex flex-col items-center gap-1">
                  <span
                    className={`w-[2.5px] rounded-full transition-all ${
                      isActive
                        ? "h-8 bg-[#D5F549] shadow-[0_0_10px_rgba(213,245,73,0.8)]"
                        : isMajor
                          ? "h-6 bg-white/80"
                          : "h-3.5 bg-white/30"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <input
            type="range"
            min={minL}
            max={maxL}
            step="0.5"
            value={clamped}
            onChange={(e) => onChangeTankLiters(parseFloat(e.target.value))}
            aria-label="Knapsack tank capacity in liters"
            className="w-full h-3 mt-1 accent-[#D5F549] cursor-pointer"
          />

          <div className="flex items-center justify-between text-[10px] telemetry-num font-bold text-white/55 mt-1 px-0.5">
            <span>5 L</span>
            <span>10 L</span>
            <span>15 L</span>
            <span>20 L</span>
            <span>25 L</span>
          </div>
        </div>
      </div>
    </div>
  );
}
