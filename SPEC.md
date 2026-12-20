# ED Log — build spec for Claude Code

> This file is the single source of truth for the app. Read all of it before you write any code.
> If anything here is clinically or technically wrong, tell me. Don't quietly "fix" it.

---

## 0. How to work with me

- I'm Manav, an emergency medicine resident in India and the only user of this app. I know medicine well and software less well. When I need to do something outside the code (GitHub, deploying, installing), give me exact click-by-click steps.
- Build in the phases in §17, **one phase at a time**. At the end of every phase:
  1. run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` and **show me the output** (evidence, not "all good");
  2. update `PROGRESS.md` (every requirement of the phase with ✅ or ⏳);
  3. commit to git with a clear message;
  4. tell me in 8 lines or fewer what's new and exactly how to try it on my laptop and on my Android phone;
  5. **stop** and wait for me to say "next".
- Before writing Phase 0 code, ask me the open questions in §0.1 (and anything else genuinely ambiguous — max 5 questions). Don't ask about things this spec already decides.
- Don't add dependencies outside §3 without asking. Never add analytics, trackers, error-reporting services, web fonts, CDNs or any network call.
- Create a short `CLAUDE.md` (under 60 lines): the exact commands (install, dev, test one file, typecheck, lint, build), the folder map, the conventions in §14, and the line "SPEC.md is the source of truth". Don't copy this spec into it.

### 0.1 Open questions to confirm with me in Phase 0
1. An example of a real MR No. format at my hospital (so validation fits it).
2. Which triage scale my ED uses (default here: AIIMS Red/Yellow/Green; alternative ESI 1–5).
3. °F or °C for temperature (default °F).
4. What time our 24-hour intake–output chart starts (default 08:00).
5. GitHub account and repo name for hosting (my other PWA, "Anchor", is already on GitHub Pages at manavhuman.github.io/anchor — use the same approach).

### 0.2 Answers (19 Dec 2026)
1. MR No. example: `123456` (six digits).
2. Triage scale: AIIMS Red / Yellow / Green.
3. Temperature: °F.
4. I/O chart starts at 08:00. Hourly urine monitoring is wanted (covered by §6.1 Urine field, §6.3 UO column, §7.2).
5. GitHub account `manavhuman`, repo `ed-log` → https://manavhuman.github.io/ed-log/
6. Project folder: `~/Developer/ed-log`.

### 0.3 Spec changes accepted by Manav (19 Dec 2026) — applied in the sections noted
1. Fluid days: an output entry stamped exactly at the fluid-day boundary (08:00) counts in the day that is ending; per-row Net in the grid labelled approximate. (§6.3, §7.2)
2. Board / brief / handover show the last complete NEWS2 with its time (e.g. `NEWS2 6 @12:00`) when the latest set is incomplete. No data copied forward. (§5.1, §8.3)
3. Add infusion dose units: units/min, mcg/kg/h, mcg/h, mg/min; allow mcg → mg conversion. (§4, §7.3)
4. Warn on double-counting when a manual IV intake matches an Rx fluid that already counts as intake. (§6.1)
5. When consciousness comes from GCS (ACVPU blank), show "(from GCS)". (§7.1)
6. MR No.: six digits at Manav's hospital. Numeric keypad by default with an "ABC" toggle; soft warning (saving allowed) when it isn't six digits, except `TMP-` and `DEMO-` IDs. (§10)

### 0.4 Decisions by Manav (20 Dec 2026) — applied in the sections noted
1. CBG-only or pain-only entries do not reset the vitals-due badge: a full vitals set is needed. (§6.2, unchanged behaviour)
2. 6-hour urine flag: after ≥ 6 h in ED, no urine logged over `(now − 6 h, now]` → amber `No urine logged in last 6 h` (needs no weight). (§7.2)
3. Closing a visit stops every running infusion at the disposition time. Undo of the close restarts them; a later Reopen keeps them stopped (restart in Monitor). (§5.3)
4. New **Labs** tab with numeric results, trends, ↑/↓ against editable adult reference ranges, built inside Phase 4. (§5.3 Labs, §8.2 Labs trend, §4 `labs` table — Dexie version 2, §12 lab ranges)

---

## 1. What we're building

**ED Log** — a minimalist, offline-first app to log patients currently in the emergency department:

- identity by **MR No.**; weight and height log;
- **hourly monitoring**: vitals, intake, output, running infusions, fluid balance;
- treatment log (drugs, fluids, procedures), diagnosis, plan, investigations, notes and adverse events;
- a **case sheet for the presenting day, generated automatically** from what I logged, which I can **copy or share to WhatsApp** in one tap;
- a shift-handover message for all active patients.

Devices: my Android phone at the bedside; my MacBook and Windows laptops at the desk. One codebase: an installable **PWA**.

Core loop:
1. **+** → type MR No. → existing patient? reopen or start a new visit : create → quick arrival details.
2. Log arrival vitals, weight and height.
3. Every hour: vitals + intake + output in one sheet, in under 15 seconds.
4. Log drugs and procedures as they're given; keep diagnosis, plan and investigations current.
5. **Sheet** tab → **Copy** → paste in WhatsApp. End of shift: **Handover** → Copy.

## 2. Principles and non-goals

1. **Minimal.** One primary action per screen. Only MR No. is required. Empty sections are never shown. Advanced fields sit behind "More".
2. **Fast at the bedside.** Big tap targets, numeric keypads, time defaults to now, last values shown as grey placeholders (never copied forward).
3. **Offline-first and private.** All data lives in IndexedDB on the device. No server, no account, no network calls after the app loads.
4. **Trustworthy numbers.** Every calculation is a pure, unit-tested function. Missing input gives no number (never 0). "Nothing logged" is different from "0 mL".
5. **Familiar language.** Indian ED conventions: C/O, H/O, K/C/O, O/E, GC, PICCLE, Inj./Tab./Neb., IVF, I/O, MLC, LAMA/DAMA, NFND.
6. **Nothing destructive without undo.** Soft delete + Undo toast + Trash; every edit keeps the previous version.

Non-goals for v1: multiple users or accounts, cloud sync, hospital HIS integration, drug-dose suggestions, AI features, push notifications.

## 3. Platforms and stack

- **PWA** targets: Chrome on Android; Chrome/Edge on macOS and Windows; Safari 17+ on macOS Sonoma or later (File → Add to Dock).
- **Vite + React + TypeScript** (`strict: true`).
- Routing: `react-router` with hash routing (`createHashRouter`), so GitHub Pages needs no server rewrites.
- Storage: **IndexedDB via Dexie 4** + `dexie-react-hooks` (`useLiveQuery`).
- PWA: `vite-plugin-pwa` (Workbox). Precache all build assets so the app works offline from the second load. `registerType: 'prompt'` with an in-app "Update available — Reload" toast; never reload by itself.
- Styling: plain CSS + CSS modules + CSS variables (tokens in §11). No UI kit, no Tailwind, no icon font (a few inline SVGs), system fonts only.
- Time: store every timestamp as **epoch milliseconds** (number). Write our own small formatters in `src/lib/time.ts` (`HH:MM` 24-hour, `19 Dec 2026`) — don't use `Intl` for anything that goes into the case sheet, because its output differs between browsers.
- IDs: `crypto.randomUUID()`. Crypto: WebCrypto only.
- Allowed runtime dependencies: `react`, `react-dom`, `react-router`, `dexie`, `dexie-react-hooks`.
- Allowed dev dependencies: `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `@vite-pwa/assets-generator`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `fake-indexeddb`, `eslint` (+ `typescript-eslint`, `eslint-plugin-react-hooks`), `prettier`, `@playwright/test`.
- Ask before adding anything else.

## 4. Data model

Every stored record has `id: string` (uuid), `createdAt`, `updatedAt` (epoch ms), optional `deletedAt` (soft delete) and optional `isDemo`.

**All writes go through `src/db/repo.ts`.** UI code never writes to Dexie tables directly. The repo sets timestamps, writes an `audit` row holding the full previous version on every update or delete, and handles soft delete and restore.

