// One-off reads (for event handlers). Live reads for components are in hooks.ts.
import { db } from './schema';
import { normalizeMrNo } from '../lib/mrNo';
import type { VISIT_CHILD_TABLES } from './types';
import {
  type Anthro,
  type Diagnosis,
  type Fluid,
  type Infusion,
  type Investigation,
  type Lab,
  type Note,
  type Patient,
  type PlanItem,
  type Treatment,
  type Visit,
  type Vitals,
} from './types';
import type { CaseSheetData } from '../lib/casesheet/types';

const live = <T extends { deletedAt?: number }>(rows: T[]): T[] =>
  rows.filter((r) => r.deletedAt === undefined);

/** Includes soft-deleted patients: they still own their MR No. */
export function getPatientByMrNo(raw: string): Promise<Patient | undefined> {
  return db.patients.where('mrNo').equals(normalizeMrNo(raw)).first();
}

export async function getPatientVisits(patientId: string): Promise<Visit[]> {
  const rows = await db.visits.where('patientId').equals(patientId).toArray();
  return live(rows).sort((a, b) => b.arrivalAt - a.arrivalAt);
}

export async function getPatientAnthro(patientId: string): Promise<Anthro[]> {
  const rows = await db.anthro.where('patientId').equals(patientId).toArray();
  return live(rows).sort((a, b) => b.at - a.at);
}

/** Everything a case sheet needs for one visit (live rows), or null if it isn't there. */
export async function getCaseSheetData(visitId: string): Promise<CaseSheetData | null> {
  const visit = await db.visits.get(visitId);
  if (!visit || visit.deletedAt !== undefined) return null;
  const patient = await db.patients.get(visit.patientId);
  if (!patient) return null;
  const by = (t: (typeof VISIT_CHILD_TABLES)[number]) =>
    db.table(t).where('visitId').equals(visitId).toArray();
  const [
    anthro,
    vitals,
    fluids,
    infusions,
    treatments,
    diagnoses,
    planItems,
    investigations,
    notes,
    labs,
  ] = await Promise.all([
    db.anthro.where('patientId').equals(patient.id).toArray(),
    by('vitals'),
    by('fluids'),
    by('infusions'),
    by('treatments'),
    by('diagnoses'),
    by('planItems'),
    by('investigations'),
    by('notes'),
    by('labs'),
  ]);
  return {
    patient,
    visit,
    anthro: live(anthro),
    vitals: live(vitals as Vitals[]),
    fluids: live(fluids as Fluid[]),
    infusions: live(infusions as Infusion[]),
    treatments: live(treatments as Treatment[]),
    diagnoses: live(diagnoses as Diagnosis[]),
    planItems: live(planItems as PlanItem[]),
    investigations: live(investigations as Investigation[]),
    notes: live(notes as Note[]),
    labs: live(labs as Lab[]),
  };
}

/** Case sheet data for every active visit (the handover), unordered. */
export async function getActiveSheetData(): Promise<CaseSheetData[]> {
  const active = await db.visits.where('status').equals('active').toArray();
  const rows = await Promise.all(live(active).map((v) => getCaseSheetData(v.id)));
  return rows.filter((r): r is CaseSheetData => r !== null);
}
