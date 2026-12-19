# Plan: file tree and repo API (Phase 0 proposal)

## File tree (target by Phase 6)

```
src/
  main.tsx
  app/          App.tsx (hash router) · Layout.tsx · SettingsProvider.tsx · LockProvider.tsx
  features/
    board/      BoardPage · BoardRow · HandoverButton
    newVisit/   NewVisitPage · MrLookup · ArrivalForm
    patient/    PatientPage · PatientHeader · SummaryTab · AnthroCard · DiagnosisList · PlanList
                InvestigationList · InitialAssessment
    monitor/    MonitorTab · HourlyEntrySheet · FluidStrip · InfusionsPanel · MonitorGrid · Sparklines
    rx/         RxTab · QuickAdd · TreatmentForm · FrequentChips
    notes/      NotesTab
    sheet/      SheetTab · SheetOptions · SheetPreview · ShareButtons
    settings/   SettingsPage + sections (Profile, Clinical, CaseSheet, QuickLists, Security, Data,
                Demo, Install, About) · TrashPage · HistoryView
    lock/       LockScreen · PinSetup · BackgroundBlur
  components/   Button · Field · NumberField · BPField · Chips · Segmented · BottomSheet · Toast
                Sparkline · Badge · UpdateToast
  db/           schema.ts · types.ts · repo.ts · hooks.ts · merge.ts · demo.ts · seed.ts
  lib/
    calc/       vitals.ts · news2.ts · anthropometry.ts · fluids.ts · infusion.ts · units.ts
    casesheet/  model.ts · whatsapp.ts · printHtml.ts · brief.ts · handover.ts · escape.ts
    crypto/     pin.ts · backup.ts
    time.ts · share.ts · mrNo.ts · validate.ts · csv.ts
  styles/       tokens.css · base.css · print.css
  test/         setup.ts · fixtures (Appendix C clock + data)
e2e/            offline.spec.ts · core-loop.spec.ts
```

## Repo API (`src/db/repo.ts`, the only writer)

Every function takes `now: Ms` last, runs in one Dexie `rw` transaction, sets `createdAt` /
`updatedAt`, and writes an `audit` row with the full previous version before any update or delete.

```ts
// Patients
createPatient(input: NewPatientInput, now): Promise<Patient>        // normalises MR No.
updatePatient(id, patch: PatientPatch, now): Promise<Patient>
changeMrNo(patientId, newMrNo, now): Promise<Patient>                 // only patients.mrNo changes
nextTempMrNo(now): Promise<string>                                     // TMP-YYMMDD-NN
//   throws MrNoTakenError { existingPatientId, isDeleted } → UI offers Open / Restore

// Visits
startVisit(patientId, input: NewVisitInput, now): Promise<Visit>      // pre-fill done by caller
updateVisit(id, patch: VisitPatch, now): Promise<Visit>
closeVisit(id, disposition, now) · reopenVisit(id, now)

// Child records: anthro, vitals, fluids, infusions, treatments, diagnoses, planItems,
// investigations, notes
add(table, input, now): Promise<Row>
update(table, id, patch, now): Promise<Row>
softDelete(table, id, now): Promise<void>        // sets deletedAt; Undo = restore
restore(table, id, now): Promise<void>
softDeleteVisit(visitId, now) / restoreVisit(visitId, now)   // cascades to the visit's records

// Infusions
startInfusion(input, now) · changeRate(id, rateMlH, at, now) · stopInfusion(id, at, now)

// Quick picks and settings
recordQuickPickUse(kind, text, payload, now) · setPinned(id, pinned, now) · removeQuickPick(id, now)
setSetting(key, value, now)

// Maintenance
purgeTrash(now)            // hard-delete rows soft-deleted > 30 days ago (and their audit rows)
applyRetention(now)        // when enabled in settings
deleteAllData()            // after typing DELETE
```

Reads live in `src/db/hooks.ts` (`useLiveQuery`) and filter out `deletedAt` rows by default.
Backup import (`src/db/merge.ts`) reuses the repo's internals inside one transaction.