```ts
type Ms = number; // epoch milliseconds

interface Patient {
  mrNo: string;          // unique; stored UPPERCASE, trimmed, inner spaces collapsed
  isTempId: boolean;     // true for TMP-YYMMDD-NN until a real MR No. is set
  name?: string;
  sex?: 'M' | 'F' | 'O';
  allergies: { status: 'unknown' | 'nkda' | 'known'; text?: string }; // default unknown
  comorbidities: string[]; // K/C/O chips
  notes?: string;
}

interface Visit {
  patientId: string;
  arrivalAt: Ms;
  seenAt?: Ms;                                   // time seen by doctor
  age?: { value: number; unit: 'y' | 'm' | 'd' }; // age at this visit
  pregnant?: boolean;
  bed?: string;
  arrivalMode?: 'Walk-in' | 'Ambulance' | 'Referred' | 'Police' | 'Other';
  referredFrom?: string;
  triage?: 'RED' | 'YELLOW' | 'GREEN' | 'ESI1' | 'ESI2' | 'ESI3' | 'ESI4' | 'ESI5';
  mlc: boolean; mlcNo?: string;
  complaints: { text: string; duration?: string }[]; // { text: 'Fever', duration: '3 d' }
  hopi?: string; pastHistory?: string; drugHistory?: string; personalHistory?: string;
  exam: {
    gc?: 'Fair' | 'Poor' | 'Critical';
    piccle: Record<'pallor' | 'icterus' | 'cyanosis' | 'clubbing' | 'lymphadenopathy' | 'oedema',
                   'na' | 'absent' | 'present'>;
    cvs?: string; rs?: string; pa?: string; cns?: string; local?: string;
  };
  monitorEveryMin: number;   // from settings, default 60; per patient: 15/30/60/120/240
  news2Scale: 1 | 2;         // 2 only when I set "SpO2 target 88–92%"
  status: 'active' | 'closed';
  disposition?: { type: DispositionType; to?: string; at: Ms; note?: string };
}
type DispositionType = 'Admitted – ward' | 'Admitted – ICU/HDU' | 'OT' | 'Cath lab' | 'Discharged'
  | 'Referred out' | 'LAMA/DAMA' | 'Absconded' | 'Death' | 'Brought dead';

interface Anthro { patientId: string; visitId?: string; at: Ms; kind: 'weight' | 'height';
  value: number /* kg | cm */; method: 'measured' | 'estimated' | 'stated'; }

interface Vitals {
  visitId: string; at: Ms;
  hr?: number; sbp?: number; dbp?: number; rr?: number; spo2?: number;
  o2?: { device: 'RA' | 'NP' | 'FM' | 'VM' | 'NRBM' | 'HFNC' | 'NIV' | 'IMV' | 'Other';
         flowLpm?: number; fio2?: number };  // no o2 object = not recorded
  tempC?: number;                 // always stored in °C; entered and shown per settings
  acvpu?: 'A' | 'C' | 'V' | 'P' | 'U';
  gcs?: { e?: 1 | 2 | 3 | 4; v?: 1 | 2 | 3 | 4 | 5 | 'T'; m?: 1 | 2 | 3 | 4 | 5 | 6 };
  cbg?: number | 'HI' | 'LO';     // mg/dL
  pain?: number;                  // 0–10
  note?: string;
}

interface Fluid { visitId: string; at: Ms; dir: 'in' | 'out'; kind: string; label?: string;
  volumeMl: number; note?: string; }
// in kinds:  'IV', 'Oral', 'RT feed', 'Blood product', 'Other'
// out kinds: 'Urine', 'RT aspirate', 'Vomitus', 'Drain', 'Stool', 'Blood loss', 'Other'

interface Infusion {
  visitId: string; label: string;                          // 'Noradrenaline', 'RL'
  drug?: { amount: number; unit: 'mg' | 'mcg' | 'g' | 'units' | 'mEq'; inVolumeMl: number };
  doseUnit?: 'mcg/kg/min' | 'mcg/min' | 'mcg/kg/h' | 'mcg/h' | 'mg/min' | 'mg/h' | 'mg/kg/h'
    | 'units/min' | 'units/h' | 'units/kg/h' | 'mEq/h';   // §0.3 #3
  rateLog: { at: Ms; rateMlH: number }[];  // first entry = start; rate > 0 (stopping uses stoppedAt)
  stoppedAt?: Ms;
}

interface Treatment {
  visitId: string; at: Ms;
  kind: 'drug' | 'fluid' | 'procedure' | 'other';
  form?: 'Inj' | 'Tab' | 'Cap' | 'Syp' | 'Neb' | 'Inh' | 'Supp' | 'IVF' | 'Blood' | 'Other';
  name: string; dose?: string;
  route?: 'IV' | 'IM' | 'SC' | 'PO' | 'SL' | 'PR' | 'Neb' | 'Inh' | 'IO' | 'ET' | 'Topical' | 'Other';
  freq?: 'STAT' | 'OD' | 'BD' | 'TDS' | 'QID' | 'HS' | 'SOS' | 'Q4H' | 'Q6H' | 'Q8H' | 'Q12H';
  volumeMl?: number; countsAsIntake?: boolean;  // boluses and other fluids count in I/O exactly once
  byMe?: boolean;                               // procedures I did myself (logbook)
  note?: string;
}

interface Diagnosis { visitId: string; text: string;
  status: 'provisional' | 'working' | 'final' | 'ruled out'; order: number; }
interface PlanItem { visitId: string; text: string; status: 'pending' | 'done' | 'cancelled';
  doneAt?: Ms; order: number; }
interface Investigation { visitId: string; name: string; status: 'ordered' | 'awaiting' | 'resulted';
  statusAt: Ms; result?: string; critical?: boolean; }
interface Note { visitId: string; at: Ms; kind: 'note' | 'review' | 'event' | 'adverse'; text: string; }
interface QuickPick { kind: 'complaint' | 'comorbidity' | 'drug' | 'investigation' | 'diagnosis' | 'procedure';
  text: string; payload?: Partial<Treatment>; uses: number; lastUsedAt?: Ms; pinned?: boolean; }
interface Setting { key: string; value: unknown; }
interface Audit { seq?: number; table: string; recordId: string; at: Ms; before: unknown; }
```

Dexie schema, version 1:

```ts
db.version(1).stores({
  patients: 'id, &mrNo, updatedAt',
  visits: 'id, patientId, arrivalAt, status, updatedAt',
  anthro: 'id, patientId, at',
  vitals: 'id, visitId, at',
  fluids: 'id, visitId, at',
  infusions: 'id, visitId',
  treatments: 'id, visitId, at',
  diagnoses: 'id, visitId',
  planItems: 'id, visitId, status',
  investigations: 'id, visitId, status',
  notes: 'id, visitId, at',
  quickPicks: 'id, kind, [kind+text]',
  settings: 'key',
  audit: '++seq, [table+recordId], at',
});
```

Rules:
- Other tables link by `patientId`, never by MR No., so an MR No. can be changed (temp ID → real MR No.) without touching anything else.
- MR No. uniqueness ignores case and spaces. A soft-deleted patient still owns its MR No.: offer "Restore" instead of creating a duplicate.
- Any schema change after v1 needs a Dexie version bump, a migration and a test.

## 5. Screens and flows

### 5.1 Board (home)
- Top: "ED Log", a search box (MR No., name, bed, diagnosis; `/` focuses it on laptop), filter chips **Active** (default) · Today · Closed · All, and a **Handover** button.
- One row per visit, two lines:
  - Line 1: triage dot · Bed · MR No. · age/sex · name · time in ED (`3h 20m`).
  - Line 2: top diagnosis (or first complaint if none) · badges: vitals due (§6.2) · NEWS2 (coloured by band; if the latest set is incomplete, the last complete score with its time, e.g. `NEWS2 6 @12:00`) · `⏳ n` (pending plan items + ordered/awaiting investigations) · a chip for each running infusion that has a drug and dose (short label + dose, e.g. `Norad 0.22`).
- Sort active visits by triage (RED → GREEN, or ESI 1 → 5), then longest in ED first. Option: sort by bed.
- **+** button (mobile, bottom right) / "New patient" button (laptop) / `n` key.
- Empty state: "No patients in ED. Tap + to add one."
- Laptop ≥ 1024 px wide: two panes — board on the left (360 px), patient on the right.

### 5.2 New patient / new visit
1. **MR No.** field first (autofocus, `autocapitalize="characters"`). Live matches appear as I type.
   - Existing patient → patient card with "Open current visit" (if one is active) or "Start new visit". A new visit pre-fills name, sex, allergies, K/C/O, last weight and height (with their original times), and age from the last visit.
   - New MR No. → create.
   - "No MR No. yet" → creates `TMP-YYMMDD-NN` (NN = running number for the day) and shows a banner on that patient until I set the real MR No. via "Change MR No.".
