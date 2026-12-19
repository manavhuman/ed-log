# ED Log

SPEC.md is the source of truth. Read the relevant section before changing behaviour.
PROGRESS.md tracks each phase. docs/PLAN.md holds the file tree and repo API.

## Commands

- Install: `npm ci`
- Dev server: `npm run dev` → http://localhost:5173/ed-log/
- Production preview: `npm run build && npm run preview` → http://localhost:4173/ed-log/
- All unit tests: `npm test` · one file: `npx vitest run src/lib/time.test.ts` · watch: `npm run test:watch`
- E2E (Playwright, needs a build first): `npm run build && npm run e2e`
- Typecheck: `npm run typecheck` · Lint: `npm run lint` · Format: `npm run format`
- Build: `npm run build` · Regenerate icons from public/icon.svg: `npm run icons`
- End of every phase: typecheck, lint, test, build — show the output.

## Folder map

- `src/app/` routes, layout, providers (settings, lock)
- `src/features/<area>/` screens: board, newVisit, patient, monitor, rx, notes, sheet, settings, lock
- `src/components/` small shared UI (Button, Field, NumberField, BottomSheet, Toast, …)
- `src/db/` Dexie schema, `repo.ts` (the ONLY writer), `hooks.ts` (useLiveQuery reads), merge, demo
- `src/lib/calc/` clinical maths · `src/lib/casesheet/` case sheet model + serializers
- `src/lib/crypto/` PIN + backup · `src/lib/time.ts` formatters/windows · `src/lib/share.ts`
- `src/styles/` tokens.css, base.css, print.css · `e2e/` Playwright · `public/` icons

## Conventions (SPEC §14)

- `src/lib` is pure: no React, no Dexie, no `Date.now()` / `new Date()` — pass `now` in (lint enforces).
- Calculations return `null` when an input is missing, never 0. Round only for display (half-up helper).
- Timestamps are epoch ms. Format with `src/lib/time.ts`, never `Intl`, for anything in the case sheet.
- All writes go through `src/db/repo.ts`: timestamps, audit row with the previous version, soft delete.
- TypeScript strict, no `any`, exhaustive `switch` on unions (lint enforces).
- Components ≤ ~200 lines. No global state library; React context only for settings and lock.
- Plain CSS + CSS modules + tokens. System fonts. No UI kits, icon fonts, CDNs or network calls.
- Tests run in Asia/Kolkata (set in vite.config.ts); compare raw numbers with `toBeCloseTo`.
- No new dependencies outside SPEC §3 without asking Manav.
- Never commit patient data (`*.edlog`, `*.csv` are git-ignored). Demo data is fictional.
- Schema change after v1 → Dexie version bump + migration + test.

## Working with Manav

- One phase at a time (SPEC §17). Finish: checks with output, update PROGRESS.md, commit, ≤ 8-line
  summary with how to try it on laptop and Android, then stop and wait for "next".
- Clinical or spec doubts: tell him, don't silently change SPEC.md or Appendix A.
