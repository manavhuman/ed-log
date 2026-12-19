import { describe, expect, it } from 'vitest';
import {
  emptyForm,
  toPatientFields,
  toVisitFields,
  validateForm,
  anthroEntries,
} from './formState';
import { HOUR, MINUTE, toDateTimeLocalValue } from '../../lib/time';

const NOW = Date.UTC(2026, 11, 19, 8, 30);

describe('visit form', () => {
  it('blank form is valid — only the MR No. is required (SPEC §2)', () => {
    expect(validateForm(emptyForm(NOW), NOW).errors).toEqual({});
  });

  it('arrival may not be more than 5 minutes in the future', () => {
    const s = { ...emptyForm(NOW), arrivalAt: toDateTimeLocalValue(NOW + 10 * MINUTE) };
    expect(validateForm(s, NOW).errors.arrivalAt).toBeTruthy();
    const ok = { ...emptyForm(NOW), arrivalAt: toDateTimeLocalValue(NOW - HOUR) };
    expect(validateForm(ok, NOW).errors.arrivalAt).toBeUndefined();
  });

  it('known allergy needs text; weight limits and 10% warning', () => {
    const s = { ...emptyForm(NOW), allergyStatus: 'known' as const, weight: '400', height: '20' };
    const { errors } = validateForm(s, NOW);
    expect(errors.allergyText).toBeTruthy();
    expect(errors.weight).toBeTruthy();
    expect(errors.height).toBeTruthy();
    const w = validateForm({ ...emptyForm(NOW), weight: '85' }, NOW, 72);
    expect(w.errors.weight).toBeUndefined();
    expect(w.warnings.weight).toMatch(/10%/);
  });

  it('maps to stored fields: blanks dropped, bed uppercased, MLC/referral only when set', () => {
    const s = {
      ...emptyForm(NOW),
      name: ' Asha ',
      ageValue: '24',
      sex: 'F' as const,
      pregnant: true,
      bed: 'y4',
      mlc: false,
      mlcNo: '123',
      arrivalMode: 'Walk-in' as const,
      referredFrom: 'PHC',
      complaints: [{ text: 'Vomiting', duration: ' 2 d ' }, { text: '  ' }],
      allergyStatus: 'nkda' as const,
      weight: '52,5',
    };
    expect(toPatientFields(s)).toMatchObject({
      name: 'Asha',
      sex: 'F',
      allergies: { status: 'nkda' },
    });
    expect(toVisitFields(s)).toMatchObject({
      age: { value: 24, unit: 'y' },
      pregnant: true,
      bed: 'Y4',
      mlc: false,
      mlcNo: undefined,
      referredFrom: undefined,
      complaints: [{ text: 'Vomiting', duration: '2 d' }],
    });
    expect(anthroEntries(s)).toEqual([{ kind: 'weight', value: 52.5, method: 'measured' }]);
  });
});
