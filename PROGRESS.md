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
- ✅ "Save & add arrival vitals" button — done in Phase 2
- ✅ Board badges vitals due, NEWS2, infusions — Phase 2 · pending badge — Phase 3
- ✅ Close visit / disposition / Reopen — done in Phase 3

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

- ✅ Clinical maths in `src/lib/calc` (pure, null when an input is missing): MAP, shock index, °F/°C,
  mg/dL→mmol/L, GCS (`13 (E3V4M6)`, `7T (E2VTM5)`), NEWS2 scale 1 and 2 with bands, "(from GCS)",
  n/a for age < 16 / pregnant / IMV; infusion volume from the rate log; dose in all 11 units with
  mcg↔mg↔g conversion and unit-fit check; I/O windows (`[)` hours and fluid days, `(]` rolling,
  never before arrival), boundary output belongs to the ending fluid day; UO mL/kg/h; 6-h flag
- ✅ Every §7.4 vector and every NEWS2 band boundary tested; DEMO-001 at 14:00 gives In 1451 ·
  Out 210 · Net +1241, RL 425, norad 26, UO 0.83 / 0.55 over 5.3 h, NEWS2 12/12/6/5
- ✅ Hourly entry sheet: time chips (Now · :00 this hour · −15 m · −30 m · −1 h) + picker, ≤ 5 min
  ahead; HR · SBP/DBP · RR · SpO2 + O2 device (flow / FiO2 per device) · Temp in °F/°C · ACVPU ·
  GCS E/V/M · CBG or HI/LO · Pain; intake rows with fluid list, running infusions shown read-only
  with their volume; Urine (0 = measured none, blank = not measured) + other output rows;
  previous values as grey placeholders; §10 hard limits block, soft warnings allow saving;
  double-count warnings ("already counted automatically" / "Already counted from Rx.");
  saved in one transaction; toast "Saved 12:00 · NEWS2 6 · Undo"
- ✅ "Save & add arrival vitals" on the new patient / new visit form opens the sheet
- ✅ Vitals-due badge: grey `due in 12m`, amber `due now`, red `overdue 40m`, red `no vitals`
- ✅ Board line 2: due badge, NEWS2 badge by band (last complete score `NEWS2 6 @12:00` when the
  latest set is incomplete), a chip per running infusion with drug and dose (`Norad 0.22`)
- ✅ Monitor tab: fluid-balance strip (last 1 h · fluid day · since arrival; UO last 1 h and since
  arrival; 6-h flag), infusions panel (start with optional drug/dose unit and live dose preview,
  change rate, stop, edit history, delete with Undo), sparklines (HR, MAP, SpO2, RR, Temp, UO;
  12 h), grid by clock hour newest first — phone text rows, laptop table with sticky header,
  "Net ≈", UO mL/kg/h, NEWS2; NEWS2 tints (1 faint, 2 amber bold, 3 red bold + "!"), CBG and UO flags
- ✅ Per-patient "Vitals every" (15/30/60/120/240) and "SpO2 target 88–92%" (NEWS2 scale 2)
- ✅ Summary "Now" card: latest vitals with time and NEWS2, due badge, I/O since arrival, UO last 1 h
- ✅ Closed visits: every calculation stops at the disposition time (ready for Phase 3)
- ✅ Tests: calc (vectors, boundaries, windows, doses), repo (hourly entry + undo, infusion rules),
  form validation, board badges, screen flow (Save & add vitals → NEWS2 12 in the grid), E2E
  (hourly entry survives an offline reload)
- ✅ Rx fluids that count as intake are included in I/O (logging them arrived with the Rx tab, Phase 3)
- ⏳ `v` shortcut, Ctrl/Cmd+Enter, Enter → next field — Phase 6

Notes

- GCS is entered as one-tap rows (E 1–4, V 1–5/T, M 1–6) instead of +/− steppers — fewer taps.
- With GCS V = "T" the consciousness score can't come from GCS, so NEWS2 needs ACVPU in that case.
- FiO2 can be typed as 0.4 or 40 (read as %).
- "UO last 1 h" divides by the real time since arrival when the patient arrived < 1 h ago
  (window never starts before arrival, SPEC §7.2).
