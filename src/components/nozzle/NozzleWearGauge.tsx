"use client";

import React from "react";
import { motion } from "framer-motion";
import type { NozzleWearStatus } from "@/lib/agronomy";

interface NozzleWearGaugeProps {
  wearPercent: number;
  status: NozzleWearStatus;
}

/**
 * 240-degree precision radial tick-mark wear gauge built from 60 crisp SVG ticks.
 * Domain: -10% (left, 150°) to +40% (right, 390°).
 * Color zones:
 *   - <= 10%: bright emerald (#22C55E / #34D399)
 *   - > 10% to <= 15%: warm amber (#F59E0B)
 *   - > 15%: crimson red (#EF4444)
 */
export function NozzleWearGauge({ wearPercent, status }: NozzleWearGaugeProps) {
  const cx = 180;
  const cy = 162;
  const outerR = 134;
  const totalTicks = 60;
  const startDeg = 150;
  const sweepDeg = 240;
  const minVal = -10;
  const maxVal = 40;

  const clampedVal =
    status === "not_measured" ? minVal : Math.max(minVal, Math.min(maxVal, wearPercent));
  const progress = (clampedVal - minVal) / (maxVal - minVal);
  const needleDeg = startDeg + progress * sweepDeg;

  const statusMeta =
    status === "not_measured"
      ? { label: "NOT MEASURED", color: "#94A3B8", pillBg: "rgba(148,163,184,0.22)", pillText: "#E2E8F0" }
      : status === "replace"
        ? { label: "REPLACE TIP", color: "#EF4444", pillBg: "rgba(239,68,68,0.22)", pillText: "#FECACA" }
        : status === "warning"
          ? { label: "WORN • WATCH", color: "#F59E0B", pillBg: "rgba(245,158,11,0.24)", pillText: "#FDE68A" }
          : { label: "HEALTHY TIP", color: "#34D399", pillBg: "rgba(52,211,153,0.22)", pillText: "#A7F3D0" };

  const degToRad = (deg: number) => (deg * Math.PI) / 180;

  const tickColorForValue = (val: number) => {
    if (val > 15) return "#EF4444";
    if (val > 10) return "#F59E0B";
    return "#34D399";
  };

  const formattedPct =
    status === "not_measured"
      ? "—"
      : `${wearPercent >= 0 ? "+" : ""}${wearPercent.toFixed(1)}%`;

  return (
    <div className="w-full max-w-[360px] mx-auto flex flex-col items-center">
      <svg
        viewBox="0 0 360 250"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Nozzle wear gauge showing ${formattedPct}, status ${statusMeta.label}`}
      >
        <defs>
          <filter id="gaugeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle inner arc track */}
        <circle
          cx={cx}
          cy={cy}
          r={100}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1.5"
        />

        {/* 60 crisp radial tick marks */}
        {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
          const frac = idx / totalTicks;
          const deg = startDeg + frac * sweepDeg;
          const rad = degToRad(deg);
          const tickVal = minVal + frac * (maxVal - minVal);
          const isMajor = idx % 6 === 0;
          const innerR = isMajor ? 111 : 119;

          const x1 = cx + innerR * Math.cos(rad);
          const y1 = cy + innerR * Math.sin(rad);
          const x2 = cx + outerR * Math.cos(rad);
          const y2 = cy + outerR * Math.sin(rad);

          const isLit = tickVal <= clampedVal + 0.05;
          const color = tickColorForValue(tickVal);

          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isLit ? color : "rgba(255,255,255,0.18)"}
              strokeWidth={isMajor ? 3.2 : 1.75}
              strokeLinecap="round"
              style={{
                transition: "stroke 240ms ease, opacity 240ms ease",
                opacity: isLit ? 1 : 0.6,
              }}
            />
          );
        })}

        {/* Threshold Labels */}
        <text x={cx - 102} y={cy + 78} fill="rgba(255,255,255,0.55)" fontSize="10" fontFamily="monospace" textAnchor="middle">
          -10%
        </text>
        <text x={cx} y={cy - 142} fill="rgba(255,255,255,0.65)" fontSize="10" fontFamily="monospace" textAnchor="middle">
          +15%
        </text>
        <text x={cx + 102} y={cy + 78} fill="rgba(255,255,255,0.55)" fontSize="10" fontFamily="monospace" textAnchor="middle">
          +40%
        </text>

        {/* Animated Indicator Needle */}
        <motion.g
          initial={false}
          animate={{ rotate: needleDeg }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
          style={{ originX: `${cx}px`, originY: `${cy}px` }}
        >
          <line
            x1={cx - 12}
            y1={cy}
            x2={cx + 96}
            y2={cy}
            stroke="#D5F549"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#gaugeGlow)"
          />
          <circle cx={cx + 96} cy={cy} r="4" fill="#D5F549" />
        </motion.g>

        {/* Center Pivot Hub */}
        <circle cx={cx} cy={cy} r="9" fill="#111615" stroke="#D5F549" strokeWidth="2.5" />
      </svg>

      {/* Bold Telemetry Readout positioned cleanly below the pivot hub */}
      <div className="-mt-10 relative z-10 flex flex-col items-center text-center pointer-events-none">
        <div
          className="telemetry-num text-4xl sm:text-[42px] font-extrabold tracking-tight leading-none"
          style={{
            color:
              status === "not_measured"
                ? "#E2E8F0"
                : status === "healthy"
                  ? "#D5F549"
                  : status === "warning"
                    ? "#FDE68A"
                    : "#FCA5A5",
          }}
        >
          {formattedPct}
        </div>
        <div
          className="mt-2 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wider border border-white/15 whitespace-nowrap"
          style={{ backgroundColor: statusMeta.pillBg, color: statusMeta.pillText }}
        >
          {statusMeta.label}
        </div>
      </div>
    </div>
  );
}
