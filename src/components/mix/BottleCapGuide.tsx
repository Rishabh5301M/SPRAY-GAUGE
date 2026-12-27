"use client";

import React from "react";
import { Scale } from "lucide-react";
import { calcBottleCapBreakdown } from "@/lib/agronomy";

interface BottleCapGuideProps {
  title: string;
  subtitle: string;
  doseSmallUnit: number;
  unitLabel: string;
  capSizeMl: number;
  solidMassNotice?: string;
  accentColor?: string;
}

function CapSvg({ fillPercent, accentColor }: { fillPercent: number; accentColor: string }) {
  const clamped = Math.max(0, Math.min(100, fillPercent));
  const liquidHeight = (clamped / 100) * 34;
  const liquidY = 44 - liquidHeight;

  return (
    <svg viewBox="0 0 48 52" className="w-11 h-12 shrink-0" aria-hidden="true">
      <defs>
        <clipPath id={`cap-clip-${Math.round(clamped * 10)}`}>
          <rect x="6" y="10" width="36" height="34" rx="7" />
        </clipPath>
      </defs>
      <rect x="6" y="10" width="36" height="34" rx="7" fill="#FFFFFF" stroke="#111615" strokeWidth="2" />
      {clamped > 0 && (
        <g clipPath={`url(#cap-clip-${Math.round(clamped * 10)})`}>
          <rect x="6" y={liquidY} width="36" height={liquidHeight} fill={accentColor} />
        </g>
      )}
      <line x1="6" y1="18.5" x2="14" y2="18.5" stroke="rgba(17,22,21,0.35)" strokeWidth="1.2" />
      <line x1="6" y1="27" x2="18" y2="27" stroke="rgba(17,22,21,0.45)" strokeWidth="1.5" />
      <line x1="6" y1="35.5" x2="14" y2="35.5" stroke="rgba(17,22,21,0.35)" strokeWidth="1.2" />
      <rect x="4" y="6" width="40" height="6" rx="3" fill="#0B2E25" />
    </svg>
  );
}

/**
 * Exact visual measuring aid.
 * - For solids (`g`, `kg`, `oz`): returns weight-only guidance, NEVER liquid `mL` caps.
 * - For liquids: leads with exact `mL` and exact 1-decimal percentage (never "3/4" approximation).
 */
export function BottleCapGuide({
  title,
  subtitle,
  doseSmallUnit,
  unitLabel,
  capSizeMl,
  solidMassNotice = "Dry powder or granules: weigh on a scale or use the pack's scoop. Liquid bottle caps do not measure dry weight accurately.",
  accentColor = "#22C55E",
}: BottleCapGuideProps) {
  const breakdown = calcBottleCapBreakdown(doseSmallUnit, capSizeMl, unitLabel);

  if (!breakdown.capGuideSupported) {
    return (
      <div className="rounded-[22px] bg-[#FFFBEB] border border-[#D97706]/40 p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#111615]">{title}</h3>
            <p className="text-xs text-[#111615]/75">{subtitle}</p>
          </div>
          <div
            dir="ltr"
            className="telemetry-num text-sm font-extrabold px-3 py-1 rounded-full bg-[#111615] text-[#D5F549] whitespace-nowrap"
          >
            {doseSmallUnit.toFixed(1)} g
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl bg-white border border-[#D97706]/30 p-3.5 text-[#78350F]">
          <Scale className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs leading-relaxed">
            <div dir="ltr" className="telemetry-num text-base font-extrabold text-[#111615]">
              Weigh exactly {doseSmallUnit.toFixed(1)} g
            </div>
            <p className="font-semibold">{solidMassNotice}</p>
          </div>
        </div>
      </div>
    );
  }

  const displayedFullCaps = Math.min(breakdown.fullCaps, 12);
  const extraFullCaps = Math.max(0, breakdown.fullCaps - displayedFullCaps);

  return (
    <div className="rounded-[22px] bg-white border border-[#111615]/12 p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#111615]">{title}</h3>
          <p className="text-xs text-[#111615]/70">{subtitle}</p>
        </div>
        <div
          dir="ltr"
          className="telemetry-num text-sm font-extrabold px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] whitespace-nowrap"
        >
          {breakdown.exactDoseSmallUnit.toFixed(1)} {unitLabel}
        </div>
      </div>

      {/* Exact numeric formula leads — visual caps are strictly a secondary aid */}
      <div className="rounded-xl bg-[#F4F6F1] border border-[#111615]/10 px-3 py-2 text-xs font-bold text-[#111615]">
        <span dir="ltr" className="telemetry-num">
          {breakdown.fullCaps} full {Math.round(capSizeMl)} mL cap{breakdown.fullCaps === 1 ? "" : "s"}
          {breakdown.remainderMl > 0
            ? ` + ${breakdown.remainderMl.toFixed(1)} mL (${breakdown.remainderPercent.toFixed(1)}%)`
            : ""}
          {" = "}
          {breakdown.exactDoseSmallUnit.toFixed(1)} {unitLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-2 pt-1" aria-label="Secondary visual cap diagram">
        {Array.from({ length: displayedFullCaps }).map((_, idx) => (
          <div key={idx} className="flex flex-col items-center gap-0.5">
            <CapSvg fillPercent={100} accentColor={accentColor} />
            <span className="telemetry-num text-[10px] font-bold text-[#111615]/70">
              #{idx + 1}
            </span>
          </div>
        ))}

        {extraFullCaps > 0 && (
          <div className="min-h-[48px] px-3 rounded-xl bg-[#0B2E25]/8 border border-[#0B2E25]/15 flex items-center telemetry-num text-xs font-extrabold text-[#0B2E25] mb-3">
            +{extraFullCaps} full
          </div>
        )}

        {breakdown.remainderMl > 0 && (
          <div className="flex flex-col items-center gap-0.5">
            <CapSvg fillPercent={breakdown.remainderPercent} accentColor="#F59E0B" />
            <span className="telemetry-num text-[10px] font-extrabold text-[#92400E]">
              {breakdown.remainderPercent.toFixed(1)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
