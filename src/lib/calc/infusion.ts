// Infusion rate log and dose — SPEC §4, §7.3. Pure.
import type { DoseUnit, DrugUnit, InfusionFields } from '../../db/types';
import { formatFixed } from './units';

export type RateLog = InfusionFields['rateLog'];
type InfusionLike = Pick<InfusionFields, 'rateLog' | 'stoppedAt'>;

export function sortedRates(log: RateLog): RateLog {
  return [...log].sort((a, b) => a.at - b.at);
}

export function startedAt(inf: InfusionLike): number | null {
  return sortedRates(inf.rateLog)[0]?.at ?? null;
}

/** Rate (mL/h) running at `at`; null before the start, at/after stop, or past `capAt`. */
export function rateAt(inf: InfusionLike, at: number): number | null {
  if (inf.stoppedAt !== undefined && at >= inf.stoppedAt) return null;
  let rate: number | null = null;
  for (const r of sortedRates(inf.rateLog)) {
    if (r.at <= at) rate = r.rateMlH;
    else break;
  }
  return rate;
}

/**
 * Volume (mL) infused over [from, to]. Each segment runs from its rate-log time to the next
 * rate-log time, stoppedAt or `capAt` (disposition time or now), whichever comes first.
 */
export function infusionVolumeMl(inf: InfusionLike, from: number, to: number, capAt: number) {
  const log = sortedRates(inf.rateLog);
  const hardEnd = Math.min(inf.stoppedAt ?? Infinity, capAt);
  let ml = 0;
  log.forEach((seg, i) => {
    const segEnd = Math.min(log[i + 1]?.at ?? Infinity, hardEnd);
    const a = Math.max(seg.at, from);
    const b = Math.min(segEnd, to);
    if (b > a) ml += (seg.rateMlH * (b - a)) / 3_600_000;
  });
  return ml;
}

type Numerator = 'mcg' | 'mg' | 'units' | 'mEq';

export function doseNumerator(u: DoseUnit): Numerator {
  switch (u) {
    case 'mcg/kg/min':
    case 'mcg/min':
    case 'mcg/kg/h':
    case 'mcg/h':
      return 'mcg';
    case 'mg/min':
    case 'mg/h':
    case 'mg/kg/h':
      return 'mg';
    case 'units/min':
    case 'units/h':
    case 'units/kg/h':
      return 'units';
    case 'mEq/h':
      return 'mEq';
  }
}

const MASS_IN_MCG: Partial<Record<DrugUnit, number>> = { g: 1_000_000, mg: 1000, mcg: 1 };

/** Amount converted into the dose's numerator unit; null when they don't fit. */
export function convertAmount(amount: number, from: DrugUnit, to: Numerator): number | null {
  const f = MASS_IN_MCG[from];
  if (to === 'mcg' || to === 'mg') {
    if (f === undefined) return null;
    return (amount * f) / (to === 'mg' ? 1000 : 1);
  }
  return from === to ? amount : null;
}

export function doseUnitFits(drugUnit: DrugUnit, doseUnit: DoseUnit): boolean {
  return convertAmount(1, drugUnit, doseNumerator(doseUnit)) !== null;
}

export function needsWeight(u: DoseUnit): boolean {
  return u.includes('/kg/');
}

export type DoseResult =
  | { kind: 'dose'; value: number; unit: DoseUnit }
  | { kind: 'needs weight' }
  | { kind: 'unit mismatch' };

/** Dose at a given rate. Null when there's no drug/dose unit to compute from. */
export function infusionDose(
  rateMlH: number,
  inf: Pick<InfusionFields, 'drug' | 'doseUnit'>,
  weightKg: number | null,
): DoseResult | null {
  const { drug, doseUnit } = inf;
  if (!drug || !doseUnit || !(drug.inVolumeMl > 0)) return null;
  const amount = convertAmount(drug.amount, drug.unit, doseNumerator(doseUnit));
  if (amount === null) return { kind: 'unit mismatch' };
  const conc = amount / drug.inVolumeMl; // per mL
  const perHour = rateMlH * conc;
  const kg = needsWeight(doseUnit) ? weightKg : 1;
  if (!kg || !(kg > 0)) return { kind: 'needs weight' };
  const perMin = doseUnit.endsWith('/min');
  return { kind: 'dose', value: perHour / kg / (perMin ? 60 : 1), unit: doseUnit };
}

const TWO_DP: readonly DoseUnit[] = [
  'mcg/kg/min',
  'mcg/kg/h',
  'mg/kg/h',
  'units/kg/h',
  'units/min',
];

/** `0.22 mcg/kg/min`, `5.0 units/h` */
export function formatDose(value: number, unit: DoseUnit, withUnit = true): string {
  const s = formatFixed(value, TWO_DP.includes(unit) ? 2 : 1);
  return withUnit ? `${s} ${unit}` : s;
}

/** `8 mg/50 mL` */
export function formatDrug(drug: NonNullable<InfusionFields['drug']>): string {
  return `${drug.amount} ${drug.unit}/${drug.inVolumeMl} mL`;
}
