# SprayGauge Safety, Integrity & Testing Hardening Plan

> **For agentic workers:** Execute task-by-task using `superpowers:test-driven-development` (RED → GREEN → REFACTOR) and `superpowers:verification-before-completion`.

**Goal:** Fix all safety, data-integrity, state-management, API-security, offline-honesty, i18n/RTL, and automated testing gaps in SprayGauge while preserving all 5 routes (`/`, `/nozzle`, `/pace`, `/field`, `/mix`) and FAO knapsack calibration features.

**Architecture:** Extract pure validation/rate-limiting/extraction-status logic into focused helpers (`src/lib/`), remove all fabricated defaults across Vision API and OCR fallback, enforce solid-mass vs. liquid-volume guards in mix math and UI, strip binary photos from persistence, scope Service Worker caches strictly to `spray-gauge-*`, and complete 8-language translation parity with automated Vitest + Playwright + axe-core verification.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS v4, Zustand, Zod, Vitest, Playwright, `@axe-core/playwright`.

## Global Constraints
- Preserve all 5 routes: `/`, `/nozzle`, `/pace`, `/field`, `/mix`.
- No database, no login/auth screens.
- Keep `GEMINI_API_KEY` server-only.
- Follow strict TDD: write failing tests first, watch them fail, implement minimal fix, verify green.
- All 8 languages (`en`, `es`, `fr`, `pt`, `sw`, `hi`, `ar`, `id`) must have identical translation key parity.

## Review Focus
1. Unreadable/blank label image or empty OCR text returning `null` for unknown fields (never fabricated numbers).
2. Progression from `/` blocked until all required numeric fields are valid AND user explicitly checks the physical-label verification checkbox.
3. Solid mass units (`g`, `kg`, `oz`) never render liquid bottle-cap (`mL`) graphics or claim cap volumes are accurate.
4. Stopwatch Reset pressed *while running* stops the timer, zeroes local elapsed state, AND clears stored active measurement.
5. Deleting the last saved nozzle trial clears stored averaged duration/flow so stale numbers never linger.

---

### Task 1: P0 Honest Extraction & Label API Security
**Files:**
- Modify: `src/app/api/parse-label/route.ts`
- Modify: `src/lib/ocr.ts`
- Modify: `src/lib/store` (`src/store/useCalibrationStore.ts`)
- Modify: `src/components/scan/LabelScannerClient.tsx`
- Test: `tests/hardening.test.ts`

**Requirements:**
- Remove defaults from `ParsedLabelSchema` and `parseOcrLabelText` — unreadable/missing fields return `null`.
- Export discrete `ExtractionStatus = "detected" | "needs_review" | "unreadable" | "user_confirmed"` and compute `fieldStatuses` per key field (`labelRatePerHa`, `activeIngredient`, `whoClass`, `preHarvestIntervalDays`).
- API route enforces:
  - MIME allowlist: `image/jpeg`, `image/png`, `image/webp` → else HTTP `415` `{ error, code: "UNSUPPORTED_MEDIA_TYPE" }`.
  - Max payload size: `4 * 1024 * 1024` bytes (4 MB) → else HTTP `413` `{ error, code: "PAYLOAD_TOO_LARGE" }`.
  - In-memory sliding-window per-IP rate limiter: 12 requests/minute → else HTTP `429` with `Retry-After` header and `{ error, code: "RATE_LIMITED" }`.
  - Export pure helpers (`checkRateLimit`, `validateImageUpload`) or test route handler `POST` directly.
- `LabelScannerClient.tsx`:
  - Show **Label Readability Summary** banner listing legible vs. unreadable/obstructed fields.
  - Show explicit `"Unreadable — enter from physical bottle"` indicator for `null` fields.
  - Remove automatic `labelVerified: true` in `handleConfirmAndNext`.
  - Disable navigation button until all required numeric fields (`labelRatePerHa > 0`, `whoClass != null`, `preHarvestIntervalDays != null && >= 0`) are valid AND `scan.labelVerified === true`.

### Task 2: P0 Mass vs. Volume Guard & Honest Impact Claims
**Files:**
- Modify: `src/lib/agronomy.ts`
- Modify: `src/lib/safety.ts`
- Modify: `src/components/mix/BottleCapGuide.tsx`
- Modify: `src/components/mix/MixPlanClient.tsx`
- Test: `tests/hardening.test.ts`

