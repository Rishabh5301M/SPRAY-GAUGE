"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ScanLine,
  Gauge,
  Footprints,
  Map as MapIcon,
  Beaker,
  SunMedium,
  Zap,
  ChevronDown,
  ChevronUp,
  Globe,
  Coins,
  Droplets,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import { LANGUAGES, getDictionary, getLanguageMeta } from "@/lib/i18n";
import { CURRENCIES, formatCurrency } from "@/lib/currencies";
import { litersToGallons, mlToFlOz } from "@/lib/units";

interface NavItem {
  href: string;
  key: "scan" | "nozzle" | "pace" | "field" | "mix";
  icon: React.ComponentType<{ className?: string }>;
  shortNumber: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", key: "scan", icon: ScanLine, shortNumber: "1" },
  { href: "/nozzle", key: "nozzle", icon: Gauge, shortNumber: "2" },
  { href: "/pace", key: "pace", icon: Footprints, shortNumber: "3" },
  { href: "/field", key: "field", icon: MapIcon, shortNumber: "4" },
  { href: "/mix", key: "mix", icon: Beaker, shortNumber: "5" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(true);

  const language = useCalibrationStore((s) => s.language);
  const currencyCode = useCalibrationStore((s) => s.currencyCode);
  const customCurrencySymbol = useCalibrationStore((s) => s.customCurrencySymbol);
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const highContrast = useCalibrationStore((s) => s.highContrast);
  const demoModeActive = useCalibrationStore((s) => s.demoModeActive);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);

  const setLanguage = useCalibrationStore((s) => s.setLanguage);
  const setCurrency = useCalibrationStore((s) => s.setCurrency);
  const setUnitSystem = useCalibrationStore((s) => s.setUnitSystem);
  const toggleHighContrast = useCalibrationStore((s) => s.toggleHighContrast);
  const loadJudgeDemoScenario = useCalibrationStore((s) => s.loadJudgeDemoScenario);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync <html> lang, dir (RTL for Arabic), and outdoor high-contrast class
  useEffect(() => {
    const html = document.documentElement;
    const meta = getLanguageMeta(language);
    html.lang = meta.code;
    html.dir = meta.dir;
    if (highContrast) {
      html.classList.add("high-contrast");
    } else {
      html.classList.remove("high-contrast");
    }
  }, [language, highContrast]);

  const dict = getDictionary(language);

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const tanksSummary = useMemo(() => {
    if (!telemetry.mixPlan) return "—";
    const { fullTanks, partialTankLiters, partialTankPercent } = telemetry.mixPlan;
    if (partialTankLiters > 0) {
      return `${fullTanks} + ${Math.round(partialTankPercent)}%`;
    }
    return `${fullTanks}`;
  }, [telemetry.mixPlan]);

  const doseSummary = useMemo(() => {
    if (!telemetry.mixPlan) return "—";
    const { chemicalPerFullTankSmallUnit, unit } = telemetry.mixPlan;
    if (unit === "kg/ha" || unit === "g/ha") {
      return `${Math.round(chemicalPerFullTankSmallUnit)} g`;
    }
    if (unitSystem === "imperial") {
      return `${mlToFlOz(chemicalPerFullTankSmallUnit).toFixed(1)} fl oz`;
    }
    return `${Math.round(chemicalPerFullTankSmallUnit)} mL`;
  }, [telemetry.mixPlan, unitSystem]);

