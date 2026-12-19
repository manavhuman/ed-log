import { describe, expect, it } from 'vitest';
import { bmi, bsa, latestAnthro, pbw, tidalVolumeRange } from './anthropometry';
import { roundHalfUp, roundToStep } from './units';
import type { Anthro } from '../../db/types';

describe('SPEC §7.4 vectors', () => {
  it('BMI 72 kg, 170 cm = 24.9', () => {
    expect(bmi(72, 170)).toBeCloseTo(24.913, 3);
    expect(roundHalfUp(bmi(72, 170)!, 1)).toBe(24.9);
  });

  it('PBW male 170 cm = 66.016, female 160 cm = 52.416', () => {
    expect(pbw('M', 170)).toBeCloseTo(66.016, 6);
    expect(pbw('F', 160)).toBeCloseTo(52.416, 6);
    // Formula goes to zero/negative for very short adults → not shown.
    expect(pbw('M', 97)).toBeNull();
    expect(pbw('F', 100)).toBeNull();
  });

  it('Vt range male 170 cm = 400–530 mL', () => {
    const vt = tidalVolumeRange(pbw('M', 170))!;
    expect(roundToStep(vt.low, 10)).toBe(400);
    expect(roundToStep(vt.high, 10)).toBe(530);
  });

  it('BSA 170 cm, 72 kg = 1.84', () => {
    expect(bsa(170, 72)).toBeCloseTo(1.8439, 4);
    expect(roundHalfUp(bsa(170, 72)!, 2)).toBe(1.84);
  });
});

describe('missing or ineligible input gives null, never 0', () => {
  it('handles missing values', () => {
    expect(bmi(undefined, 170)).toBeNull();
    expect(bmi(72, null)).toBeNull();
    expect(bmi(72, 0)).toBeNull();
    expect(bsa(170, undefined)).toBeNull();
    expect(pbw('M', undefined)).toBeNull();
    expect(tidalVolumeRange(null)).toBeNull();
  });

  it('PBW only for sex M/F and adults or unknown age', () => {
    expect(pbw('O', 170)).toBeNull();
    expect(pbw(undefined, 170)).toBeNull();
    expect(pbw('M', 170, { value: 17, unit: 'y' })).toBeNull();
    expect(pbw('M', 170, { value: 8, unit: 'm' })).toBeNull();
    expect(pbw('M', 170, { value: 18, unit: 'y' })).toBeCloseTo(66.016, 6);
  });
});

describe('latestAnthro', () => {
  const row = (p: Partial<Anthro>): Anthro => ({
    id: Math.random().toString(),
    createdAt: 0,
    updatedAt: 0,
    patientId: 'p',
    at: 0,
    kind: 'weight',
    value: 70,
    method: 'measured',
    ...p,
  });

  it('takes the most recent live entry of the kind, any method', () => {
    const rows = [
      row({ at: 100, value: 70 }),
      row({ at: 300, value: 72, method: 'estimated' }),
      row({ at: 400, value: 99, deletedAt: 500 }),
      row({ at: 500, kind: 'height', value: 170 }),
    ];
    expect(latestAnthro(rows, 'weight')?.value).toBe(72);
    expect(latestAnthro(rows, 'height')?.value).toBe(170);
    expect(latestAnthro([], 'weight')).toBeNull();
  });
});