2. One compact form, everything optional: name; age (number + y/m/d); sex (M/F/O); bed; arrival time (default now); mode of arrival; triage; MLC toggle + MLC No.; C/O chips each with a duration ("3 d"); K/C/O chips; allergies (**Unknown** default · **NKDA** chip · or text); weight and height with method (measured/estimated/stated).
3. Primary button: **Save & add arrival vitals** → opens the hourly entry sheet (§6.1). Secondary: Save.
4. Triage hint (AIIMS scale only): if the first vitals set meets any AIIMS red physiology criterion and triage isn't RED, show a hint chip such as "Meets AIIMS red criteria: SBP < 90, SI > 1". Criteria: RR > 22 or < 10; SpO2 < 90%; HR < 50 or > 120; SBP > 220 or DBP > 110; SBP < 90 or DBP < 60; shock index > 1; ACVPU V, P or U. **Never change the triage by itself.**

### 5.3 Patient screen
- Sticky header: MR No. (tap to copy) · name · age/sex · bed · triage dot · time in ED · MLC badge · allergy badge (red when allergies are known). Overflow menu: Edit details, Change MR No., Close visit (disposition), Reopen, Delete visit (to Trash), Previous visits.
- Tabs: **Summary · Monitor · Labs · Rx · Notes · Sheet** (Labs added, §0.4 #4).

**Summary**
- Weight/height card: latest weight and height with method and time; BMI, PBW, tidal volume 6–8 mL/kg PBW, BSA (§7); "+ Log" opens a small form; history list underneath.
- Diagnosis list with status chips (tap to cycle status; up/down to reorder; add inline).
- Plan checklist: add item; tap to mark done (time-stamped); long-press to cancel.
- Investigations: quick-add chips; status Ordered → Awaiting → Resulted (tap to advance; Resulted asks for the result text); a critical flag.
- Snapshot: latest vitals with time and NEWS2; I/O since arrival; urine output mL/kg/h for the last hour.
- **Initial assessment** (collapsed by default): HOPI, past history, drug history, personal history, and exam — GC; PICCLE as six tri-state toggles (not examined / absent / present); CVS, RS, P/A, CNS, Local as text fields, each with a one-tap "Normal" template that I can edit:
  - CVS: `S1 S2 +, no murmur` · RS: `B/L AE +, NVBS, no added sounds` · P/A: `soft, non-tender, BS +` · CNS: `conscious, oriented, NFND`.

**Monitor** — see §6.

**Rx** (treatment log)
- Quick-add box with autocomplete from my history and the seed list (§13): typing `ond` offers `Inj. Ondansetron 4 mg IV STAT` if I've logged that before. Choosing logs it now; time is editable.
- Full form: time, kind, form, name, dose, route, frequency, volume (mL) + "count in intake" (on by default for kind = fluid), "done by me" (procedures), note.
- "Frequent" row: one-tap chips for my most-used entries (learned; I can pin or remove them in Settings).
- List grouped by hour, newest first, each with "Repeat" (log the same again now) and edit.
- Infusions are managed in Monitor, not here.

**Labs** (§0.4 #4) — numeric results for CBC, RFT, Electrolytes, ABG, VBG, LFT, PT/INR, aPTT, Serum Mg and Lactate.
- Choose a panel → time + one field per analyte (unit, reference range, live ↑/↓) → Save. Saving results the oldest ordered/awaiting investigation with that name, or adds a resulted one; its result text is built from the values (`Hb 9.8 ↓, TLC 18,400 ↑, Plt 1.9 L`, Appendix A style). Edit and delete (Undo) follow through to the investigation.
- One table per panel: analytes down, result times across (oldest left), ↑/↓ outside the range. Calculated per entry: anion gap `Na − (Cl + HCO3)` (↑ above 12, ↓ below 8; no albumin correction) and P/F `pO2 ÷ FiO2`.
- Units: Hb g/dL · TLC /µL (Indian grouping `18,400`) · Plt lakh/µL (`1.9 L`) · Hct % · urea, Cr, bilirubin, Mg mg/dL · Na, K, Cl mEq/L · AST/ALT/ALP U/L · albumin g/dL · pCO2, pO2 mmHg · HCO3, BE, lactate, iCa mmol/L · PT, aPTT s. Typo guards refuse impossible values (e.g. Plt > 20 lakh).
- Reference ranges: common adult defaults (sex-specific for Hb, Hct, Cr; the wider range when sex is unknown), editable in Settings → Lab reference ranges.

**Notes** — quick add of a note, review ("Review: Cardiology — plan CAG"), event, or adverse event (shown with ⚠️). Chronological list.

**Sheet** — see §8.

### 5.4 Settings
Sections: Profile (name, designation, hospital line) · Clinical defaults (§12) · Case sheet defaults · Quick lists (edit, pin, reorder, delete) · Security (PIN, auto-lock) · Data (backup, import, CSV export, storage status, Trash, retention, delete all) · Demo data (load/remove) · Install on your devices (§16) · About (version, build date, disclaimer).

Disclaimer text: "Personal working log. Not the hospital's official medical record. Follow hospital policy and data-protection law when sharing patient information."

### 5.5 Keyboard shortcuts (laptop)
`/` search · `n` new patient · `v` add hourly entry · `t` add treatment · `s` open sheet · `c` copy sheet (on the Sheet tab) · `Ctrl/Cmd + Enter` save the open form · `Esc` close the panel. `Enter` moves to the next field.

## 6. Hourly monitoring

### 6.1 The hourly entry sheet (bottom sheet on mobile, side panel on laptop)
- **Time**: defaults to now; chips `Now` · `:00 this hour` · `−15 m` · `−30 m` · `−1 h`; tap for a full picker. Not more than 5 minutes in the future.
- **Vitals** in a two-column grid that fits one phone screen: HR · BP as two adjacent numeric inputs (SBP / DBP) · RR · SpO2 with O2 device chips (RA, NP, FM, VM, NRBM, HFNC, NIV, IMV) plus flow L/min (NP, FM, VM, NRBM, HFNC) and/or FiO2 (VM, HFNC, NIV, IMV) · Temp (unit per settings) · ACVPU chips · GCS E/V/M steppers (V allows "T") · CBG (number, or HI / LO chips) · Pain 0–10.
- **Intake** rows: kind (default IV) · label with autocomplete (RL, NS, DNS, D5, D10, Plasma-Lyte, PRBC, FFP, Platelets, RT feed, Oral fluids) · mL. Running infusions appear here read-only with the volume they contributed to this hour (computed, §7).
  - If I add a manual IV intake whose label matches a running infusion, warn: "This infusion is already counted automatically."
  - If it matches an Rx fluid in the same hour that already counts as intake, warn: "Already counted from Rx." (§0.3 #4)
- **Output**: a prominent Urine (mL) field plus "Other output" rows. `0` means measured and none passed; blank means not measured.
- Grey placeholders show the previous values; nothing is copied forward.
- At least one value is needed to save. Save → toast "Saved 12:00 · NEWS2 6 · Undo".

### 6.2 Vitals-due badge (active visits only)
`nextDue = time of last vitals set + visit.monitorEveryMin`
- ≤ 15 min before due: grey `due in 12m`
- 0–15 min after due: amber `due now`
- more than 15 min after due: red `overdue 40m`
- no vitals yet: red `no vitals`

### 6.3 Monitor tab
- **Fluid-balance strip** (§7): last hour · current fluid day · since arrival — In / Out / Net; UO last 1 h and since arrival in mL/kg/h; the 6-hour urine flag.
- **Infusions panel**: running and stopped infusions — label, current rate, dose (when the drug and weight are known), started time. Actions: Start new (label, optional drug amount/volume/dose unit, rate, time), Change rate (time defaults to now), Stop (time defaults to now), Edit history.
- **Sparklines** (inline SVG, last 12 h): HR, MAP, SpO2, RR, Temp, UO.
- **Grid**, newest first, one row per clock-hour bucket `[HH:00, HH+1:00)` that has any entry; a vitals set at 12:40 sits in the 12:00 row and shows its exact time.
  - Mobile: compact text rows, e.g. `12:00 · HR 104 · BP 102/62 (75) · RR 24 · SpO2 96 HFNC · T 100.2 · CBG 224 · In 175 · Out 45 · NEWS2 6`.
  - Laptop: a table with sticky header — Time | HR | BP (MAP) | RR | SpO2 / O2 | T | ACVPU/GCS | CBG | In | Out | Net | UO mL/kg/h | NEWS2. The per-row Net is labelled approximate (infusion intake is integrated forward over the hour, urine is logged at the end of the hour it covers). Numbers use `font-variant-numeric: tabular-nums`.
  - Tint cells by their NEWS2 parameter score: 1 = faint tint, 2 = amber text, 3 = red text. CBG < 70 or > 250 → amber. UO < 0.5 mL/kg/h → amber. Colour is never the only signal (bold or an icon as well).

## 7. Clinical calculations

Pure functions in `src/lib/calc/`, no React and no Dexie, each taking `now` as a parameter where time matters. Each returns `null` when an input is missing — never 0. Store raw values; round only for display with a half-up helper (don't rely on `toFixed`). In tests, compare raw values with `toBeCloseTo`.

| Function | Formula / rule | Display |
|---|---|---|
| MAP | (SBP + 2 × DBP) / 3 | integer |
| Shock index | HR / SBP | 2 dp |
| BMI | kg / m² | 1 dp |
| PBW (ARDSnet) | male 50 + 0.91 × (height cm − 152.4); female 45.5 + 0.91 × (height cm − 152.4); only for sex M/F and age ≥ 18 (or age unknown) | integer kg |
| Tidal volume range | 6 × PBW and 8 × PBW | nearest 10 mL |
| BSA (Mosteller) | √(height cm × weight kg / 3600) | 2 dp |
| Temperature | stored °C; °F → °C = (F − 32) × 5/9; °C → °F = C × 9/5 + 32 | 1 dp |
| Glucose | stored mg/dL; mmol/L = mg/dL ÷ 18 | integer / 1 dp |
| GCS | E + V + M; when V = 'T' show e.g. `7T (E2VTM5)`; when total < 15 show components: `13 (E3V4M6)` | — |
| Time in ED | (disposition time, or now) − arrival | `5h 20m`; ≥ 24 h `1d 3h` |

Weight used by mL/kg/h and dose calculations = the most recent weight logged for the patient, any method.

### 7.1 NEWS2 (RCP 2017)
- Inputs: RR, SpO2, air or oxygen, SBP, HR, consciousness, temperature. Show a score **only when all are present**; otherwise show `NEWS2 –` with the missing items listed on tap.
- Air or oxygen: `o2.device === 'RA'` → air (0 points); any other device → oxygen (2 points).
- Consciousness: ACVPU `A` → 0; `C`, `V`, `P` or `U` → 3. If ACVPU is blank, use GCS: 15 → 0, ≤ 14 → 3, and show "(from GCS)" next to the score.
- Temperature: round to 1 decimal °C first, then apply the bands.

| Parameter | 3 | 2 | 1 | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|---|
| RR (/min) | ≤ 8 | | 9–11 | 12–20 | | 21–24 | ≥ 25 |
| SpO2 Scale 1 (%) | ≤ 91 | 92–93 | 94–95 | ≥ 96 | | | |
| SpO2 Scale 2 (%) | ≤ 83 | 84–85 | 86–87 | 88–92, or ≥ 93 on air | 93–94 on O2 | 95–96 on O2 | ≥ 97 on O2 |
| Air or oxygen | | Oxygen | | Air | | | |
| SBP (mmHg) | ≤ 90 | 91–100 | 101–110 | 111–219 | | | ≥ 220 |
| HR (/min) | ≤ 40 | | 41–50 | 51–90 | 91–110 | 111–130 | ≥ 131 |
| Consciousness | | | | Alert | | | CVPU |
| Temp (°C) | ≤ 35.0 | | 35.1–36.0 | 36.1–38.0 | 38.1–39.0 | ≥ 39.1 | |

- Bands: total 0–4 = **low**, but **low–medium** if any single parameter scores 3; 5–6 = **medium**; ≥ 7 = **high**. Colours: low neutral; low–medium and medium amber; high red.
- Show `NEWS2 n/a` (with the reason) when age < 16, when the visit is marked pregnant, or when the O2 device is IMV.
- Scale 2 is used only when the visit's `news2Scale` is 2 (set in the patient's monitoring settings, labelled "SpO2 target 88–92%, e.g. hypercapnic respiratory failure").

### 7.2 Fluids and urine output
- **Intake** in a window = manual `in` fluids + treatments with `countsAsIntake` and `volumeMl` + infusion volume integrated over the window. **Output** = `out` fluids. **Net** = intake − output (display `+1241` / `-350`).
- **Infusion volume** in a window = Σ over rate segments of rate (mL/h) × overlap (h). A segment runs from its rate-log time to the next rate-log time, `stoppedAt`, the disposition time (closed visits) or `now`, whichever comes first.
- Windows:
  - hour buckets and fluid days: half-open `[start, end)`;
  - rolling windows ("last 1 h", "last 6 h"): `(now − N h, now]`, never starting before arrival.
- **Fluid day** = `[D at fluidDayStart, D+1 at fluidDayStart)` in local time; default start 08:00. Exception: an **output** entry stamped exactly at the boundary belongs to the day that is ending (it is the last hour's measurement).
- **UO mL/kg/h** over a window = urine in the window ÷ weight ÷ window hours. Needs a weight ("add weight to see mL/kg/h"). If there is no urine entry in the window, show "no UO logged" — never 0.
- **6-hour urine flag** (only when the patient has been in ED ≥ 6 h): urine over `(now − 6 h, now]` ÷ weight ÷ 6 < 0.5 → amber `UO < 0.5 mL/kg/h over last 6 h`. No urine logged in that window → amber `No urine logged in last 6 h` (no weight needed; §0.4 #2).
- For closed visits, every calculation stops at the disposition time.

### 7.3 Infusion dose
- Concentration = drug amount ÷ `inVolumeMl`, after converting the amount into the unit the dose needs (g → mg × 1000; mg → mcg × 1000; mcg → mg ÷ 1000; g → mcg × 1,000,000).
- mcg/kg/min = rate × conc (mcg/mL) ÷ weight ÷ 60 · mcg/min = rate × conc (mcg/mL) ÷ 60 · mcg/kg/h = rate × conc (mcg/mL) ÷ weight · mcg/h = rate × conc (mcg/mL) · mg/min = rate × conc (mg/mL) ÷ 60 · units/min = rate × conc (units/mL) ÷ 60 · mg/h = rate × conc (mg/mL) · mg/kg/h = rate × conc (mg/mL) ÷ weight · units/h = rate × conc (units/mL) · units/kg/h = units/h ÷ weight · mEq/h = rate × conc (mEq/mL).
- Display: mcg/kg/min, mcg/kg/h, mg/kg/h, units/kg/h and units/min at 2 dp; others at 1 dp. Weight-based units without a weight show "needs weight". A unit that doesn't fit the drug's unit (e.g. units → mcg/kg/min) is rejected at entry.

### 7.4 Test vectors (must pass exactly)
| Test | Expected |
|---|---|
| MAP 82/50 · MAP 120/80 | 60.67 → shows 61 · 93.33 → shows 93 |
| Shock index HR 124, SBP 82 | 1.51 |
| BMI 72 kg, 170 cm | 24.9 |
| PBW male 170 cm · female 160 cm | 66.016 · 52.416 |
| Vt range, male 170 cm | 400–530 mL |
| BSA 170 cm, 72 kg | 1.84 |
| 101.8 °F | 38.78 °C (shows 38.8); round-trips to 101.8 °F |
| 38.4 / 37.9 / 37.6 °C in °F | 101.1 / 100.2 / 99.7 |
| NEWS2: RR 30, SpO2 88 (scale 1), air, SBP 82, HR 124, A, 101.8 °F | 12, high |
| NEWS2: RR 18, SpO2 97, air, SBP 128, HR 84, A, 37.0 | 0, low |
| NEWS2: same but consciousness V | 3, low–medium |
| NEWS2 scale 2: RR 22, SpO2 95 on O2, SBP 105, HR 105, A, 37.5 | 8, high |
| NEWS2 scale 2: RR 16, SpO2 93 on air, SBP 115, HR 88, A, 36.5 | 0, low |
| GCS E3 V4 M6 · E2 VT M5 | 13 · 7T |
| Norad 8 mg in 50 mL @ 6 mL/h, 72 kg | 0.22 mcg/kg/min |
| Insulin 50 units in 50 mL @ 5 mL/h | 5.0 units/h |
| UO 40 mL in 1 h, 72 kg | 0.56 mL/kg/h |
| Demo patient DEMO-001 at 14:00 (Appendix C) | In 1451 · Out 210 · Net +1241 mL; RL infusion 425 mL; norad 26 mL; UO last 1 h 0.83 mL/kg/h; since arrival 0.55 mL/kg/h over 5.3 h; time in ED 5h 20m; NEWS2 at 08:45/10:00/12:00/14:00 = 12/12/6/5 |

Also test every NEWS2 band boundary (e.g. HR 40/41/50/51/90/91/110/111/130/131; SBP 90/91/100/101/110/111/219/220; RR 8/9/11/12/20/21/24/25; SpO2 scale 1 91/92/93/94/95/96; scale 2 83/84/85/86/87/88/92/93 air/93 O2/94/95/96/97; temp 35.0/35.1/36.0/36.1/38.0/38.1/39.0/39.1).

## 8. Case sheet and sharing (the most important feature)

### 8.1 Architecture
- `buildCaseSheetModel(data, options) → CaseSheetModel` (sections → lines) is a pure function.
- Serializers: `toWhatsApp(model) → string` and `toPrintHtml(model) → string`. The on-screen preview renders the WhatsApp text with its formatting applied.
- Options: `now`; range — **whole visit** (default) · a calendar day · last 24 h; format — **full** (default) · brief; include name (default off); mask MR No. (default off; shows `…` + last 4 characters); monitoring style — **trend** (default) · table; status emoji (default on); include initial assessment (on); include notes (on).
- Appendix A is the target output for the demo patient. The snapshot test must match it character for character. If you think Appendix A breaks one of the rules below, tell me; don't change it silently.

### 8.2 Content rules (full format)
- Blocks are separated by one blank line, exactly as in Appendix A. A block with nothing in it is left out, except **Allergies, which always prints** (`not recorded` when unknown). Print `NKDA` only when I chose NKDA.
- Header: `*ED CASE SHEET* · 19 Dec 2026` (arrival date, or the chosen day), then the hospital line from settings if set.
- Patient line: `*MR:* DEMO-001 · 58 y/M · Bed R2` — the name goes after the MR No. when included; add `(pregnant)` after age/sex when flagged; add ` · *MLC* {mlcNo}` when MLC.
- Arrival line: `Arrived 08:40 (Ambulance) · Triage *RED* · Seen 08:45` (ESI shows `ESI *2*`). Next line: `In ED: 5h 20m` for active visits; `ED stay: 5h 30m` for closed ones.
- Wt/Ht: latest weight and height with methods (estimated shows `~72 kg (est.)`), then a line with whichever of BMI, PBW and Vt range can be computed.
- `*C/O:*` complaints as typed, joined with `, `, each with ` × {duration}`. Then `*K/C/O:*`, `*Allergies:*`, and `*HOPI:*`, `*Past Hx:*`, `*Drug Hx:*`, `*Personal Hx:*` when present.
- `*O/E (HH:MM):*` = the first vitals set of the visit, on two lines (`HR · BP (MAP) · RR`, then `SpO2 % + O2 · T · CBG · GCS`). Then `GC {fair|poor|critical}` · PICCLE summary (all absent → `No pallor, icterus, cyanosis, clubbing, LAP, oedema`; some present → `Pallor +, icterus +; no cyanosis, clubbing, LAP, oedema`; not-examined items are left out). Then system lines as `- CVS: …`. Then `NEWS2 {score} ({band})` for that set.
- `*Diagnosis:*` numbered by order: `1. {text} ({status})` — no status for final; ruled out prints as `~{text}~ ruled out`.
- `*Investigations:*` resulted first, by result time: `✅ {name} {HH:MM}: {result}`; then pending: `⏳ {name} — ordered {HH:MM}` or `⏳ {name} — awaiting result (since {HH:MM})`. Critical results get ` ⚠️`.
- `*Labs trend:*` (after Investigations; §0.4 #4) one line per analyte with 2 or more values in the range: `Lactate 4.8 → 2.9 (09:00–13:30)` — sampling rule as Monitoring.
- `*Treatment given:*` one `- ` line each, by time (ties keep entry order):
  - drug: `{HH:MM} {Inj.|Tab.|Cap.|Syp.|Neb.|Inh.|Supp.} {name} {dose} {route} {freq}` (missing parts skipped);
  - fluid: `{HH:MM} IVF {name} {volume} mL {note}`; blood: `{HH:MM} {name} {volume} mL`;
  - procedure: `{HH:MM} {name}` + ` ({note})` if there is a note;
  - infusion: `{start} {label} {amount} {unit}/{vol} mL @ {rate} mL/h ({dose})` (drug part and dose only when known), each rate change as ` → {rate} mL/h ({HH:MM})`, then ` → stopped {HH:MM}` or ` — running`;
  - manual IV and blood-product intake entries also print here (so fluids appear wherever I logged them).
- `*O2:*` built from the O2 device recorded in the vitals sets: the first device, then each change with the time of the first set that showed it. A device prints as `{device} {flow} L/min, FiO2 {fio2}` with missing parts left out (`RA`, `NRBM 15 L/min`, `HFNC 40 L/min, FiO2 0.5`) — the same format is used in the O/E line.
- `*Monitoring* (first–last time, n sets):` one trend line per parameter (HR, BP, MAP, RR, SpO2 %, T °F/°C, CBG mg/dL, NEWS2) using the sets where that parameter exists. **Sampling rule:** if there are 5 values or fewer, show all; otherwise show 5 values at indices `Math.round(i × (n − 1) / 4)` for i = 0…4. Values joined with ` → `.
- Table style instead of trend: a WhatsApp monospace block (triple backticks), at most 32 characters wide, one row per hour bucket showing the last vitals set in that bucket plus the bucket's urine (target layout in Appendix A2).
- `*I/O since arrival:* In · Out · Net mL`, then `UO last 1 h: {mL} mL ({x} mL/kg/h)` and `UO since arrival: {mL} mL in {h} h ({x} mL/kg/h)`, then the 6-hour flag if it applies. If the visit spans more than one fluid day, add one line per fluid day.
- `*Events:*` notes in time order: adverse → `⚠️ ` prefix; review → `Review: ` prefix; others plain.
- `*Plan:*` pending items first (`⏳ {text}`), then done (`✅ {text} ({HH:MM})`); cancelled items are left out.
- `*Disposition:*` `in ED`, or `{type} ({to}) {HH:MM}` when closed.
- Signature (only if my name is set): `— {name}, {designation} · {HH:MM of generation}`.
- With status emoji off: ✅ → `[done]`, ⏳ → `[pending]`, ⚠️ → `!`.
- Escape WhatsApp formatting in anything I typed: replace `*` `_` `~` and backticks with look-alike characters, so my text never turns bold or italic by accident.

### 8.3 Brief format and shift handover
- **Brief** (one patient): header `*ED BRIEF* · {date} · {HH:MM}`, then patient line with triage and time in ED; `*Dx:*` (diagnoses joined with ` · `); `*Now {HH:MM}:*` latest HR · BP (MAP) · RR · SpO2% (device) · NEWS2 (if the latest set is incomplete: the last complete score with its time, `NEWS2 6 @12:00`); `*Running:*` infusions with doses; `*I/O:*` net since arrival and UO last 1 h; `*Awaiting:*` pending investigations; `*Plan:*` pending plan items joined with ` · `; signature.
- **Handover** (Board → Handover): `*ED HANDOVER* · {date} · {HH:MM}`, `Active: n (Red x · Yellow y · Green z)` (zero counts left out), then each active patient as a numbered block with the brief's lines — bed in bold, other labels plain — in board order, then the signature (Appendix B).

### 8.4 Sharing
- **Copy** (primary button): `navigator.clipboard.writeText(text)`; fallback to a hidden textarea + `document.execCommand('copy')`; toast "Copied ✓".
- **Share** (only if `navigator.share` exists — feature-detect, don't sniff browsers): `navigator.share({ text })` with no title, from the button tap. On Android this opens the share sheet → WhatsApp.
- **WhatsApp**: open `https://wa.me/?text=` + `encodeURIComponent(text)`; WhatsApp then lets me pick the chat. Hide this button when the URL would be longer than about 6,000 characters and say "Too long for a link — use Copy or Share".
- **Print / PDF**: `window.print()` with a print stylesheet (A4, 11 pt, black on white, full hourly table included).
- Show the character count under the preview.

## 9. Privacy, security and backups

- **Local only.** All data in IndexedDB on the device. Add a strict Content-Security-Policy (`default-src 'self'`, no external origins) and check the built app works under it. Test in DevTools that nothing is requested from any other origin.
- **Persistent storage**: call `navigator.storage.persist()` (where available) after the first patient is saved; show the status and `navigator.storage.estimate()` usage in Settings → Data.
- **App lock** (offered on first run, skippable): 4–6 digit PIN, hashed with PBKDF2-SHA256, 600,000 iterations, 16-byte random salt (WebCrypto). Lock on launch and after N minutes idle (default 5). When the app goes to the background, blur the content immediately so the app-switcher thumbnail shows nothing readable. Settings must say honestly: "The PIN hides the screen. Your phone's own lock and encryption protect the stored data." Forgot PIN → the only way out is "Erase all data on this device" (with a warning to restore from a backup).
- **Encrypted backup** (`EDLog-backup-YYYY-MM-DD-HHMM.edlog`): JSON envelope `{ format: 'edlog-backup', schemaVersion, createdAt, kdf: { name: 'PBKDF2-SHA256', iterations: 600000, salt }, iv, ciphertext }`; AES-GCM 256 with a key from my passphrase (min 8 characters, entered twice) and a random 12-byte IV. Everything is included except the PIN.
- **Import = merge**, inside one transaction (a wrong passphrase or corrupt file changes nothing):
  1. Same `id` → the newer `updatedAt` wins (a newer `deletedAt` deletes; a newer edit restores).
  2. Different `id` but same MR No. → treat as the same patient: map the incoming patient id to the local one, re-point its visits and records, merge fields by newer `updatedAt`.
  3. Quick picks merge by kind + text (keep the higher use count). Settings are imported only if I tick "also import settings".
  4. Show a summary: "Imported 12 patients (3 new, 9 updated), 340 entries".
- **Backup reminder**: a quiet banner when the last backup is older than the reminder interval (default 24 h).
- **Trash**: soft-deleted items for 30 days with Restore; purged on app start after that.
- **History**: any record with audit rows shows "edited" and a History view of previous versions.
- **Retention** (off by default): auto-delete closed visits older than 30/90/180 days, with a 7-day warning banner first.
- **Delete all data**: type `DELETE` to confirm.
- `.gitignore` must exclude `*.edlog` and `*.csv`. Never commit real patient data. Demo data is fictional only.

## 10. Validation

- Hard limits (block saving, say why): HR 0–300 · SBP 0–300 · DBP 0–200 and DBP < SBP · RR 0–80 · SpO2 0–100 · Temp 25–45 °C (77–113 °F) · GCS components in range · CBG 10–2000 or HI/LO · pain 0–10 · weight 0.3–300 kg · height 30–250 cm · volumes 0–10,000 mL · infusion rate 0.1–2,000 mL/h · FiO2 0.21–1.0 · flow 0–80 L/min.
- Soft warnings (amber text, saving allowed): HR > 180 · SBP > 250 · temp < 32 or > 42 °C · a single intake > 3,000 mL or output > 2,000 mL · weight differs from the last weight by more than 10% · an entry time more than 24 h before arrival.
- Integers only for HR, BP, RR, SpO2. Accept `.` or `,` as the decimal separator.
- MR No.: trim, uppercase, collapse spaces; letters, digits, `/` and `-` only; warn when shorter than 3 characters. At Manav's hospital MR Nos. are six digits (`123456`): the field opens with a numeric keypad (with an "ABC" toggle), and a soft warning shows when the MR No. isn't six digits — except `TMP-` and `DEMO-` IDs.

## 11. Design

- Feel: **calm, clinical, quiet** — like a good paper chart, not a dashboard. No gradients, no decorative illustrations.
- Tokens (light / dark): background `#FFFFFF` / `#0E1113` · surface `#F6F7F8` / `#161A1D` · text `#111418` / `#E8ECEF` · muted `#5F6B76` / `#9AA5AF` · border `#E3E6EA` / `#252B30` · accent `#0F766E` / `#2DD4BF` · red `#DC2626` / `#F87171` · amber `#B45309` / `#FBBF24` · green `#15803D` / `#4ADE80`. Triage colours appear only as small dots and badges.
- Type: `system-ui` stack; base 16 px on mobile, 15 px on laptop; weights 400 and 600 only; `tabular-nums` for all numbers; line-height 1.4.
- Spacing scale 4/8/12/16/24/32; radius 10 px; hairline borders; a shadow only on bottom sheets.
- Touch targets ≥ 44 px; `inputmode="numeric"` or `"decimal"` on number fields.
- Motion ≤ 150 ms fades; respect `prefers-reduced-motion`. Theme follows the system with a manual override (night shifts).
- Accessibility: every input has a label; full keyboard use on laptop; WCAG AA contrast in both themes; colour never the only signal.
- Microcopy is short and clinical: "Vitals due now", "Overdue 25m", "No UO logged in last 1 h".

## 12. Settings and defaults

| Setting | Default |
|---|---|
| Doctor name, designation, hospital line | empty (signature and hospital line left out) |
| Triage scale | AIIMS Red/Yellow/Green (ESI 1–5 optional) |
| Temperature unit | °F |
| Glucose unit | mg/dL |
| Fluid day starts at | 08:00 |
| Default monitoring interval | 60 min |
| NEWS2 | on |
| Case sheet: include name | off |
| Case sheet: mask MR No. | off |
| Case sheet: monitoring style | trend |
| Case sheet: status emoji | on |
| Board: show names | on |
| App lock | off (offered on first run) |
| Auto-lock after | 5 min |
| Backup reminder | every 24 h |
| Auto-delete closed visits | off |
| Theme | system |
| Text size | 100% (90–130%) |
| Lab reference ranges | adult defaults (§5.3 Labs); empty = default |

## 13. Seed lists and demo data

Seed quick picks (all editable; **names only, no default doses** — doses are learned from my own entries):
- Complaints: Fever, Breathlessness, Chest pain, Palpitations, Syncope, Abdominal pain, Vomiting, Loose stools, Haematemesis, Malena, Headache, Altered sensorium, Seizure, Weakness of limbs, Slurred speech, RTA, Fall, Assault, Burns, Poisoning, Snake bite, Dog bite, Decreased urine output, Swelling of body, Cough, Bleeding.
- K/C/O: DM, HTN, CAD, CKD, CLD, COPD, Asthma, Hypothyroidism, Epilepsy, Old CVA, TB, Alcohol dependence, Smoker.
- Investigations: CBC, RFT, LFT, Electrolytes, Serum Mg, RBS, ABG, VBG, Lactate, Trop I, CK-MB, NT-proBNP, D-dimer, PT/INR, aPTT, Urine R/M, Urine ketones, Blood C/S, Urine C/S, ECG, CXR, POCUS/eFAST, USG abdomen, CT brain, CT angiography, Dengue NS1/IgM, Malaria antigen, Lipase, Ammonia, Procalcitonin, Grouping & cross-match, UPT.
- Procedures: Intubation, CVC, Arterial line, ICD, Foley catheterisation, RT/NG insertion, LP, Cardioversion/defibrillation, CPR, Transcutaneous pacing, POCUS/eFAST, Splinting, Suturing, Gastric lavage.
- Drugs (form + name): Inj. Ondansetron, Inj. Pantoprazole, Inj. Paracetamol, Inj. Ceftriaxone, Inj. Piperacillin-tazobactam, Inj. Meropenem, Inj. Azithromycin, Inj. Noradrenaline, Inj. Adrenaline, Inj. Vasopressin, Inj. Dobutamine, Inj. Atropine, Inj. Hydrocortisone, Inj. Dexamethasone, Inj. Methylprednisolone, Inj. Furosemide, Inj. Midazolam, Inj. Lorazepam, Inj. Levetiracetam, Inj. Phenytoin, Inj. Fentanyl, Inj. Morphine, Inj. Tramadol, Inj. Ketamine, Inj. Propofol, Inj. Succinylcholine, Inj. Rocuronium, Inj. Insulin (regular), Inj. Potassium chloride, Inj. Calcium gluconate, Inj. Sodium bicarbonate, Inj. Magnesium sulphate, Inj. Thiamine, Inj. Tranexamic acid, Inj. Heparin, Inj. Enoxaparin, Inj. Amiodarone, Inj. Adenosine, Inj. Labetalol, Inj. Nitroglycerin, Inj. Anti-snake venom, Neb. Salbutamol, Neb. Ipratropium, Neb. Budesonide, Tab. Aspirin, Tab. Clopidogrel, Tab. Ticagrelor, Tab. Atorvastatin; IVF RL, NS, DNS, D5, D10, Plasma-Lyte; PRBC, FFP, Platelets, Cryoprecipitate.

**Demo data** (Settings → Load demo data / Remove demo data; every record has `isDemo: true` and a `DEMO` chip). The generator takes `now`: in the app it uses the current time (DEMO-001 arrives `now − 5h 20m`, everything else shifts with it); tests use the fixed clock in Appendix C.
- **DEMO-001** — 58 y/M, septic shock, exact data in Appendix C.
- **DEMO-002** — 24 y/F, Bed Y4, YELLOW, arrived `now − 3h 05m`: C/O vomiting × 2 d, abdominal pain × 1 d; K/C/O T1DM; DKA (working); hourly CBG HI → 420 → 365 → 310; insulin 50 units/50 mL @ 5 mL/h; NS boluses; awaiting VBG/K+.
- **DEMO-003** — 67 y/M, Bed Y1, YELLOW, arrived `now − 2h 20m`: K/C/O COPD; AECOPD with type 2 respiratory failure (working); NIV FiO2 0.4; `news2Scale: 2`; SpO2 89–91%.
- **DEMO-004** — 31 y/M, GREEN, arrived `now − 7h`, closed: Discharged `now − 2h`; R ankle sprain (final); Tab. Paracetamol 650 mg PO STAT.

## 14. Project structure and engineering rules

```
src/
  app/            routes, layout, providers (settings, lock)
  features/       board/, newVisit/, patient/, monitor/, rx/, notes/, sheet/, settings/, lock/
  components/     Button, Field, NumberField, BPField, Chips, Segmented, BottomSheet, Toast, Sparkline, Badge
  db/             schema.ts, repo.ts (the only writer), hooks.ts (useLiveQuery reads), merge.ts, demo.ts
  lib/calc/       vitals.ts, news2.ts, anthropometry.ts, fluids.ts, infusion.ts, units.ts (+ tests)
  lib/casesheet/  model.ts, whatsapp.ts, printHtml.ts, brief.ts, handover.ts (+ tests, snapshots)
  lib/crypto/     pin.ts, backup.ts (+ tests)
  lib/time.ts     formatters and window helpers (+ tests)
  lib/share.ts    copy / share / wa.me
  styles/         tokens.css, base.css, print.css
```
- Pure logic lives in `src/lib` (no React, no Dexie, no `new Date()` inside — pass `now` in).
- TypeScript strict, no `any`, exhaustive `switch` on unions.
- Components stay small (around 200 lines at most). No global state library — React context only for settings and lock state.
- Tests run in the Asia/Kolkata time zone (set `TZ` in a way that works on macOS and Windows) so times are deterministic.

## 15. Testing and quality gates

- Every phase: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` all pass, with the output shown to me.
- Unit tests: every function in §7 with the §7.4 vectors and band boundaries; time windows; trend sampling; WhatsApp escaping; case-sheet snapshot = Appendix A; brief and handover snapshots.
- Repo tests (`fake-indexeddb`): create patient + visit; MR change re-keys nothing else; MR uniqueness ignores case/spaces; soft delete + restore; an audit row on every update; Trash purge after 30 days.
- Backup tests: export → import into an empty DB gives identical data; newer edit wins; newer tombstone deletes; MR-collision mapping; wrong passphrase leaves the DB untouched.
- E2E (Playwright, Phase 6): add patient → two hourly entries → one drug → Sheet → Copy → clipboard contains `*ED CASE SHEET*` and the MR No.; reload offline and the data is still there.
- Before calling a phase done, use a subagent to review the phase's diff against SPEC.md and report requirements that are missing or untested.

## 16. Deployment and install

- GitHub repo (name from §0.1) with a GitHub Actions workflow that builds and deploys to GitHub Pages on every push to `main`. Vite `base` and the manifest `scope`/`start_url` set to the repo path.
- Manifest: name "ED Log", `display: standalone`, theme colour = accent, icons 192/512 + maskable (generate from one simple SVG monogram with `@vite-pwa/assets-generator`), shortcut "New patient" → `#/new`.
- The repo may be public: it holds code only, never patient data.
- Show the app version and build date in Settings → About.
- **Settings → Install on your devices** shows short instructions, and a custom "Install app" button where the browser supports `beforeinstallprompt`:
  - Android (Chrome): ⋮ menu → Install app / Add to Home screen.
  - Mac or Windows (Chrome/Edge): the install icon in the address bar.
  - Mac (Safari, macOS Sonoma or later): File → Add to Dock. **Warn me:** the Dock app keeps its own storage, separate from Safari tabs — always open ED Log from the Dock.
- Each device keeps its own data. To move data between my phone and laptop: encrypted backup on one → import (merge) on the other.
- Phones can't install a service worker from a plain `http://` LAN address, so for phone testing use the deployed GitHub Pages URL.

## 17. Build phases — stop after each one

**Phase 0 — Plan and scaffold.** Ask the §0.1 questions. Propose the file tree and the repo API. Set up Vite + React + TS, ESLint, Prettier, Vitest, `CLAUDE.md`, `PROGRESS.md`, PWA plugin with manifest and icons, and the GitHub Pages workflow. Result: an empty, installable, offline-capable shell, deployed (give me the GitHub steps).

**Phase 1 — Patients and visits.** Data layer (schema, repo, audit, soft delete), Board, new patient/visit flow with MR lookup and temp IDs, Change MR No., patient header, weight/height log with BMI/PBW/Vt/BSA, previous visits. Tests.

**Phase 2 — Hourly monitoring.** Entry sheet, vitals-due badges, NEWS2, grid (mobile and laptop), sparklines, intake/output, infusions with rate log and dose, fluid windows, UO mL/kg/h and the 6-hour flag. Tests with all §7.4 vectors.

**Phase 3 — Clinical record.** Rx log with autocomplete and learned "Frequent" chips, diagnosis, plan, investigations, notes and adverse events, initial assessment with Normal templates, close visit/disposition and reopen, AIIMS triage hint.

**Phase 4 — Case sheet and sharing.** Model + WhatsApp + print serializers, Sheet tab with options and preview, Copy / Share / WhatsApp / Print, brief format, handover. Snapshot = Appendix A.

**Phase 5 — Safety and data.** Settings, PIN lock and background blur, encrypted backup and merge-import, persistent storage, backup reminder, Trash, History, retention, demo data, CSP, install help, accessibility pass.

**Phase 6 — Polish.** Playwright E2E, keyboard shortcuts, CSV/logbook export (one row per visit: date, age, sex, triage, MLC, complaints, diagnoses, procedures done by me, disposition, time in ED in minutes, first and highest NEWS2; MR No. and name excluded unless I tick "include MR No."), performance check with 1,000 visits, final review against SPEC.md.

**Not now (only if I ask later):** an Android APK/Play Store wrapper (TWA); multi-device sync (needs a server and hospital approval); MR No. barcode scanning via `BarcodeDetector` where supported.

## 18. Definition of done

1. Installs on Android (Chrome), Mac (Chrome or Safari Dock app) and Windows (Chrome/Edge), and works fully offline after the first load (airplane-mode test).
2. New patient by MR No. in under 20 s; an existing MR No. reopens the patient with history; temp ID → real MR No. works.
3. An hourly vitals + I/O entry takes under 15 s on the phone; the grid, NEWS2 and due badges are correct.
4. Infusion volumes are computed from the rate log; the demo I/O numbers match §7.4.
5. Rx log with autocomplete, Repeat and Frequent chips.
6. Sheet: one tap generates it; Copy puts WhatsApp-formatted text on the clipboard; pasted into WhatsApp it shows bold headings and lists correctly; Share opens the Android share sheet; the name is hidden by default.
7. Handover message for all active patients.
8. Encrypted backup from one device imports and merges on another; a wrong passphrase fails safely.
9. No request to any other origin after load (checked in DevTools).
10. All tests pass; typecheck and lint are clean; the PWA is installable.

---

## Appendix A — target WhatsApp case sheet (DEMO-001, generated at 14:00)

Settings for this snapshot: name "Dr Manav", designation "DNB EM Resident", hospital line "Patel Hospital · Emergency Medicine", °F, mg/dL, name excluded, status emoji on, trend style.

```text
*ED CASE SHEET* · 19 Dec 2026
Patel Hospital · Emergency Medicine
*MR:* DEMO-001 · 58 y/M · Bed R2
Arrived 08:40 (Ambulance) · Triage *RED* · Seen 08:45
In ED: 5h 20m

*Wt/Ht:* 72 kg (measured) · 170 cm (stated)
BMI 24.9 · PBW 66 kg · Vt 6–8 mL/kg = 400–530 mL

*C/O:* Fever × 3 d, Breathlessness × 1 d, Decreased urine output × 1 d
*K/C/O:* T2DM, HTN
*Allergies:* NKDA

*O/E (08:45):* HR 124 · BP 82/50 (MAP 61) · RR 30
SpO2 88% RA · T 101.8 °F · CBG 312 · GCS 15
GC poor · No pallor, icterus, cyanosis, clubbing, LAP, oedema
- CVS: S1 S2 +, no murmur
- RS: B/L AE +, crepts R infrascapular
- P/A: soft, non-tender
- CNS: conscious, oriented, NFND
NEWS2 12 (high)

*Diagnosis:*
1. Septic shock — ?CAP (working)
2. AKI (provisional)
3. T2DM with hyperglycaemia (working)

*Investigations:*
✅ ABG 09:00: pH 7.28, pCO2 30, HCO3 14, lactate 4.8
✅ CBC 10:10: Hb 12.1, TLC 18,400, Plt 1.9 L
✅ RFT 10:40: urea 86, Cr 2.1
⏳ Blood C/S ×2 — awaiting result (since 08:55)
⏳ CXR — awaiting result (since 09:10)

*Treatment given:*
- 09:00 IVF RL 1000 mL bolus
- 09:05 Inj. Ceftriaxone 2 g IV STAT
- 09:05 Inj. Azithromycin 500 mg IV STAT
- 09:05 Inj. Paracetamol 1 g IV STAT
- 09:15 Foley catheterisation
- 09:40 Noradrenaline 8 mg/50 mL @ 6 mL/h (0.22 mcg/kg/min) — running
- 10:00 RL @ 100 mL/h → 150 mL/h (12:00) → stopped 13:30
- 11:20 R IJV CVC (USG-guided)
*O2:* RA → NRBM 15 L/min (09:00) → HFNC 40 L/min, FiO2 0.5 (11:00)

*Monitoring* (08:45–14:00, 7 sets):
HR 124 → 116 → 110 → 100 → 96
BP 82/50 → 88/54 → 96/58 → 108/66 → 112/70
MAP 61 → 65 → 71 → 80 → 84
RR 30 → 28 → 26 → 22 → 22
SpO2 88 → 94 → 95 → 96 → 96 %
T 101.8 → 101.1 → 100.2 → 99.7 °F
CBG 312 → 268 → 224 → 198 mg/dL
NEWS2 12 → 12 → 6 → 5

*I/O since arrival:* In 1451 · Out 210 · Net +1241 mL
UO last 1 h: 60 mL (0.83 mL/kg/h)
UO since arrival: 210 mL in 5.3 h (0.55 mL/kg/h)

*Events:*
- 11:25 ⚠️ SpO2 86% while positioning for CVC — resolved in 2 min
- 12:30 Review: MICU team — accepted, bed awaited

*Plan:*
⏳ Repeat ABG + lactate at 15:00
⏳ Titrate norad to MAP ≥ 65
⏳ Shift to MICU when bed available
✅ Blood C/S before antibiotics (08:55)

*Disposition:* in ED
— Dr Manav, DNB EM Resident · 14:00
```

### A2 — table style for the Monitoring block (same patient)

````text
*Monitoring* (08:45–14:00, 7 sets):
```
Time   HR BP      RR SpO2  UO
08:45 124 82/50   30   88   -
09:00 122 84/52   28   93   -
10:00 116 88/54   28   94  20
11:00 110 96/58   26   95  35
12:00 104 102/62  24   96  45
13:00 100 108/66  22   96  50
14:00  96 112/70  22   96  60
```
````
(29 characters wide; oldest first in the table; `-` = not logged.)

## Appendix B — handover format (Board → Handover at 14:00 with demo data)

```text
*ED HANDOVER* · 19 Dec 2026 · 14:00
Active: 3 (Red 1 · Yellow 2)

1. *Bed R2* · DEMO-001 · 58 y/M · RED · 5h 20m
Dx: Septic shock — ?CAP · AKI · T2DM with hyperglycaemia
Now 14:00: HR 96 · BP 112/70 (84) · RR 22 · SpO2 96% (HFNC) · NEWS2 5
Running: Noradrenaline 0.22 mcg/kg/min
I/O: Net +1241 mL since arrival · UO 0.83 mL/kg/h (last 1 h)
Awaiting: Blood C/S ×2, CXR
Plan: Repeat ABG + lactate at 15:00 · Titrate norad to MAP ≥ 65 · Shift to MICU when bed available

2. *Bed Y4* · DEMO-002 · 24 y/F · YELLOW · 3h 05m
…

— Dr Manav, DNB EM Resident · 14:00
```

## Appendix C — DEMO-001 exact data (fixed clock: 19 Dec 2026, now = 14:00, Asia/Kolkata)

- **Patient:** MR No. DEMO-001 · sex M · allergies NKDA · K/C/O T2DM, HTN.
- **Visit:** arrival 08:40 · seen 08:45 · age 58 y · Bed R2 · Ambulance · RED · not MLC · active · monitor every 60 min · NEWS2 scale 1.
  - C/O: Fever (3 d), Breathlessness (1 d), Decreased urine output (1 d).
  - Exam: GC Poor; PICCLE all absent; CVS "S1 S2 +, no murmur"; RS "B/L AE +, crepts R infrascapular"; P/A "soft, non-tender"; CNS "conscious, oriented, NFND".
- **Anthro (08:50):** weight 72 kg measured; height 170 cm stated.
- **Vitals** (ACVPU A in every set; GCS E4V5M6 at 08:45 and 14:00):

| Time | HR | BP | RR | SpO2 | O2 | Temp | CBG |
|---|---|---|---|---|---|---|---|
| 08:45 | 124 | 82/50 | 30 | 88 | RA | 101.8 °F (entered in °F) | 312 |
| 09:00 | 122 | 84/52 | 28 | 93 | NRBM 15 L/min | – | – |
| 10:00 | 116 | 88/54 | 28 | 94 | NRBM 15 L/min | 38.4 °C | 268 |
| 11:00 | 110 | 96/58 | 26 | 95 | HFNC 40 L/min, FiO2 0.5 | – | – |
| 12:00 | 104 | 102/62 | 24 | 96 | HFNC 40 L/min, FiO2 0.5 | 37.9 °C | 224 |
| 13:00 | 100 | 108/66 | 22 | 96 | HFNC 40 L/min, FiO2 0.5 | – | – |
| 14:00 | 96 | 112/70 | 22 | 96 | HFNC 40 L/min, FiO2 0.5 | 37.6 °C | 198 |

- **Treatments:** 09:00 fluid IVF RL, 1000 mL, note "bolus", counts as intake · 09:05 Inj Ceftriaxone 2 g IV STAT · 09:05 Inj Azithromycin 500 mg IV STAT · 09:05 Inj Paracetamol 1 g IV STAT (entered in this order) · 09:15 procedure "Foley catheterisation", by me · 11:20 procedure "R IJV CVC", note "USG-guided", by me.
- **Infusions:** Noradrenaline — 8 mg in 50 mL, dose unit mcg/kg/min, 6 mL/h from 09:40, running · RL — no drug, 100 mL/h from 10:00, 150 mL/h from 12:00, stopped 13:30.
- **Output (urine):** 10:00 20 mL · 11:00 35 · 12:00 45 · 13:00 50 · 14:00 60.
- **Diagnoses:** 1 "Septic shock — ?CAP" working · 2 "AKI" provisional · 3 "T2DM with hyperglycaemia" working.
- **Investigations:** ABG resulted 09:00 "pH 7.28, pCO2 30, HCO3 14, lactate 4.8" · CBC resulted 10:10 "Hb 12.1, TLC 18,400, Plt 1.9 L" · RFT resulted 10:40 "urea 86, Cr 2.1" · "Blood C/S ×2" awaiting since 08:55 · CXR awaiting since 09:10.
- **Notes:** 11:25 adverse "SpO2 86% while positioning for CVC — resolved in 2 min" · 12:30 review "MICU team — accepted, bed awaited".
- **Plan:** "Repeat ABG + lactate at 15:00" pending · "Titrate norad to MAP ≥ 65" pending · "Shift to MICU when bed available" pending · "Blood C/S before antibiotics" done 08:55.
