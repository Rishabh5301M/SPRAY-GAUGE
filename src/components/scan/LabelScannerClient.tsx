"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  Upload,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Circle,
  Loader2,
  ShieldAlert,
  Shield,
  Glasses,
  Wind,
  Hand,
  Footprints,
  Shirt,
  Droplets,
  ArrowRight,
  SlidersHorizontal,
  X,
  Info,
  Video,
  VideoOff,
} from "lucide-react";
import { useCalibrationStore } from "@/store/useCalibrationStore";
import {
  detectRestrictedChemical,
  getWhoClassInfo,
  type PpeRequirement,
  type WhoHazardClass,
} from "@/lib/safety";
import { CHEMICAL_PRESETS } from "@/lib/presets";
import { getCurrency } from "@/lib/currencies";
import { getDictionary } from "@/lib/i18n";
import type { LabelRateUnit } from "@/lib/agronomy";
import { enhanceLabelImage, runClientOcr } from "@/lib/ocr";

type VerificationStepStatus = "pending" | "active" | "done";

interface VerificationStep {
  id: string;
  label: string;
  status: VerificationStepStatus;
}

const INITIAL_VERIFY_STEPS: VerificationStep[] = [
  { id: "enhance", label: "Enhancing label text", status: "pending" },
  { id: "read", label: "Reading active ingredient & rate", status: "pending" },
  { id: "hhp", label: "Checking WHO/FAO HHP watchlist", status: "pending" },
  { id: "validate", label: "Validating units", status: "pending" },
];

const WHO_SIGNAL_WORD: Record<WhoHazardClass, string> = {
  Ia: "VERY TOXIC",
  Ib: "TOXIC",
  II: "HARMFUL",
  III: "CAUTION",
  U: "LOW HAZARD",
};

function PpeIcon({ name, className }: { name: PpeRequirement["icon"]; className?: string }) {
  switch (name) {
    case "shield":
      return <Shield className={className} aria-hidden="true" />;
    case "glasses":
      return <Glasses className={className} aria-hidden="true" />;
    case "wind":
      return <Wind className={className} aria-hidden="true" />;
    case "hand":
      return <Hand className={className} aria-hidden="true" />;
    case "footprints":
      return <Footprints className={className} aria-hidden="true" />;
    case "shirt":
      return <Shirt className={className} aria-hidden="true" />;
    case "droplets":
      return <Droplets className={className} aria-hidden="true" />;
  }
}

