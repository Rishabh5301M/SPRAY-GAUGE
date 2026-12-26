"use client";

import React from "react";
import { motion } from "framer-motion";
import { WifiOff, Globe2, ShieldCheck, Zap } from "lucide-react";
import { useCalibrationStore } from "@/store/useCalibrationStore";
import { getDictionary } from "@/lib/i18n";

export function SunlitHeroBanner() {
  const language = useCalibrationStore((s) => s.language);
  const demoModeActive = useCalibrationStore((s) => s.demoModeActive);
  const loadJudgeDemoScenario = useCalibrationStore((s) => s.loadJudgeDemoScenario);
  const dict = getDictionary(language);

  return (
    <section
      aria-label="SprayGauge introduction"
      className="relative overflow-hidden rounded-[32px] border border-white/80 shadow-[0_18px_50px_rgba(12,36,26,0.12)] min-h-[260px] sm:min-h-[290px] flex flex-col justify-end"
    >
      {/* Pure CSS + Layered SVG Sunlit Terraced Field Horizon (100% offline) */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(175deg, #F6E6C6 0%, #E7F0D3 34%, #B5DC9E 64%, #3D7A58 100%)",
        }}
      />

      {/* Warm sunlit solar halo */}
      <div
        aria-hidden="true"
        className="absolute -top-24 end-[-8%] w-[380px] h-[380px] rounded-full opacity-75 blur-2xl pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(255,235,176,0.95) 0%, rgba(255,198,125,0.45) 45%, transparent 72%)",
        }}
      />

      {/* Soft lime atmospheric mist left */}
      <div
        aria-hidden="true"
        className="absolute -top-16 -start-16 w-[320px] h-[320px] rounded-full opacity-60 blur-3xl pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(213,245,73,0.5) 0%, rgba(185,243,204,0.2) 55%, transparent 75%)",
        }}
      />

      {/* Layered Terraced Green Hills SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[78%] pointer-events-none"
      >
        <defs>
          <linearGradient id="hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9BC47E" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#5C9460" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="hill-mid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B7A54" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#1B563F" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="hill-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#144435" />
            <stop offset="100%" stopColor="#0B2E25" />
          </linearGradient>
        </defs>

        {/* Distant sunlit terrace */}
        <path
          d="M0,128 C220,76 410,164 680,126 C950,88 1190,148 1440,94 L1440,320 L0,320 Z"
          fill="url(#hill-far)"
        />
        {/* Mid terrace contour lines */}
        <path
          d="M0,174 C280,124 520,210 820,162 C1080,120 1290,180 1440,146 L1440,320 L0,320 Z"
          fill="url(#hill-mid)"
        />
        {/* Crop row texture strokes */}
        <path
          d="M0,192 C280,142 520,226 820,178 C1080,136 1290,196 1440,162"
          fill="none"
          stroke="#D5F549"
          strokeOpacity="0.16"
          strokeWidth="2"
        />
        <path
          d="M0,212 C280,162 520,244 820,198 C1080,156 1290,216 1440,182"
          fill="none"
          stroke="#D5F549"
          strokeOpacity="0.12"
          strokeWidth="1.5"
        />
        {/* Foreground deep botanical terrace */}
        <path
          d="M0,228 C340,190 610,262 940,216 C1160,186 1320,228 1440,206 L1440,320 L0,320 Z"
          fill="url(#hill-near)"
        />
      </svg>

      {/* Dark readability scrim + soft frosted mist fade along bottom edge */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(105deg, rgba(11,46,37,0.82) 0%, rgba(11,46,37,0.58) 48%, rgba(11,46,37,0.20) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-16 pointer-events-none"
        style={{
          background:
            "linear-gradient(to top, rgba(244,246,241,0.18), transparent)",
        }}
      />

      {/* Foreground Content */}
      <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="space-y-3 max-w-2xl"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] font-bold tracking-wide">
              <WifiOff className="w-3.5 h-3.5 text-[#D5F549]" aria-hidden="true" />
              <span>Offline PWA Ready</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] font-bold tracking-wide">
              <Globe2 className="w-3.5 h-3.5 text-[#D5F549]" aria-hidden="true" />
              <span>19 Global Land Units</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] font-bold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D5F549]" aria-hidden="true" />
              <span>WHO Safety Check</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.08] text-white">
            Precision Spraying.{" "}
            <span className="text-[#D5F549]">Zero Guesswork.</span> Zero Waste.
          </h1>

          <p className="text-white/90 text-sm sm:text-base max-w-xl leading-relaxed font-medium">
            {dict.brandTagline} for smallholder farmers worldwide — scan any bottle label, check WHO hazards, and calibrate your knapsack sprayer in under two minutes with zero login.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
          className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0"
        >
          <button
            type="button"
            onClick={loadJudgeDemoScenario}
            className="lime-glow-btn min-h-[48px] px-5 rounded-full bg-[#D5F549] text-[#111615] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-95 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>
              {demoModeActive ? "Worn-Nozzle Demo Active" : "Load Worn-Nozzle Demo"}
            </span>
          </button>
          <span className="text-[11px] font-medium text-white/80 text-center lg:text-end">
            Simulates a +28% worn nozzle on 2.2 acres of maize
          </span>
        </motion.div>
      </div>
    </section>
  );
}
