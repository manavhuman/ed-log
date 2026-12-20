// Lab value formatting, ↑/↓ flags, result text and derived values. Pure — no Intl, no clock.
import type { LabAnalyte, LabPanel, Sex } from '../../db/types';
import { formatFixed, roundHalfUp } from '../calc/units';
import { ANALYTES, panelAnalytes, type LabRange } from './catalog';

export type LabValues = Partial<Record<LabAnalyte, number>>;
/** Settings overrides, keyed by analyte. */
export type LabRangeOverrides = Partial<Record<LabAnalyte, LabRange>>;
export type LabFlag = 'high' | 'low';

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Indian grouping: 18400 → `18,400`, 120000 → `1,20,000`. Integers only. */
export function groupIndian(n: number): string {
  const neg = n < 0;
  const s = String(Math.round(Math.abs(n)));
  if (s.length <= 3) return (neg ? '-' : '') + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}${rest},${last3}`;
}

/** `7.30`, `18,400`, `1.9 L`, `2.1` — the analyte's display format. */
export function formatLabValue(key: LabAnalyte, value: number): string {
  const d = ANALYTES[key];
  let s: string;
  if (d.grouped) s = groupIndian(value);
  else {
    s = formatFixed(value, d.dp);
    if (!d.fixed && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  }
  return s + (d.suffix ?? '');
}

/**
 * The range in use: a Settings override (if its numbers are valid) over the default; female
 * bounds for F; for unknown or other sex, the widest of the two so nothing is flagged wrongly.
 */
export function effectiveRange(
  key: LabAnalyte,
  sex: Sex | undefined,
  overrides: LabRangeOverrides = {},
): { lo?: number; hi?: number } {
  const base = ANALYTES[key].range;
  const o = overrides && typeof overrides === 'object' ? overrides[key] : undefined;
  const pick = (k: keyof LabRange) => (o && num(o[k]) ? o[k] : base[k]);
  const r = { lo: pick('lo'), hi: pick('hi'), loF: pick('loF'), hiF: pick('hiF') };
  const loF = r.loF ?? r.lo;
  const hiF = r.hiF ?? r.hi;
  switch (sex) {
    case 'M':
      return { lo: r.lo, hi: r.hi };
    case 'F':
      return { lo: loF, hi: hiF };
    case 'O':
    case undefined:
      return {
        lo: r.lo === undefined || loF === undefined ? undefined : Math.min(r.lo, loF),
        hi: r.hi === undefined || hiF === undefined ? undefined : Math.max(r.hi, hiF),
      };
  }
}

export function labFlag(value: number, range: { lo?: number; hi?: number }): LabFlag | null {
  if (range.lo !== undefined && value < range.lo) return 'low';
  if (range.hi !== undefined && value > range.hi) return 'high';
  return null;
}

/** Flag on the value as displayed (K 5.04 shows "5.0", not ↑). */
export function analyteFlag(
  key: LabAnalyte,
  value: number,
  range: { lo?: number; hi?: number },
): LabFlag | null {
  return labFlag(roundHalfUp(value, ANALYTES[key].dp), range);
}

export const flagArrow = (f: LabFlag | null): string =>
  f === 'high' ? ' ↑' : f === 'low' ? ' ↓' : '';

/** A typo guard message, or null when the value is plausible. */
export function checkLabValue(key: LabAnalyte, value: number): string | null {
  const d = ANALYTES[key];
  const [min, max] = d.limits;
  if (!num(value) || value < min || value > max) {
    const unit = d.unit ? ` ${d.unit}` : '';
    return `${d.label} must be ${min}–${max}${unit}`;
  }
  return null;
}

export interface Derived {
  key: 'ag' | 'pf';
  label: string;
  value: number;
  text: string;
}

/**
 * Values calculated from one entry: anion gap = Na − (Cl + HCO3) (no K), and P/F = pO2 ÷ FiO2.
 * Each needs all its inputs in the same entry; otherwise it is left out (never 0).
 */
export function derivedValues(values: LabValues): Derived[] {
  const out: Derived[] = [];
  const { na, cl, hco3, po2, fio2 } = values;
  if (num(na) && num(cl) && num(hco3)) {
    const ag = na - (cl + hco3);
    out.push({ key: 'ag', label: 'AG', value: ag, text: formatFixed(ag, 0) });
  }
  if (num(po2) && num(fio2) && fio2 > 0) {
    const pf = po2 / fio2;
    out.push({ key: 'pf', label: 'P/F', value: pf, text: formatFixed(pf, 0) });
  }
  return out;
}

/** Anion gap reference (no K). Shown with ↑ above 12 — editable later if Manav's lab differs. */
export const AG_RANGE = { lo: 8, hi: 12 } as const;

/**
 * Investigation result text from an entry, in panel order:
 * `pH 7.28 ↓, pCO2 30 ↓, HCO3 14 ↓, lactate 4.8 ↑, AG 22 ↑`.
 */
export function labResultText(
  panel: LabPanel,
  values: LabValues,
  sex: Sex | undefined,
  overrides: LabRangeOverrides = {},
): string {
  const parts: string[] = [];
  for (const key of panelAnalytes(panel)) {
    const v = values[key];
    if (!num(v)) continue;
    const f = analyteFlag(key, v, effectiveRange(key, sex, overrides));
    parts.push(`${ANALYTES[key].textLabel} ${formatLabValue(key, v)}${flagArrow(f)}`);
  }
  for (const d of derivedValues(values)) {
    const f = d.key === 'ag' ? labFlag(roundHalfUp(d.value), AG_RANGE) : null;
    parts.push(`${d.label} ${d.text}${flagArrow(f)}`);
  }
  return parts.join(', ');
}

/** Keeps only the panel's analytes with finite numbers. */
export function cleanValues(panel: LabPanel, values: LabValues): LabValues {
  const out: LabValues = {};
  for (const key of panelAnalytes(panel)) {
    const v = values[key];
    if (num(v)) out[key] = v;
  }
  return out;
}