- Tapping NEWS2 "–" or "n/a" shows what's missing or why; "(from GCS)" shows in every view.
- The due badge counts only entries with a core observation (HR, BP, RR, SpO2, temp, ACVPU, GCS);
  a CBG-, pain- or I/O-only entry doesn't reset it (flagged to Manav).
- Tap an hour's time in the grid to see its entries and delete a wrong one (Undo); correct by
  re-entering. Rate changes and stops have Undo.
- CBG is entered in the unit chosen in settings (mmol/L converted to mg/dL for storage).
- Spec review (subagent) findings fixed: NEWS2 reasons, double-tap saves, rate limits in Edit
  history, Undo for rate/stop, deleting entries, dose unit cleared when it stops fitting, CBG
  unit, React key, colour-only tints (dotted underline / "!" added).

## Phase 3 — Clinical record

- ✅ Rx tab: quick-add with autocomplete from my own entries and the §13 seed list (`ond` →
  `Inj. Ondansetron 4 mg IV STAT` once logged); ↑/↓/Enter; my entries log at once (toast with
  Undo), a seed name opens the full form pre-filled for the dose
- ✅ Full form: time chips, kind, form, name, dose, route, frequency, volume + "Count in intake"
  (on for fluids), "Done by me" (procedures), note; §10 limits; edit and delete (Undo)
- ✅ "Frequent" chips learned from use (pinned first, then used ≥ 2 times); tap logs now
- ✅ List grouped by hour, newest first, with Repeat and Edit; lines in the §8.2 format
  (`Inj. Ceftriaxone 2 g IV STAT`, `IVF RL 1000 mL bolus`, `R IJV CVC (USG-guided)`)
- ✅ Diagnosis: add inline (learned suggestions), tap status to cycle provisional → working →
  final → ruled out, ↑/↓ reorder, remove (Undo)
- ✅ Plan: add, tap to tick (time-stamped), long-press / right-click / Delete key to cancel (Undo)
- ✅ Investigations: quick-add chips (learned first, then seed), tap to advance Ordered → Awaiting →
  Resulted (asks for the result text), critical flag, edit time, remove (Undo)
- ✅ Notes tab: note / review / event / adverse event (⚠️), time defaults to now, chronological
  list with edit and delete
- ✅ Initial assessment (collapsed): HOPI, past / drug / personal history, GC, PICCLE tri-state
  (+ "All absent"), CVS / RS / P/A / CNS / Local with one-tap "Normal" templates
- ✅ Close visit (disposition type, to, time, note; warns about running infusions; Undo) and
  Reopen (menu and banner; refused if another visit of the patient is active)
- ✅ AIIMS triage hint from the first vitals set (Summary and Monitor) ("Meets AIIMS red criteria: SBP < 90, SI > 1");
  "Set triage RED" only on tap (Undo); AIIMS scale only
- ✅ Board: line 2 shows the top diagnosis (else first complaint), `⏳ n` badge (pending plan +
  ordered/awaiting investigations), search includes diagnoses
- ✅ Laptop layout: board and patient panes now scroll separately (the board no longer scrolls away)
- ✅ Tests: pure (line formats, seed parsing, autocomplete ranking, Frequent, hour grouping,
  status cycles, ⏳ count, AIIMS criteria and boundaries), repo (learning, ordering, plan/inv
  status, validation, close/reopen), screen flows (Rx, Summary cards, hint, assessment, notes,
  close/reopen)
- ⏳ Pin / remove / reorder Frequent picks — Settings → Quick lists (Phase 5)
- ⏳ `t` shortcut, Ctrl/Cmd+Enter — Phase 6

Notes

- Choosing a seed drug (no dose yet) opens the form; choosing one of my own entries logs it now.
- Diagnoses start as "provisional"; to change the text, remove and re-add.
- The triage hint's Dismiss lasts until the page reloads.
- Entries at the same minute keep entry order by `createdAt` (the Phase 5 demo generator must
  give same-minute rows increasing `now`).
