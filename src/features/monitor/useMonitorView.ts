import type { Patient, Visit, Vitals } from '../../db/types';
import { useMonitorData, usePatientAnthro, type MonitorData } from '../../db/hooks';
import { useNow } from '../../app/useNow';
import { latestAnthro } from '../../lib/calc/anthropometry';
import type { IoData } from '../../lib/calc/fluids';
import { buildGrid, type GridRow } from '../../lib/monitor/grid';

export interface MonitorView {
  data: MonitorData;
  io: IoData;
  rows: GridRow<Vitals>[];
  weightKg: number | null;
  /** now, or the disposition time for closed visits — every calculation stops here. */
  capAt: number;
}

/** Loads a visit's monitoring data and derives the shared numbers. undefined while loading. */
export function useMonitorView(patient: Patient, visit: Visit): MonitorView | undefined {
  const data = useMonitorData(visit.id);
  const anthro = usePatientAnthro(patient.id);
  const now = useNow();
  if (!data || !anthro) return undefined;
  const capAt =
    visit.status === 'closed' && visit.disposition ? Math.min(visit.disposition.at, now) : now;
  const weightKg = latestAnthro(anthro, 'weight')?.value ?? null;
  const io: IoData = {
    fluids: data.fluids,
    treatments: data.treatments,
    infusions: data.infusions,
    capAt,
  };
  return { data, io, rows: buildGrid(data.vitals, io, weightKg), weightKg, capAt };
}
