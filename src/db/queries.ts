// One-off reads (for event handlers). Live reads for components are in hooks.ts.
import { db } from './schema';
import { normalizeMrNo } from '../lib/mrNo';
import type { Anthro, Patient, Visit } from './types';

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
