# Progress

✅ done · ⏳ not done yet

## Phase 0 — Plan and scaffold

- ✅ §0.1 questions asked and answered (recorded in SPEC.md §0.2)
- ✅ Spec review: all §7.4 vectors and Appendix A/B numbers recomputed by hand in chat and match
  (automated tests for them arrive in Phases 2 and 4)
- ⏳ Proposed spec changes in SPEC.md §0.3 — waiting for Manav's OK (affect Phases 2–4, not Phase 0)
- ✅ File tree and repo API proposed (docs/PLAN.md)
- ✅ Vite + React + TypeScript (strict, `noUncheckedIndexedAccess`)
- ✅ Hash routing (`createHashRouter`): `#/` Board, `#/new`, `#/settings`
- ✅ ESLint (typescript-eslint type-checked, react-hooks, exhaustive switch, no `any`,
  no `Date.now()`/`new Date()` in `src/lib`, no React/Dexie imports in `src/lib`)
- ✅ Prettier, EditorConfig, `.gitattributes` (LF line endings for Windows)
- ✅ Vitest + jsdom + Testing Library; tests forced to Asia/Kolkata (test proves UTC+05:30)
- ✅ `src/lib/time.ts` formatters (`14:00`, `19 Dec 2026`, `5h 20m`, `3h 05m`, `1d 3h`) + tests
- ✅ Design tokens (light/dark, manual override hook via `data-theme`), base styles, system fonts
- ✅ PWA: vite-plugin-pwa, `registerType: 'prompt'`, "Update available — Reload" toast, never auto-reloads
- ✅ Manifest: ED Log, standalone, theme #0F766E, scope/start_url `/ed-log/`, 64/192/512 + maskable,
  "New patient" shortcut → `#/new`
- ✅ Icons generated from one SVG monogram with @vite-pwa/assets-generator (`npm run icons`)
- ✅ Precache of all build assets (offline from the second load) — `npm run e2e` passes on desktop
  Chrome and Pixel 7 profiles: service worker takes control, offline reload of `#/`, `#/settings`, `#/new`
- ✅ No requests to other origins (checked in the Playwright test)
- ✅ Settings → About: version, build date, disclaimer (unit test)
- ✅ Update toast: Reload only on tap (unit test); readable in light and dark
- ✅ GitHub Actions workflow: typecheck, lint, test, build, deploy to Pages on push to `main`
- ✅ `.gitignore` excludes `*.edlog`, `*.csv`
- ✅ CLAUDE.md (under 60 lines)
- ✅ Deployed to https://manavhuman.github.io/ed-log/ (Actions run green; live site checked offline in
  Chromium, Pixel 7 profile: service worker in control, offline reload works, no other origins)

Notes

- Type-only dev packages added beyond SPEC §3: `@types/react`, `@types/react-dom`, `@types/node`
  (TypeScript needs them; no code ships to the app).
- `npm audit`: 4 moderate warnings inside workbox-build (build tool only, nothing shipped).
- CSP is scheduled for Phase 5 per SPEC §17.
- Lint also bans `Intl` and `toLocale*` in `src/lib` (case-sheet rule, SPEC §3).
- The Claude desktop browser pane blocks service workers, so offline testing uses Playwright.

## Phase 1 — Patients and visits

- ✅ SPEC §0.3 changes accepted and written into SPEC.md (dose units, NEWS2 display, fluid-day
  boundary, double-count warning, "(from GCS)", 6-digit MR No. rule)
- ✅ Data model types for every table (`src/db/types.ts`), Dexie schema v1 exactly as SPEC §4
- ✅ `src/db/repo.ts` is the only writer: timestamps, audit row with full previous version on every
  update/delete, `updatedAt` always moves forward, soft delete + restore
- ✅ MR No.: trimmed, uppercase, spaces removed; letters/digits/`/`/`-` only; unique ignoring case
  and spaces; soft-deleted patient keeps its MR No. ("Restore patient" offered)
