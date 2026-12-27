"use client";

import React from "react";
import { Scale } from "lucide-react";
import { isSolidMassUnit } from "@/lib/agronomy";

interface BottleCapGuideProps {
  title: string;
  subtitle: string;
  doseSmallUnit: number;
  unitLabel: string;
  capSizeMl: number;
  solidMassNotice?: string;
  accentColor?: string;
}

function formatFractionLabel(fraction: number): string {
  if (fraction < 0.08) return "";
  if (fraction < 0.18) return "1/8";
  if (fraction < 0.30) return "1/4";
  if (fraction < 0.42) return "1/3";
  if (fraction < 0.58) return "1/2";
  if (fraction < 0.70) return "2/3";
  if (fraction < 0.85) return "3/4";
  return "nearly full";
}

function CapSvg({ fillPercent, accentColor }: { fillPercent: number; accentColor: string }) {
  const clamped = Math.max(0, Math.min(100, fillPercent));
  const liquidHeight = (clamped / 100) * 34;
  const liquidY = 44 - liquidHeight;

  return (
    <svg viewBox="0 0 48 52" className="w-11 h-12 shrink-0" aria-hidden="true">
      <defs>
        <clipPath id={`cap-clip-${Math.round(clamped)}`}>
          <rect x="6" y="10" width="36" height="34" rx="7" />
        </clipPath>
      </defs>
      <rect x="6" y="10" width="36" height="34" rx="7" fill="#FFFFFF" stroke="#111615" strokeWidth="2" />
      {clamped > 0 && (
        <g clipPath={`url(#cap-clip-${Math.round(clamped)})`}>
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
 * Low-literacy visual measuring guide.
 * Strictly guards solid mass units (g, kg, oz): disables liquid cap SVGs completely
 * and displays weight-based instructions instead.
 */
export function BottleCapGuide({
  title,
  subtitle,
  doseSmallUnit,
  unitLabel,
  capSizeMl,
  solidMassNotice = "Solid/dry formulation — measure by weight or use the manufacturer's scoop; liquid caps are inaccurate for powders/granules.",
  accentColor = "#22C55E",
}: BottleCapGuideProps) {
  const isSolid = isSolidMassUnit(unitLabel);

  if (isSolid) {
    return (
      <div className="rounded-[22px] bg-[#FFFBEB] border border-[#D97706]/35 p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#111615]">{title}</h3>
            <p className="text-xs text-[#111615]/70 hc-muted">{subtitle}</p>
          </div>
          <div
            dir="ltr"
            className="telemetry-num text-sm font-extrabold px-3 py-1 rounded-full bg-[#111615] text-[#D5F549] whitespace-nowrap"
          >
            {Math.round(doseSmallUnit)} g
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl bg-white border border-[#D97706]/30 p-3.5 text-[#78350F]">
          <Scale className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs leading-relaxed">
            <div dir="ltr" className="telemetry-num text-base font-extrabold text-[#111615]">
              Weigh exactly {Math.round(doseSmallUnit)} g per tank
            </div>
            <p className="font-semibold">{solidMassNotice}</p>
          </div>
        </div>
      </div>
    );
  }

  const safeCap = Math.max(1, capSizeMl);
  const totalCaps = doseSmallUnit / safeCap;
  const fullCaps = Math.floor(totalCaps + 1e-6);
  const fraction = Math.max(0, totalCaps - fullCaps);
  const hasPartial = fraction >= 0.05;
  const fractionLabel = formatFractionLabel(fraction);

  const displayedFullCaps = Math.min(fullCaps, 12);
  const extraFullCaps = Math.max(0, fullCaps - displayedFullCaps);

  return (
    <div className="rounded-[22px] bg-white/85 border border-[#111615]/10 p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#111615]">{title}</h3>
          <p className="text-xs text-[#111615]/60 hc-muted">{subtitle}</p>
        </div>
        <div
          dir="ltr"
          className="telemetry-num text-sm font-extrabold px-3 py-1 rounded-full bg-[#0B2E25] text-[#D5F549] whitespace-nowrap"
        >
          {Math.round(doseSmallUnit)} {unitLabel}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 pt-1">
        {Array.from({ length: displayedFullCaps }).map((_, idx) => (
          <div key={idx} className="flex flex-col items-center gap-0.5">
            <CapSvg fillPercent={100} accentColor={accentColor} />
            <span className="telemetry-num text-[9px] font-bold text-[#111615]/55">
              #{idx + 1}
            </span>
          </div>
        ))}

        {extraFullCaps > 0 && (
          <div className="min-h-[48px] px-3 rounded-xl bg-[#0B2E25]/8 border border-[#0B2E25]/15 flex items-center telemetry-num text-xs font-extrabold text-[#0B2E25] mb-3">
            +{extraFullCaps} more full
          </div>
        )}

        {hasPartial && (
          <div className="flex flex-col items-center gap-0.5">
            <CapSvg fillPercent={Math.round(fraction * 100)} accentColor="#F59E0B" />
            <span className="telemetry-num text-[9px] font-extrabold text-[#B45309]">
              {Math.round(fraction * 100)}%
            </span>
          </div>
        )}

        {fullCaps === 0 && !hasPartial && (
          <span className="text-xs text-[#111615]/60">No chemical needed for 0 L.</span>
        )}
      </div>

      <div className="rounded-xl bg-[#F4F6F1] border border-[#111615]/8 px-3 py-2 text-xs font-bold text-[#111615]">
        <span dir="ltr" className="telemetry-num">
          {fullCaps} full {Math.round(safeCap)} mL cap{fullCaps === 1 ? "" : "s"}
          {hasPartial
            ? ` + ${fractionLabel || `${Math.round(fraction * 100)}%`} cap`
            : ""}
          {" = "}
          {Math.round(doseSmallUnit)} {unitLabel}
        </span>
      </div>
    </div>
  );
}
