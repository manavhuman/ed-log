// Rx full form: state, defaults and validation (SPEC §5.3 Rx, §10).
import type { Freq, Ms, Route, Treatment, TreatmentForm, TreatmentKind } from '../../db/types';
import { parseDecimal } from '../../lib/validate';
import { DAY, MINUTE, fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/time';
import { trimNumber } from '../../lib/format';
import type { TreatmentPayload } from '../../lib/record/rx';

export interface RxFormState {
  at: string;
  kind: TreatmentKind;
  form?: TreatmentForm;
  name: string;
  dose: string;
  route?: Route;
  freq?: Freq;
  volume: string;
  countsAsIntake: boolean;
  byMe: boolean;
  note: string;
}

export const DRUG_FORMS: readonly TreatmentForm[] = [
  'Inj',
  'Tab',
  'Cap',
  'Syp',
  'Neb',
  'Inh',
  'Supp',
  'Other',
];
export const FLUID_FORMS: readonly TreatmentForm[] = ['IVF', 'Blood'];
export const KIND_LABEL: Record<TreatmentKind, string> = {
  drug: 'Drug',
  fluid: 'Fluid',
  procedure: 'Procedure',
  other: 'Other',
};

export function emptyRx(
  now: Ms,
  from?: Partial<TreatmentPayload> & { note?: string },
): RxFormState {
  const kind = from?.kind ?? 'drug';
  return {
    at: toDateTimeLocalValue(now),
    kind,
    form: from?.form ?? (kind === 'fluid' ? 'IVF' : undefined),
    name: from?.name ?? '',
    dose: from?.dose ?? '',
    route: from?.route,
    freq: from?.freq,
    volume: from?.volumeMl !== undefined ? trimNumber(from.volumeMl) : '',
    countsAsIntake: from?.countsAsIntake ?? kind === 'fluid',
    byMe: from?.byMe ?? false,
    note: from?.note ?? '',
  };
}

export function rxFromTreatment(t: Treatment): RxFormState {
  return { ...emptyRx(t.at, t), at: toDateTimeLocalValue(t.at) };
}

/** Switching kind resets the fields that don't apply (fluid counts in intake by default). */
export function withKind(s: RxFormState, kind: TreatmentKind): RxFormState {
  if (kind === s.kind) return s;
  return {
    ...s,
    kind,
    form: kind === 'fluid' ? 'IVF' : undefined,
    route: kind === 'drug' || kind === 'other' ? s.route : undefined,
    freq: kind === 'drug' || kind === 'other' ? s.freq : undefined,
    dose: kind === 'drug' || kind === 'other' ? s.dose : '',
    countsAsIntake: kind === 'fluid',
    byMe: kind === 'procedure' ? s.byMe : false,
  };
}

export interface RxCheck {
  errors: Partial<Record<'at' | 'name' | 'volume', string>>;
  warnings: Partial<Record<'at' | 'volume', string>>;
  /** Ready to save (null when there are errors). */
  value: (TreatmentPayload & { at: Ms; note?: string }) | null;
}

export function checkRx(
  s: RxFormState,
  ctx: { now: Ms; arrivalAt: Ms; /** Disposition time of a closed visit. */ closedAt?: Ms },
): RxCheck {
  const errors: RxCheck['errors'] = {};
  const warnings: RxCheck['warnings'] = {};
  const at = fromDateTimeLocalValue(s.at);
  if (at === null) errors.at = 'Enter a valid time';
  else if (at > ctx.now + 5 * MINUTE) errors.at = 'Can’t be more than 5 minutes ahead';
  else if (at < ctx.arrivalAt - DAY) warnings.at = 'More than 24 h before arrival';
  else if (ctx.closedAt !== undefined && at > ctx.closedAt)
    warnings.at = 'After the disposition time — not counted in I/O';
  if (s.name.trim() === '') errors.name = 'Enter the name';

  let volumeMl: number | undefined;
  const takesVolume = s.kind !== 'procedure';
  if (takesVolume && s.volume.trim() !== '') {
    const v = parseDecimal(s.volume);
    if (v === null || !(v >= 0 && v <= 10000)) errors.volume = '0–10,000 mL';
    else {
      volumeMl = v;
      if (v > 3000) warnings.volume = 'More than 3,000 mL — check';
    }
  }
  if (s.countsAsIntake && takesVolume && volumeMl === undefined && !errors.volume)
    errors.volume = 'Enter the volume to count it in intake';

  if (Object.keys(errors).length > 0 || at === null) return { errors, warnings, value: null };
  const drugLike = s.kind === 'drug' || s.kind === 'other';
  return {
    errors,
    warnings,
    value: {
      at,
      kind: s.kind,
      form: s.kind === 'procedure' || s.kind === 'other' ? undefined : s.form,
      name: s.name.trim(),
      dose: drugLike && s.dose.trim() ? s.dose.trim() : undefined,
      route: drugLike ? s.route : undefined,
      freq: drugLike ? s.freq : undefined,
      volumeMl,
      countsAsIntake: takesVolume && volumeMl !== undefined ? s.countsAsIntake : undefined,
      byMe: s.kind === 'procedure' && s.byMe ? true : undefined,
      note: s.note.trim() || undefined,
    },
  };
}
