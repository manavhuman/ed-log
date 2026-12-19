// Vital-sign maths — SPEC §7. Pure; null when an input is missing (never 0).
import type { AgeUnit, VitalsFields } from '../../db/types';

const num = (n: number | null | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n);

/** Mean arterial pressure (SBP + 2 × DBP) / 3. */
export function map(sbp?: number | null, dbp?: number | null): number | null {
  if (!num(sbp) || !num(dbp)) return null;
  return (sbp + 2 * dbp) / 3;
}

/** HR / SBP. */
export function shockIndex(hr?: number | null, sbp?: number | null): number | null {
  if (!num(hr) || !num(sbp) || sbp <= 0) return null;
  return hr / sbp;
}

export const fToC = (f: number): number => ((f - 32) * 5) / 9;
export const cToF = (c: number): number => (c * 9) / 5 + 32;

/** mg/dL → mmol/L */
export const mgdlToMmol = (mgdl: number): number => mgdl / 18;

export type Gcs = NonNullable<VitalsFields['gcs']>;

/** E + V + M; null unless all three are recorded. `intubated` when V = 'T' (total excludes V). */
export function gcsTotal(gcs: Gcs | undefined): { total: number; intubated: boolean } | null {
  if (!gcs || gcs.e === undefined || gcs.v === undefined || gcs.m === undefined) return null;
  if (gcs.v === 'T') return { total: gcs.e + gcs.m, intubated: true };
  return { total: gcs.e + gcs.v + gcs.m, intubated: false };
}

/** `15`, `13 (E3V4M6)`, `7T (E2VTM5)`; null when incomplete. */
export function formatGcs(gcs: Gcs | undefined): string | null {
  const t = gcsTotal(gcs);
  if (!t || !gcs) return null;
  const parts = `E${gcs.e}V${gcs.v}M${gcs.m}`;
  if (t.intubated) return `${t.total}T (${parts})`;
  return t.total < 15 ? `${t.total} (${parts})` : '15';
}

/** Age in years (fractional for m/d); null when unknown. */
export function ageInYears(age?: { value: number; unit: AgeUnit }): number | null {
  if (!age) return null;
  switch (age.unit) {
    case 'y':
      return age.value;
    case 'm':
      return age.value / 12;
    case 'd':
      return age.value / 365;
  }
}
