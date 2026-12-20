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
    sheet/      SheetTab · SheetOptions · SheetPreview · ShareBar
    labs/       LabsTab · LabTable · LabEntrySheet
    settings/   SettingsPage + sections (Profile, Clinical, CaseSheet, QuickLists, Security, Data,
                Demo, Install, About) · TrashPage · HistoryView
    lock/       LockScreen · PinSetup · BackgroundBlur
  components/   Button · Field · NumberField · BPField · Chips · Segmented · BottomSheet · Toast
                Sparkline · Badge · UpdateToast
  db/           schema.ts · types.ts · repo.ts · hooks.ts · merge.ts · demo.ts · seed.ts
  lib/
    calc/       vitals.ts · news2.ts · anthropometry.ts · fluids.ts · infusion.ts · units.ts
    casesheet/  model.ts · context.ts · header.ts · clinical.ts · monitoring.ts · brief.ts
                (brief + handover) · serialize.ts (WhatsApp, print, preview parser) · window.ts
    labs/       catalog.ts (panels, units, ranges) · labs.ts (format, flags, AG, P/F, text)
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
createPatient(input: NewPatientInput, now): Promise<Patient>   // no MR No. → TMP-YYMMDD-NN
updatePatient(id, patch: PatientPatch, now): Promise<Patient>
changeMrNo(patientId, newMrNo, now): Promise<Patient>            // only patients.mrNo changes
restorePatient(patientId, now)                                    // + visits trashed with it
//   throws MrNoTakenError { mrNo, patientId, isDeleted } · InvalidMrNoError

// Visits
startVisit(patientId, input: NewVisitInput, now, { monitorEveryMin }): Promise<Visit>
//   throws ActiveVisitExistsError { visitId }
updateVisit(id, patch: VisitPatch, now)
deleteVisit(visitId, now)    // to Trash; also trashes the patient if it was their last live visit
restoreVisit(visitId, now)   // Undo of deleteVisit
// (Phase 3) closeVisit(id, disposition, now) · reopenVisit(id, now)

// Any record table (generic, with audit)
updateRecord(table, id, patch, now)      // a key set to undefined removes the field
softDeleteRecord(table, id, now) · restoreRecord(table, id, now)

// Weight and height
addAnthro(input, now)

// Monitoring
addHourlyEntry({ visitId, at, vitals?, fluids[] }, now) → { vitalsId?, fluidIds }  // one transaction
removeHourlyEntry(ids, now)                       // Undo (soft delete)
startInfusion({ visitId, label, drug?, doseUnit?, rateMlH, at }, now)
changeInfusionRate(id, rateMlH, at, now) · stopInfusion(id, at, now)
editInfusion(id, { label, drug, doseUnit, rateLog, stoppedAt }, now)
//   throws EmptyEntryError · InfusionTimeError

// Clinical record (throw ValidationError with a user-facing message)
addTreatment({ ...TreatmentFields, learn?: { text, payload } }, now)  // + learns a quick pick
updateTreatment(id, patch, now)
addDiagnosis({ visitId, text, status? }, now) · moveItem('diagnoses' | 'planItems', id, -1 | 1, now)
addPlanItem({ visitId, text }, now) · setPlanStatus(id, status, now, at?)
addInvestigation({ visitId, name, at? }, now) · setInvestigationStatus(id, { status, at, result?, critical? }, now)
addNote({ visitId, at, kind, text }, now) · updateNote(id, patch, now)
closeVisit(visitId, { type, to?, at, note? }, now) · reopenVisit(visitId, now)
// (Phase 3) addTreatment · quick-pick use counts · diagnoses · plan · investigations · notes

// Labs (Phase 4): results the matching investigation; resultText from labResultText()
addLabResult({ visitId, at, panel, values, critical?, resultText }, now)
updateLabResult(id, { at, values, critical?, resultText }, now)
deleteLabResult(id, now) · restoreLabResult(id, now)   // investigation goes back / comes back
closeVisit(...) → { visit, stoppedInfusionIds } · reopenVisit(id, now, restartInfusionIds?)

// Settings and maintenance
setSetting(key, value)
purgeTrash(now)            // hard-delete rows soft-deleted ≥ 30 days ago, their rows and audit
// (Phase 5) applyRetention(now) · deleteAllData() · merge import (merge.ts)
```

Reads live in `src/db/hooks.ts` (`useLiveQuery`) and filter out `deletedAt` rows by default.
Backup import (`src/db/merge.ts`) reuses the repo's internals inside one transaction.
