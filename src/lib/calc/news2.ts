// NEWS2 (RCP 2017) — SPEC §7.1. A score only when every parameter is present.
import type { O2Device, VitalsFields } from '../../db/types';
import { roundHalfUp } from './units';
import { gcsTotal } from './vitals';

export type News2Param = 'rr' | 'spo2' | 'o2' | 'sbp' | 'hr' | 'consciousness' | 'temp';
export const NEWS2_PARAMS: readonly News2Param[] = [
  'rr',
  'spo2',
  'o2',
  'sbp',
  'hr',
  'consciousness',
  'temp',
];
export const NEWS2_PARAM_LABEL: Record<News2Param, string> = {
  rr: 'RR',
  spo2: 'SpO2',
  o2: 'air/O2',
  sbp: 'SBP',
  hr: 'HR',
  consciousness: 'ACVPU/GCS',
  temp: 'Temp',
};

export type News2Band = 'low' | 'low–medium' | 'medium' | 'high';

export type News2Result =
  | {
      kind: 'score';
      total: number;
      band: News2Band;
      parts: Record<News2Param, number>;
      /** Consciousness came from GCS because ACVPU was blank (show "(from GCS)"). */
      fromGcs: boolean;
    }
  | { kind: 'incomplete'; missing: News2Param[] }
  | { kind: 'na'; reason: string };

export interface News2Context {
  scale: 1 | 2;
  /** Age in years, if known. */
  ageYears?: number | null;
  pregnant?: boolean;
}

export type News2Input = Pick<
  VitalsFields,
  'rr' | 'spo2' | 'o2' | 'sbp' | 'hr' | 'acvpu' | 'gcs' | 'tempC'
>;

export function scoreRr(rr: number): number {
  if (rr <= 8) return 3;
  if (rr <= 11) return 1;
  if (rr <= 20) return 0;
  if (rr <= 24) return 2;
  return 3;
}

export function scoreSpo2Scale1(spo2: number): number {
  if (spo2 <= 91) return 3;
  if (spo2 <= 93) return 2;
  if (spo2 <= 95) return 1;
  return 0;
}

/** Scale 2 (target 88–92%): above 92 scores only when on oxygen. */
export function scoreSpo2Scale2(spo2: number, onOxygen: boolean): number {
  if (spo2 <= 83) return 3;
  if (spo2 <= 85) return 2;
  if (spo2 <= 87) return 1;
  if (spo2 <= 92 || !onOxygen) return 0;
  if (spo2 <= 94) return 1;
  if (spo2 <= 96) return 2;
  return 3;
}

export const isOnOxygen = (device: O2Device): boolean => device !== 'RA';

export function scoreSbp(sbp: number): number {
  if (sbp <= 90) return 3;
  if (sbp <= 100) return 2;
  if (sbp <= 110) return 1;
  if (sbp <= 219) return 0;
  return 3;
}

export function scoreHr(hr: number): number {
  if (hr <= 40) return 3;
  if (hr <= 50) return 1;
  if (hr <= 90) return 0;
  if (hr <= 110) return 1;
  if (hr <= 130) return 2;
  return 3;
}

/** Temperature is rounded to 1 decimal °C before banding. */
export function scoreTemp(tempC: number): number {
  const t = roundHalfUp(tempC, 1);
  if (t <= 35.0) return 3;
  if (t <= 36.0) return 1;
  if (t <= 38.0) return 0;
  if (t <= 39.0) return 1;
  return 2;
}

/** ACVPU A → 0, C/V/P/U → 3; when blank, GCS 15 → 0, ≤ 14 → 3. VT GCS can't be used. */
export function scoreConsciousness(
  v: Pick<VitalsFields, 'acvpu' | 'gcs'>,
): { score: number; fromGcs: boolean } | null {
  if (v.acvpu) return { score: v.acvpu === 'A' ? 0 : 3, fromGcs: false };
  const g = gcsTotal(v.gcs);
  if (!g || g.intubated) return null;
  return { score: g.total >= 15 ? 0 : 3, fromGcs: true };
}

