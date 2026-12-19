// Monitor grid rows — SPEC §6.3. One row per clock-hour bucket that has any entry. Pure.
import type { VitalsFields } from '../../db/types';
import { hourWindow, ioTotals, uoMlKgH, type IoData } from '../calc/fluids';
import { startOfHour } from '../time';

export interface GridRow<V extends VitalsFields = VitalsFields> {
  /** Bucket start (HH:00, local). */
  bucket: number;
  /** Vitals sets in the bucket, newest first. */
  sets: V[];
  inMl: number | null;
  outMl: number | null;
  /** Approximate: infusions integrate forward over the hour, urine is logged at its end. */
  netMl: number | null;
  urineMl: number | null;
  /** Urine mL/kg/h over this hour; null without urine or weight. */
  uo: number | null;
}

/** Newest bucket first. Buckets come from vitals, fluids and Rx fluids that count as intake. */
export function buildGrid<V extends VitalsFields>(
  vitals: readonly V[],
  data: IoData,
  weightKg: number | null,
): GridRow<V>[] {
  const buckets = new Set<number>();
  for (const v of vitals) buckets.add(startOfHour(v.at));
  for (const f of data.fluids) buckets.add(startOfHour(f.at));
  for (const t of data.treatments)
    if (t.countsAsIntake && (t.volumeMl ?? 0) > 0) buckets.add(startOfHour(t.at));
  return [...buckets]
    .sort((a, b) => b - a)
    .map((bucket) => {
      const w = hourWindow(bucket);
      const io = ioTotals(data, w);
      const sets = vitals.filter((v) => v.at >= w.from && v.at < w.to).sort((a, b) => b.at - a.at);
      return {
        bucket,
        sets,
        inMl: io.inMl,
        outMl: io.outMl,
        netMl: io.netMl,
        urineMl: io.urineMl,
        uo: uoMlKgH(io.urineMl, weightKg, 1),
      };
    });
}

export interface SeriesPoint {
  at: number;
  value: number;
}

/** Points from vitals inside [from, to], oldest first. */
export function vitalsSeries<V extends VitalsFields>(
  vitals: readonly V[],
  pick: (v: V) => number | null | undefined,
  from: number,
  to: number,
): SeriesPoint[] {
  return vitals
    .filter((v) => v.at >= from && v.at <= to)
    .flatMap((v) => {
      const value = pick(v);
      return typeof value === 'number' && Number.isFinite(value) ? [{ at: v.at, value }] : [];
    })
    .sort((a, b) => a.at - b.at);
}

/** Hourly UO (mL/kg/h, or mL without a weight) for hours with urine logged, oldest first. */
export function uoSeries(
  grid: readonly GridRow[],
  weightKg: number | null,
  from: number,
  to: number,
): SeriesPoint[] {
  return grid
    .filter((r) => r.urineMl !== null && r.bucket >= startOfHour(from) && r.bucket <= to)
    .map((r) => ({ at: r.bucket, value: weightKg ? (r.uo ?? 0) : (r.urineMl ?? 0) }))
    .sort((a, b) => a.at - b.at);
}
