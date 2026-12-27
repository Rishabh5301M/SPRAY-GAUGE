"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import {
  ScanLine,
  Gauge,
  Footprints,
  Map as MapIcon,
  Beaker,
  SunMedium,
  Zap,
  Globe,
  Coins,
  Droplets,
  Wifi,
  WifiOff,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Type,
} from "lucide-react";
import { useCalibrationStore } from "@/store/useCalibrationStore";
import { LANGUAGES, getDictionary, getLanguageMeta } from "@/lib/i18n";
import { CURRENCIES } from "@/lib/currencies";
import { verifyOfflineCache, type OfflineCacheReport } from "@/lib/sw-check";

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
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [clearToast, setClearToast] = useState<string | null>(null);
  const [cacheReport, setCacheReport] = useState<OfflineCacheReport | null>(null);

  const language = useCalibrationStore((s) => s.language);
  const currencyCode = useCalibrationStore((s) => s.currencyCode);
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const highContrast = useCalibrationStore((s) => s.highContrast);
  const largeText = useCalibrationStore((s) => s.largeText);
  const isSimulatedDemo = useCalibrationStore((s) => s.isSimulatedDemo);
  const scan = useCalibrationStore((s) => s.scan);

  const setLanguage = useCalibrationStore((s) => s.setLanguage);
  const setCurrency = useCalibrationStore((s) => s.setCurrency);
  const setUnitSystem = useCalibrationStore((s) => s.setUnitSystem);
  const toggleHighContrast = useCalibrationStore((s) => s.toggleHighContrast);
  const toggleLargeText = useCalibrationStore((s) => s.toggleLargeText);
  const loadJudgeDemoScenario = useCalibrationStore((s) => s.loadJudgeDemoScenario);
  const clearAllLocalData = useCalibrationStore((s) => s.clearAllLocalData);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    verifyOfflineCache().then(setCacheReport).catch(() => {});
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Sync <html> lang, dir (RTL for Arabic), high-contrast, and large-text mode
  useEffect(() => {
    const html = document.documentElement;
    const meta = getLanguageMeta(language);
    html.lang = meta.code;
    html.dir = meta.dir;
    html.classList.toggle("high-contrast", highContrast);
    html.classList.toggle("text-large", largeText);
  }, [language, highContrast, largeText]);

  const dict = getDictionary(language);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* DESKTOP FLOATING TOP NAV (calm, outdoor-legible, 48px touch targets) */}
        <header className="hidden lg:block sticky top-3 z-40 px-4 max-w-[1440px] w-full mx-auto">
          <nav
            aria-label="Primary navigation"
            className="glass-card !rounded-[20px] px-3 py-2 flex items-center justify-between gap-2 overflow-hidden"
          >
            {/* Brand Mark */}
            <Link
              href="/"
              className="flex items-center gap-2 min-h-[48px] px-2 rounded-xl shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113F32]"
            >
              <span className="w-9 h-9 rounded-full bg-[#0B2E25] text-[#D5F549] flex items-center justify-center shrink-0">
                <Droplets className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <div className="font-bold text-[14px] tracking-tight text-[#111615]">
                  SprayGauge
                </div>
                <div className="hidden xl:block text-[10px] font-medium text-[#111615]/70 hc-muted whitespace-nowrap">
                  {dict.brandTagline}
                </div>
              </div>
            </Link>

            {/* 5 Step Pill Links */}
            <div className="flex items-center gap-1 bg-[#0B2E25]/6 p-1 rounded-2xl shrink-0">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-1.5 px-3 min-h-[48px] rounded-xl text-[13px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113F32] ${
                      isActive
                        ? "bg-[#111615] text-white"
                        : "text-[#111615]/85 hover:text-[#111615] hover:bg-white/80"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-[#D5F549]" : "text-[#113F32]"}`}
                      aria-hidden="true"
                    />
                    <span>{dict.nav[item.key]}</span>
                  </Link>
                );
              })}
            </div>

            {/* Global Controls — all >= 48px */}
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="relative flex items-center h-[48px]">
                <span className="sr-only">{dict.controls.language}</span>
                <Globe className="w-4 h-4 text-[#113F32] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as typeof language)}
                  aria-label={dict.controls.language}
                  className="h-[48px] max-w-[104px] ps-8 pe-2 py-0 leading-[46px] rounded-xl bg-white border border-[#111615]/14 text-xs font-semibold text-[#111615] cursor-pointer whitespace-nowrap hover:bg-[#F4F6F1] focus-visible:outline-2 focus-visible:outline-[#113F32]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="relative flex items-center h-[48px]">
                <span className="sr-only">{dict.controls.currency}</span>
                <Coins className="w-4 h-4 text-[#113F32] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <select
                  value={currencyCode}
                  onChange={(e) => setCurrency(e.target.value)}
                  aria-label={dict.controls.currency}
                  className="h-[48px] max-w-[98px] ps-8 pe-2 py-0 leading-[46px] rounded-xl bg-white border border-[#111615]/14 text-xs font-semibold text-[#111615] cursor-pointer whitespace-nowrap hover:bg-[#F4F6F1] focus-visible:outline-2 focus-visible:outline-[#113F32]"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.code} ({cur.symbol})
                    </option>
                  ))}
                </select>
              </label>

              <div
                role="group"
                aria-label="Unit system"
                className="flex items-center p-0.5 rounded-xl bg-[#111615]/6 border border-[#111615]/12"
              >
                <button
                  type="button"
                  onClick={() => setUnitSystem("metric")}
                  aria-pressed={unitSystem === "metric"}
                  className={`min-w-[44px] min-h-[44px] px-2 rounded-lg text-xs font-bold transition-colors ${
                    unitSystem === "metric"
                      ? "bg-[#111615] text-white"
                      : "text-[#111615]/75 hover:text-[#111615]"
                  }`}
                >
                  M
                </button>
                <button
                  type="button"
                  onClick={() => setUnitSystem("imperial")}
                  aria-pressed={unitSystem === "imperial"}
                  className={`min-w-[44px] min-h-[44px] px-2 rounded-lg text-xs font-bold transition-colors ${
                    unitSystem === "imperial"
                      ? "bg-[#111615] text-white"
                      : "text-[#111615]/75 hover:text-[#111615]"
                  }`}
                >
                  Imp
                </button>
              </div>

              <button
                type="button"
                onClick={toggleLargeText}
                aria-pressed={largeText}
                aria-label={largeText ? "Use normal text size" : "Use large text size"}
                title={largeText ? "Normal text" : "Large text"}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center border text-xs font-extrabold transition-colors cursor-pointer ${
                  largeText
                    ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                    : "bg-white text-[#111615] border-[#111615]/14 hover:bg-[#F4F6F1]"
                }`}
              >
                <Type className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={toggleHighContrast}
                aria-pressed={highContrast}
                aria-label={dict.controls.outdoorContrast}
                title={dict.controls.outdoorContrast}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                  highContrast
                    ? "bg-[#0A0F0D] text-[#D5F549] border-[#0A0F0D]"
                    : "bg-white text-[#111615] border-[#111615]/14 hover:bg-[#F4F6F1]"
                }`}
              >
                <SunMedium className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={loadJudgeDemoScenario}
                className="lime-glow-btn min-h-[48px] px-3.5 rounded-xl bg-[#D5F549] text-[#111615] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:brightness-95 active:scale-[0.98] transition-transform"
              >
                <Zap className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>{dict.controls.demoWornNozzle}</span>
              </button>
            </div>
          </nav>
        </header>

        {/* MOBILE COMPACT HEADER */}
        <header className="lg:hidden sticky top-0 z-40 px-3 pt-3">
          <div className="glass-card !rounded-[18px] px-3 py-2 flex items-center justify-between gap-2">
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
                className="h-[48px] px-2.5 py-0 leading-[46px] rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.code.toUpperCase()}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={toggleLargeText}
                aria-pressed={largeText}
                aria-label={largeText ? "Use normal text size" : "Use large text size"}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center border ${
                  largeText
                    ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                    : "bg-white text-[#111615] border-[#111615]/14"
                }`}
              >
                <Type className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={toggleHighContrast}
                aria-pressed={highContrast}
                aria-label={dict.controls.outdoorContrast}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center border ${
                  highContrast
                    ? "bg-[#0A0F0D] text-[#D5F549] border-[#0A0F0D]"
                    : "bg-white text-[#111615] border-[#111615]/14"
                }`}
              >
                <SunMedium className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* CALM, COMPACT STATUS BAR (Connection + Verified Label State) */}
        <div className="px-4 lg:px-6 max-w-[1320px] w-full mx-auto mt-3 flex flex-wrap items-center justify-end gap-2">
          <span
            className={`min-h-[40px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 ${
              scan.labelVerified
                ? "bg-[#F0FDF4] text-[#166534] border-[#86EFAC]"
                : "bg-[#FFFBEB] text-[#92400E] border-[#FCD34D]"
            }`}
          >
            {scan.labelVerified ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{scan.labelVerified ? "Label verified" : "Check label"}</span>
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOfflineOpen((o) => !o)}
              aria-expanded={offlineOpen}
              aria-label={dict.offline.statusButton}
              className={`min-h-[48px] px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isOnline
                  ? "bg-white text-[#0B2E25] border-[#111615]/14 hover:bg-[#F4F6F1]"
                  : "bg-[#FEF2F2] text-[#7F1D1D] border-[#DC2626]"
              }`}
            >
              {isOnline ? (
                <Wifi className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
              )}
              <span>{isOnline ? dict.offline.onlineLabel : dict.offline.offlineLabel}</span>
            </button>

            <AnimatePresence>
              {offlineOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                  role="dialog"
                  aria-label={dict.offline.statusButton}
                  className="absolute end-0 mt-2 w-72 rounded-2xl bg-white border border-[#111615]/15 shadow-xl p-4 text-xs text-[#111615] space-y-3 z-50"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>{dict.offline.statusButton}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] ${
                        isOnline
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : "bg-[#FEE2E2] text-[#991B1B]"
                      }`}
                    >
                      {isOnline ? dict.offline.onlineLabel : dict.offline.offlineLabel}
                    </span>
                  </div>
                  <div className="space-y-2 border-t border-[#111615]/10 pt-2.5">
                    <div>
                      <div className="font-bold">{dict.offline.engineTitle}</div>
                      <div className={cacheReport?.allCached ? "text-[#166534] font-semibold" : "text-[#92400E] font-semibold"}>
                        {cacheReport?.allCached
                          ? `Verified cached (${cacheReport.cachedRoutes.length}/5 routes)`
                          : `Not fully cached yet (${cacheReport?.cachedRoutes.length ?? 0}/5 routes)`}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold">{dict.offline.ocrTitle}</div>
                      <div className="text-[#92400E] font-semibold">{dict.offline.ocrValue}</div>
                    </div>
                    <div>
                      <div className="font-bold">{dict.offline.aiTitle}</div>
                      <div className="text-[#1E40AF] font-semibold">{dict.offline.aiValue}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await clearAllLocalData();
                      setOfflineOpen(false);
                      setClearToast(dict.controls.clearedToast);
                      window.setTimeout(() => setClearToast(null), 3000);
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/35 text-[#991B1B] font-bold flex items-center justify-center gap-1.5 hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>{dict.controls.clearLocalData}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* MAIN PAGE CONTENT */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-6 pt-4 pb-28 lg:pb-12">
          {isSimulatedDemo && (
            <div
              role="alert"
              className="mb-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#D97706] text-[#78350F] px-4 py-3 text-xs sm:text-sm font-extrabold flex items-center justify-between gap-3"
            >
              <span>SIMULATED DEMO DATA — Sample figures only. Not a real bottle or physical catch test.</span>
            </div>
          )}
          {clearToast && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-2xl bg-[#0B2E25] text-[#D5F549] px-4 py-3 text-xs font-bold"
            >
              {clearToast}
            </div>
          )}
          {children}
        </main>

        {/* MOBILE BOTTOM DOCK (48px+ touch targets) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-3 inset-x-3 z-50 max-w-md mx-auto"
        >
          <div className="obsidian-card !rounded-[22px] px-2 py-1.5 flex items-center justify-between gap-1">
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
                  className={`relative flex-1 min-h-[48px] min-w-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? "bg-[#D5F549] text-[#111615]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] font-bold leading-none">
                    {item.shortNumber}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}