export function news2Band(total: number, anyThree: boolean): News2Band {
  if (total >= 7) return 'high';
  if (total >= 5) return 'medium';
  return anyThree ? 'low–medium' : 'low';
}

export function news2(v: News2Input, ctx: News2Context): News2Result {
  if (ctx.ageYears !== undefined && ctx.ageYears !== null && ctx.ageYears < 16)
    return { kind: 'na', reason: 'age under 16' };
  if (ctx.pregnant) return { kind: 'na', reason: 'pregnant' };
  if (v.o2?.device === 'IMV') return { kind: 'na', reason: 'on invasive ventilation' };

  const cons = scoreConsciousness(v);
  const missing: News2Param[] = [];
  if (v.rr === undefined) missing.push('rr');
  if (v.spo2 === undefined) missing.push('spo2');
  if (!v.o2) missing.push('o2');
  if (v.sbp === undefined) missing.push('sbp');
  if (v.hr === undefined) missing.push('hr');
  if (!cons) missing.push('consciousness');
  if (v.tempC === undefined) missing.push('temp');
  if (
    missing.length > 0 ||
    v.rr === undefined ||
    v.spo2 === undefined ||
    !v.o2 ||
    v.sbp === undefined ||
    v.hr === undefined ||
    !cons ||
    v.tempC === undefined
  ) {
    return { kind: 'incomplete', missing };
  }
  const onO2 = isOnOxygen(v.o2.device);
  const parts: Record<News2Param, number> = {
    rr: scoreRr(v.rr),
    spo2: ctx.scale === 2 ? scoreSpo2Scale2(v.spo2, onO2) : scoreSpo2Scale1(v.spo2),
    o2: onO2 ? 2 : 0,
    sbp: scoreSbp(v.sbp),
    hr: scoreHr(v.hr),
    consciousness: cons.score,
    temp: scoreTemp(v.tempC),
  };
  const scores = Object.values(parts);
  const total = scores.reduce((a, b) => a + b, 0);
  return {
    kind: 'score',
    total,
    band: news2Band(
      total,
      scores.some((s) => s === 3),
    ),
    parts,
    fromGcs: cons.fromGcs,
  };
}

/**
 * Per-parameter scores for whatever is present (for tinting grid cells). SpO2 on scale 2
 * needs the O2 device; without it the SpO2 cell isn't tinted.
 */
export function news2PartScores(v: News2Input, scale: 1 | 2): Partial<Record<News2Param, number>> {
  const out: Partial<Record<News2Param, number>> = {};
  if (v.rr !== undefined) out.rr = scoreRr(v.rr);
  if (v.spo2 !== undefined) {
    if (scale === 1) out.spo2 = scoreSpo2Scale1(v.spo2);
    else if (v.o2) out.spo2 = scoreSpo2Scale2(v.spo2, isOnOxygen(v.o2.device));
  }
  if (v.o2) out.o2 = isOnOxygen(v.o2.device) ? 2 : 0;
  if (v.sbp !== undefined) out.sbp = scoreSbp(v.sbp);
  if (v.hr !== undefined) out.hr = scoreHr(v.hr);
  const c = scoreConsciousness(v);
  if (c) out.consciousness = c.score;
  if (v.tempC !== undefined) out.temp = scoreTemp(v.tempC);
  return out;
}

/**
 * What the board, header and brief show (SPEC §5.1, §0.3 #2): the latest set's NEWS2 if it is
 * complete; otherwise the last complete score with its time. `sets` in any order.
 */
export function displayNews2<T extends News2Input & { at: number }>(
  sets: readonly T[],
  ctx: News2Context,
): { result: News2Result; at: number; isLatest: boolean } | null {
  const sorted = [...sets].sort((a, b) => b.at - a.at);
  const latest = sorted[0];
  if (!latest) return null;
  const first = news2(latest, ctx);
  if (first.kind !== 'incomplete') return { result: first, at: latest.at, isLatest: true };
  for (const s of sorted.slice(1)) {
    const r = news2(s, ctx);
    if (r.kind === 'score') return { result: r, at: s.at, isLatest: false };
  }
  return { result: first, at: latest.at, isLatest: true };
}
