// The ONLY module that writes to IndexedDB (SPEC §4). Every function takes `now` last.
// Updates and deletes first store the full previous version in `audit`.
import type { Table } from 'dexie';
import { db } from './schema';
import { checkMrNo, isTempMrNo, nextTempMrNo, tempMrPrefix } from '../lib/mrNo';
import { DAY } from '../lib/time';
import { panelForInvestigation } from '../lib/labs/catalog';
import { checkLabValue, cleanValues } from '../lib/labs/labs';
import {
  PICCLE_SIGNS,
  RECORD_TABLES,
  VISIT_CHILD_TABLES,
  type Anthro,
  type Diagnosis,
  type DiagnosisStatus,
  type FluidFields,
  type Investigation,
  type InvestigationStatus,
  type Lab,
  type LabFields,
  type Note,
  type NoteKind,
  type PlanItem,
  type PlanStatus,
  type QuickPickKind,
  type Treatment,
  type TreatmentFields,
  type Infusion,
  type InfusionFields,
  type VitalsFields,
  type AnthroFields,
  type BaseRecord,
  type Ms,
  type Patient,
  type PatientFields,
  type PiccleSign,
  type RecordTableName,
  type RecordTables,
  type TriState,
  type Visit,
  type VisitFields,
} from './types';

export const TRASH_DAYS = 30;

export class MrNoTakenError extends Error {
  constructor(
    readonly mrNo: string,
    readonly patientId: string,
    readonly isDeleted: boolean,
  ) {
    super(`MR No. ${mrNo} already exists`);
    this.name = 'MrNoTakenError';
  }
}

export class ActiveVisitExistsError extends Error {
  constructor(readonly visitId: string) {
    super('This patient already has an active visit');
    this.name = 'ActiveVisitExistsError';
  }
}

export class InvalidMrNoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMrNoError';
  }
}

