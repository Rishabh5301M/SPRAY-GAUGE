"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Volume2,
  Vibrate,
  Sun,
  Play,
  Square,
  RotateCcw,
  Hand,
  Timer,
  ArrowRight,
  Zap,
  Footprints,
} from "lucide-react";
import {
  computeDerivedTelemetry,
  useCalibrationStore,
} from "@/store/useCalibrationStore";
import {
  FieldMetronomeEngine,
  METRONOME_SOUNDS,
  type MetronomeSound,
} from "@/lib/metronome";
import { useWakeLock } from "@/hooks/useWakeLock";
import { RotaryPaceDial } from "@/components/pace/RotaryPaceDial";
import {
  feetToMeters,
  kmhToMph,
  lhaToGpa,
  metersToFeet,
} from "@/lib/units";

const BEAT_LABELS = ["L", "R", "L", "R"];

export function PaceMetronomeClient() {
  const router = useRouter();
  const unitSystem = useCalibrationStore((s) => s.unitSystem);
  const scan = useCalibrationStore((s) => s.scan);
  const nozzle = useCalibrationStore((s) => s.nozzle);
  const pace = useCalibrationStore((s) => s.pace);
  const field = useCalibrationStore((s) => s.field);
  const updatePace = useCalibrationStore((s) => s.updatePace);
  const updateField = useCalibrationStore((s) => s.updateField);

  const engineRef = useRef<FieldMetronomeEngine | null>(null);

  // Metronome playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBeat, setActiveBeat] = useState(-1);
  const [sound, setSound] = useState<MetronomeSound>("woodblock");
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [haptics, setHaptics] = useState(true);
  const [volume, setVolume] = useState(0.85);

  // Walk timer / Tap-tempo mode
  const [measureMode, setMeasureMode] = useState<"walk" | "tap">("walk");
  const [walkRunning, setWalkRunning] = useState(false);
  const [walkElapsedSec, setWalkElapsedSec] = useState(12.0);
  const walkStartRef = useRef<number | null>(null);
  const [tapTimestamps, setTapTimestamps] = useState<number[]>([]);

  const { supported: wakeLockSupported, locked: wakeLockActive } = useWakeLock(isPlaying);

  const telemetry = useMemo(
    () => computeDerivedTelemetry({ scan, nozzle, pace, field }),
    [scan, nozzle, pace, field]
  );

  const currentSpm = Math.max(40, Math.min(140, Math.round(telemetry.stepsPerMin)));
  const speedKmh = telemetry.speedMpm !== null ? telemetry.speedMpm * 0.06 : 0;

  // Create & dispose Web Audio metronome engine cleanly
  useEffect(() => {
    const engine = new FieldMetronomeEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Push live option changes while running
  useEffect(() => {
    engineRef.current?.updateOptions({
      bpm: currentSpm,
      sound,
      volume,
      haptics,
    });
  }, [currentSpm, sound, volume, haptics]);

  // 10m walk stopwatch interval
  useEffect(() => {
    if (!walkRunning) return;
    walkStartRef.current = performance.now();
    const id = window.setInterval(() => {
      if (walkStartRef.current === null) return;
      setWalkElapsedSec((performance.now() - walkStartRef.current) / 1000);
    }, 50);
    return () => window.clearInterval(id);
  }, [walkRunning]);

  const handleTogglePlay = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
      setActiveBeat(-1);
    } else {
      setIsPlaying(true);
      engine.start({
        bpm: currentSpm,
        sound,
        volume,
        haptics,
        onBeat: (beatIdx) => {
          setActiveBeat(beatIdx);
        },
      });
    }
  };

  const handleChangeSpm = (nextSpm: number) => {
    const clamped = Math.max(40, Math.min(140, Math.round(nextSpm)));
    const stride = pace.strideMeters > 0 ? pace.strideMeters : 0.72;
    const speedMpm = clamped * stride;
    const dist = pace.distanceMeters > 0 ? pace.distanceMeters : 10;
    const durationSec = Math.max(1, Number(((dist / speedMpm) * 60).toFixed(2)));
    updatePace({ distanceMeters: dist, durationSec });
  };

  const handleSelectSound = (next: MetronomeSound) => {
    setSound(next);
    engineRef.current?.previewSound(next, volume);
  };

  const handleToggleWalkTimer = () => {
    if (walkRunning) {
      setWalkRunning(false);
      const safeSec = Math.max(1, Number(walkElapsedSec.toFixed(1)));
      setWalkElapsedSec(safeSec);
      const dist = unitSystem === "imperial" ? feetToMeters(30) : 10;
      updatePace({ distanceMeters: Number(dist.toFixed(2)), durationSec: safeSec });
    } else {
      setWalkElapsedSec(0);
      setWalkRunning(true);
    }
  };

  const handleSimulateSteadyWalk = () => {
    setWalkRunning(false);
    // Steady field walk: 10 m in 12.5 s => 48 m/min (2.88 km/h, ~67 spm)
    const dist = unitSystem === "imperial" ? feetToMeters(30) : 10;
    setWalkElapsedSec(12.5);
    updatePace({
      distanceMeters: Number(dist.toFixed(2)),
      durationSec: 12.5,
    });
  };

  const handleTapStride = () => {
    const now = performance.now();
    setTapTimestamps((prev) => {
      const recent = prev.filter((t) => now - t < 4500);
      const next = [...recent, now].slice(-8);
      if (next.length >= 4) {
        const intervals: number[] = [];
        for (let i = 1; i < next.length; i++) {
          intervals.push(next[i] - next[i - 1]);
        }
        const avgMs = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        if (avgMs > 250 && avgMs < 2000) {
          const detectedSpm = Math.round(60000 / avgMs);
          handleChangeSpm(detectedSpm);
        }
      }
      return next;
    });
    engineRef.current?.previewSound(sound, volume * 0.5);
  };

  const speedPill =
    telemetry.speedMpm === null
      ? "Not measured"
      : unitSystem === "imperial"
        ? `${kmhToMph(speedKmh).toFixed(1)} mph · ${metersToFeet(telemetry.speedMpm).toFixed(0)} ft/min`
        : `${speedKmh.toFixed(1)} km/h · ${telemetry.speedMpm.toFixed(0)} m/min`;

  const appRateDisplay =
    pace.applicationMethod !== "broadcast"
      ? "Blocked (Band/Spot)"
      : telemetry.applicationRateLha === null
        ? "Not measured"
        : unitSystem === "imperial"
          ? `${lhaToGpa(telemetry.applicationRateLha).toFixed(1)} GPA`
          : `${telemetry.applicationRateLha.toFixed(0)} L/ha`;

  const swathMin = 0.5;
  const swathMax = 1.8;
  const swathDisplay =
    unitSystem === "imperial"
      ? `${metersToFeet(field.swathMeters).toFixed(1)} ft`
      : `${field.swathMeters.toFixed(2)} m`;

  // Visual spray fan cone width in SVG (maps 0.5m..1.8m => 70..260 px wide)
  const fanHalfWidth =
    35 + ((Math.max(swathMin, Math.min(swathMax, field.swathMeters)) - swathMin) / (swathMax - swathMin)) * 95;

  const activeSoundLabel =
    METRONOME_SOUNDS.find((s) => s.id === sound)?.label ?? "Woodblock";

  return (
    <div className="space-y-6">
      {/* Page Intro Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] text-[11px] font-bold telemetry-num mb-2">
            <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
            <span>STEP 3 OF 5 • LIVE FIELD METRONOME</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111615]">
            Walking Pace &amp; Audio Metronome
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/80 border border-[#111615]/10 text-xs font-bold text-[#111615]">
          <span className="text-[#111615]/60 hc-muted">Live Rate:</span>
          <span className="telemetry-num text-[#0B2E25] font-extrabold">{appRateDisplay}</span>
        </div>
      </div>

      {/* Application Method Selector (Broadcast supported; Band/Spot locked) */}
      <section className="glass-card p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#111615]">Application method</span>
          {pace.applicationMethod !== "broadcast" && (
            <span className="text-xs font-bold text-[#991B1B]">
              Unsupported method — broadcast L/ha math is locked.
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { id: "broadcast", label: "Broadcast spraying", note: "Supported" },
              { id: "band", label: "Band spraying", note: "Unsupported (locks mix)" },
              { id: "spot", label: "Spot spraying", note: "Unsupported (locks mix)" },
            ] as const
          ).map((opt) => {
            const active = pace.applicationMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePace({ applicationMethod: opt.id })}
                className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-start cursor-pointer transition-colors ${
                  active
                    ? opt.id === "broadcast"
                      ? "bg-[#0B2E25] text-white border-[#0B2E25]"
                      : "bg-[#991B1B] text-white border-[#991B1B]"
                    : "bg-white text-[#111615] border-[#111615]/14 hover:bg-[#F4F6F1]"
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className={`text-[11px] ${active ? "text-[#D5F549]" : "text-[#111615]/70"}`}>
                  {opt.note}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN — Sculpted Hardware Rotary Pace Dial */}
        <section className="lg:col-span-6 glass-card p-5 sm:p-7 space-y-6">
          {/* Top Row: 4 Stride Beat Dots (L · R · L · R) + Wake Lock Badge */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5" aria-label="Stride beat cycle">
              {BEAT_LABELS.map((label, idx) => {
                const isLit = isPlaying && activeBeat === idx;
                const isAccent = idx === 0;
                return (
                  <motion.div
                    key={idx}
                    animate={isLit ? { scale: isAccent ? 1.25 : 1.15 } : { scale: 1 }}
                    transition={{ duration: 0.12 }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold border transition-colors ${
                      isLit
                        ? isAccent
                          ? "bg-[#F97316] text-white border-[#F97316] shadow-[0_0_16px_rgba(249,115,22,0.65)]"
                          : "bg-[#16A34A] text-white border-[#16A34A] shadow-[0_0_14px_rgba(22,163,74,0.55)]"
                        : "bg-white/75 text-[#111615]/55 border-[#111615]/12"
                    }`}
                  >
                    {label}
                  </motion.div>
                );
              })}
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                wakeLockActive
                  ? "bg-[#B9F3CC]/60 text-[#0B2E25] border-[#16A34A]/30"
                  : "bg-white/75 text-[#111615]/65 border-[#111615]/10"
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {wakeLockActive
                  ? "Wake Lock Active"
                  : wakeLockSupported
                    ? "Wake Lock Ready"
                    : "Screen Always-On Standby"}
              </span>
            </div>
          </div>

          {/* Centerpiece Rotary Dial */}
          <RotaryPaceDial
            spm={currentSpm}
            speedDisplay={speedPill}
            isPlaying={isPlaying}
            activeBeat={activeBeat}
            onTogglePlay={handleTogglePlay}
            onChangeSpm={handleChangeSpm}
          />

          {/* Bottom Frosted Pill Controls: Sound, Haptics, Volume */}
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSoundPickerOpen((o) => !o)}
                aria-expanded={soundPickerOpen}
                className="min-h-[48px] px-4 rounded-full bg-white/85 border border-[#111615]/12 text-xs font-bold text-[#111615] inline-flex items-center gap-1.5 hover:bg-white cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
                <span>Sound: {activeSoundLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setHaptics((h) => !h)}
                aria-pressed={haptics}
                className={`min-h-[48px] px-4 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  haptics
                    ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                    : "bg-white/85 text-[#111615]/70 border-[#111615]/12"
                }`}
              >
                <Vibrate className="w-4 h-4" aria-hidden="true" />
                <span>Haptics: {haptics ? "On" : "Off"}</span>
              </button>
            </div>

            {/* Inline Sound Picker with Instant Preview */}
            {soundPickerOpen && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {METRONOME_SOUNDS.map((item) => {
                  const active = sound === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectSound(item.id)}
                      className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? "bg-[#111615] text-[#D5F549] border-[#111615]"
                          : "bg-white/85 text-[#111615] border-[#111615]/12 hover:bg-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Volume Slider */}
            <label className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-white/75 border border-[#111615]/10">
              <Volume2 className="w-4 h-4 text-[#113F32] shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold text-[#111615]/70 hc-muted shrink-0">
                Volume
              </span>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                aria-label="Metronome volume"
                className="flex-1 accent-[#0B2E25] cursor-pointer"
              />
              <span className="telemetry-num text-xs font-bold text-[#111615] w-9 text-end">
                {Math.round(volume * 100)}%
              </span>
            </label>
          </div>
        </section>

        {/* RIGHT COLUMN — 10m Walk Timer, Tap-Tempo & Swath Control */}
        <section className="lg:col-span-6 space-y-5">
          {/* 10-Meter (or 30-Foot) Self-Measurement Card */}
          <div className="glass-card p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                  {unitSystem === "imperial"
                    ? "30-Foot Walk Calibration"
                    : "10-Meter Walk Calibration"}
                </h2>
                <p className="text-xs text-[#111615]/65 hc-muted">
                  Measure your natural spraying pace or tap your walking stride rhythm.
                </p>
              </div>

              {/* Mode Toggle */}
              <div className="flex items-center p-1 rounded-full bg-[#111615]/6 border border-[#111615]/10 shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => setMeasureMode("walk")}
                  className={`px-3.5 min-h-[48px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    measureMode === "walk"
                      ? "bg-[#111615] text-white"
                      : "text-[#111615]/70"
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{unitSystem === "imperial" ? "30ft Walk" : "10m Walk"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMeasureMode("tap")}
                  className={`px-3.5 min-h-[48px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    measureMode === "tap"
                      ? "bg-[#111615] text-white"
                      : "text-[#111615]/70"
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tap Stride</span>
                </button>
              </div>
            </div>

            {measureMode === "walk" ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#0B2E25] text-white p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold text-white/70">
                      Elapsed Walk Time
                    </div>
                    <div className="telemetry-num text-4xl font-extrabold text-[#D5F549]">
                      {walkElapsedSec.toFixed(1)}s
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleWalkTimer}
                      className={`min-h-[52px] px-5 rounded-full font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                        walkRunning
                          ? "bg-[#DC2626] text-white"
                          : "bg-[#D5F549] text-[#111615]"
                      }`}
                    >
                      {walkRunning ? (
                        <>
                          <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Start Walk</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWalkRunning(false);
                        setWalkElapsedSec(0);
                      }}
                      aria-label="Reset walk timer"
                      className="min-w-[48px] min-h-[48px] rounded-full bg-white/12 text-white flex items-center justify-center cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSimulateSteadyWalk}
                  className="w-full min-h-[48px] rounded-2xl bg-[#D5F549]/85 text-[#111615] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#D5F549] cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Sample: 10 m in 12.5 s</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleTapStride}
                  className="w-full min-h-[120px] rounded-[24px] bg-gradient-to-br from-[#0B2E25] to-[#175745] text-white font-extrabold flex flex-col items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer border-2 border-[#D5F549]/40"
                >
                  <Hand className="w-7 h-7 text-[#D5F549]" aria-hidden="true" />
                  <span className="text-lg">TAP YOUR STRIDE</span>
                  <span className="text-xs font-medium text-white/75 telemetry-num">
                    {tapTimestamps.length >= 4
                      ? `Detected cadence: ${currentSpm} steps/min (${tapTimestamps.length} taps)`
                      : `Tap 4+ times at your natural pace (${tapTimestamps.length}/4)`}
                  </span>
                </button>
                {tapTimestamps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTapTimestamps([])}
                    className="text-xs font-bold text-[#113F32] underline cursor-pointer"
                  >
                    Clear taps
                  </button>
                )}
              </div>
            )}

            {/* Calculated Speed + Live Spray Application Rate KPI Strip */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/85 border border-[#111615]/10 p-3.5 space-y-0.5">
                <div className="text-[11px] font-bold text-[#111615]/60 hc-muted">
                  Walking Speed
                </div>
                <div className="telemetry-num text-xl font-extrabold text-[#111615]">
                  {unitSystem === "imperial"
                    ? `${kmhToMph(speedKmh).toFixed(1)} mph`
                    : `${speedKmh.toFixed(1)} km/h`}
                </div>
                <div className="telemetry-num text-[11px] font-semibold text-[#113F32]">
                  {telemetry.speedMpm !== null ? `${telemetry.speedMpm.toFixed(0)} m/min` : "Not measured"}
                </div>
              </div>

              <div className="rounded-2xl bg-[#111615] text-white p-3.5 space-y-0.5">
                <div className="text-[11px] font-semibold text-white/70">
                  Spray Application Rate
                </div>
                <div className="telemetry-num text-xl font-extrabold text-[#D5F549]">
                  {appRateDisplay}
                </div>
                <div className="telemetry-num text-[11px] text-white/75">
                  Flow {telemetry.flowRateLpm !== null ? `${telemetry.flowRateLpm.toFixed(2)} L/min` : "Not measured"}
                </div>
              </div>
            </div>
          </div>

          {/* Tactile Swath Width Slider Card + Top-Down Spray Fan SVG */}
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                  Swath Width
                </h2>
                <p className="text-xs text-[#111615]/65 hc-muted">
                  Effective spray band width at nozzle height above the crop.
                </p>
              </div>
              <span className="telemetry-num text-xl font-extrabold px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] whitespace-nowrap">
                {swathDisplay}
              </span>
            </div>

            {/* Top-Down Spray Fan Width Diagram (SVG) */}
            <div className="rounded-2xl bg-[#0B2E25] p-3 overflow-hidden">
              <svg
                viewBox="0 0 320 124"
                className="w-full h-auto"
                role="img"
                aria-label={`Top-down spray fan covering ${swathDisplay}`}
              >
                {/* Crop row lines */}
                {[42, 86, 130, 174, 218, 262].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1={12}
                    x2={x}
                    y2={112}
                    stroke="rgba(185,243,204,0.18)"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />
                ))}

                {/* Dynamic nozzle fan cone */}
                <polygon
                  points={`160,18 ${160 - fanHalfWidth},96 ${160 + fanHalfWidth},96`}
                  fill="rgba(213,245,73,0.28)"
                  stroke="#D5F549"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  style={{ transition: "all 120ms ease-out" }}
                />

                {/* Nozzle dot */}
                <circle cx="160" cy="18" r="6" fill="#FFFFFF" stroke="#16A34A" strokeWidth="2.5" />

                {/* Swath width dimension bar */}
                <line
                  x1={160 - fanHalfWidth}
                  y1={108}
                  x2={160 + fanHalfWidth}
                  y2={108}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  style={{ transition: "all 120ms ease-out" }}
                />
                <text
                  x="160"
                  y="102"
                  fill="#D5F549"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {swathDisplay}
                </text>
              </svg>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={swathMin}
                max={swathMax}
                step="0.05"
                value={Math.max(swathMin, Math.min(swathMax, field.swathMeters))}
                onChange={(e) =>
                  updateField({ swathMeters: parseFloat(e.target.value) })
                }
                aria-label="Spray swath width"
                className="w-full h-3 accent-[#0B2E25] cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] telemetry-num font-bold text-[#111615]/55 hc-muted">
                <span>{unitSystem === "imperial" ? "1.6 ft" : "0.50 m"}</span>
                <span>{unitSystem === "imperial" ? "3.8 ft" : "1.15 m"}</span>
                <span>{unitSystem === "imperial" ? "5.9 ft" : "1.80 m"}</span>
              </div>
            </div>

            {/* Primary Obsidian CTA */}
            <button
              type="button"
              onClick={() => router.push("/field")}
              className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(17,22,21,0.28)] hover:bg-[#0B2E25] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Continue to field size</span>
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
