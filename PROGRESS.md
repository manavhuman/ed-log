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

⏳ not started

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