- A closed visit: Rx logged after the disposition time warns "not counted in I/O"; the close
  sheet warns when entries exist after the chosen time. (Phase 4: closing now stops running
  infusions — Manav's decision, SPEC §0.4 #3.)
- Spec review (subagent) findings fixed: same-minute order, "To" carried across dispositions,
  investigation result time, triage hint also on Monitor, blood line without note, volume on
  drugs, > 24 h before arrival now a warning, note kind resets, double-Enter guards, keyboard
  after long-press, screen-reader label on investigation rows.

## Phase 4 — Case sheet and sharing (+ Labs, SPEC §0.4)

- ✅ `buildCaseSheetModel` (pure, `src/lib/casesheet/`) → `toWhatsApp` and `toPrintHtml`;
  snapshot = Appendix A character for character (read from SPEC.md in the test), table style =
  Appendix A2 (29 characters wide), handover patient block = Appendix B
- ✅ All §8.2 blocks: header, Wt/Ht + BMI/PBW/Vt, C/O, K/C/O, Allergies (always), history,
  O/E (first set, exam, PICCLE, systems, NEWS2), Diagnosis (ruled out struck), Investigations,
  Treatment (drugs, fluids, procedures, infusions with rate changes, manual IV/blood intake),
  O2, Monitoring (trend with the sampling rule, or table), I/O with UO lines, the 6-hour flag
  and one line per fluid day, Events, Plan, Disposition, signature
- ✅ Options: range (whole visit · each calendar day when the visit spans 2+ · last 24 h),
  Full / Brief, include name, mask MR No. (`…` + last 4), status emoji (`[done]`
  `[pending]` `!`), table style, initial assessment, notes; defaults from Settings
- ✅ Typed text escaped (`*` `_` `~` backtick → look-alikes)
- ✅ Sheet tab: live preview with WhatsApp formatting, character count, Copy (clipboard,
  textarea fallback, "Copied ✓"), Share (only when `navigator.share` exists), WhatsApp link
  (hidden over ~6,000 characters with "Too long for a link — use Copy or Share"), Print / PDF
  (A4, 11 pt, black on white, full hourly table)
- ✅ Brief format (§8.3) and Board → Handover (active patients in board order, Appendix B)
- ✅ Labs tab (§0.4 #4): 10 panels, live ↑/↓, AG and P/F, results the matching
  investigation, edit/delete with Undo; tables per panel; `*Labs trend:*` in the sheet;
  Settings → Lab reference ranges; Dexie version 2 (`labs` table) with a migration test
- ✅ Manav's 20 Dec decisions: "No urine logged in last 6 h" flag; closing a visit stops
  running infusions (Undo restarts them)
- ✅ Fixes: board badge line wraps (it widened the whole page on phones); six tabs fit 360 px
- ✅ Tests: model blocks and options, escaping, sampling, PICCLE, preview parser, print HTML,
  lab formatting/ranges/flags/AG/P-F, lab repo linking and undo, migration, screen flows
  (Sheet copy/brief/table, Labs entry)
- ⏳ Demo data UI (Settings → Load demo data) — Phase 5; `src/db/demo.ts` builds DEMO-001 now
- ⏳ Settings fields for name / designation / hospital line — Phase 5 (sheet says "Add your
  name in Settings to sign the sheet")

Notes

- Range "a calendar day" uses midnight-to-midnight; I/O for that day covers the day within the
  visit. Pending investigations and pending plan items always show, whatever the range.
- Brief / handover "Now" uses the latest set; NEWS2 shows the last complete score with its
  time when the latest set is incomplete (§0.3 #2). The 6-hour urine flag also appears there.
- Lab result text is written when saved; changing a range later doesn't rewrite old text.
- Lab ranges are common adult defaults — Manav to check them against his hospital lab.
- Spec review (subagent) findings fixed: table time column stays HH:MM (≤ 32 wide on multi-day
  visits); "last 24 h" on a closed visit counts back from the disposition time; GCS follows §7
  (`13 (E3V4M6)`); urine logged as 0 mL flags without a weight; lab ↑/↓ judged on the shown
  (rounded) value; lab-delete Undo no longer revives an investigation deleted separately;
  "known" allergy with no text prints "known (not specified)"; brief says "No UO logged in
  last 1 h"; Settings labels male bounds "(M)" and ignores a corrupt `labRanges`.
- Open for Manav: ABG and VBG share HCO3/lactate/electrolyte keys (VBG HCO3 flagged against
  arterial 22–26; trends mix both); an investigation is linked only when its name matches the
  panel (e.g. "Sr electrolytes" won't link); AG has no albumin correction.

## Phase 5 — Safety and data

⏳ not started

## Phase 6 — Polish

⏳ not started
