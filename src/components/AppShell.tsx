"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import {
  Droplets,
  Wifi,
  WifiOff,
  Settings,
  Trash2,
  CheckCircle2,
  AlertCircle,
  XCircle,
  X,
  ArrowRight,
  Globe,
  Coins,
  SunMedium,
  Type,
  ShieldCheck,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import { LANGUAGES, getDictionary, getLanguageMeta } from "@/lib/i18n";
import { CURRENCIES } from "@/lib/currencies";
import { verifyOfflineCache, type OfflineCacheReport } from "@/lib/sw-check";
import { getLandUnit } from "@/lib/units";

interface NavItem {
  href: string;
  key: "scan" | "nozzle" | "pace" | "field" | "mix";
  code: string;
  shortLabel: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", key: "scan", code: "01", shortLabel: "Label" },
  { href: "/nozzle", key: "nozzle", code: "02", shortLabel: "Nozzle" },
  { href: "/pace", key: "pace", code: "03", shortLabel: "Pace" },
  { href: "/field", key: "field", code: "04", shortLabel: "Field" },
  { href: "/mix", key: "mix", code: "05", shortLabel: "Mix" },
];

const BLOCKER_INFO: Record<string, { label: string; href: string }> = {
  label_not_verified: { label: "Verify product label", href: "/" },
  missing_rate: { label: "Enter valid label rate", href: "/" },
  unsupported_rate_basis: { label: "Unsupported rate basis", href: "/" },
  nozzle_not_measured: { label: "Measure nozzle flow", href: "/nozzle" },
  pace_not_measured: { label: "Measure walking pace", href: "/pace" },
  unsupported_application_method: { label: "Select Broadcast spraying", href: "/pace" },
  missing_field_area: { label: "Set field area", href: "/field" },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);

  const setLanguage = useCalibrationStore((s) => s.setLanguage);
  const setCurrency = useCalibrationStore((s) => s.setCurrency);
  const setUnitSystem = useCalibrationStore((s) => s.setUnitSystem);
  const toggleHighContrast = useCalibrationStore((s) => s.toggleHighContrast);
  const toggleLargeText = useCalibrationStore((s) => s.toggleLargeText);
  const updateScan = useCalibrationStore((s) => s.updateScan);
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

  useEffect(() => {
    const html = document.documentElement;
    const meta = getLanguageMeta(language);
    html.lang = meta.code;
    html.dir = meta.dir;
    html.classList.toggle("high-contrast", highContrast);
    html.classList.toggle("text-large", largeText);
  }, [language, highContrast, largeText]);

  const dict = getDictionary(language);

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const activeLandUnit = useMemo(() => {
    try {
      return getLandUnit(field.areaUnitId);
    } catch {
      return { label: "Hectare", shortLabel: "ha" };
    }
  }, [field.areaUnitId]);

  const blockers = telemetry.mixResult.status === "blocked" ? telemetry.mixResult.blockers : [];

  const stepDone: Record<NavItem["key"], boolean> = {
    scan: scan.labelVerified && scan.labelRatePerHa !== null && scan.labelRatePerHa > 0,
    nozzle: telemetry.flowRateLpm !== null,
    pace: telemetry.speedMpm !== null && pace.applicationMethod === "broadcast",
    field: telemetry.plotAreaHa > 0 && field.tankLiters > 0,
    mix: telemetry.mixResult.status === "ready",
  };

  const completedStepsCount = [stepDone.scan, stepDone.nozzle, stepDone.pace, stepDone.field].filter(
    Boolean
  ).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* OPAQUE, UNCLIPPED STICKY TOP HEADER (Desktop & Mobile) */}
        <header className="sticky top-0 z-40 bg-[#F4F6F1] border-b border-[#0B2E25]/12">
          <nav
            aria-label="Primary navigation"
            className="max-w-[1440px] mx-auto px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2"
          >
            {/* LEFT: Brand Mark + Compact Connection & Cache Status Pill */}
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/"
                className="flex items-center gap-2 min-h-[48px] px-1 rounded-xl focus-visible:outline-2 focus-visible:outline-[#113F32]"
              >
                <span className="w-9 h-9 rounded-full bg-[#0B2E25] text-[#D5F549] flex items-center justify-center shrink-0">
                  <Droplets className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-extrabold text-[15px] tracking-tight text-[#111615]">
                  SprayGauge
                </span>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setOfflineOpen((o) => !o);
                    setSettingsOpen(false);
                  }}
                  aria-expanded={offlineOpen}
                  aria-label={dict.offline.statusButton}
                  className={`min-h-[48px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isOnline
                      ? "bg-white text-[#0B2E25] border-[#111615]/14 hover:bg-[#EBF0E6]"
                      : "bg-[#FEF2F2] text-[#7F1D1D] border-[#DC2626]"
                  }`}
                >
                  {isOnline ? (
                    <Wifi className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {isOnline ? dict.offline.onlineLabel : dict.offline.offlineLabel}
                  </span>
                </button>

                <AnimatePresence>
                  {offlineOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.14 }}
                      role="dialog"
                      aria-label={dict.offline.statusButton}
                      className="absolute start-0 mt-2 w-72 rounded-2xl bg-white border border-[#111615]/15 shadow-2xl p-4 text-xs text-[#111615] space-y-2.5 z-50"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{dict.offline.statusButton}</span>
                        <button
                          type="button"
                          onClick={() => setOfflineOpen(false)}
                          aria-label="Close connection status"
                          className="min-w-[48px] min-h-[48px] -m-3 flex items-center justify-center rounded-full hover:bg-[#111615]/5 cursor-pointer"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="space-y-2 border-t border-[#111615]/10 pt-2.5">
                        <div>
                          <div className="font-bold">Connection</div>
                          <div className={isOnline ? "text-[#166534] font-semibold" : "text-[#991B1B] font-semibold"}>
                            {isOnline ? dict.offline.onlineLabel : dict.offline.offlineLabel}
                          </div>
                        </div>
                        <div>
                          <div className="font-bold">{dict.offline.engineTitle}</div>
                          <div className={cacheReport?.allCached ? "text-[#166534] font-semibold" : "text-[#92400E] font-semibold"}>
                            {cacheReport?.allCached
                              ? `Cached / Offline Ready (${cacheReport.cachedRoutes.length}/5)`
                              : `Not fully cached yet (${cacheReport?.cachedRoutes.length ?? 0}/5)`}
                          </div>
                        </div>
                        <div>
                          <div className="font-bold">{dict.offline.ocrTitle}</div>
                          <div className="text-[#92400E] font-semibold">On-demand</div>
                        </div>
                        <div>
                          <div className="font-bold">{dict.offline.aiTitle}</div>
                          <div className="text-[#1E40AF] font-semibold">Online only</div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* CENTER: Clean 5-Step Progress Stepper (Desktop) */}
            <div className="hidden lg:flex items-center gap-1 bg-white border border-[#111615]/12 p-1 rounded-2xl">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const done = stepDone[item.key];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2 px-3 min-h-[48px] rounded-xl text-xs font-bold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#113F32] ${
                      isActive
                        ? "bg-[#111615] text-white"
                        : "text-[#111615]/85 hover:bg-[#F4F6F1]"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        done
                          ? "bg-[#22C55E]"
                          : isActive
                            ? "bg-[#D5F549]"
                            : "bg-[#111615]/25"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="telemetry-num opacity-70">{item.code}</span>
                    <span>{item.shortLabel}</span>
                  </Link>
                );
              })}
            </div>

            {/* RIGHT: Single Compact Settings Popover Button */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((o) => !o);
                  setOfflineOpen(false);
                }}
                aria-expanded={settingsOpen}
                aria-label="Settings"
                className="min-h-[48px] px-4 rounded-xl bg-white border border-[#111615]/14 text-xs font-bold text-[#111615] inline-flex items-center gap-2 hover:bg-[#EBF0E6] cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
                <span>Settings</span>
              </button>

              <AnimatePresence>
                {settingsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    role="dialog"
                    aria-label="Settings"
                    className="absolute end-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-[#111615]/15 shadow-2xl p-4 text-xs text-[#111615] space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between font-extrabold text-sm border-b border-[#111615]/10 pb-2">
                      <span>Preferences</span>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        aria-label="Close settings"
                        className="min-w-[48px] min-h-[48px] -m-3 flex items-center justify-center rounded-full hover:bg-[#111615]/5 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-bold text-[#111615]/75">Country (registry note)</span>
                      <select
                        value={scan.countryCode}
                        onChange={(e) => updateScan({ countryCode: e.target.value })}
                        aria-label="Country"
                        className="w-full min-h-[48px] px-3 rounded-xl bg-[#F4F6F1] border border-[#111615]/12 text-xs font-bold"
                      >
                        <option value="GLOBAL">Not selected</option>
                        <option value="IN">India</option>
                        <option value="KE">Kenya</option>
                        <option value="NG">Nigeria</option>
                        <option value="BR">Brazil</option>
                        <option value="ID">Indonesia</option>
                        <option value="US">United States</option>
                        <option value="EU">European Union</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-bold text-[#111615]/75 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                        {dict.controls.language}
                      </span>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as typeof language)}
                        aria-label={dict.controls.language}
                        className="w-full min-h-[48px] px-3 rounded-xl bg-[#F4F6F1] border border-[#111615]/12 text-xs font-bold"
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="font-bold text-[#111615]/75 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                          {dict.controls.currency}
                        </span>
                        <select
                          value={currencyCode}
                          onChange={(e) => setCurrency(e.target.value)}
                          aria-label={dict.controls.currency}
                          className="w-full min-h-[48px] px-2.5 rounded-xl bg-[#F4F6F1] border border-[#111615]/12 text-xs font-bold"
                        >
                          {CURRENCIES.map((cur) => (
                            <option key={cur.code} value={cur.code}>
                              {cur.code} ({cur.symbol})
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="space-y-1">
                        <span className="block font-bold text-[#111615]/75">Units</span>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4F6F1] border border-[#111615]/12">
                          <button
                            type="button"
                            onClick={() => setUnitSystem("metric")}
                            className={`min-h-[40px] rounded-lg text-xs font-bold cursor-pointer ${
                              unitSystem === "metric" ? "bg-[#111615] text-white" : "text-[#111615]"
                            }`}
                          >
                            M
                          </button>
                          <button
                            type="button"
                            onClick={() => setUnitSystem("imperial")}
                            className={`min-h-[40px] rounded-lg text-xs font-bold cursor-pointer ${
                              unitSystem === "imperial" ? "bg-[#111615] text-white" : "text-[#111615]"
                            }`}
                          >
                            Imp
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={toggleLargeText}
                        aria-pressed={largeText}
                        className={`min-h-[48px] px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          largeText
                            ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                            : "bg-white text-[#111615] border-[#111615]/14"
                        }`}
                      >
                        <Type className="w-4 h-4" aria-hidden="true" />
                        <span>{largeText ? "Large text" : "Normal text"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={toggleHighContrast}
                        aria-pressed={highContrast}
                        className={`min-h-[48px] px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          highContrast
                            ? "bg-[#0A0F0D] text-[#D5F549] border-[#0A0F0D]"
                            : "bg-white text-[#111615] border-[#111615]/14"
                        }`}
                      >
                        <SunMedium className="w-4 h-4" aria-hidden="true" />
                        <span>{dict.controls.outdoorContrast}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await clearAllLocalData();
                        setSettingsOpen(false);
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
          </nav>
        </header>

        {/* MAIN 8/4 DESKTOP SPLIT (Stacked cleanly on mobile/tablet) */}
        <div className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-28 lg:pb-12">
          {isSimulatedDemo && (
            <div
              role="alert"
              className="mb-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#D97706] text-[#78350F] px-4 py-3 text-xs sm:text-sm font-extrabold"
            >
              SIMULATED DEMO DATA — Sample figures only. Not a real bottle or physical catch test.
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <main className="lg:col-span-8 min-w-0 scroll-mt-24">{children}</main>

            {/* PERSISTENT RIGHT-HAND CALIBRATION READINESS SIDEBAR */}
            <aside
              aria-label="Current Calibration Readiness"
              className="lg:col-span-4 lg:sticky lg:top-[84px] space-y-4"
            >
              <div className="glass-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#113F32]" aria-hidden="true" />
                    <h2 className="text-sm font-extrabold text-[#111615]">
                      Calibration Readiness
                    </h2>
                  </div>
                  <span className="telemetry-num text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#0B2E25] text-[#D5F549]">
                    {completedStepsCount}/4 ready
                  </span>
                </div>

                {/* Live Readiness Checklist */}
                <ul className="space-y-2 text-xs">
                  <li className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111615]">Label verification</span>
                    <span
                      className={`font-bold inline-flex items-center gap-1 ${
                        stepDone.scan ? "text-[#166534]" : "text-[#92400E]"
                      }`}
                    >
                      {stepDone.scan ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {scan.labelVerified ? "Verified" : "Needs check"}
                    </span>
                  </li>

                  <li className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111615]">Nozzle flow</span>
                    <span
                      className={`font-bold telemetry-num ${
                        telemetry.flowRateLpm === null
                          ? "text-[#92400E]"
                          : telemetry.repeatability.inconsistent
                            ? "text-[#991B1B]"
                            : "text-[#166534]"
                      }`}
                    >
                      {telemetry.flowRateLpm === null
                        ? "Not measured"
                        : `${nozzle.trials.length}/3 · ${
                            telemetry.repeatability.inconsistent ? "Inconsistent" : "Consistent"
                          }`}
                    </span>
                  </li>

                  <li className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111615]">Walking pace</span>
                    <span
                      className={`font-bold ${
                        pace.applicationMethod !== "broadcast"
                          ? "text-[#991B1B]"
                          : telemetry.speedMpm !== null
                            ? "text-[#166534]"
                            : "text-[#92400E]"
                      }`}
                    >
                      {pace.applicationMethod !== "broadcast"
                        ? "Unsupported method"
                        : telemetry.speedMpm !== null
                          ? "Complete · Broadcast"
                          : "Not measured"}
                    </span>
                  </li>

                  <li className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111615]">Field &amp; tank</span>
                    <span
                      dir="ltr"
                      className={`font-bold telemetry-num ${
                        stepDone.field ? "text-[#166534]" : "text-[#92400E]"
                      }`}
                    >
                      {stepDone.field
                        ? `${field.areaValue} ${activeLandUnit.shortLabel} · ${field.tankLiters.toFixed(0)} L`
                        : "Incomplete"}
                    </span>
                  </li>
                </ul>

                {/* Factual Completeness Summary (NO gamified arbitrary scores) */}
                <div className="rounded-xl bg-white border border-[#111615]/10 p-3 text-[11px] text-[#111615]/80 leading-relaxed">
                  <div className="font-bold text-[#111615] mb-1">
                    Data completeness summary
                  </div>
                  <p>
                    {telemetry.mixResult.status === "ready"
                      ? "All required inputs are verified and measured. Mix card is unlocked."
                      : `${blockers.length} item${blockers.length === 1 ? "" : "s"} required before the mix card unlocks.`}
                  </p>
                </div>

                {/* Active Blockers with 1-Click Fix Links */}
                {blockers.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-extrabold text-[#991B1B] uppercase tracking-wider">
                      Active blockers
                    </div>
                    <div className="space-y-1.5">
                      {blockers.map((code) => {
                        const info = BLOCKER_INFO[code] ?? {
                          label: code.replaceAll("_", " "),
                          href: "/",
                        };
                        return (
                          <Link
                            key={code}
                            href={info.href}
                            className="min-h-[48px] px-3 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 text-[#7F1D1D] text-xs font-bold flex items-center justify-between gap-2 hover:bg-[#FEE2E2]"
                          >
                            <span className="flex items-center gap-1.5">
                              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
                              {info.label}
                            </span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>

        {/* MOBILE BOTTOM DOCK (48px+ touch targets) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-3 inset-x-3 z-50 max-w-md mx-auto"
        >
          <div className="obsidian-card !rounded-[22px] px-2 py-1.5 flex items-center justify-between gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const done = stepDone[item.key];
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={dict.nav[item.key]}
                  className={`relative flex-1 min-h-[48px] min-w-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? "bg-[#D5F549] text-[#111615]"
                      : "text-white/85 hover:text-white"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      done ? "bg-[#22C55E]" : "bg-current opacity-40"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="telemetry-num text-[11px] font-bold leading-none">
                    {item.code}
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
