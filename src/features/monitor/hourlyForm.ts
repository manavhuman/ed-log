// Hourly entry sheet state, validation (SPEC §6.1, §10) and mapping to the repo input.
import type { O2Device, VitalsFields } from '../../db/types';
import type { HourlyEntryInput } from '../../db/repo';
import { fToC } from '../../lib/calc/vitals';
import { parseDecimal } from '../../lib/validate';
import { DAY, fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import type { GlucoseUnit, TempUnit } from '../../lib/monitor/format';

export const O2_DEVICES: readonly O2Device[] = [
  'RA',
  'NP',
  'FM',
  'VM',
  'NRBM',
  'HFNC',
  'NIV',
  'IMV',
];
export const FLOW_DEVICES: readonly O2Device[] = ['NP', 'FM', 'VM', 'NRBM', 'HFNC'];
export const FIO2_DEVICES: readonly O2Device[] = ['VM', 'HFNC', 'NIV', 'IMV'];
export const INTAKE_KINDS = ['IV', 'Oral', 'RT feed', 'Blood product', 'Other'] as const;
export const OUTPUT_KINDS = [
  'RT aspirate',
  'Vomitus',
  'Drain',
  'Stool',
  'Blood loss',
  'Other',
] as const;
export const INTAKE_LABELS = [
  'RL',
  'NS',
  'DNS',
  'D5',
  'D10',
  'Plasma-Lyte',
  'PRBC',
  'FFP',
  'Platelets',
  'RT feed',
  'Oral fluids',
];

type Acvpu = NonNullable<VitalsFields['acvpu']>;
type Gcs = NonNullable<VitalsFields['gcs']>;

export interface IoRow {
  key: number;
  kind: string;
  label: string;
  ml: string;
}

export interface HourlyFormState {
  at: string;
  hr: string;
  sbp: string;
  dbp: string;
  rr: string;
  spo2: string;
  o2Device?: O2Device;
  flow: string;
  fio2: string;
  temp: string;
  acvpu?: Acvpu;
  gcs: Gcs;
  cbg: string;
  cbgFlag?: 'HI' | 'LO';
  pain: string;
  intake: IoRow[];
  urine: string;
  outputs: IoRow[];
}

export function emptyHourly(now: number): HourlyFormState {
  return {
    at: toDateTimeLocalValue(now),
    hr: '',
    sbp: '',
    dbp: '',
    rr: '',
    spo2: '',
    flow: '',
    fio2: '',
    temp: '',
    gcs: {},
    cbg: '',
    pain: '',
    intake: [],
    urine: '',
    outputs: [],
  };
}

interface Limit {
  min: number;
  max: number;
  int?: boolean;
  unit?: string;
}

/** Parsed value (undefined = blank) or an error. */
function num(text: string, l: Limit): { value?: number; error?: string } {
  const v = parseDecimal(text);
  if (v === null) return {};
  if (Number.isNaN(v)) return { error: 'Not a number' };
  if (l.int && !Number.isInteger(v)) return { error: 'Whole number' };
  if (v < l.min || v > l.max) return { error: `${l.min}–${l.max}${l.unit ? ` ${l.unit}` : ''}` };
  return { value: v };
}

/** FiO2 as 0.21–1.0, or typed as a percentage 21–100. */
export function parseFio2(text: string): { value?: number; error?: string } {
  const v = parseDecimal(text);
  if (v === null) return {};
  if (Number.isNaN(v)) return { error: 'Not a number' };
  const f = v > 1 ? v / 100 : v;
  if (f < 0.21 || f > 1) return { error: '0.21–1.0 (or 21–100%)' };
  return { value: Math.round(f * 100) / 100 };
}

export interface HourlyContext {
  now: number;
  arrivalAt: number;
  tempUnit: TempUnit;
  /** CBG is entered in this unit and stored in mg/dL. */
  glucoseUnit?: GlucoseUnit;
  /** Labels of infusions running at the entry time (lower case). */
  runningLabels: readonly string[];
  /** Names of Rx fluids counted as intake in the entry's hour (lower case). */
  rxFluidNames: readonly string[];
}

export interface HourlyCheck {
  errors: Record<string, string>;
  warnings: Record<string, string>;
  entry: Omit<HourlyEntryInput, 'visitId'> | null;
}

export function checkHourly(s: HourlyFormState, ctx: HourlyContext): HourlyCheck {
  const errors: Record<string, string> = {};
  const warnings: Record<string, string> = {};
  const take = (key: string, r: { value?: number; error?: string }) => {
    if (r.error) errors[key] = r.error;
    return r.value;
  };

  const at = fromDateTimeLocalValue(s.at);
  if (at === null) errors.at = 'Enter the time';
  else if (at > ctx.now + 5 * MINUTE) errors.at = 'Can’t be in the future';
  else if (at < ctx.arrivalAt - DAY) warnings.at = 'More than 24 h before arrival — check it';

  const v: Omit<VitalsFields, 'visitId' | 'at'> = {};
  v.hr = take('hr', num(s.hr, { min: 0, max: 300, int: true }));
  if (v.hr !== undefined && v.hr > 180) warnings.hr = 'HR above 180 — check it';
  v.sbp = take('sbp', num(s.sbp, { min: 0, max: 300, int: true }));
  v.dbp = take('dbp', num(s.dbp, { min: 0, max: 200, int: true }));
  if (v.sbp !== undefined && v.dbp !== undefined && v.dbp >= v.sbp)
    errors.dbp = 'DBP must be lower than SBP';
  if (v.sbp !== undefined && v.sbp > 250) warnings.sbp = 'SBP above 250 — check it';
  v.rr = take('rr', num(s.rr, { min: 0, max: 80, int: true }));
  v.spo2 = take('spo2', num(s.spo2, { min: 0, max: 100, int: true }));
  if (s.o2Device) {
    const o2: NonNullable<VitalsFields['o2']> = { device: s.o2Device };
    if (FLOW_DEVICES.includes(s.o2Device))
      o2.flowLpm = take('flow', num(s.flow, { min: 0, max: 80, unit: 'L/min' }));
    if (FIO2_DEVICES.includes(s.o2Device)) o2.fio2 = take('fio2', parseFio2(s.fio2));
    v.o2 = o2;
  }
  const tLimit = ctx.tempUnit === 'F' ? { min: 77, max: 113 } : { min: 25, max: 45 };
  const t = take('temp', num(s.temp, { ...tLimit, unit: `°${ctx.tempUnit}` }));
  if (t !== undefined) {
    v.tempC = ctx.tempUnit === 'F' ? fToC(t) : t;
    if (v.tempC < 32 || v.tempC > 42) warnings.temp = 'Unusual temperature — check it';
  }
  v.acvpu = s.acvpu;
  if (s.gcs.e !== undefined || s.gcs.v !== undefined || s.gcs.m !== undefined) v.gcs = s.gcs;
  if (ctx.glucoseUnit === 'mmol/L') {
    const mmol = take('cbg', num(s.cbg, { min: 0.6, max: 111, unit: 'mmol/L' }));
    v.cbg = s.cbgFlag ?? (mmol === undefined ? undefined : mmol * 18);
  } else {
    v.cbg = s.cbgFlag ?? take('cbg', num(s.cbg, { min: 10, max: 2000, unit: 'mg/dL' }));
  }
  v.pain = take('pain', num(s.pain, { min: 0, max: 10, int: true }));

  const fluids: HourlyEntryInput['fluids'] = [];
  const vol = (key: string, text: string, dir: 'in' | 'out') => {
    const r = take(key, num(text, { min: 0, max: 10_000, unit: 'mL' }));
    if (r !== undefined && dir === 'in' && r > 3000) warnings[key] = 'Over 3000 mL — check it';
    if (r !== undefined && dir === 'out' && r > 2000) warnings[key] = 'Over 2000 mL — check it';
    return r;
  };
  for (const row of s.intake) {
    const ml = vol(`in-${row.key}`, row.ml, 'in');
    const label = row.label.trim();
    if (ml === undefined) continue;
    fluids.push({ dir: 'in', kind: row.kind, label: label || undefined, volumeMl: ml });
    const l = label.toLowerCase();
    if (row.kind === 'IV' && l && ctx.runningLabels.includes(l))
      warnings[`in-${row.key}`] = 'This infusion is already counted automatically.';
    else if (l && ctx.rxFluidNames.includes(l))
      warnings[`in-${row.key}`] = 'Already counted from Rx.';
  }
  const urine = vol('urine', s.urine, 'out');
  if (urine !== undefined) fluids.push({ dir: 'out', kind: 'Urine', volumeMl: urine });
  for (const row of s.outputs) {
    const ml = vol(`out-${row.key}`, row.ml, 'out');
    if (ml !== undefined)
      fluids.push({
        dir: 'out',
        kind: row.kind,
        label: row.label.trim() || undefined,
        volumeMl: ml,
      });
  }

  const vitals = Object.fromEntries(
    Object.entries(v).filter(([, x]) => x !== undefined),
  ) as typeof v;
  const hasVitals = Object.keys(vitals).length > 0;
  if (!hasVitals && fluids.length === 0) errors.form = 'Enter at least one value';
  if (Object.keys(errors).length > 0 || at === null) return { errors, warnings, entry: null };
  return {
    errors,
    warnings,
    entry: { at, vitals: hasVitals ? vitals : undefined, fluids },
  };
}
