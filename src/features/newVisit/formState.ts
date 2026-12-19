// Form state for New patient / new visit and Edit details. Inputs are kept as typed strings.
import type {
  AgeUnit,
  AllergyStatus,
  AnthroMethod,
  ArrivalMode,
  Complaint,
  Patient,
  Sex,
  Triage,
  Visit,
} from '../../db/types';
import type { NewPatientInput, NewVisitInput, PatientPatch, VisitPatch } from '../../db/repo';
import { fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import { checkHeight, checkRange, checkWeight, LIMITS, parseDecimal } from '../../lib/validate';

export interface VisitFormState {
  name: string;
  ageValue: string;
  ageUnit: AgeUnit;
  sex?: Sex;
  pregnant: boolean;
  bed: string;
  arrivalAt: string; // datetime-local
  arrivalMode?: ArrivalMode;
  referredFrom: string;
  triage?: Triage;
  mlc: boolean;
  mlcNo: string;
  complaints: Complaint[];
  comorbidities: string[];
  allergyStatus: AllergyStatus;
  allergyText: string;
  weight: string;
  weightMethod: AnthroMethod;
  height: string;
  heightMethod: AnthroMethod;
}

export function emptyForm(now: number): VisitFormState {
  return {
    name: '',
    ageValue: '',
    ageUnit: 'y',
    pregnant: false,
    bed: '',
    arrivalAt: toDateTimeLocalValue(now),
    referredFrom: '',
    mlc: false,
    mlcNo: '',
    complaints: [],
    comorbidities: [],
    allergyStatus: 'unknown',
    allergyText: '',
    weight: '',
    weightMethod: 'measured',
    height: '',
    heightMethod: 'measured',
  };
}

/** New visit for a known patient: carry over identity, allergies, K/C/O and last age. */
export function formForReturningPatient(p: Patient, lastVisit: Visit | undefined, now: number) {
  return {
    ...emptyForm(now),
    ...patientPart(p),
    ageValue: lastVisit?.age ? String(lastVisit.age.value) : '',
    ageUnit: lastVisit?.age?.unit ?? 'y',
  };
}

/** Edit details of an existing visit. */
export function formForEdit(p: Patient, v: Visit): VisitFormState {
  return {
    ...emptyForm(v.arrivalAt),
    ...patientPart(p),
    ageValue: v.age ? String(v.age.value) : '',
    ageUnit: v.age?.unit ?? 'y',
    pregnant: v.pregnant ?? false,
    bed: v.bed ?? '',
    arrivalMode: v.arrivalMode,
    referredFrom: v.referredFrom ?? '',
    triage: v.triage,
    mlc: v.mlc,
    mlcNo: v.mlcNo ?? '',
    complaints: v.complaints,
  };
}

function patientPart(p: Patient) {
  return {
    name: p.name ?? '',
    sex: p.sex,
    comorbidities: p.comorbidities,
    allergyStatus: p.allergies.status,
    allergyText: p.allergies.text ?? '',
  };
}

export type FormMessages = Partial<
  Record<'ageValue' | 'arrivalAt' | 'weight' | 'height' | 'allergyText', string>
>;

export function validateForm(
  s: VisitFormState,
  now: number,
  lastWeightKg?: number,
): { errors: FormMessages; warnings: FormMessages } {
  const errors: FormMessages = {};
  const warnings: FormMessages = {};
  const age = parseDecimal(s.ageValue);
  if (age !== null) {
    const max = s.ageUnit === 'y' ? LIMITS.ageY.max : s.ageUnit === 'm' ? 36 : 60;
    const r = checkRange(
      age,
      { min: 0, max },
      s.ageUnit === 'y' ? 'years' : s.ageUnit === 'm' ? 'months' : 'days',
    );
    if (r.error) errors.ageValue = r.error;
    else if (!Number.isInteger(age)) errors.ageValue = 'Whole number only';
  }
  const arrival = fromDateTimeLocalValue(s.arrivalAt);
  if (arrival === null) errors.arrivalAt = 'Enter the arrival time';
  else if (arrival > now + 5 * MINUTE) errors.arrivalAt = 'Arrival can’t be in the future';
  const w = parseDecimal(s.weight);
  if (w !== null) {
    const r = checkWeight(w, lastWeightKg);
    if (r.error) errors.weight = r.error;
    if (r.warning) warnings.weight = r.warning;
  }
  const h = parseDecimal(s.height);
  if (h !== null) {
    const r = checkHeight(h);
    if (r.error) errors.height = r.error;
  }
  if (s.allergyStatus === 'known' && s.allergyText.trim() === '') {
    errors.allergyText = 'Write the allergy, or choose Unknown / NKDA';
  }
  return { errors, warnings };
}

const clean = (t: string): string | undefined => t.trim() || undefined;

export function toPatientFields(
  s: VisitFormState,
): Required<Pick<NewPatientInput, 'allergies' | 'comorbidities'>> & PatientPatch {
  return {
    name: clean(s.name),
    sex: s.sex,
    allergies:
      s.allergyStatus === 'known'
        ? { status: 'known', text: s.allergyText.trim() }
        : { status: s.allergyStatus },
    comorbidities: s.comorbidities,
  };
}

export function toVisitFields(s: VisitFormState): NewVisitInput & VisitPatch {
  const age = parseDecimal(s.ageValue);
  return {
    arrivalAt: fromDateTimeLocalValue(s.arrivalAt) ?? 0,
    age: age === null ? undefined : { value: age, unit: s.ageUnit },
    pregnant: s.sex === 'F' && s.pregnant ? true : undefined,
    bed: clean(s.bed)?.toUpperCase(),
    arrivalMode: s.arrivalMode,
    referredFrom: s.arrivalMode === 'Referred' ? clean(s.referredFrom) : undefined,
    triage: s.triage,
    mlc: s.mlc,
    mlcNo: s.mlc ? clean(s.mlcNo) : undefined,
    complaints: s.complaints
      .map((c) => ({ text: c.text.trim(), duration: c.duration?.trim() || undefined }))
      .filter((c) => c.text !== ''),
  };
}

export function anthroEntries(s: VisitFormState) {
  const out: { kind: 'weight' | 'height'; value: number; method: AnthroMethod }[] = [];
  const w = parseDecimal(s.weight);
  const h = parseDecimal(s.height);
  if (w !== null && !Number.isNaN(w))
    out.push({ kind: 'weight', value: w, method: s.weightMethod });
  if (h !== null && !Number.isNaN(h))
    out.push({ kind: 'height', value: h, method: s.heightMethod });
  return out;
}
