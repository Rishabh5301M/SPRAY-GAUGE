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
  AlertTriangle,
} from "lucide-react";
import { useCalibrationStore } from "@/store/useCalibrationStore";
import {
  detectRestrictedChemical,
  getWhoClassInfo,
  WHO_SAFETY_PROVENANCE,
  type PpeRequirement,
  type WhoHazardClass,
} from "@/lib/safety";
import { CHEMICAL_PRESETS } from "@/lib/presets";
import { getCurrency } from "@/lib/currencies";
import { getDictionary } from "@/lib/i18n";
import type { LabelRateUnit, RateBasis } from "@/lib/agronomy";
import { enhanceLabelImage, runClientOcr } from "@/lib/ocr";
import {
  evaluateLabelReadiness,
  type ExtractionStatus,
  type LabelFieldStatuses,
} from "@/lib/label-validation";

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
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number>(0);

  const whoInfo = useMemo(
    () => (scan.whoClass ? getWhoClassInfo(scan.whoClass) : null),
    [scan.whoClass]
  );

  const hhpMatch = useMemo(
    () =>
      detectRestrictedChemical(
        `${scan.productName} ${scan.activeIngredient ?? ""} ${scan.rawLabelText}`
      ),
    [scan.productName, scan.activeIngredient, scan.rawLabelText]
  );

  const canContinue = useMemo(
    () =>
      evaluateLabelReadiness({
        labelRatePerHa: scan.labelRatePerHa,
        whoClass: scan.whoClass,
        preHarvestIntervalDays: scan.preHarvestIntervalDays,
        labelVerified: scan.labelVerified,
      }),
    [scan.labelRatePerHa, scan.whoClass, scan.preHarvestIntervalDays, scan.labelVerified]
  );

  const statuses: LabelFieldStatuses = scan.fieldStatuses ?? {
    labelRatePerHa: scan.labelRatePerHa !== null ? "needs_review" : "unreadable",
    activeIngredient: scan.activeIngredient !== null ? "needs_review" : "unreadable",
    whoClass: scan.whoClass !== null ? "needs_review" : "unreadable",
    preHarvestIntervalDays: scan.preHarvestIntervalDays !== null ? "needs_review" : "unreadable",
  };

  const statusMeta = (st: ExtractionStatus) => {
    switch (st) {
      case "user_confirmed":
        return { label: dict.scan.statusConfirmed, cls: "bg-[#DCFCE7] text-[#166534] border-[#86EFAC]" };
      case "detected":
        return { label: dict.scan.statusDetected, cls: "bg-[#E0F2FE] text-[#075985] border-[#7DD3FC]" };
      case "needs_review":
        return { label: dict.scan.statusNeedsReview, cls: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]" };
      case "unreadable":
        return { label: dict.scan.statusUnreadable, cls: "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]" };
    }
  };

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
      setScanNotice("Camera unavailable. Pick a photo from your device instead.");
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
      setVerifySteps(INITIAL_VERIFY_STEPS.map((s) => ({ ...s, status: "pending" })));

      setStepStatus("enhance", "active");
      const processedUrl = await enhanceLabelImage(dataUrl, contrastEnhance);
      updateScan({ labelImageDataUrl: processedUrl, labelVerified: false });
      await new Promise((r) => setTimeout(r, 250));
      setStepStatus("enhance", "done");

      setStepStatus("read", "active");
      let geminiSuccess = false;

      try {
        const res = await fetch("/api/parse-label", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: processedUrl }),
        });
        const payload = await res.json();

        if (!res.ok) {
          setScanNotice(payload?.error || `Scan request rejected (HTTP ${res.status}).`);
          setStepStatus("read", "done");
          setStepStatus("hhp", "done");
          setStepStatus("validate", "done");
          setIsScanning(false);
          return;
        }

        if (payload?.ok && payload?.data) {
          geminiSuccess = true;
          const d = payload.data;
          setStepStatus("read", "done");

          setStepStatus("hhp", "active");
          await new Promise((r) => setTimeout(r, 220));
          setStepStatus("hhp", "done");

          setStepStatus("validate", "active");
          const mappedRateUnit: LabelRateUnit =
            d.applicationRateUnit?.toLowerCase() === "g" || d.applicationRateUnit?.toLowerCase() === "g/ha"
              ? "g/ha"
              : "mL/ha";

          updateScan({
            productName: d.productName ?? "",
            activeIngredient: d.activeIngredientAndConcentration ?? null,
            formulation: d.formulation ?? null,
            cropContext: d.targetCrop ?? "",
            labelRatePerHa: d.applicationRateValue ?? null,
            rateUnit: mappedRateUnit,
            rateBasis: d.rateBasis ?? "unknown",
            whoClass: d.whoClass ?? null,
            preHarvestIntervalDays: d.phiDays ?? null,
            fieldStatuses: {
              labelRatePerHa:
                d.applicationRateValue !== null ? "needs_review" : "unreadable",
              activeIngredient:
                d.activeIngredientAndConcentration !== null ? "needs_review" : "unreadable",
              whoClass: d.whoClass !== null ? "needs_review" : "unreadable",
              preHarvestIntervalDays: d.phiDays !== null ? "needs_review" : "unreadable",
            },
            warnings: d.otherRestrictions ?? [],
            scanSource: "gemini",
            rawLabelText: `${d.productName ?? ""} ${d.activeIngredientAndConcentration ?? ""} ${d.targetCrop ?? ""}`,
            labelVerified: false,
          });
          await new Promise((r) => setTimeout(r, 200));
          setStepStatus("validate", "done");
          setScanNotice("Text read. Check every number against the physical bottle before continuing.");
        } else if (payload?.reason) {
          setScanNotice(payload.reason);
        }
      } catch {
        setScanNotice("Offline mode detected — running local browser OCR.");
      }

      if (!geminiSuccess) {
        try {
          const ocr = await runClientOcr(processedUrl, (pct) => {
            setOcrProgress(pct);
          });
          setStepStatus("read", "done");

          setStepStatus("hhp", "active");
          await new Promise((r) => setTimeout(r, 200));
          setStepStatus("hhp", "done");

          setStepStatus("validate", "active");
          updateScan({
            productName: ocr.productName ?? "",
            activeIngredient: ocr.activeIngredient,
            formulation: ocr.formulation,
            cropContext: ocr.targetCrop ?? "",
            labelRatePerHa: ocr.labelRatePerHa,
            rateUnit: ocr.rateUnit ?? "mL/ha",
            whoClass: ocr.whoClass,
            preHarvestIntervalDays: ocr.preHarvestIntervalDays,
            fieldStatuses: ocr.fieldStatuses,
            warnings: ocr.warnings,
            scanSource: "tesseract",
            rawLabelText: ocr.rawText,
            labelVerified: false,
          });
          await new Promise((r) => setTimeout(r, 200));
          setStepStatus("validate", "done");
          setScanNotice((prev) =>
            prev
              ? `${prev} Local OCR complete — enter any unreadable fields manually.`
              : "Local OCR complete — enter any unreadable fields manually."
          );
        } catch {
          setStepStatus("read", "done");
          setStepStatus("hhp", "done");
          setStepStatus("validate", "done");
          setScanNotice(
            "Could not read this photo. Type each value from the physical bottle."
          );
        }
      }

      setTimeout(() => {
        setIsScanning(false);
      }, 450);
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

  // NEVER auto-set labelVerified: true — only navigate if explicitly verified and valid
  const handleConfirmAndNext = () => {
    if (!canContinue) return;
    router.push("/nozzle");
  };

  const readabilityRows: Array<{ label: string; status: ExtractionStatus }> = [
    { label: "Dosage Rate", status: statuses.labelRatePerHa },
    { label: "Active Ingredient", status: statuses.activeIngredient },
    { label: "WHO Hazard Band", status: statuses.whoClass },
    { label: "Pre-Harvest Wait", status: statuses.preHarvestIntervalDays },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN — Interactive Camera & Upload Viewfinder */}
      <section className="lg:col-span-6 space-y-4">
        <div className="glass-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[#111615]">
                Label Viewfinder
              </h2>
              <p className="text-xs text-[#111615]/65 hc-muted">
                Snap, drop, or pick a crop chemical label to extract legible fields.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setContrastEnhance((c) => !c)}
              aria-pressed={contrastEnhance}
              className={`min-h-[48px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                contrastEnhance
                  ? "bg-[#0B2E25] text-[#D5F549] border-[#0B2E25]"
                  : "bg-white/80 text-[#111615] border-[#111615]/15 hover:bg-white"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enhance</span>
            </button>
          </div>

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
            className={`relative overflow-hidden rounded-[22px] ${
              webcamActive || scan.labelImageDataUrl ? "aspect-[4/3]" : "min-h-[180px]"
            } bg-[#0B2E25] flex items-center justify-center transition-all ${
              isDragging ? "ring-4 ring-[#22C55E]" : ""
            }`}
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-4 z-20">
              <span className="absolute top-0 start-0 w-9 h-9 border-t-[3.5px] border-s-[3.5px] border-[#22C55E] rounded-ts-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute top-0 end-0 w-9 h-9 border-t-[3.5px] border-e-[3.5px] border-[#22C55E] rounded-te-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute bottom-0 start-0 w-9 h-9 border-b-[3.5px] border-s-[3.5px] border-[#22C55E] rounded-bs-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
              <span className="absolute bottom-0 end-0 w-9 h-9 border-b-[3.5px] border-e-[3.5px] border-[#22C55E] rounded-be-[14px] shadow-[0_0_14px_rgba(34,197,94,0.65)]" />
            </div>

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

            {webcamActive ? (
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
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
                    Drag &amp; drop a photo here, tap Upload Photo, or use the emerald shutter button.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#B9F3CC] max-w-[205px]">
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">Active: {scan.productName || "Manual Entry"}</span>
                </div>
              </div>
            )}

            {webcamActive && (
              <button
                type="button"
                onClick={stopWebcam}
                aria-label="Stop camera"
                className="absolute top-3 end-3 z-30 min-w-[44px] min-h-[44px] rounded-full bg-[#111615]/80 text-white flex items-center justify-center cursor-pointer"
              >
                <VideoOff className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <AnimatePresence>
              {isScanning && (
                <motion.div
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "100%", opacity: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  className="absolute inset-x-3 bottom-3 z-30 rounded-[20px] bg-white/90 backdrop-blur-xl border border-white/90 p-4 shadow-xl text-[#111615] space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16A34A]" aria-hidden="true" />
                      <span>
                        Scanning label{ocrProgress > 0 ? ` (OCR ${ocrProgress}%)` : "…"}
                      </span>
                    </span>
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
                        <span>{step.label}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-h-[52px] px-3 rounded-2xl bg-white/85 border border-[#111615]/10 text-[#111615] font-bold text-xs flex flex-col sm:flex-row items-center justify-center gap-1.5 hover:bg-white cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4 text-[#113F32]" aria-hidden="true" />
              <span>Upload Photo</span>
            </button>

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

          <p className="text-[11px] font-medium text-[#111615]/75 bg-[#F4F6F1] border border-[#111615]/10 rounded-xl px-3 py-2">
            Privacy note: uploaded photos are sent to the server Vision API only when scanning online. Manual entry and on-device OCR keep images on your device.
          </p>

          {(scanNotice || webcamError) && (
            <div className="rounded-2xl bg-[#113F32]/8 border border-[#113F32]/15 px-3.5 py-2.5 text-xs font-medium text-[#0B2E25] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#113F32]" aria-hidden="true" />
              <span>{scanNotice || webcamError}</span>
            </div>
          )}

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
                      4 Global Sample Labels (Offline Test)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPresetDrawerOpen(false)}
                      aria-label="Close presets"
                      className="min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[#111615]/70 hover:bg-[#111615]/5 cursor-pointer"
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
              <ShieldAlert className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs sm:text-sm">
                <div className="font-extrabold">
                  {dict.safety.restrictedBannerTitle}: {hhpMatch.name}
                </div>
                <p className="leading-snug">{hhpMatch.reason}</p>
                <p className="font-semibold text-[#991B1B]">{hhpMatch.saferGuidance}</p>
              </div>
            </div>
          )}

          {/* Label Readability Summary Banner */}
          <div className="rounded-2xl bg-white/80 border border-[#111615]/10 p-3.5 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#111615]/70 hc-muted">
              {dict.scan.readabilitySummaryTitle}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {readabilityRows.map((row) => {
                const meta = statusMeta(row.status);
                return (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-[#111615] truncate">{row.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Header: Thumbnail + WHO Hazard Diamond */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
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
                <h2 className="text-xl font-extrabold tracking-tight text-[#111615] truncate">
                  {scan.productName || "Unnamed Chemical"}
                </h2>
                <p className="text-xs font-medium text-[#111615]/65 hc-muted truncate">
                  {scan.activeIngredient || dict.scan.unreadablePlaceholder}
                </p>
              </div>
            </div>

            {whoInfo ? (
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
            ) : (
              <div className="px-3 py-1.5 rounded-full bg-[#FEE2E2] border border-[#DC2626]/40 text-[#991B1B] text-xs font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{dict.scan.statusUnreadable}</span>
              </div>
            )}
          </div>

          {/* WHO Hazard Band + Provenance */}
          <div
            className="rounded-2xl p-3.5 border space-y-2.5"
            style={{
              backgroundColor: whoInfo ? whoInfo.bgSoftHex : "#FEF2F2",
              borderColor: whoInfo ? whoInfo.borderHex : "#DC2626",
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#111615]">
                {whoInfo ? whoInfo.bandLabel : dict.scan.unreadablePlaceholder}
              </span>
              <select
                value={scan.whoClass ?? ""}
                onChange={(e) => {
                  const val = e.target.value as WhoHazardClass | "";
                  updateScan({
                    whoClass: val === "" ? null : val,
                    fieldStatuses: {
                      ...statuses,
                      whoClass: val === "" ? "unreadable" : "user_confirmed",
                    },
                    labelVerified: false,
                  });
                }}
                aria-label="WHO Hazard Class"
                className="min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 text-xs font-bold text-[#111615] cursor-pointer"
              >
                <option value="">Select WHO Class…</option>
                <option value="Ia">Class Ia (Red)</option>
                <option value="Ib">Class Ib (Red)</option>
                <option value="II">Class II (Yellow)</option>
                <option value="III">Class III (Blue)</option>
                <option value="U">Class U (Green)</option>
              </select>
            </div>
            {whoInfo && (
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
            )}
            <p className="text-[11px] text-[#111615]/65 hc-muted">
              {dict.safety.provenanceNote} (Ref: {WHO_SAFETY_PROVENANCE.lastVerifiedDate})
            </p>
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
                placeholder={dict.scan.unreadablePlaceholder}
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
                value={scan.activeIngredient ?? ""}
                placeholder={dict.scan.unreadablePlaceholder}
                onChange={(e) =>
                  updateScan({
                    activeIngredient: e.target.value.trim().length > 0 ? e.target.value : null,
                    fieldStatuses: {
                      ...statuses,
                      activeIngredient:
                        e.target.value.trim().length > 0 ? "user_confirmed" : "unreadable",
                    },
                    labelVerified: false,
                  })
                }
                className={`w-full min-h-[48px] px-3.5 rounded-2xl bg-white/90 border text-sm font-semibold text-[#111615] focus-visible:outline-2 focus-visible:outline-[#113F32] ${
                  scan.activeIngredient === null ? "border-[#DC2626]" : "border-[#111615]/15"
                }`}
              />
            </label>
          </div>

          {/* Rate Basis & Country Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-[#111615]/75">Rate basis</span>
              <select
                value={scan.rateBasis}
                onChange={(e) =>
                  updateScan({
                    rateBasis: e.target.value as RateBasis,
                    labelVerified: false,
                  })
                }
                aria-label="Rate basis"
                className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 text-xs font-bold text-[#111615] cursor-pointer"
              >
                <option value="per_hectare">Per hectare (L/ha, mL/ha, g/ha)</option>
                <option value="per_acre">Per acre (mL/ac, fl oz/ac, g/ac)</option>
                <option value="per_100l_water">Per 100 L spray water</option>
                <option value="per_l_water">Per 1 L spray water</option>
                <option value="per_tank">Per knapsack tank</option>
                <option value="seed_treatment">Seed treatment (blocked)</option>
                <option value="concentration_only">Concentration only (blocked)</option>
                <option value="unknown">Unknown basis (blocked)</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-[#111615]/75">Country (registry note)</span>
              <select
                value={scan.countryCode}
                onChange={(e) => updateScan({ countryCode: e.target.value })}
                aria-label="Country"
                className="w-full min-h-[48px] px-3 rounded-xl bg-white border border-[#111615]/15 text-xs font-bold text-[#111615] cursor-pointer"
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
          </div>

          {/* 3-Column Editable Spec Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div
              className={`rounded-2xl bg-white/85 border p-3 space-y-1.5 ${
                scan.labelRatePerHa === null ? "border-[#DC2626]" : "border-[#111615]/12"
              }`}
            >
              <label
                htmlFor="label-rate-input"
                className="block text-[11px] font-bold text-[#111615]/60 hc-muted"
              >
                Dosage Rate &amp; Unit
              </label>
              <input
                id="label-rate-input"
                type="number"
                step="any"
                min="0.01"
                placeholder="—"
                value={scan.labelRatePerHa ?? ""}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  const valid = Number.isFinite(val) && val > 0 ? val : null;
                  updateScan({
                    labelRatePerHa: valid,
                    fieldStatuses: {
                      ...statuses,
                      labelRatePerHa: valid !== null ? "user_confirmed" : "unreadable",
                    },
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
                className="w-full min-h-[48px] text-xs font-bold text-[#113F32] bg-[#113F32]/6 rounded-xl px-2 cursor-pointer"
              >
                <option value="L/ha">L / ha</option>
                <option value="mL/ha">mL / ha</option>
                <option value="kg/ha">kg / ha</option>
                <option value="g/ha">g / ha</option>
              </select>
            </div>

            <div
              className={`rounded-2xl bg-white/85 border p-3 space-y-1.5 ${
                scan.preHarvestIntervalDays === null ? "border-[#DC2626]" : "border-[#111615]/12"
              }`}
            >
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
                placeholder="—"
                value={scan.preHarvestIntervalDays ?? ""}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  const valid = Number.isFinite(val) && val >= 0 ? val : null;
                  updateScan({
                    preHarvestIntervalDays: valid,
                    fieldStatuses: {
                      ...statuses,
                      preHarvestIntervalDays: valid !== null ? "user_confirmed" : "unreadable",
                    },
                    labelVerified: false,
                  });
                }}
                className="w-full telemetry-num text-xl font-extrabold text-[#111615] bg-transparent border-b border-[#111615]/15 pb-1 focus-visible:outline-none focus-visible:border-[#113F32]"
              />
              <div className="text-[11px] font-semibold text-[#111615]/55 hc-muted">
                Days before harvest
              </div>
            </div>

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

          {/* Mandatory Explicit Verification Checkbox */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#113F32]/6 border border-[#113F32]/15 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={scan.labelVerified}
              onChange={(e) => {
                const checked = e.target.checked;
                updateScan({
                  labelVerified: checked,
                  fieldStatuses: checked
                    ? {
                        labelRatePerHa:
                          scan.labelRatePerHa !== null ? "user_confirmed" : "unreadable",
                        activeIngredient:
                          scan.activeIngredient !== null ? "user_confirmed" : "unreadable",
                        whoClass: scan.whoClass !== null ? "user_confirmed" : "unreadable",
                        preHarvestIntervalDays:
                          scan.preHarvestIntervalDays !== null ? "user_confirmed" : "unreadable",
                      }
                    : {
                        labelRatePerHa:
                          scan.labelRatePerHa !== null ? "needs_review" : "unreadable",
                        activeIngredient:
                          scan.activeIngredient !== null ? "needs_review" : "unreadable",
                        whoClass: scan.whoClass !== null ? "needs_review" : "unreadable",
                        preHarvestIntervalDays:
                          scan.preHarvestIntervalDays !== null ? "needs_review" : "unreadable",
                      },
                });
              }}
              className="mt-0.5 w-5 h-5 rounded accent-[#0B2E25] cursor-pointer shrink-0"
            />
            <span className="text-xs sm:text-sm leading-snug text-[#111615]">
              <strong className="font-bold">{dict.scan.verifyCheckboxLabel}</strong>
            </span>
          </label>

          {!canContinue && (
            <p className="text-xs font-semibold text-[#991B1B]" role="note">
              {dict.scan.verifyBlockedHint}
            </p>
          )}

          {/* Disabled until all required fields are valid AND user explicitly verified */}
          <button
            type="button"
            disabled={!canContinue}
            onClick={handleConfirmAndNext}
            className="w-full min-h-[58px] ps-6 pe-2.5 rounded-full bg-[#111615] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-3 shadow-[0_14px_34px_rgba(17,22,21,0.28)] hover:bg-[#0B2E25] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span>{dict.scan.confirmCta}</span>
            <span className="w-11 h-11 rounded-full bg-[#D5F549] text-[#111615] flex items-center justify-center shrink-0">
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
