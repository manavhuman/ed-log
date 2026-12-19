// Display strings for monitoring values. No Intl (these feed the case sheet later).
import type { VitalsFields } from '../../db/types';
import { formatFixed } from '../calc/units';
import { cToF, formatGcs, map, mgdlToMmol } from '../calc/vitals';
import type { News2Result } from '../calc/news2';
import { formatHHMM } from '../time';

export type TempUnit = 'F' | 'C';
export type GlucoseUnit = 'mg/dL' | 'mmol/L';

/** Stored °C → the number shown/entered in the chosen unit. */
export function tempIn(c: number, unit: TempUnit): number {
  return unit === 'F' ? cToF(c) : c;
}

/** `101.8 °F` / `38.8 °C` (or just the number). */
export function formatTemp(c: number, unit: TempUnit, withUnit = true): string {
  const s = formatFixed(tempIn(c, unit), 1);
  return withUnit ? `${s} °${unit}` : s;
}

/** `RA` · `NRBM 15 L/min` · `HFNC 40 L/min, FiO2 0.5` */
export function formatO2(o2: VitalsFields['o2']): string | null {
  if (!o2) return null;
  const extra: string[] = [];
  if (o2.flowLpm !== undefined) extra.push(`${o2.flowLpm} L/min`);
  if (o2.fio2 !== undefined) extra.push(`FiO2 ${o2.fio2}`);
  return extra.length ? `${o2.device} ${extra.join(', ')}` : o2.device;
}

/** `224`, `HI`, `12.4` (mmol/L) */
export function formatCbg(cbg: VitalsFields['cbg'], unit: GlucoseUnit): string | null {
  if (cbg === undefined) return null;
  if (cbg === 'HI' || cbg === 'LO') return cbg;
  return unit === 'mmol/L' ? formatFixed(mgdlToMmol(cbg), 1) : formatFixed(cbg, 0);
}

/** `102/62 (75)` · `102/–` · null */
export function formatBp(sbp?: number, dbp?: number, withMap = true): string | null {
  if (sbp === undefined && dbp === undefined) return null;
  const m = map(sbp, dbp);
  const bp = `${sbp ?? '–'}/${dbp ?? '–'}`;
  return withMap && m !== null ? `${bp} (${formatFixed(m, 0)})` : bp;
}

/** Consciousness for the grid: `A`, `GCS 13 (E3V4M6)`, `V · GCS 9 (…)`. */
export function formatConsciousness(v: Pick<VitalsFields, 'acvpu' | 'gcs'>): string | null {
  const g = formatGcs(v.gcs);
  const parts = [v.acvpu, g ? `GCS ${g}` : undefined].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export interface VitalsDisplayOptions {
  tempUnit: TempUnit;
  glucoseUnit: GlucoseUnit;
}

/** Compact one-line vitals: `HR 104 · BP 102/62 (75) · RR 24 · SpO2 96 HFNC · T 100.2 · CBG 224` */
export function vitalsLine(v: VitalsFields, o: VitalsDisplayOptions): string {
  const parts: string[] = [];
  if (v.hr !== undefined) parts.push(`HR ${v.hr}`);
  const bp = formatBp(v.sbp, v.dbp);
  if (bp) parts.push(`BP ${bp}`);
  if (v.rr !== undefined) parts.push(`RR ${v.rr}`);
  if (v.spo2 !== undefined) parts.push(`SpO2 ${v.spo2}${v.o2 ? ` ${v.o2.device}` : ''}`);
  else if (v.o2) parts.push(v.o2.device);
  if (v.tempC !== undefined) parts.push(`T ${formatTemp(v.tempC, o.tempUnit, false)}`);
  const c = formatConsciousness(v);
  if (c && c !== 'A') parts.push(c);
  const cbg = formatCbg(v.cbg, o.glucoseUnit);
  if (cbg) parts.push(`CBG ${cbg}`);
  if (v.pain !== undefined) parts.push(`Pain ${v.pain}`);
  return parts.join(' · ');
}

/** `NEWS2 6` · `NEWS2 6 (from GCS)` · `NEWS2 –` · `NEWS2 n/a` */
export function news2Label(r: News2Result): string {
  switch (r.kind) {
    case 'score':
      return `NEWS2 ${r.total}${r.fromGcs ? ' (from GCS)' : ''}`;
    case 'incomplete':
      return 'NEWS2 –';
    case 'na':
      return 'NEWS2 n/a';
  }
}

/** Board/header form with the time when it isn't the latest set: `NEWS2 6 @12:00`. */
export function news2BadgeLabel(r: News2Result, at: number, isLatest: boolean): string {
  return isLatest || r.kind !== 'score' ? news2Label(r) : `${news2Label(r)} @${formatHHMM(at)}`;
}

/** CBG < 70 or > 250 mg/dL is flagged amber. HI/LO always flagged. */
export function cbgFlag(cbg: VitalsFields['cbg']): boolean {
  if (cbg === undefined) return false;
  if (cbg === 'HI' || cbg === 'LO') return true;
  return cbg < 70 || cbg > 250;
}
