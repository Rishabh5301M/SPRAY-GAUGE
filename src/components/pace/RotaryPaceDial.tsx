"use client";

import React from "react";
import { motion } from "framer-motion";
import { Play, Pause, Minus, Plus } from "lucide-react";

interface RotaryPaceDialProps {
  spm: number;
  speedDisplay: string;
  isPlaying: boolean;
  activeBeat: number; // -1 when stopped, 0..3 when playing
  onTogglePlay: () => void;
  onChangeSpm: (nextSpm: number) => void;
}

/**
 * Sculpted alabaster hardware rotary pace dial (40 to 140 steps/min).
 */
export function RotaryPaceDial({
  spm,
  speedDisplay,
  isPlaying,
  activeBeat,
  onTogglePlay,
  onChangeSpm,
}: RotaryPaceDialProps) {
  const minSpm = 40;
  const maxSpm = 140;
  const clamped = Math.max(minSpm, Math.min(maxSpm, Math.round(spm)));

  const cx = 160;
  const cy = 160;
  const startDeg = 135;
  const sweepDeg = 270;
  const totalTicks = 50;

  const progress = (clamped - minSpm) / (maxSpm - minSpm);
  const pointerDeg = startDeg + progress * sweepDeg;

  const degToRad = (deg: number) => (deg * Math.PI) / 180;

  const labeledValues = [40, 60, 80, 100, 120, 140];

  return (
    <div className="w-full max-w-[340px] mx-auto flex flex-col items-center gap-4 py-1">
      {/* Subtle sculpted hardware outer shadow disk */}
      <div className="relative w-[290px] h-[290px] sm:w-[316px] sm:h-[316px] rounded-full bg-gradient-to-br from-white via-[#F4F6F1] to-[#E3E9DE] border border-white shadow-[0_20px_48px_rgba(12,36,26,0.12),inset_0_2px_6px_rgba(255,255,255,0.9)] flex items-center justify-center">
        <svg viewBox="0 0 320 320" className="w-full h-full">
          {/* Outer bezel ticks (40 -> 140 spm) */}
          {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
            const frac = idx / totalTicks;
            const deg = startDeg + frac * sweepDeg;
            const rad = degToRad(deg);
            const val = minSpm + frac * (maxSpm - minSpm);
            const isMajor = idx % 10 === 0;
            const innerR = isMajor ? 114 : 121;
            const outerR = 132;
            const isLit = val <= clamped + 0.5;

            return (
              <line
                key={idx}
                x1={cx + innerR * Math.cos(rad)}
                y1={cy + innerR * Math.sin(rad)}
                x2={cx + outerR * Math.cos(rad)}
                y2={cy + outerR * Math.sin(rad)}
                stroke={
                  isLit
                    ? isPlaying
                      ? "#F97316"
                      : "#113F32"
                    : "rgba(17,22,21,0.16)"
                }
                strokeWidth={isMajor ? 2.8 : 1.5}
                strokeLinecap="round"
              />
            );
          })}

          {/* Numbered scale labels */}
          {labeledValues.map((val) => {
            const frac = (val - minSpm) / (maxSpm - minSpm);
            const deg = startDeg + frac * sweepDeg;
            const rad = degToRad(deg);
            const r = 146;
            return (
              <text
                key={val}
                x={cx + r * Math.cos(rad)}
                y={cy + r * Math.sin(rad) + 3}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="monospace"
                fill="rgba(17,22,21,0.55)"
              >
                {val}
              </text>
            );
          })}

          {/* Live rotating indicator tick */}
          <motion.g
            initial={false}
            animate={{ rotate: pointerDeg }}
            transition={{ type: "spring", stiffness: 180, damping: 22 }}
            style={{ originX: `${cx}px`, originY: `${cy}px` }}
          >
            <rect
              x={cx + 88}
              y={cy - 3}
              width="24"
              height="6"
              rx="3"
              fill={isPlaying ? "#F97316" : "#16A34A"}
            />
          </motion.g>
        </svg>

        {/* Inner Sculpted Tactile Center Hub */}
        <motion.div
          animate={
            isPlaying && activeBeat >= 0
              ? {
                  scale: activeBeat === 0 ? [1, 1.045, 1] : [1, 1.02, 1],
                }
              : { scale: 1 }
          }
          transition={{ duration: 0.18 }}
          className="absolute w-[172px] h-[172px] sm:w-[184px] sm:h-[184px] rounded-full bg-white/95 border border-white shadow-[0_12px_30px_rgba(12,36,26,0.10),inset_0_-2px_6px_rgba(12,36,26,0.05)] flex flex-col items-center justify-center text-center px-3"
        >
          <span className="text-[10px] font-bold tracking-widest text-[#111615]/50 uppercase">
            Target Cadence
          </span>
          <div className="telemetry-num text-5xl font-extrabold tracking-tight text-[#111615] leading-none mt-1">
            {clamped}
          </div>
          <span className="text-xs font-bold text-[#113F32] mt-1">steps / min</span>
          <div dir="ltr" className="mt-2.5 px-2.5 py-1 rounded-full bg-[#F4F6F1] border border-[#111615]/10 text-[10px] font-bold text-[#111615] telemetry-num whitespace-nowrap">
            {speedDisplay}
          </div>
        </motion.div>
      </div>

      {/* Hardware Transport Row cleanly below dial (zero overlap with tick labels) */}
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => onChangeSpm(Math.max(minSpm, clamped - 2))}
          aria-label="Decrease steps per minute"
          className="w-12 h-12 rounded-full bg-[#111615] text-white flex items-center justify-center shadow-lg border-2 border-white hover:bg-[#0B2E25] cursor-pointer active:scale-95"
        >
          <Minus className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? "Pause metronome" : "Start metronome"}
          className={`w-[60px] h-[60px] rounded-full flex items-center justify-center text-white shadow-xl ring-4 ring-white transition-all cursor-pointer active:scale-95 ${
            isPlaying
              ? "bg-[#F97316] shadow-[0_0_24px_rgba(249,115,22,0.55)] hover:bg-[#EA580C]"
              : "bg-[#16A34A] shadow-[0_0_20px_rgba(22,163,74,0.38)] hover:bg-[#15803D]"
          }`}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 fill-current" aria-hidden="true" />
          ) : (
            <Play className="w-6 h-6 fill-current ms-0.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onChangeSpm(Math.min(maxSpm, clamped + 2))}
          aria-label="Increase steps per minute"
          className="w-12 h-12 rounded-full bg-[#111615] text-[#D5F549] flex items-center justify-center shadow-lg border-2 border-white hover:bg-[#0B2E25] cursor-pointer active:scale-95"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
