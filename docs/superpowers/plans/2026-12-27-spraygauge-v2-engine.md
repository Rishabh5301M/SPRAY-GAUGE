# SprayGauge Engine v2.0.0 Hardening Plan

> **For agentic workers:** Execute with strict TDD (RED → GREEN → REFACTOR) and verify with `npm test` and `npm run build`.

**Goal:** Upgrade SprayGauge's calculation engine to v2.0.0 with discriminated safety gates, exact non-double-counted waste math, multi-basis label rates, exact bottle-cap math, non-inferred PHI, `gemini-3.5-flash-lite` expanded scanner schema, 3-concept safety screening, nozzle trial repeatability, application method gating, demo watermarking, and honest SW cache verification.

**Tech Stack:** Next.js 15, TypeScript, Zustand, Zod, Vitest.

## Global Constraints
- Keep all 5 routes (`/`, `/nozzle`, `/pace`, `/field`, `/mix`).
- No login, cloud sync, or Extension Officer dashboard.
- Default Gemini model: `process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"`.
- `engineVersion: "2.0.0"` on mix plan output.
- Default/empty nozzle state is `null` ("Not measured"), never a nominal fallback flow.
- Never infer PHI from WHO hazard class.
- Never round fractional caps into misleading approximations like `"3/4"`.
