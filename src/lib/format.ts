// Small display formatters shared by the UI and (later) the case sheet. No Intl.
import type { AgeUnit, Anthro, Sex, Triage } from '../db/types';
import { bmi, bsa, pbw, tidalVolumeRange } from './calc/anthropometry';
import { formatFixed, roundToStep } from './calc/units';

/** `58 y/M`, `3 m/F`, `58 y`, `M`, or '' */
export function formatAgeSex(age?: { value: number; unit: AgeUnit }, sex?: Sex): string {
  const a = age ? `${age.value} ${age.unit}` : '';
  if (a && sex) return `${a}/${sex}`;
  return a || sex || '';
}

/** `RED`, `ESI 2` */
export function triageLabel(t: Triage): string {
  return t.startsWith('ESI') ? `ESI ${t.slice(3)}` : t;
}

/** Board sort rank: RED → GREEN, ESI 1 → 5, none last. */
export function triageRank(t: Triage | undefined): number {
  switch (t) {
    case 'RED':
    case 'ESI1':
      return 0;
    case 'ESI2':
      return 1;
    case 'YELLOW':
    case 'ESI3':
      return 2;
    case 'ESI4':
      return 3;
    case 'GREEN':
    case 'ESI5':
      return 4;
    case undefined:
      return 9;
  }
}

/** `72 kg (measured)`, `~72 kg (est.)`, `170 cm (stated)` — SPEC §8.2 Wt/Ht. */
export function formatAnthro(a: Pick<Anthro, 'kind' | 'value' | 'method'>): string {
  const unit = a.kind === 'weight' ? 'kg' : 'cm';
  const v = trimNumber(a.value);
  switch (a.method) {
    case 'estimated':
      return `~${v} ${unit} (est.)`;
    case 'measured':
    case 'stated':
      return `${v} ${unit} (${a.method})`;
  }
}

/** Up to 1 decimal, no trailing zero: 72 → "72", 72.25 → "72.3". */
export function trimNumber(n: number): string {
  return formatFixed(n, 1).replace(/\.0$/, '');
}

/**
 * `BMI 24.9 · PBW 66 kg · Vt 6–8 mL/kg = 400–530 mL` parts — whichever can be computed
 * (SPEC §7). BSA only when asked (Summary card, not the case sheet).
 */
export function anthroDerived(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
  sex: Sex | undefined,
  age: { value: number; unit: AgeUnit } | undefined,
  withBsa = false,
): string[] {
  const out: string[] = [];
  const b = bmi(weightKg, heightCm);
  if (b !== null) out.push(`BMI ${formatFixed(b, 1)}`);
  const p = pbw(sex, heightCm, age);
  if (p !== null) out.push(`PBW ${formatFixed(p, 0)} kg`);
  const vt = tidalVolumeRange(p);
  if (vt) out.push(`Vt 6–8 mL/kg = ${roundToStep(vt.low, 10)}–${roundToStep(vt.high, 10)} mL`);
  const s = withBsa ? bsa(heightCm, weightKg) : null;
  if (s !== null) out.push(`BSA ${formatFixed(s, 2)} m²`);
  return out;
}