export function LabelScannerClient() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const language = useCalibrationStore((s) => s.language);
  const currencyCode = useCalibrationStore((s) => s.currencyCode);
  const customCurrencySymbol = useCalibrationStore((s) => s.customCurrencySymbol);
  const scan = useCalibrationStore((s) => s.scan);
  const updateScan = useCalibrationStore((s) => s.updateScan);
  const applyPreset = useCalibrationStore((s) => s.applyPreset);

  const dict = getDictionary(language);
  const currency = getCurrency(currencyCode);
  const activeCurrencySymbol =
    customCurrencySymbol.trim().length > 0 ? customCurrencySymbol.trim() : currency.symbol;

  const [isDragging, setIsDragging] = useState(false);
  const [contrastEnhance, setContrastEnhance] = useState(true);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [presetDrawerOpen, setPresetDrawerOpen] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [verifySteps, setVerifySteps] = useState<VerificationStep[]>(INITIAL_VERIFY_STEPS);
  const [scanConfidence, setScanConfidence] = useState<number>(scan.confidence ?? 96);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number>(0);

  const whoInfo = useMemo(() => getWhoClassInfo(scan.whoClass), [scan.whoClass]);
  const hhpMatch = useMemo(
    () =>
      detectRestrictedChemical(
        `${scan.productName} ${scan.activeIngredient} ${scan.rawLabelText}`
      ),
    [scan.productName, scan.activeIngredient, scan.rawLabelText]
  );

  // Clean up webcam stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setWebcamActive(false);
  }, []);

  const startWebcam = useCallback(async () => {
    setWebcamError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setWebcamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setWebcamError("Camera access unavailable — using photo upload instead.");
      cameraInputRef.current?.click();
    }
  }, []);

  const setStepStatus = useCallback((id: string, status: VerificationStepStatus) => {
    setVerifySteps((prev) =>
      prev.map((step) => (step.id === id ? { ...step, status } : step))
    );
  }, []);

  const processLabelImage = useCallback(
    async (dataUrl: string) => {
      setIsScanning(true);
      setScanNotice(null);
      setOcrProgress(0);
      setScanConfidence(18);
      setVerifySteps(INITIAL_VERIFY_STEPS.map((s) => ({ ...s, status: "pending" })));

      // Step 1: Enhance image
      setStepStatus("enhance", "active");
      const processedUrl = await enhanceLabelImage(dataUrl, contrastEnhance);
      updateScan({ labelImageDataUrl: processedUrl, labelVerified: false });
      await new Promise((r) => setTimeout(r, 320));
      setStepStatus("enhance", "done");
      setScanConfidence(38);

      // Step 2: Call Gemini Vision backend API
      setStepStatus("read", "active");
      let geminiSuccess = false;

      try {
        const res = await fetch("/api/parse-label", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: processedUrl }),
        });
        const payload = await res.json();

        if (payload?.ok && payload?.data) {
          geminiSuccess = true;
          const d = payload.data;
          setStepStatus("read", "done");
          setScanConfidence(Math.max(45, Math.min(100, d.confidence ?? 88)));

          // Step 3: WHO/FAO HHP watchlist check
          setStepStatus("hhp", "active");
          await new Promise((r) => setTimeout(r, 280));
          setStepStatus("hhp", "done");

          // Step 4: Validate units
          setStepStatus("validate", "active");
          const mappedRateUnit: LabelRateUnit =
            d.unit === "g" ? "g/ha" : "mL/ha";
          const convertedRate =
            d.unit === "fl oz"
              ? Math.round(d.labelRatePerHa * 29.5735)
              : d.labelRatePerHa;

          updateScan({
            productName: d.productName,
            activeIngredient: d.activeIngredient,
            formulation: d.formulation,
            cropContext: d.targetCrop,
            labelRatePerHa: convertedRate,
            rateUnit: mappedRateUnit,
            whoClass: d.whoClass,
            preHarvestIntervalDays: d.preHarvestIntervalDays,
            confidence: d.confidence,
            warnings: d.warnings,
            scanSource: "gemini",
            rawLabelText: `${d.productName} ${d.activeIngredient} ${d.targetCrop}`,
            labelVerified: false,
          });
          await new Promise((r) => setTimeout(r, 260));
          setStepStatus("validate", "done");
          setScanNotice(`Label extracted via Gemini Vision (${d.confidence}% match confidence).`);
        } else if (payload?.reason) {
          setScanNotice(payload.reason);
        }
      } catch {
        setScanNotice("Offline mode detected — running client-side browser OCR.");
      }

      // Graceful client-side Tesseract.js fallback
      if (!geminiSuccess) {
        try {
          const ocr = await runClientOcr(processedUrl, (pct) => {
            setOcrProgress(pct);
            setScanConfidence(Math.max(30, Math.min(82, Math.round(35 + pct * 0.45))));
          });
          setStepStatus("read", "done");

          setStepStatus("hhp", "active");
          await new Promise((r) => setTimeout(r, 260));
          setStepStatus("hhp", "done");

          setStepStatus("validate", "active");
          updateScan({
            productName: ocr.productName,
            activeIngredient: ocr.activeIngredient,
            formulation: ocr.formulation,
            cropContext: ocr.targetCrop,
            labelRatePerHa: ocr.labelRatePerHa,
            rateUnit: ocr.rateUnit,
            whoClass: ocr.whoClass,
            preHarvestIntervalDays: ocr.preHarvestIntervalDays,
            confidence: ocr.confidence,
            warnings: ocr.warnings,
            scanSource: "tesseract",
            rawLabelText: ocr.rawText,
            labelVerified: false,
          });
          setScanConfidence(ocr.confidence);
          await new Promise((r) => setTimeout(r, 240));
          setStepStatus("validate", "done");
          setScanNotice((prev) =>
            prev
              ? `${prev} Offline OCR finished (${ocr.confidence}% confidence). Please verify every field.`
              : `Offline browser OCR finished (${ocr.confidence}% confidence). Please verify every field.`
          );
        } catch {
          setStepStatus("read", "done");
          setStepStatus("hhp", "done");
          setStepStatus("validate", "done");
          setScanNotice(
            "Could not auto-read this photo clearly. Enter the dosage values manually on the right or load a preset."
          );
        }
      }

      setTimeout(() => {
        setIsScanning(false);
      }, 650);
    },
    [contrastEnhance, setStepStatus, updateScan]
  );

  const handleFileSelected = useCallback(
    (file: File | undefined | null) => {
      if (!file || !file.type.startsWith("image/")) return;
      stopWebcam();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          processLabelImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    },
    [processLabelImage, stopWebcam]
  );

  const captureFromWebcam = useCallback(() => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopWebcam();
    processLabelImage(dataUrl);
  }, [processLabelImage, stopWebcam]);

  const handleShutterClick = () => {
    if (webcamActive) {
      captureFromWebcam();
    } else if (scan.labelImageDataUrl) {
      processLabelImage(scan.labelImageDataUrl);
    } else {
      startWebcam();
    }
  };

  const handleConfirmAndNext = () => {
    updateScan({ labelVerified: true });
    router.push("/nozzle");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN — Interactive Camera & Upload Viewfinder */}
      <section className="lg:col-span-6 space-y-4">
        <div className="glass-card p-4 sm:p-5 space-y-4">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                Label Viewfinder
              </h2>
              <p className="text-xs text-[#111615]/65 hc-muted">
                Snap, drop, or pick a crop chemical label to extract dosage & WHO band.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setContrastEnhance((c) => !c)}
              aria-pressed={contrastEnhance}
              className={`min-h-[40px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                contrastEnhance
                  ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                  : "bg-white/80 text-[#111615] border-[#111615]/15 hover:bg-white"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enhance</span>
            </button>
          </div>

          {/* Viewfinder Frame */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`relative overflow-hidden rounded-[24px] aspect-[4/3] bg-[#0B2E25] flex items-center justify-center transition-all ${
              isDragging ? "ring-4 ring-[#22C55E]" : ""
            }`}
          >
            {/* Glowing Emerald Corner Brackets */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-4 z-20">
              <span className="absolute top-0 start-0 w-9 h-9 border-t-[3.5px] border-s-[3.5px] border-[#22C55E] rounded-ts-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute top-0 end-0 w-9 h-9 border-t-[3.5px] border-e-[3.5px] border-[#22C55E] rounded-te-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute bottom-0 start-0 w-9 h-9 border-b-[3.5px] border-s-[3.5px] border-[#22C55E] rounded-bs-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute bottom-0 end-0 w-9 h-9 border-b-[3.5px] border-e-[3.5px] border-[#22C55E] rounded-be-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
            </div>

            {/* Animated Laser Scan Sweep Line */}
            {isScanning && (
              <motion.div
                aria-hidden="true"
                initial={{ top: "10%" }}
                animate={{ top: ["10%", "88%", "10%"] }}
                transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-x-6 z-20 h-[3px] rounded-full bg-[#22C55E]"
                style={{
                  boxShadow:
                    "0 0 18px 4px rgba(34,197,94,0.75), 0 0 42px 8px rgba(213,245,73,0.4)",
                }}
              />
            )}

            {/* Idle subtle scan pulse line */}
            {!isScanning && !webcamActive && (
              <motion.div
                aria-hidden="true"
                initial={{ top: "18%", opacity: 0.25 }}
                animate={{ top: ["18%", "82%", "18%"], opacity: [0.18, 0.45, 0.18] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-x-8 z-10 h-[2px] rounded-full bg-[#D5F549]/60"
              />
            )}

            {/* Content inside Viewfinder: Webcam OR Uploaded Label OR Styled Mockup Card */}
            {webcamActive ? (
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : scan.labelImageDataUrl ? (
              <img
                src={scan.labelImageDataUrl}
                alt={`Uploaded label for ${scan.productName}`}
                className={`w-full h-full object-contain p-3 transition-all ${
                  contrastEnhance ? "contrast-125 brightness-105" : ""
                }`}
              />
            ) : (
              <div className="relative z-10 text-center px-10 py-6 max-w-[268px] space-y-2.5">
                <div className="mx-auto w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#D5F549]">
                  <Camera className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-white font-bold text-sm">
                    Align bottle label inside frame
                  </p>
                  <p className="text-white/70 text-[11px] sm:text-xs leading-relaxed">
                    Drag &amp; drop a photo here, tap Upload Photo, or use the emerald shutter button for camera capture.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#B9F3CC] max-w-[205px]">
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">Active: {scan.productName}</span>
                </div>
              </div>
            )}

            {/* Webcam Stop Button */}
            {webcamActive && (
              <button
                type="button"
                onClick={stopWebcam}
                aria-label="Stop camera"
                className="absolute top-3 end-3 z-30 min-w-[40px] min-h-[40px] rounded-full bg-[#111615]/80 text-white flex items-center justify-center cursor-pointer"
              >
                <VideoOff className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {/* Live Translucent AI Verification Sheet */}
            <AnimatePresence>
              {isScanning && (
                <motion.div
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "100%", opacity: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  className="absolute inset-x-3 bottom-3 z-30 rounded-[20px] bg-white/85 backdrop-blur-xl border border-white/90 p-4 shadow-xl text-[#111615] space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16A34A]" aria-hidden="true" />
                      <span>
                        Verifying label{ocrProgress > 0 ? ` (${ocrProgress}%)` : "…"}
                      </span>
                    </span>
                    <span className="telemetry-num text-[#113F32]">{scanConfidence}%</span>
                  </div>

                  {/* Animated Match-Confidence Bar */}
                  <div className="h-2 rounded-full bg-[#111615]/10 overflow-hidden">
                    <motion.div
                      initial={{ width: "8%" }}
                      animate={{ width: `${scanConfidence}%` }}
                      transition={{ duration: 0.35 }}
                      className="h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#D5F549]"
                    />
                  </div>

                  <ul className="space-y-1.5 text-xs">
                    {verifySteps.map((step) => (
                      <li key={step.id} className="flex items-center gap-2 font-medium">
                        {step.status === "done" ? (
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                        ) : step.status === "active" ? (
                          <Loader2 className="w-4 h-4 text-[#113F32] animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#111615]/25 shrink-0" aria-hidden="true" />
                        )}
                        <span
                          className={
                            step.status === "done"
                              ? "text-[#111615]"
                              : step.status === "active"
                                ? "text-[#113F32] font-bold"
                                : "text-[#111615]/50"
                          }
                        >
                          {step.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Hidden File & Mobile Rear-Camera Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {/* Bottom Camera Dock (3 Crisp Tactile Controls) */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-h-[52px] px-3 rounded-2xl bg-white/85 border border-[#111615]/10 text-[#111615] font-bold text-xs flex flex-col sm:flex-row items-center justify-center gap-1.5 hover:bg-white cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
              <span>Upload Photo</span>
            </button>

            {/* Oversized Circular Emerald Shutter Button */}
            <button
              type="button"
              onClick={handleShutterClick}
              disabled={isScanning}
              aria-label={webcamActive ? "Capture label photo" : "Scan Label"}
              className="relative shrink-0 w-[68px] h-[68px] rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-[0_8px_24px_rgba(22,163,74,0.45)] ring-4 ring-white hover:bg-[#15803D] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              {isScanning ? (
                <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
              ) : webcamActive ? (
                <Video className="w-7 h-7" aria-hidden="true" />
              ) : (
                <Camera className="w-7 h-7" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPresetDrawerOpen((o) => !o)}
              aria-expanded={presetDrawerOpen}
              className={`flex-1 min-h-[52px] px-3 rounded-2xl border font-bold text-xs flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                presetDrawerOpen
                  ? "bg-[#111615] text-white border-[#111615]"
                  : "bg-white/85 text-[#111615] border-[#111615]/10 hover:bg-white"
              }`}
            >
              <BookOpen
                className={`w-4 h-4 ${presetDrawerOpen ? "text-[#D5F549]" : "text-[#113F32]"}`}
                aria-hidden="true"
              />
              <span>Global Presets</span>
            </button>
          </div>

          {/* Scan Notice / Webcam Fallback Message */}
          {(scanNotice || webcamError) && (
            <div className="rounded-2xl bg-[#113F32]/8 border border-[#113F32]/15 px-3.5 py-2.5 text-xs font-medium text-[#0B2E25] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#113F32]" aria-hidden="true" />
              <span>{scanNotice || webcamError}</span>
            </div>
          )}

          {/* Global Presets Quick Drawer */}
          <AnimatePresence initial={false}>
            {presetDrawerOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden"
              >
                <div className="pt-3 border-t border-[#111615]/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111615]">
                      4 Global Sample Labels (Instant Offline Test)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPresetDrawerOpen(false)}
                      aria-label="Close presets"
                      className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-[#111615]/60 hover:bg-[#111615]/5 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CHEMICAL_PRESETS.map((preset) => {
                      const pWho = getWhoClassInfo(preset.whoClass);
                      const isSelected = scan.productName === preset.productName;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            applyPreset(preset.id);
                            setScanConfidence(98);
                            setScanNotice(`Loaded sample preset: ${preset.productName}`);
                            setPresetDrawerOpen(false);
                          }}
                          className={`text-start p-3 rounded-2xl border transition-all min-h-[48px] cursor-pointer ${
                            isSelected
                              ? "bg-[#0B2E25] text-white border-[#0B2E25]"
                              : "bg-white/85 text-[#111615] border-[#111615]/10 hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="font-bold text-xs truncate">
                              {preset.productName}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0"
                              style={{ backgroundColor: pWho.hex, color: pWho.textHex }}
                            >
                              {pWho.code}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] telemetry-num ${
                              isSelected ? "text-[#D5F549]" : "text-[#113F32]"
                            }`}
                          >
                            {preset.labelRatePerHa} {preset.unit} • {preset.cropContext}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* RIGHT COLUMN — Human-in-the-Loop Safety Confirmation Card */}
      <section className="lg:col-span-6 space-y-4">
        <div className="glass-card p-5 sm:p-6 space-y-5">
          {/* Global HHP Regulatory Warning Banner */}
          {hhpMatch && (
            <div
              role="alert"
              className="rounded-[20px] border-2 border-[#DC2626] bg-[#FEF2F2] p-4 flex items-start gap-3 text-[#7F1D1D]"
            >
              <ShieldAlert
                className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs sm:text-sm">
                <div className="font-extrabold">
                  {dict.safety.restrictedBannerTitle}: {hhpMatch.name}
                </div>
                <p className="leading-snug">{hhpMatch.reason}</p>
                <p className="font-semibold text-[#991B1B]">{hhpMatch.saferGuidance}</p>
              </div>
            </div>
          )}

          {/* Header: Thumbnail + WHO Hazard Color Band & 45° Diamond */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Thumbnail */}
              <div className="w-16 h-16 rounded-2xl bg-[#0B2E25] border border-white/80 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                {scan.labelImageDataUrl ? (
                  <img
                    src={scan.labelImageDataUrl}
                    alt="Label thumbnail"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Droplets className="w-7 h-7 text-[#D5F549]" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#111615]/55 hc-muted uppercase tracking-wide">
                    Human-in-the-Loop Check
                  </span>
                  {typeof scan.confidence === "number" && (
                    <span className="telemetry-num text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#113F32]/10 text-[#113F32]">
                      {scan.confidence}% match
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-extrabold tracking-tight text-[#111615] truncate">
                  {scan.productName || "Unnamed Chemical"}
                </h2>
                <p className="text-xs font-medium text-[#111615]/65 hc-muted truncate">
                  {scan.activeIngredient} • {scan.cropContext}
                </p>
              </div>
            </div>

            {/* 45° WHO Hazard Diamond Indicator */}
            <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
              <div
                className="w-11 h-11 rotate-45 rounded-[6px] flex items-center justify-center shadow-md border-2 border-white"
                style={{ backgroundColor: whoInfo.hex }}
                title={whoInfo.bandLabel}
              >
                <span
                  className="-rotate-45 text-xs font-extrabold telemetry-num"
                  style={{ color: whoInfo.textHex }}
                >
                  {whoInfo.code}
                </span>
              </div>
              <div className="leading-tight">
                <div
                  className="text-xs font-extrabold"
                  style={{ color: whoInfo.code === "II" ? "#92400E" : whoInfo.hex }}
                >
                  {WHO_SIGNAL_WORD[whoInfo.code]}
                </div>
                <div className="text-[11px] font-semibold text-[#111615]/65 hc-muted">
                  WHO Class {whoInfo.code}
                </div>
              </div>
            </div>
          </div>

          {/* WHO Hazard Color Band Strip + Mandatory PPE Icons */}
          <div
            className="rounded-2xl p-3.5 border space-y-2.5"
            style={{
              backgroundColor: whoInfo.bgSoftHex,
              borderColor: whoInfo.borderHex,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#111615]">
                {whoInfo.bandLabel}
              </span>
              <select
                value={scan.whoClass}
                onChange={(e) =>
                  updateScan({
                    whoClass: e.target.value as WhoHazardClass,
                    labelVerified: false,
                  })
                }
                aria-label="WHO Hazard Class"
                className="min-h-[34px] px-2.5 rounded-full bg-white border border-[#111615]/15 text-xs font-bold text-[#111615] cursor-pointer"
              >
                <option value="Ia">Class Ia (Red)</option>
                <option value="Ib">Class Ib (Red)</option>
                <option value="II">Class II (Yellow)</option>
                <option value="III">Class III (Blue)</option>
                <option value="U">Class U (Green)</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {whoInfo.ppe.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-[#111615]/10 text-[11px] font-semibold text-[#111615]"
                >
                  <PpeIcon name={item.icon} className="w-3.5 h-3.5 text-[#113F32]" />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Editable Product Name & Active Ingredient */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-[#111615]/70 hc-muted">
                Product Name
              </span>
              <input
                type="text"
                value={scan.productName}
                onChange={(e) =>
                  updateScan({ productName: e.target.value, labelVerified: false })
                }
                className="w-full min-h-[48px] px-3.5 rounded-2xl bg-white/90 border border-[#111615]/15 text-sm font-semibold text-[#111615] focus-visible:outline-2 focus-visible:outline-[#113F32]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-[#111615]/70 hc-muted">
                Active Ingredient
              </span>
              <input
                type="text"
                value={scan.activeIngredient}
                onChange={(e) =>
                  updateScan({
                    activeIngredient: e.target.value,
                    labelVerified: false,
                  })
                }
                className="w-full min-h-[48px] px-3.5 rounded-2xl bg-white/90 border border-[#111615]/15 text-sm font-semibold text-[#111615] focus-visible:outline-2 focus-visible:outline-[#113F32]"
              />
            </label>
          </div>

          {/* 3-Column Editable Spec Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Dosage Rate & Unit */}
            <div className="rounded-2xl bg-white/85 border border-[#111615]/12 p-3 space-y-1.5">
              <label
                htmlFor="label-rate-input"
                className="block text-[11px] font-bold text-[#111615]/60 hc-muted"
              >
                Dosage Rate & Unit
              </label>
              <input
                id="label-rate-input"
                type="number"
                step="any"
                min="0.01"
                value={scan.labelRatePerHa}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  updateScan({
                    labelRatePerHa: Number.isFinite(val) ? val : 0,
                    labelVerified: false,
                  });
                }}
                className="w-full telemetry-num text-xl font-extrabold text-[#111615] bg-transparent border-b border-[#111615]/15 pb-1 focus-visible:outline-none focus-visible:border-[#113F32]"
              />
              <select
                value={scan.rateUnit}
                onChange={(e) =>
                  updateScan({
                    rateUnit: e.target.value as LabelRateUnit,
                    labelVerified: false,
                  })
                }
                aria-label="Dosage unit"
                className="w-full min-h-[34px] text-xs font-bold text-[#113F32] bg-[#113F32]/6 rounded-xl px-2 cursor-pointer"
              >
                <option value="L/ha">L / ha</option>
                <option value="mL/ha">mL / ha</option>
                <option value="kg/ha">kg / ha</option>
                <option value="g/ha">g / ha</option>
              </select>
            </div>

            {/* Pre-Harvest Wait (Days) */}
            <div className="rounded-2xl bg-white/85 border border-[#111615]/12 p-3 space-y-1.5">
              <label
                htmlFor="phi-days-input"
                className="block text-[11px] font-bold text-[#111615]/60 hc-muted"
              >
                Pre-Harvest Wait (Days)
              </label>
              <input
                id="phi-days-input"
                type="number"
                min="0"
                max="365"
                value={scan.preHarvestIntervalDays ?? 14}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  updateScan({
                    preHarvestIntervalDays: Number.isFinite(val) ? Math.max(0, val) : 0,
                    labelVerified: false,
                  });
                }}
                className="w-full telemetry-num text-xl font-extrabold text-[#111615] bg-transparent border-b border-[#111615]/15 pb-1 focus-visible:outline-none focus-visible:border-[#113F32]"
              />
              <div className="text-[11px] font-semibold text-[#111615]/55 hc-muted">
                Days before harvest
              </div>
            </div>

            {/* Bottle Price (Selected Global Currency) */}
            <div className="rounded-2xl bg-white/85 border border-[#111615]/12 p-3 space-y-1.5">
              <label
                htmlFor="bottle-price-input"
                className="block text-[11px] font-bold text-[#111615]/60 hc-muted"
              >
                Bottle Price ({activeCurrencySymbol})
              </label>
              <div className="flex items-baseline gap-1 border-b border-[#111615]/15 pb-1">
                <span className="telemetry-num text-sm font-bold text-[#113F32]">
                  {activeCurrencySymbol}
                </span>
                <input
                  id="bottle-price-input"
                  type="number"
                  step="any"
                  min="0"
                  value={scan.pricePerLiterOrKg}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateScan({
                      pricePerLiterOrKg: Number.isFinite(val) ? Math.max(0, val) : 0,
                    });
                  }}
                  className="w-full telemetry-num text-xl font-extrabold text-[#111615] bg-transparent focus-visible:outline-none"
                />
              </div>
              <div className="text-[11px] font-semibold text-[#111615]/55 hc-muted">
                Per L or kg ({currency.code})
              </div>
            </div>
          </div>

          {/* Human-in-the-Loop Verification Checkbox */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#113F32]/6 border border-[#113F32]/15 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(scan.labelVerified)}
              onChange={(e) => updateScan({ labelVerified: e.target.checked })}
              className="mt-0.5 w-5 h-5 rounded accent-[#0B2E25] cursor-pointer shrink-0"
            />
            <span className="text-xs sm:text-sm leading-snug text-[#111615]">
              <strong className="font-bold">I verified these label numbers.</strong>{" "}
              <span className="text-[#111615]/70 hc-muted">
                AI reads label text; deterministic FAO math calculates your exact tank dose.
              </span>
            </span>
          </label>

          {/* Primary Obsidian-Black Pill CTA with Sunlit-Lime Arrow Circle */}
          <button
            type="button"
            onClick={handleConfirmAndNext}
            className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(17,22,21,0.28)] hover:bg-[#0B2E25] active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>Confirm Label & Calibrate Nozzle</span>
            <span className="w-11 h-11 rounded-full bg-[#D5F549] text-[#111615] flex items-center justify-center shrink-0">
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
