// Lab entry form: parse typed values, range hints. No React.
import type { LabAnalyte, LabPanel, Sex } from '../../db/types';
import { ANALYTES, panelAnalytes } from '../../lib/labs/catalog';
import {
  checkLabValue,
  effectiveRange,
  formatLabValue,
  analyteFlag,
  type LabRangeOverrides,
  type LabValues,
} from '../../lib/labs/labs';
import { parseDecimal } from '../../lib/validate';

export type LabForm = Partial<Record<LabAnalyte, string>>;

export function formFromValues(values: LabValues): LabForm {
  const out: LabForm = {};
  for (const [k, v] of Object.entries(values) as [LabAnalyte, number][]) out[k] = String(v);
  return out;
}

export function parseLabForm(
  panel: LabPanel,
  form: LabForm,
): { values: LabValues; errors: Partial<Record<LabAnalyte, string>> } {
  const values: LabValues = {};
  const errors: Partial<Record<LabAnalyte, string>> = {};
  for (const key of panelAnalytes(panel)) {
    const v = parseDecimal(form[key] ?? '');
    if (v === null) continue;
    const msg = Number.isNaN(v) ? 'Enter a number' : checkLabValue(key, v);
    if (msg) errors[key] = msg;
    else values[key] = v;
  }
  return { values, errors };
}

/** `3.5–5` · `< 2` · `> 80` · '' (no range). */
export function rangeText(r: { lo?: number; hi?: number }): string {
  if (r.lo !== undefined && r.hi !== undefined)
    return r.lo < 0 ? `${r.lo} to ${r.hi}` : `${r.lo}–${r.hi}`;
  if (r.hi !== undefined) return `≤ ${r.hi}`;
  if (r.lo !== undefined) return `≥ ${r.lo}`;
  return '';
}

/** Hint under a field: the range, and ↑/↓ when the typed value is outside it. */
export function fieldHint(
  key: LabAnalyte,
  typed: string,
  sex: Sex | undefined,
  overrides: LabRangeOverrides,
): { hint?: string; warning?: string } {
  const range = effectiveRange(key, sex, overrides);
  const ref = rangeText(range);
  const base = [ANALYTES[key].hint, ref && `ref ${ref}`].filter(Boolean).join(' · ');
  const v = parseDecimal(typed);
  if (v === null || Number.isNaN(v) || checkLabValue(key, v)) return { hint: base || undefined };
  const f = analyteFlag(key, v, range);
  if (!f) return { hint: base || undefined };
  return {
    warning: `${f === 'high' ? '↑ high' : '↓ low'} (${formatLabValue(key, v)}; ref ${ref})`,
  };
}