  const tankWaterSummary = useMemo(() => {
    if (!telemetry.mixPlan) return "—";
    if (unitSystem === "imperial") {
      return `${litersToGallons(telemetry.mixPlan.totalSprayLiters).toFixed(1)} gal`;
    }
    return `${telemetry.mixPlan.totalSprayLiters.toFixed(0)} L`;
  }, [telemetry.mixPlan, unitSystem]);

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* DESKTOP FLOATING FROSTED TOP NAV */}
      <header className="hidden lg:block sticky top-4 z-40 px-4 max-w-[1440px] w-full mx-auto">
        <nav
          aria-label="Primary navigation"
          className="glass-card !bg-white/90 !rounded-full px-3 py-1.5 flex items-center justify-between gap-2 overflow-hidden"
        >
          {/* Brand Mark */}
          <Link
            href="/"
            className="flex items-center gap-2 min-h-[48px] px-1.5 rounded-full shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113F32]"
          >
            <span className="w-9 h-9 rounded-full bg-[#0B2E25] text-[#D5F549] flex items-center justify-center shadow-sm">
              <Droplets className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <div className="font-bold text-[14px] tracking-tight text-[#111615]">
                SprayGauge
              </div>
              <div className="hidden xl:block text-[10px] font-medium text-[#111615]/60 hc-muted whitespace-nowrap">
                {dict.brandTagline}
              </div>
            </div>
          </Link>

          {/* 5 Step Pill Links */}
          <div className="flex items-center gap-0.5 bg-[#0B2E25]/5 p-1 rounded-full shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative flex items-center gap-1.5 px-3 min-h-[44px] rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113F32] ${
                    isActive
                      ? "bg-[#111615] text-white shadow-sm"
                      : "text-[#111615]/80 hover:text-[#111615] hover:bg-white/60"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#D5F549]" : "text-[#113F32]"}`}
                    aria-hidden="true"
                  />
                  <span>{dict.nav[item.key]}</span>
                </Link>
              );
            })}
          </div>

          {/* Global Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Language Dropdown */}
            <label className="relative flex items-center h-[44px]">
              <span className="sr-only">{dict.controls.language}</span>
              <Globe className="w-3.5 h-3.5 text-[#113F32] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as typeof language)}
                aria-label={dict.controls.language}
                className="h-[44px] max-w-[108px] ps-7 pe-2 py-0 leading-[42px] rounded-full bg-white/90 border border-[#111615]/10 text-xs font-semibold text-[#111615] cursor-pointer whitespace-nowrap hover:bg-white focus-visible:outline-2 focus-visible:outline-[#113F32]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </label>

            {/* Currency Dropdown */}
            <label className="relative flex items-center h-[44px]">
              <span className="sr-only">{dict.controls.currency}</span>
              <Coins className="w-3.5 h-3.5 text-[#113F32] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <select
                value={currencyCode}
                onChange={(e) => setCurrency(e.target.value)}
                aria-label={dict.controls.currency}
                className="h-[44px] max-w-[102px] ps-7 pe-2 py-0 leading-[42px] rounded-full bg-white/90 border border-[#111615]/10 text-xs font-semibold text-[#111615] cursor-pointer whitespace-nowrap hover:bg-white focus-visible:outline-2 focus-visible:outline-[#113F32]"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} ({cur.symbol})
                  </option>
                ))}
              </select>
            </label>

            {/* Metric / Imperial Toggle */}
            <div
              role="group"
              aria-label="Unit system"
              className="flex items-center p-0.5 rounded-full bg-[#111615]/5 border border-[#111615]/10"
            >
              <button
                type="button"
                onClick={() => setUnitSystem("metric")}
                aria-pressed={unitSystem === "metric"}
                className={`px-2.5 min-h-[38px] rounded-full text-xs font-bold transition-colors ${
                  unitSystem === "metric"
                    ? "bg-[#111615] text-white"
                    : "text-[#111615]/70 hover:text-[#111615]"
                }`}
              >
                M
              </button>
              <button
                type="button"
                onClick={() => setUnitSystem("imperial")}
                aria-pressed={unitSystem === "imperial"}
                className={`px-2.5 min-h-[38px] rounded-full text-xs font-bold transition-colors ${
                  unitSystem === "imperial"
                    ? "bg-[#111615] text-white"
                    : "text-[#111615]/70 hover:text-[#111615]"
                }`}
              >
                Imp
              </button>
            </div>

            {/* Outdoor High Contrast Toggle */}
            <button
              type="button"
              onClick={toggleHighContrast}
              aria-pressed={highContrast}
              aria-label={dict.controls.outdoorContrast}
              title={dict.controls.outdoorContrast}
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center border transition-colors ${
                highContrast
                  ? "bg-[#0A0F0D] text-[#D5F549] border-[#0A0F0D]"
                  : "bg-white/85 text-[#111615] border-[#111615]/10 hover:bg-white"
              }`}
            >
              <SunMedium className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Demo: Worn Nozzle Glowing Electric-Lime Pill */}
            <button
              type="button"
              onClick={loadJudgeDemoScenario}
              className="lime-glow-btn min-h-[44px] px-3.5 rounded-full bg-[#D5F549] text-[#111615] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:brightness-95 active:scale-[0.98] transition-transform"
            >
              <Zap className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{dict.controls.demoWornNozzle}</span>
            </button>
          </div>
        </nav>
      </header>

      {/* MOBILE COMPACT FROSTED TOP HEADER */}
      <header className="lg:hidden sticky top-0 z-40 px-3 pt-3">
        <div className="glass-card !bg-white/90 !rounded-[22px] px-3 py-2 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 min-h-[48px]">
            <span className="w-9 h-9 rounded-full bg-[#0B2E25] text-[#D5F549] flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-bold text-sm tracking-tight text-[#111615]">
              SprayGauge
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as typeof language)}
              aria-label={dict.controls.language}
              className="h-[48px] px-2.5 py-0 leading-[46px] rounded-full bg-white/90 border border-[#111615]/10 text-xs font-bold text-[#111615]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.code.toUpperCase()}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleHighContrast}
              aria-pressed={highContrast}
              aria-label={dict.controls.outdoorContrast}
              className={`min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center border ${
                highContrast
                  ? "bg-[#0A0F0D] text-[#D5F549] border-[#0A0F0D]"
                  : "bg-white/80 text-[#111615] border-[#111615]/10"
              }`}
            >
              <SunMedium className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={loadJudgeDemoScenario}
              aria-label={dict.controls.demoWornNozzle}
              className="lime-glow-btn min-h-[48px] px-3 rounded-full bg-[#D5F549] text-[#111615] font-bold text-xs flex items-center gap-1"
            >
              <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* STICKY COLLAPSIBLE LIVE MINI-TELEMETRY PILL */}
      <div className="sticky top-[78px] lg:top-[84px] z-30 px-4 lg:px-6 max-w-[1440px] w-full mx-auto mt-3 flex justify-end pointer-events-none">
        <div className="pointer-events-auto">
          <div className="obsidian-card !rounded-full px-3 py-1.5 flex items-center gap-2 text-xs shadow-lg">
            <button
              type="button"
              onClick={() => setTelemetryOpen((o) => !o)}
              aria-expanded={telemetryOpen}
              className="min-h-[36px] flex items-center gap-1.5 font-semibold text-[#D5F549] px-1 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#D5F549]" />
              <span>{demoModeActive ? "DEMO LIVE" : "LIVE"}</span>
              {telemetryOpen ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {telemetryOpen && mounted && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-3 overflow-hidden whitespace-nowrap pe-2"
                >
                  <span className="h-4 w-px bg-white/20" aria-hidden="true" />
                  <span className="flex items-baseline gap-1">
                    <span className="text-white/60 hc-muted">{dict.telemetry.tanks}:</span>
                    <span className="telemetry-num font-bold text-white">{tanksSummary}</span>
                  </span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-white/60 hc-muted">{dict.telemetry.dosePerTank}:</span>
                    <span className="telemetry-num font-bold text-[#D5F549]">{doseSummary}</span>
                  </span>
                  <span className="hidden sm:flex items-baseline gap-1">
                    <span className="text-white/60 hc-muted">Total:</span>
                    <span className="telemetry-num font-semibold text-white/90">{tankWaterSummary}</span>
                  </span>
                  {telemetry.mixPlan && (
                    <span className="hidden md:flex items-baseline gap-1">
                      <span className="text-white/60 hc-muted">{dict.telemetry.savings}:</span>
                      <span className="telemetry-num font-bold text-[#B9F3CC]">
                        {formatCurrency(
                          telemetry.mixPlan.moneySaved,
                          currencyCode,
                          customCurrencySymbol
                        )}
                      </span>
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* MAIN PAGE CONTENT */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-6 pt-5 pb-28 lg:pb-12">
        {children}
      </main>

      {/* MOBILE FLOATING JET-BLACK BOTTOM PILL DOCK */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-4 inset-x-3 z-50 max-w-md mx-auto"
      >
        <div className="obsidian-card !rounded-full px-2 py-2 flex items-center justify-between gap-1 shadow-[0_20px_50px_rgba(11,46,37,0.35)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                aria-label={dict.nav[item.key]}
                className={`relative flex-1 min-h-[48px] min-w-[48px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? "text-[#111615]" : "text-white/75 hover:text-white"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#D5F549] shadow-[0_0_20px_rgba(213,245,73,0.45)]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-5 h-5" aria-hidden="true" />
                <span className="relative z-10 text-[10px] font-bold leading-none">
                  {item.shortNumber}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
