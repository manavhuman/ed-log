// Live reads for components (useLiveQuery). Soft-deleted rows are left out unless stated.
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './schema';
import { getPatientAnthro, getPatientVisits } from './queries';
import { normalizeMrNo } from '../lib/mrNo';
import type { Anthro, Fluid, Infusion, Patient, Setting, Treatment, Visit, Vitals } from './types';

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

// ---------- Monitoring ----------

export interface MonitorData {
  vitals: Vitals[];
  fluids: Fluid[];
  infusions: Infusion[];
  treatments: Treatment[];
}

const live = <T extends { deletedAt?: number }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === undefined);
const byAt = <T extends { at: number }>(rows: T[]) => rows.sort((a, b) => a.at - b.at);

/** Everything the Monitor tab and snapshot need for one visit (oldest first). */
export function useMonitorData(visitId: string | undefined): MonitorData | undefined {
  return useLiveQuery(async (): Promise<MonitorData> => {
    if (!visitId) return { vitals: [], fluids: [], infusions: [], treatments: [] };
    const [vitals, fluids, infusions, treatments] = await Promise.all([
      db.vitals.where('visitId').equals(visitId).toArray(),
      db.fluids.where('visitId').equals(visitId).toArray(),
      db.infusions.where('visitId').equals(visitId).toArray(),
      db.treatments.where('visitId').equals(visitId).toArray(),
    ]);
    return {
      vitals: byAt(live(vitals)),
      fluids: byAt(live(fluids)),
      infusions: live(infusions),
      treatments: byAt(live(treatments)),
    };
  }, [visitId]);
}

export interface BoardMonitor {
  vitalsByVisit: Map<string, Vitals[]>;
  infusionsByVisit: Map<string, Infusion[]>;
  weightByPatient: Map<string, number>;
}

/** Vitals, infusions and latest weights for the given (active) visits — board badges. */
export function useBoardMonitor(
  visitIds: readonly string[],
  patientIds: readonly string[],
): BoardMonitor | undefined {
  const key = visitIds.join(',') + '|' + patientIds.join(',');
  return useLiveQuery(async (): Promise<BoardMonitor> => {
    const [vitals, infusions, anthro] = await Promise.all([
      db.vitals
        .where('visitId')
        .anyOf([...visitIds])
        .toArray(),
      db.infusions
        .where('visitId')
        .anyOf([...visitIds])
        .toArray(),
      db.anthro
        .where('patientId')
        .anyOf([...patientIds])
        .toArray(),
    ]);
    const group = <T extends { visitId: string }>(rows: T[]) => {
      const m = new Map<string, T[]>();
      for (const r of rows) m.set(r.visitId, [...(m.get(r.visitId) ?? []), r]);
      return m;
    };
    const weightByPatient = new Map<string, number>();
    const latest = new Map<string, Anthro>();
    for (const a of live(anthro)) {
      if (a.kind !== 'weight') continue;
      const cur = latest.get(a.patientId);
      if (!cur || a.at > cur.at || (a.at === cur.at && a.createdAt > cur.createdAt))
        latest.set(a.patientId, a);
    }
    for (const [pid, a] of latest) weightByPatient.set(pid, a.value);
    return {
      vitalsByVisit: group(byAt(live(vitals))),
      infusionsByVisit: group(live(infusions)),
      weightByPatient,
    };
  }, [key]);
}
