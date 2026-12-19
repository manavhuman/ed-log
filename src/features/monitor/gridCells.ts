// Cell texts + tints for one vitals set (shared by the phone list and the laptop table).
import type { Vitals } from '../../db/types';
import { news2, news2PartScores, type News2Context, type News2Result } from '../../lib/calc/news2';
import {
  cbgFlag,
  formatBp,
  formatCbg,
  formatConsciousness,
  formatO2,
  formatTemp,
  type GlucoseUnit,
  type TempUnit,
} from '../../lib/monitor/format';

export type Tone = 't1' | 't2' | 't3' | 'amber' | undefined;
export interface Cell {
  key: 'hr' | 'bp' | 'rr' | 'spo2' | 'temp' | 'cons' | 'cbg' | 'pain';
  label: string;
  text: string;
  tone: Tone;
}

const toneOf = (score: number | undefined): Tone =>
  score === 3 ? 't3' : score === 2 ? 't2' : score === 1 ? 't1' : undefined;

export function vitalsCells(
  v: Vitals,
  ctx: News2Context,
  units: { tempUnit: TempUnit; glucoseUnit: GlucoseUnit },
  /** Phone list: O2 device only, and a plain "A" left out (SPEC §6.3 example). */
  compact = false,
): { cells: Cell[]; score: News2Result } {
  const p = news2PartScores(v, ctx.scale);
  const cells: Cell[] = [];
  if (v.hr !== undefined)
    cells.push({ key: 'hr', label: 'HR', text: String(v.hr), tone: toneOf(p.hr) });
  const bp = formatBp(v.sbp, v.dbp);
  if (bp) cells.push({ key: 'bp', label: 'BP', text: bp, tone: toneOf(p.sbp) });
  if (v.rr !== undefined)
    cells.push({ key: 'rr', label: 'RR', text: String(v.rr), tone: toneOf(p.rr) });
  if (v.spo2 !== undefined || v.o2) {
    const o2 = compact ? v.o2?.device : formatO2(v.o2);
    const text = [v.spo2, o2].filter((x) => x !== undefined && x !== null).join(' ');
    cells.push({
      key: 'spo2',
      label: 'SpO2',
      text,
      tone: toneOf(Math.max(p.spo2 ?? 0, p.o2 ?? 0) || undefined),
    });
  }
  if (v.tempC !== undefined)
    cells.push({
      key: 'temp',
      label: 'T',
      text: formatTemp(v.tempC, units.tempUnit, false),
      tone: toneOf(p.temp),
    });
  const cons = formatConsciousness(v);
  if (cons && !(compact && cons === 'A'))
    cells.push({ key: 'cons', label: '', text: cons, tone: toneOf(p.consciousness) });
  const cbg = formatCbg(v.cbg, units.glucoseUnit);
  if (cbg)
    cells.push({ key: 'cbg', label: 'CBG', text: cbg, tone: cbgFlag(v.cbg) ? 'amber' : undefined });
  if (v.pain !== undefined)
    cells.push({ key: 'pain', label: 'Pain', text: String(v.pain), tone: undefined });
  return { cells, score: news2(v, ctx) };
}