export class NotFoundError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} not found`);
    this.name = 'NotFoundError';
  }
}

type Row<T extends RecordTableName> = RecordTables[T];
type Insert<T extends RecordTableName> = Omit<Row<T>, keyof BaseRecord> & { isDemo?: boolean };
/** A patch; a key set to `undefined` removes that field. */
type Patch<T extends RecordTableName> = Partial<Omit<Row<T>, 'id' | 'createdAt' | 'updatedAt'>>;

function tbl<T extends RecordTableName>(name: T): Table<Row<T>, string> {
  return db.table<Row<T>, string>(name);
}

/** Deep equality for plain stored values (objects, arrays, primitives). */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  return ka.every((k) => k in rb && sameValue(ra[k], rb[k]));
}

function withoutUndefined<T extends object>(obj: T): T {
  const out = { ...obj } as Record<string, unknown>;
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key];
  return out as T;
}

async function insertRow<T extends RecordTableName>(
  name: T,
  data: Insert<T>,
  now: Ms,
): Promise<Row<T>> {
  const row = withoutUndefined({
    ...data,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  }) as unknown as Row<T>;
  await tbl(name).add(row);
  return row;
}

/** Must run inside a transaction that includes `name` and `audit`. */
async function updateRowTx<T extends RecordTableName>(
  name: T,
  id: string,
  patch: Patch<T>,
  now: Ms,
): Promise<Row<T>> {
  const before = await tbl(name).get(id);
  if (!before) throw new NotFoundError(name, id);
  // updatedAt always moves forward so "newer wins" merges stay correct even if the clock jumps.
  const after = withoutUndefined({
    ...before,
    ...patch,
    id,
    createdAt: before.createdAt,
    updatedAt: Math.max(now, before.updatedAt + 1),
  });
  // Nothing changed → no new version, no "edited" mark.
  if (sameValue({ ...after, updatedAt: before.updatedAt }, before)) return before;
  await db.audit.add({ table: name, recordId: id, at: now, before });
  await tbl(name).put(after);
  return after;
}

export function updateRecord<T extends RecordTableName>(
  name: T,
  id: string,
  patch: Patch<T>,
  now: Ms,
): Promise<Row<T>> {
  return db.transaction('rw', tbl(name), db.audit, () => updateRowTx(name, id, patch, now));
}

export function softDeleteRecord<T extends RecordTableName>(
  name: T,
  id: string,
  now: Ms,
): Promise<Row<T>> {
  return updateRecord(name, id, { deletedAt: now } as Patch<T>, now);
}

export function restoreRecord<T extends RecordTableName>(
  name: T,
  id: string,
  now: Ms,
): Promise<Row<T>> {
  return updateRecord(name, id, { deletedAt: undefined } as Patch<T>, now);
}

// ---------- Patients ----------

export interface NewPatientInput {
  /** Omit (or leave blank) to create a temporary ID `TMP-YYMMDD-NN`. */
  mrNo?: string;
  name?: string;
  sex?: PatientFields['sex'];
  allergies?: PatientFields['allergies'];
  comorbidities?: string[];
  notes?: string;
  isDemo?: boolean;
}

async function assertMrNoFree(mrNo: string, exceptPatientId?: string): Promise<void> {
  const existing = await db.patients.where('mrNo').equals(mrNo).first();
  if (existing && existing.id !== exceptPatientId) {
    throw new MrNoTakenError(mrNo, existing.id, existing.deletedAt !== undefined);
  }
}

const TEMP_SEQ_KEY = 'internal.lastTempMrNo';

/**
 * Next TMP-YYMMDD-NN. Never reuses a number, even after that temp ID was changed to a real
 * MR No. (the last one issued is remembered in settings).
 */
async function issueTempMrNo(now: Ms): Promise<string> {
  const prefix = tempMrPrefix(now);
  const keys = await db.patients.where('mrNo').startsWith(prefix).primaryKeys();
  const rows = await db.patients.bulkGet(keys);
  const used = rows.flatMap((r) => (r ? [r.mrNo] : []));
  const last = (await db.settings.get(TEMP_SEQ_KEY))?.value;
  if (typeof last === 'string') used.push(last);
  const mrNo = nextTempMrNo(used, now);
  await db.settings.put({ key: TEMP_SEQ_KEY, value: mrNo });
  return mrNo;
}

export function createPatient(input: NewPatientInput, now: Ms): Promise<Patient> {
  return db.transaction('rw', db.patients, db.settings, async () => {
    let mrNo: string;
    if (input.mrNo === undefined || input.mrNo.trim() === '') {
      mrNo = await issueTempMrNo(now);
    } else {
      const check = checkMrNo(input.mrNo);
      if (check.error) throw new InvalidMrNoError(check.error);
      mrNo = check.value;
      await assertMrNoFree(mrNo);
    }
    return insertRow(
      'patients',
      {
        mrNo,
        isTempId: isTempMrNo(mrNo),
        name: input.name?.trim() || undefined,
        sex: input.sex,
        allergies: input.allergies ?? { status: 'unknown' },
        comorbidities: input.comorbidities ?? [],
        notes: input.notes,
        isDemo: input.isDemo,
      },
      now,
    );
  });
}

export type PatientPatch = Partial<Omit<PatientFields, 'mrNo' | 'isTempId'>>;

export function updatePatient(id: string, patch: PatientPatch, now: Ms): Promise<Patient> {
  return updateRecord('patients', id, patch, now);
}

/** Changes only `patients.mrNo` — every other table links by patientId (SPEC §4). */
export function changeMrNo(patientId: string, raw: string, now: Ms): Promise<Patient> {
  const check = checkMrNo(raw);
  if (check.error) return Promise.reject(new InvalidMrNoError(check.error));
  return db.transaction('rw', db.patients, db.audit, async () => {
    const current = await db.patients.get(patientId);
    if (!current) throw new NotFoundError('patients', patientId);
    if (current.mrNo === check.value) return current;
    await assertMrNoFree(check.value, patientId);
    return updateRowTx(
      'patients',
      patientId,
      { mrNo: check.value, isTempId: isTempMrNo(check.value) },
      now,
    );
  });
}

/** Restores a soft-deleted patient and the visits deleted together with it. */
export function restorePatient(patientId: string, now: Ms): Promise<Patient> {
  return db.transaction('rw', db.patients, db.visits, db.audit, async () => {
    const patient = await db.patients.get(patientId);
    if (!patient) throw new NotFoundError('patients', patientId);
    const deletedAt = patient.deletedAt;
    if (deletedAt === undefined) return patient;
    const visits = await db.visits.where('patientId').equals(patientId).toArray();
    for (const v of visits) {
      if (v.deletedAt === deletedAt)
        await updateRowTx('visits', v.id, { deletedAt: undefined }, now);
    }
    return updateRowTx('patients', patientId, { deletedAt: undefined }, now);
  });
}

// ---------- Visits ----------

export type NewVisitInput = Partial<
  Omit<VisitFields, 'patientId' | 'status' | 'disposition' | 'exam'>
> & {
  arrivalAt: Ms;
  exam?: Partial<VisitFields['exam']>;
  isDemo?: boolean;
};

export function emptyPiccle(): Record<PiccleSign, TriState> {
  return Object.fromEntries(PICCLE_SIGNS.map((s) => [s, 'na'])) as Record<PiccleSign, TriState>;
}

export function startVisit(
  patientId: string,
  input: NewVisitInput,
  now: Ms,
  defaults: { monitorEveryMin: number } = { monitorEveryMin: 60 },
): Promise<Visit> {
  return db.transaction('rw', db.patients, db.visits, async () => {
    const patient = await db.patients.get(patientId);
    if (!patient || patient.deletedAt !== undefined) throw new NotFoundError('patients', patientId);
    const visits = await db.visits.where('patientId').equals(patientId).toArray();
    const active = visits.find((v) => v.status === 'active' && v.deletedAt === undefined);
    if (active) throw new ActiveVisitExistsError(active.id);
    const { exam, isDemo, ...rest } = input;
    return insertRow(
      'visits',
      {
        ...rest,
        patientId,
        mlc: input.mlc ?? false,
        complaints: input.complaints ?? [],
        exam: { ...exam, piccle: exam?.piccle ?? emptyPiccle() },
        monitorEveryMin: input.monitorEveryMin ?? defaults.monitorEveryMin,
        news2Scale: input.news2Scale ?? 1,
        status: 'active',
        isDemo,
      },
      now,
    );
  });
}

export type VisitPatch = Partial<Omit<VisitFields, 'patientId'>>;

export function updateVisit(id: string, patch: VisitPatch, now: Ms): Promise<Visit> {
  return updateRecord('visits', id, patch, now);
}

/**
 * Moves a visit to Trash. When it was the patient's last live visit, the patient goes too
 * (with the same timestamp, so Undo brings both back). The MR No. stays owned (SPEC §4).
 */
export function deleteVisit(visitId: string, now: Ms): Promise<{ patientDeleted: boolean }> {
  return db.transaction('rw', db.patients, db.visits, db.audit, async () => {
    const visit = await db.visits.get(visitId);
    if (!visit) throw new NotFoundError('visits', visitId);
    if (visit.deletedAt !== undefined) return { patientDeleted: false };
    await updateRowTx('visits', visitId, { deletedAt: now }, now);
    const others = await db.visits.where('patientId').equals(visit.patientId).toArray();
    const live = others.filter((v) => v.id !== visitId && v.deletedAt === undefined);
    if (live.length > 0) return { patientDeleted: false };
    await updateRowTx('patients', visit.patientId, { deletedAt: now }, now);
    return { patientDeleted: true };
  });
}

/** Undo for deleteVisit: restores the visit, and its patient if they were deleted together. */
export function restoreVisit(visitId: string, now: Ms): Promise<Visit> {
  return db.transaction('rw', db.patients, db.visits, db.audit, async () => {
    const visit = await db.visits.get(visitId);
    if (!visit) throw new NotFoundError('visits', visitId);
    const patient = await db.patients.get(visit.patientId);
    if (patient?.deletedAt !== undefined && patient.deletedAt === visit.deletedAt) {
      await updateRowTx('patients', patient.id, { deletedAt: undefined }, now);
    }
    return updateRowTx('visits', visitId, { deletedAt: undefined }, now);
  });
}

// ---------- Admission (one transaction) ----------

export interface AdmitInput {
  /** Existing patient (new visit), or omit to create the patient from `patient`. */
  patientId?: string;
  patient: NewPatientInput;
  visit: NewVisitInput;
  anthro: Pick<AnthroFields, 'kind' | 'value' | 'method'>[];
}

/**
 * New patient (or new visit for a known one) + its visit + weight/height, all or nothing.
 * For a known patient, the identity fields in `patient` update the record (only if changed).
 */
export function admit(
  input: AdmitInput,
  now: Ms,
  defaults: { monitorEveryMin: number },
): Promise<{ patient: Patient; visit: Visit }> {
  return db.transaction(
    'rw',
    [db.patients, db.visits, db.anthro, db.settings, db.audit],
    async () => {
      let patient: Patient;
      if (input.patientId) {
        const { mrNo: _ignored, isDemo: _demo, ...fields } = input.patient;
        void _ignored;
        void _demo;
        const exists = await db.visits.where('patientId').equals(input.patientId).toArray();
        const active = exists.find((v) => v.status === 'active' && v.deletedAt === undefined);
        if (active) throw new ActiveVisitExistsError(active.id);
        patient = await updateRowTx('patients', input.patientId, fields, now);
      } else {
        patient = await createPatient(input.patient, now);
      }
      const visit = await startVisit(patient.id, input.visit, now, defaults);
      for (const a of input.anthro) {
        await insertRow('anthro', { patientId: patient.id, visitId: visit.id, at: now, ...a }, now);
      }
      return { patient, visit };
    },
  );
}

// ---------- Weight and height ----------

export function addAnthro(input: AnthroFields & { isDemo?: boolean }, now: Ms): Promise<Anthro> {
  return insertRow('anthro', input, now);
}

// ---------- Monitoring (SPEC §6) ----------

export class EmptyEntryError extends Error {
  constructor() {
    super('Enter at least one value');
    this.name = 'EmptyEntryError';
  }
}

export class InfusionTimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InfusionTimeError';
  }
}

export interface HourlyEntryInput {
  visitId: string;
  at: Ms;
  /** Omit when no vital sign was entered. */
  vitals?: Omit<VitalsFields, 'visitId' | 'at'>;
  fluids: Omit<FluidFields, 'visitId' | 'at'>[];
  isDemo?: boolean;
}

export interface HourlyEntryIds {
  vitalsId?: string;
  fluidIds: string[];
}

/** One hourly sheet = one vitals set + its intake/output rows, saved together. */
export function addHourlyEntry(input: HourlyEntryInput, now: Ms): Promise<HourlyEntryIds> {
  const vitals = input.vitals ? withoutUndefined(input.vitals) : undefined;
  const hasVitals = vitals !== undefined && Object.keys(vitals).length > 0;
  if (!hasVitals && input.fluids.length === 0) return Promise.reject(new EmptyEntryError());
  return db.transaction('rw', db.vitals, db.fluids, async () => {
    const { visitId, at, isDemo } = input;
    const ids: HourlyEntryIds = { fluidIds: [] };
    if (hasVitals)
      ids.vitalsId = (await insertRow('vitals', { ...vitals, visitId, at, isDemo }, now)).id;
    for (const f of input.fluids) {
      ids.fluidIds.push((await insertRow('fluids', { ...f, visitId, at, isDemo }, now)).id);
    }
    return ids;
  });
}

/** Undo for addHourlyEntry (soft delete, with audit). */
export function removeHourlyEntry(ids: HourlyEntryIds, now: Ms): Promise<void> {
  return db.transaction('rw', db.vitals, db.fluids, db.audit, async () => {
    if (ids.vitalsId) await updateRowTx('vitals', ids.vitalsId, { deletedAt: now }, now);
    for (const id of ids.fluidIds) await updateRowTx('fluids', id, { deletedAt: now }, now);
  });
}

export interface StartInfusionInput {
  visitId: string;
  label: string;
  drug?: InfusionFields['drug'];
  doseUnit?: InfusionFields['doseUnit'];
  rateMlH: number;
  at: Ms;
  isDemo?: boolean;
}

/** SPEC §10: 0.1–2000 mL/h. Stopping uses stoppedAt, never rate 0. */
function assertRate(rateMlH: number) {
  if (!(rateMlH >= 0.1 && rateMlH <= 2000))
    throw new InfusionTimeError('Rate must be 0.1–2000 mL/h (use Stop to stop)');
}

export function startInfusion(input: StartInfusionInput, now: Ms): Promise<Infusion> {
  try {
    assertRate(input.rateMlH);
  } catch (e) {
    return Promise.reject(e as Error);
  }
  const { rateMlH, at, ...rest } = input;
  return insertRow(
    'infusions',
    { ...rest, label: rest.label.trim(), rateLog: [{ at, rateMlH }] },
    now,
  );
}

/** Appends a rate change. Must be after the last change and before any stop. */
export function changeInfusionRate(id: string, rateMlH: number, at: Ms, now: Ms) {
  return db.transaction('rw', db.infusions, db.audit, async () => {
    assertRate(rateMlH);
    const inf = await db.infusions.get(id);
    if (!inf) throw new NotFoundError('infusions', id);
    if (inf.stoppedAt !== undefined) throw new InfusionTimeError('This infusion is stopped');
    const last = inf.rateLog.reduce((m, r) => Math.max(m, r.at), -Infinity);
    if (at <= last) throw new InfusionTimeError('Must be after the last rate change');
    return updateRowTx('infusions', id, { rateLog: [...inf.rateLog, { at, rateMlH }] }, now);
  });
}

export function stopInfusion(id: string, at: Ms, now: Ms) {
  return db.transaction('rw', db.infusions, db.audit, async () => {
    const inf = await db.infusions.get(id);
    if (!inf) throw new NotFoundError('infusions', id);
    const last = inf.rateLog.reduce((m, r) => Math.max(m, r.at), -Infinity);
    if (at <= last) throw new InfusionTimeError('Must be after the last rate change');
    return updateRowTx('infusions', id, { stoppedAt: at }, now);
  });
}

/** Edit history: replace the rate log and stop time (validated, sorted). */
export function editInfusion(
  id: string,
  patch: Pick<InfusionFields, 'label' | 'drug' | 'doseUnit' | 'rateLog' | 'stoppedAt'>,
  now: Ms,
) {
  return db.transaction('rw', db.infusions, db.audit, async () => {
    if (patch.rateLog.length === 0) throw new InfusionTimeError('Keep at least one rate');
    patch.rateLog.forEach((r) => assertRate(r.rateMlH));
    const rateLog = [...patch.rateLog].sort((a, b) => a.at - b.at);
    if (new Set(rateLog.map((r) => r.at)).size !== rateLog.length)
      throw new InfusionTimeError('Two rate changes at the same time');
    const last = rateLog[rateLog.length - 1]!.at;
    if (patch.stoppedAt !== undefined && patch.stoppedAt <= last)
      throw new InfusionTimeError('Stop must be after the last rate change');
    return updateRowTx('infusions', id, { ...patch, label: patch.label.trim(), rateLog }, now);
  });
}

// ---------- Clinical record (SPEC §5.3) ----------

/** A form value that can't be saved; the message is shown as is. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

function required(text: string, what: string): string {
  const t = text.trim();
  if (t === '') throw new ValidationError(`Enter the ${what}`);
  return t;
}

/** Wraps sync validation so callers always get a rejected promise, never a throw. */
function attempt<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return fn();
  } catch (e) {
    return Promise.reject(e as Error);
  }
}

/** Learns (or re-learns) a quick pick: one more use, now. Inside a quickPicks+audit transaction. */
async function learnPickTx(
  kind: QuickPickKind,
  text: string,
  payload: Partial<TreatmentFields> | undefined,
  now: Ms,
): Promise<void> {
  const found = await db.quickPicks.where('[kind+text]').equals([kind, text]).first();
  if (!found) {
    await insertRow('quickPicks', { kind, text, payload, uses: 1, lastUsedAt: now }, now);
    return;
  }
  const revived = found.deletedAt !== undefined;
  await updateRowTx(
    'quickPicks',
    found.id,
    { uses: revived ? 1 : found.uses + 1, lastUsedAt: now, deletedAt: undefined, payload },
    now,
  );
}

export interface TreatmentInput extends Omit<TreatmentFields, 'name'> {
  name: string;
  isDemo?: boolean;
  /** Quick-pick text and payload to learn (from `pickText` / `toPayload`); omit to learn nothing. */
  learn?: { text: string; payload: Partial<TreatmentFields> };
}

function checkTreatment(t: Partial<TreatmentFields>) {
  if (t.volumeMl !== undefined && !(t.volumeMl >= 0 && t.volumeMl <= 10000))
    throw new ValidationError('Volume must be 0–10,000 mL');
}

/** Logs a drug, fluid or procedure and learns it for autocomplete and "Frequent". */
export function addTreatment(input: TreatmentInput, now: Ms): Promise<Treatment> {
  return attempt(() => {
    const { learn, ...fields } = input;
    const name = required(fields.name, 'name');
    checkTreatment(fields);
    return db.transaction('rw', db.treatments, db.quickPicks, db.audit, async () => {
      const row = await insertRow('treatments', { ...fields, name }, now);
      if (learn) {
        const kind: QuickPickKind = fields.kind === 'procedure' ? 'procedure' : 'drug';
        await learnPickTx(kind, learn.text, learn.payload, now);
      }
      return row;
    });
  });
}

export function updateTreatment(
  id: string,
  patch: Partial<Omit<TreatmentFields, 'visitId'>>,
  now: Ms,
): Promise<Treatment> {
  return attempt(() => {
    if (patch.name !== undefined) patch = { ...patch, name: required(patch.name, 'name') };
    checkTreatment(patch);
    return updateRecord('treatments', id, patch, now);
  });
}

async function liveByVisit<T extends 'diagnoses' | 'planItems'>(name: T, visitId: string) {
  const rows = (await tbl(name).where('visitId').equals(visitId).toArray()) as RecordTables[T][];
  return rows
    .filter((r) => r.deletedAt === undefined)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function addDiagnosis(
  input: { visitId: string; text: string; status?: DiagnosisStatus; isDemo?: boolean },
  now: Ms,
): Promise<Diagnosis> {
  return attempt(() => {
    const text = required(input.text, 'diagnosis');
    return db.transaction('rw', db.diagnoses, db.quickPicks, db.audit, async () => {
      const list = await liveByVisit('diagnoses', input.visitId);
      const order = (list.at(-1)?.order ?? -1) + 1;
      const row = await insertRow(
        'diagnoses',
        {
          visitId: input.visitId,
          text,
          status: input.status ?? 'provisional',
          order,
          isDemo: input.isDemo,
        },
        now,
      );
      await learnPickTx('diagnosis', text, undefined, now);
      return row;
    });
  });
}

/** Moves a diagnosis or plan item one place up (-1) or down (+1); renumbers the list 0…n-1. */
export function moveItem(
  name: 'diagnoses' | 'planItems',
  id: string,
  dir: -1 | 1,
  now: Ms,
): Promise<void> {
  return db.transaction('rw', tbl(name), db.audit, async () => {
    const row = await tbl(name).get(id);
    if (!row) throw new NotFoundError(name, id);
    const list = await liveByVisit(name, row.visitId);
    const i = list.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    for (const [order, r] of list.entries()) {
      if (r.order !== order) await updateRowTx(name, r.id, { order }, now);
    }
  });
}

export function addPlanItem(
  input: { visitId: string; text: string; isDemo?: boolean },
  now: Ms,
): Promise<PlanItem> {
  return attempt(() => {
    const text = required(input.text, 'plan item');
    return db.transaction('rw', db.planItems, async () => {
      const list = await liveByVisit('planItems', input.visitId);
      const order = (list.at(-1)?.order ?? -1) + 1;
      return insertRow(
        'planItems',
        { visitId: input.visitId, text, status: 'pending', order, isDemo: input.isDemo },
        now,
      );
    });
  });
}

/** Done gets a time stamp (`at`, default now); pending or cancelled clears it. */
export function setPlanStatus(id: string, status: PlanStatus, now: Ms, at: Ms = now) {
  return updateRecord('planItems', id, { status, doneAt: status === 'done' ? at : undefined }, now);
}

export function addInvestigation(
  input: { visitId: string; name: string; at?: Ms; isDemo?: boolean },
  now: Ms,
): Promise<Investigation> {
  return attempt(() => {
    const name = required(input.name, 'investigation');
    return db.transaction('rw', db.investigations, db.quickPicks, db.audit, async () => {
      const row = await insertRow(
        'investigations',
        {
          visitId: input.visitId,
          name,
          status: 'ordered',
          statusAt: input.at ?? now,
          isDemo: input.isDemo,
        },
        now,
      );
      await learnPickTx('investigation', name, undefined, now);
      return row;
    });
  });
}

/** Moves an investigation to a status at a time; Resulted needs the result text. */
export function setInvestigationStatus(
  id: string,
  change: { status: InvestigationStatus; at: Ms; result?: string; critical?: boolean },
  now: Ms,
): Promise<Investigation> {
  return attempt(() => {
    const result = change.result?.trim() || undefined;
    if (change.status === 'resulted' && !result) throw new ValidationError('Enter the result');
    return updateRecord(
      'investigations',
      id,
      {
        status: change.status,
        statusAt: change.at,
        result: change.status === 'resulted' ? result : undefined,
        critical: change.status === 'resulted' && change.critical ? true : undefined,
      },
      now,
    );
  });
}

export function addNote(
  input: { visitId: string; at: Ms; kind: NoteKind; text: string; isDemo?: boolean },
  now: Ms,
): Promise<Note> {
  return attempt(() => {
    const text = required(input.text, 'note');
    return insertRow('notes', { ...input, text }, now);
  });
}

export function updateNote(
  id: string,
  patch: { at?: Ms; kind?: NoteKind; text?: string },
  now: Ms,
): Promise<Note> {
  return attempt(() => {
    const p = patch.text !== undefined ? { ...patch, text: required(patch.text, 'note') } : patch;
    return updateRecord('notes', id, p, now);
  });
}

// ---------- Labs (numeric results; Manav 20 Dec 2026) ----------

export interface LabInput {
  visitId: string;
  at: Ms;
  panel: LabFields['panel'];
  values: LabFields['values'];
  critical?: boolean;
  note?: string;
  /** Built by `labResultText` with the current ranges; becomes the investigation's result. */
  resultText: string;
  isDemo?: boolean;
}

function checkLab(input: Pick<LabInput, 'panel' | 'values' | 'resultText'>) {
  const values = cleanValues(input.panel, input.values);
  const keys = Object.keys(values) as (keyof typeof values)[];
  if (keys.length === 0) throw new ValidationError('Enter at least one value');
  for (const k of keys) {
    const msg = checkLabValue(k, values[k]!);
    if (msg) throw new ValidationError(msg);
  }
  return { values, resultText: required(input.resultText, 'result') };
}

/**
 * Saves a lab entry and results its investigation: the oldest ordered/awaiting investigation
 * with the panel's name, else a new resulted one (learned as a quick pick).
 */
export function addLabResult(input: LabInput, now: Ms): Promise<Lab> {
  return attempt(() => {
    const { values, resultText } = checkLab(input);
    return db.transaction('rw', [db.labs, db.investigations, db.quickPicks, db.audit], async () => {
      const open = (await db.investigations.where('visitId').equals(input.visitId).toArray())
        .filter(
          (i) =>
            i.deletedAt === undefined &&
            i.status !== 'resulted' &&
            panelForInvestigation(i.name) === input.panel,
        )
        .sort((a, b) => a.statusAt - b.statusAt || a.createdAt - b.createdAt)[0];
      const resulted = {
        status: 'resulted' as const,
        statusAt: input.at,
        result: resultText,
        critical: input.critical ? true : undefined,
      };
      let investigationId: string;
      let prevInvestigation: LabFields['prevInvestigation'];
      if (open) {
        prevInvestigation = withoutUndefined({
          status: open.status,
          statusAt: open.statusAt,
          result: open.result,
          critical: open.critical,
        });
        await updateRowTx('investigations', open.id, resulted, now);
        investigationId = open.id;
      } else {
        const row = await insertRow(
          'investigations',
          { visitId: input.visitId, name: input.panel, ...resulted, isDemo: input.isDemo },
          now,
        );
        await learnPickTx('investigation', input.panel, undefined, now);
        investigationId = row.id;
      }
      return insertRow(
        'labs',
        {
          visitId: input.visitId,
          at: input.at,
          panel: input.panel,
          values,
          critical: input.critical ? true : undefined,
          note: input.note?.trim() || undefined,
          investigationId,
          resultText,
          prevInvestigation,
          isDemo: input.isDemo,
        },
        now,
      );
    });
  });
}

/** Edits an entry; its investigation's result, time and critical flag follow. */
export function updateLabResult(
  id: string,
  patch: Pick<LabInput, 'at' | 'values' | 'critical' | 'note' | 'resultText'>,
  now: Ms,
): Promise<Lab> {
  return attempt(() =>
    db.transaction('rw', db.labs, db.investigations, db.audit, async () => {
      const lab = await db.labs.get(id);
      if (!lab) throw new NotFoundError('labs', id);
      const { values, resultText } = checkLab({ ...patch, panel: lab.panel });
      const critical = patch.critical ? true : undefined;
      await updateRowTx(
        'investigations',
        lab.investigationId,
        { status: 'resulted', statusAt: patch.at, result: resultText, critical },
        now,
      );
      return updateRowTx(
        'labs',
        id,
        { at: patch.at, values, critical, note: patch.note?.trim() || undefined, resultText },
        now,
      );
    }),
  );
}

/** To Trash; the investigation goes back to how it was (or to Trash if the entry made it). */
export function deleteLabResult(id: string, now: Ms): Promise<Lab> {
  return db.transaction('rw', db.labs, db.investigations, db.audit, async () => {
    const lab = await db.labs.get(id);
    if (!lab) throw new NotFoundError('labs', id);
    const prev = lab.prevInvestigation;
    if (prev) {
      await updateRowTx(
        'investigations',
        lab.investigationId,
        {
          status: prev.status,
          statusAt: prev.statusAt,
          result: prev.result,
          critical: prev.critical,
        },
        now,
      );
    } else {
      await updateRowTx('investigations', lab.investigationId, { deletedAt: now }, now);
    }
    return updateRowTx('labs', id, { deletedAt: now }, now);
  });
}

/** Undo of deleteLabResult. */
export function restoreLabResult(id: string, now: Ms): Promise<Lab> {
  return db.transaction('rw', db.labs, db.investigations, db.audit, async () => {
    const lab = await db.labs.get(id);
    if (!lab) throw new NotFoundError('labs', id);
    const inv = await db.investigations.get(lab.investigationId);
    // Only bring back an investigation that this entry's delete trashed (same time).
    if (inv?.deletedAt !== undefined && inv.deletedAt !== lab.deletedAt) {
      return updateRowTx('labs', id, { deletedAt: undefined }, now);
    }
    await updateRowTx(
      'investigations',
      lab.investigationId,
      {
        deletedAt: undefined,
        status: 'resulted',
        statusAt: lab.at,
        result: lab.resultText,
        critical: lab.critical,
      },
      now,
    );
    return updateRowTx('labs', id, { deletedAt: undefined }, now);
  });
}

// ---------- Close and reopen (SPEC §5.3) ----------

/**
 * Closes a visit. Every infusion still running is stopped at the disposition time (Manav,
 * 20 Dec 2026), so a later reopen doesn't count volume for the closed period. Returns the
 * stopped infusion ids so Undo can restart them.
 */
export function closeVisit(
  visitId: string,
  disposition: NonNullable<Visit['disposition']>,
  now: Ms,
): Promise<{ visit: Visit; stoppedInfusionIds: string[] }> {
  return db.transaction('rw', db.visits, db.infusions, db.audit, async () => {
    const visit = await db.visits.get(visitId);
    if (!visit) throw new NotFoundError('visits', visitId);
    if (disposition.at < visit.arrivalAt)
      throw new ValidationError('Disposition time can’t be before arrival');
    const d = withoutUndefined({
      ...disposition,
      to: disposition.to?.trim() || undefined,
      note: disposition.note?.trim() || undefined,
    });
    const stoppedInfusionIds: string[] = [];
    const infusions = await db.infusions.where('visitId').equals(visitId).toArray();
    for (const inf of infusions) {
      if (inf.deletedAt !== undefined || inf.stoppedAt !== undefined) continue;
      const last = inf.rateLog.reduce((m, r) => Math.max(m, r.at), -Infinity);
      // Started after the disposition time (logged late): stop just after its last rate.
      await updateRowTx('infusions', inf.id, { stoppedAt: Math.max(d.at, last + 1) }, now);
      stoppedInfusionIds.push(inf.id);
    }
    const updated = await updateRowTx('visits', visitId, { status: 'closed', disposition: d }, now);
    return { visit: updated, stoppedInfusionIds };
  });
}

/**
 * Back to active; the disposition is kept only in History. One active visit per patient.
 * `restartInfusionIds` (Undo of a close) clears the stop that closing set.
 */
export function reopenVisit(
  visitId: string,
  now: Ms,
  restartInfusionIds: readonly string[] = [],
): Promise<Visit> {
  return db.transaction('rw', db.visits, db.infusions, db.audit, async () => {
    const visit = await db.visits.get(visitId);
    if (!visit) throw new NotFoundError('visits', visitId);
    const others = await db.visits.where('patientId').equals(visit.patientId).toArray();
    const active = others.find(
      (v) => v.id !== visitId && v.status === 'active' && v.deletedAt === undefined,
    );
    if (active) throw new ActiveVisitExistsError(active.id);
    for (const id of restartInfusionIds) {
      const inf = await db.infusions.get(id);
      if (inf && inf.deletedAt === undefined && inf.stoppedAt !== undefined) {
        await updateRowTx('infusions', id, { stoppedAt: undefined }, now);
      }
    }
    return updateRowTx('visits', visitId, { status: 'active', disposition: undefined }, now);
  });
}

// ---------- Settings ----------

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

// ---------- Maintenance ----------

/**
 * Hard-deletes everything soft-deleted more than 30 days ago (SPEC §9), with the rows that
 * belong to it and their audit history. Run on app start.
 */
export function purgeTrash(now: Ms): Promise<number> {
  const cutoff = now - TRASH_DAYS * DAY;
  const tables = RECORD_TABLES.map((t) => tbl(t));
  return db.transaction('rw', [...tables, db.audit], async () => {
    const doomed = new Map<RecordTableName, Set<string>>();
    const mark = (t: RecordTableName, id: string) => {
      const set = doomed.get(t) ?? new Set<string>();
      set.add(id);
      doomed.set(t, set);
    };
    for (const t of RECORD_TABLES) {
      const rows: BaseRecord[] = await tbl(t).toArray();
      for (const r of rows) if (r.deletedAt !== undefined && r.deletedAt <= cutoff) mark(t, r.id);
    }
    // Patients take their visits and weights with them; visits take their records.
    for (const pid of doomed.get('patients') ?? []) {
      for (const v of await db.visits.where('patientId').equals(pid).toArray())
        mark('visits', v.id);
      for (const a of await db.anthro.where('patientId').equals(pid).toArray())
        mark('anthro', a.id);
    }
    for (const vid of doomed.get('visits') ?? []) {
      for (const t of VISIT_CHILD_TABLES) {
        for (const id of await tbl(t).where('visitId').equals(vid).primaryKeys()) mark(t, id);
      }
      // Weights and heights belong to the patient, so they stay while the patient exists.
    }
    let count = 0;
    for (const [t, ids] of doomed) {
      const list = [...ids];
      await tbl(t).bulkDelete(list);
      for (const id of list) {
        await db.audit.where('[table+recordId]').equals([t, id]).delete();
      }
      count += list.length;
    }
    return count;
  });
}