**Requirements:**
- Add `isSolidMassUnit(unit: string): boolean` (`g`, `g/ha`, `kg`, `kg/ha`, `oz`, `oz/ac`).
- In `calcMixPlan`: remove hardcoded `uncalibratedBaselineOverdosePct = 20` default (default to `0`). Only compute `wastePreventedAmount` from measured nozzle over-discharge % (`measuredLpm > ratedLpm`) plus partial-tank rounding waste if explicitly measured. Only compute `moneySaved > 0` when `pricePerLiterOrKg > 0`.
- In `BottleCapGuide.tsx`: when unit is solid mass, DO NOT render liquid cap (`mL`) SVGs; display exact weight (`g`) and notice: `"Solid/dry formulation — measure by weight or use the manufacturer's scoop; liquid caps are inaccurate for powders/granules."`
- In `MixPlanClient.tsx`: delete the invented "Precision Shield Score" (starting at 78) completely. Clearly label monetary savings as estimate based on entered bottle price and measured nozzle wear.
- In `safety.ts`: add provenance metadata (`WHO_SAFETY_PROVENANCE` with reference title, applicability note, `lastVerifiedDate`, and disclaimer that it does not replace national law or the physical product label).

### Task 3: State Management & Persistence Hardening
**Files:**
- Modify: `src/store/useCalibrationStore.ts`
- Modify: `src/components/nozzle/NozzleDiagnosticClient.tsx`
- Modify: `src/components/AppShell.tsx`
- Test: `tests/hardening.test.ts`

**Requirements:**
- Exclude `labelImageDataUrl` from Zustand `partialize`.
- Add `clearAllLocalData()` action clearing persisted `localStorage` + IndexedDB key and resetting state.
- Add `resetNozzleMeasurement()` action resetting active measurement (`durationSec: null`, `trials: []`, or explicit cleared state). Actually keep `NozzleState.durationSec: number | null` cleanly or reset to `0` so stopwatch never snaps back to an old duration! Let's use `durationSec: number` with `0` meaning cleared (and safe fallback in `computeDerivedTelemetry` so zero doesn't crash FAO math).
- Deleting the last saved trial resets `trials: []` and `durationSec: 0` cleanly.
- Expose **"Clear All Local Data"** button in `AppShell.tsx` / offline popover.

### Task 4: Honest Offline Service Worker & Status Popover
**Files:**
- Modify: `public/sw.js`
- Modify: `src/components/AppShell.tsx`

**Requirements:**
- On `activate`, delete ONLY caches whose name starts with `spray-gauge-` and !== `CACHE_NAME`.
- On `install`, do NOT silently swallow precache errors; log errors cleanly with `console.error` so failures are visible.
- Add compact, truthful **Connection & Offline Status** popover in `AppShell.tsx` showing:
  - Connection: Online / Offline
  - Calibration Engine, Units & Audio Metronome: Available Offline
  - Local OCR Fallback: Requires cached language data (lazy-cached on demand)
  - Gemini AI Label Scan: Online Only

### Task 5: Complete 8-Language i18n Parity & RTL Hygiene
**Files:**
- Modify: `src/lib/i18n.ts`
- Modify: `src/components/scan/SunlitHeroBanner.tsx`
- Modify: `src/components/scan/LabelScannerClient.tsx`
- Modify: `src/components/nozzle/NozzleDiagnosticClient.tsx`
- Modify: `src/components/pace/PaceMetronomeClient.tsx`
- Modify: `src/components/field/FieldSetupClient.tsx`
- Modify: `src/components/mix/MixPlanClient.tsx`
- Modify: `src/components/AppShell.tsx`
- Test: `tests/hardening.test.ts`

**Requirements:**
- Expand `TranslationDictionary` with keys for scan status/verification/readability, safety notices, offline status popover, nozzle/pace/field/mix headings & CTAs, solid-mass notice, and voice readout strings.
- Ensure exact key parity across all 8 languages (`en`, `es`, `fr`, `pt`, `sw`, `hi`, `ar`, `id`) verified by a recursive Vitest parity test.

### Task 6: Playwright + `@axe-core/playwright` E2E & Full Verification
**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/spraygauge.spec.ts`
- Update: `package.json` (`test:e2e` script)

**Requirements:**
- Cover full 5-page desktop (`1440×900`) & mobile (`390×844`) flow, Arabic RTL (`dir="rtl"`), Clear Local Data, keyboard navigation, and zero critical/serious axe accessibility violations on `/`, `/nozzle`, `/pace`, `/field`, `/mix`.
- Run `npm test`, Playwright tests, and `npm run build` and report exact command outputs.
