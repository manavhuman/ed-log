// Intake, output, balance and urine output — SPEC §7.2. Pure; pass `capAt` (now, or the
// disposition time for closed visits) so every calculation stops there.
import type { FluidFields, InfusionFields, TreatmentFields } from '../../db/types';
import { HOUR } from '../time';
import { infusionVolumeMl } from './infusion';

/** `[)` hour buckets and fluid days · `(]` rolling windows · `[]` since arrival. */
export type Bounds = '[)' | '(]' | '[]';
export interface TimeWindow {
  from: number;
  to: number;
  bounds: Bounds;
}

export function inWindow(at: number, w: TimeWindow): boolean {
  switch (w.bounds) {
    case '[)':
      return at >= w.from && at < w.to;
    case '(]':
      return at > w.from && at <= w.to;
    case '[]':
      return at >= w.from && at <= w.to;
  }
}

export function hourWindow(bucketStart: number): TimeWindow {
  return { from: bucketStart, to: bucketStart + HOUR, bounds: '[)' };
}

/** Last N hours `(now − N h, now]`, never starting before arrival. */
export function rollingWindow(now: number, hours: number, arrivalAt: number): TimeWindow {
  const from = now - hours * HOUR;
  return from < arrivalAt
    ? { from: arrivalAt, to: now, bounds: '[]' }
    : { from, to: now, bounds: '(]' };
}

export function sinceArrivalWindow(arrivalAt: number, now: number): TimeWindow {
  return { from: arrivalAt, to: now, bounds: '[]' };
}

/** "08:00" → minutes after midnight (bad input → 8:00). */
export function parseHHMM(s: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return 8 * 60;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

/** The fluid day `[D at start, D+1 at start)` containing `at` (local time). */
export function fluidDayWindow(at: number, startHHMM: string): TimeWindow {
  const startMin = parseHHMM(startHHMM);
  const d = new Date(at);
  d.setHours(0, startMin, 0, 0);
  let from = d.getTime();
  if (from > at) {
    d.setDate(d.getDate() - 1);
    from = d.getTime();
  }
  const next = new Date(from);
  next.setDate(next.getDate() + 1);
  return { from, to: next.getTime(), bounds: '[)' };
}

/** Output on a fluid day: an entry exactly at the boundary belongs to the day that ends. */
export function fluidDayOutputWindow(day: TimeWindow): TimeWindow {
  return { from: day.from, to: day.to, bounds: '(]' };
}

export interface IoData {
  fluids: readonly Pick<FluidFields, 'at' | 'dir' | 'kind' | 'volumeMl'>[];
  treatments: readonly Pick<TreatmentFields, 'at' | 'volumeMl' | 'countsAsIntake'>[];
  infusions: readonly Pick<InfusionFields, 'rateLog' | 'stoppedAt'>[];
  /** now, or the disposition time. */
  capAt: number;
}

export interface IoTotals {
  /** null = nothing logged (different from 0 mL). */
  inMl: number | null;
  outMl: number | null;
  netMl: number | null;
  infusionMl: number;
  urineMl: number | null;
}

/** Ends the window at capAt (inclusive), keeping whether its start is open or closed. */
function clip(w: TimeWindow, capAt: number): TimeWindow {
  if (w.to <= capAt) return w;
  return { from: w.from, to: capAt, bounds: w.bounds === '(]' ? '(]' : '[]' };
}

/** Totals over a window. `outWindow` lets fluid days count boundary output in the ending day. */
export function ioTotals(data: IoData, window: TimeWindow, outWindow = window): IoTotals {
  const w = clip(window, data.capAt);
  const ow = clip(outWindow, data.capAt);
  let manualIn: number | null = null;
  let out: number | null = null;
  let urine: number | null = null;
  for (const f of data.fluids) {
    if (f.dir === 'in' && inWindow(f.at, w)) manualIn = (manualIn ?? 0) + f.volumeMl;
    if (f.dir === 'out' && inWindow(f.at, ow)) {
      out = (out ?? 0) + f.volumeMl;
      if (f.kind === 'Urine') urine = (urine ?? 0) + f.volumeMl;
    }
  }
  for (const t of data.treatments) {
    if (t.countsAsIntake && t.volumeMl !== undefined && t.volumeMl > 0 && inWindow(t.at, w)) {
      manualIn = (manualIn ?? 0) + t.volumeMl;
    }
  }
  let infusionMl = 0;
  let infusing = false;
  for (const inf of data.infusions) {
    const v = infusionVolumeMl(inf, w.from, Math.min(w.to, data.capAt), data.capAt);
    if (v > 0) infusing = true;
    infusionMl += v;
  }
  const inMl = manualIn === null && !infusing ? null : (manualIn ?? 0) + infusionMl;
  const netMl = inMl === null && out === null ? null : (inMl ?? 0) - (out ?? 0);
  return { inMl, outMl: out, netMl, infusionMl, urineMl: urine };
}

/** Urine mL/kg/h; null without urine logged or without a weight. */
export function uoMlKgH(urineMl: number | null, weightKg: number | null, hours: number) {
  if (urineMl === null || !weightKg || !(weightKg > 0) || !(hours > 0)) return null;
  return urineMl / weightKg / hours;
}

export function windowHours(w: TimeWindow, capAt: number): number {
  return (Math.min(w.to, capAt) - w.from) / HOUR;
}

/** `low` = under 0.5 mL/kg/h · `none` = no urine logged in the window. */
export type UrineFlag = 'low' | 'none';

/**
 * 6-hour urine flag (SPEC §7.2): only after ≥ 6 h in ED. No urine logged over (now − 6 h, now]
 * → `none` (Manav, 20 Dec 2026; needs no weight). Otherwise urine ÷ weight ÷ 6 < 0.5 → `low`.
 * Null = no flag (under 6 h, enough urine, or no weight to judge the rate).
 */
export function sixHourUrineFlag(
  data: IoData,
  arrivalAt: number,
  weightKg: number | null,
): UrineFlag | null {
  const now = data.capAt;
  if (now - arrivalAt < 6 * HOUR) return null;
  const { urineMl } = ioTotals(data, { from: now - 6 * HOUR, to: now, bounds: '(]' });
  if (urineMl === null) return 'none';
  if (urineMl === 0) return 'low'; // logged anuria flags with or without a weight
  const rate = uoMlKgH(urineMl, weightKg, 6);
  return rate !== null && rate < 0.5 ? 'low' : null;
}

export function urineFlagText(flag: UrineFlag): string {
  switch (flag) {
    case 'low':
      return 'UO < 0.5 mL/kg/h over last 6 h';
    case 'none':
      return 'No urine logged in last 6 h';
  }
}

/** `+1241` / `-350` / `0` */
export function formatNet(ml: number): string {
  const r = Math.round(ml);
  return r > 0 ? `+${r}` : String(r);
}