- ✅ Temp IDs `TMP-YYMMDD-NN`, numbered per local day; banner until the real MR No. is set
- ✅ Change MR No. (changes `patients.mrNo` only; blocks numbers owned by another patient)
- ✅ One active visit per patient; "Open current visit" / "Start new visit" for known MR Nos.
- ✅ New visit pre-fills name, sex, allergies, K/C/O and age; shows last weight/height with times
- ✅ Arrival form, all optional: name, age y/m/d, sex, pregnant (F), bed, arrival time, mode,
  referred from, triage (AIIMS or ESI per setting), MLC + No., C/O chips with duration, K/C/O
  chips, allergies Unknown/NKDA/known, weight/height with method
- ✅ MR No. field: numeric keypad with "ABC" toggle, live matches as you type, warning if not 6 digits
- ✅ Board: rows (triage dot with letter, bed, MR No., age/sex, name, time in ED; first complaint),
  search (MR No. ignoring spaces, name, bed, complaint), Active/Today/Closed/All, sort by triage then
  longest in ED or by bed (natural order), empty state, + button (phone) / New patient (laptop)
- ✅ Laptop ≥ 1024 px: board left (360 px), patient right; phones show one pane at a time
- ✅ Patient header: MR No. (tap to copy), name, triage, age/sex, pregnant, bed, time in ED, MLC,
  allergy badge (red when known), DEMO badge; menu: Edit details, Change MR No., Previous visits,
  Delete visit (to Trash, Undo toast)
- ✅ Tabs Summary · Monitor · Rx · Notes · Sheet (later tabs say which phase they arrive in)
- ✅ Weight/height card: latest of each with method and time; BMI, PBW, Vt 6–8 mL/kg, BSA when
  computable; + Log (time editable, limits, >10% weight-change warning); history with delete + Undo
- ✅ Edit details (patient + visit), Previous visits list
- ✅ Trash purge on app start (> 30 days, with child rows and audit history)
- ✅ `navigator.storage.persist()` requested after the first patient is saved
- ✅ Tests: repo (15: create, MR change re-keys nothing, uniqueness, soft delete/restore, audit,
  purge), anthropometry §7.4 vectors, rounding, MR No., board sort/search, form mapping, screen flows
  (new patient, existing MR No., temp ID, board order), E2E patient survives offline reload
- ⏳ "Save & add arrival vitals" button — Phase 2 (needs the hourly entry sheet)
- ⏳ Board badges (vitals due, NEWS2, pending, infusions) — Phases 2–3
- ⏳ Close visit / disposition / Reopen — Phase 3

Notes

- MR Nos. are stored with all spaces removed (SPEC §4 says "collapse", but §10 doesn't allow
  spaces; removing them also makes "uniqueness ignores spaces" hold).
- Temp IDs are never reused: the last one issued is remembered, so a `TMP-…-01` that became a real
  MR No. is not handed out again that day.
- A save that changes nothing writes no history row (so Phase 5 won't mark it "edited").
- New patient + visit + weight/height save in one transaction (all or nothing).
- PBW is hidden when the formula gives ≤ 0 (adults under ~1 m).
- Weight/height for a returning patient is shown, not pre-filled into the new visit, so old
  values aren't saved again under a new time (SPEC §5.2 says "pre-fills"; flagged to Manav).
- Spec review (subagent) findings fixed: sheet focus jumping to ✕, touch targets < 44 px,
  "Start new visit" flashing while loading, unhandled error in Change MR No., triage dot label,
  24 h-before-arrival warning on weight/height time.
- Deleting a patient's only visit also moves the patient to Trash (same timestamp), so Undo and
  "Restore patient" bring both back.

## Phase 2 — Hourly monitoring

⏳ not started

## Phase 3 — Clinical record

⏳ not started

## Phase 4 — Case sheet and sharing

⏳ not started

## Phase 5 — Safety and data

⏳ not started

## Phase 6 — Polish

⏳ not started
