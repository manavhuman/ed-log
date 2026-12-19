// Live reads for components (useLiveQuery). Soft-deleted rows are left out unless stated.
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './schema';
import { getPatientAnthro, getPatientVisits } from './queries';
import { normalizeMrNo } from '../lib/mrNo';
import type { Anthro, Patient, Setting, Visit } from './types';

export interface BoardData {
  visits: Visit[];
  patients: Map<string, Patient>;
}

export function useBoardData(): BoardData | undefined {
  return useLiveQuery(async () => {
    const [visits, patients] = await Promise.all([db.visits.toArray(), db.patients.toArray()]);
    return {
      visits: visits.filter((v) => v.deletedAt === undefined),
      patients: new Map(patients.filter((p) => p.deletedAt === undefined).map((p) => [p.id, p])),
    };
  });
}

/** `null` = not found (or deleted); `undefined` = still loading. */
export function useVisit(visitId: string | undefined): Visit | null | undefined {
  return useLiveQuery(async () => {
    if (!visitId) return null;
    const v = await db.visits.get(visitId);
    return v && v.deletedAt === undefined ? v : null;
  }, [visitId]);
}

export function usePatient(patientId: string | undefined): Patient | null | undefined {
  return useLiveQuery(async () => {
    if (!patientId) return null;
    const p = await db.patients.get(patientId);
    return p && p.deletedAt === undefined ? p : null;
  }, [patientId]);
}

export function usePatientVisits(patientId: string | undefined): Visit[] | undefined {
  return useLiveQuery(
    () => (patientId ? getPatientVisits(patientId) : Promise.resolve([])),
    [patientId],
  );
}

/** Newest first. */
export function usePatientAnthro(patientId: string | undefined): Anthro[] | undefined {
  return useLiveQuery(
    () => (patientId ? getPatientAnthro(patientId) : Promise.resolve([])),
    [patientId],
  );
}

/** Patients whose MR No. starts with what was typed — soft-deleted ones included (flagged). */
export function useMrNoMatches(typed: string, limit = 6): Patient[] | undefined {
  const prefix = normalizeMrNo(typed);
  return useLiveQuery(async (): Promise<Patient[]> => {
    if (prefix === '') return [];
    return db.patients.where('mrNo').startsWith(prefix).limit(limit).toArray();
  }, [prefix, limit]);
}

export function useSettingRows(): Setting[] | undefined {
  return useLiveQuery(() => db.settings.toArray());
}
