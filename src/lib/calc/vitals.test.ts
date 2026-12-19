import { describe, expect, it } from 'vitest';
import { ageInYears, cToF, formatGcs, fToC, gcsTotal, map, mgdlToMmol, shockIndex } from './vitals';
import { formatFixed } from './units';

describe('vitals maths (SPEC §7.4)', () => {
  it('MAP', () => {
    expect(map(82, 50)).toBeCloseTo(60.6667, 4);
    expect(formatFixed(map(82, 50)!, 0)).toBe('61');
    expect(map(120, 80)).toBeCloseTo(93.3333, 4);
    expect(formatFixed(map(120, 80)!, 0)).toBe('93');
    expect(map(120, undefined)).toBeNull();
  });
  it('shock index', () => {
    expect(formatFixed(shockIndex(124, 82)!, 2)).toBe('1.51');
    expect(shockIndex(124, 0)).toBeNull();
    expect(shockIndex(undefined, 82)).toBeNull();
  });
  it('temperature conversions', () => {
    const c = fToC(101.8);
    expect(c).toBeCloseTo(38.7778, 4);
    expect(formatFixed(c, 1)).toBe('38.8');
    expect(formatFixed(cToF(c), 1)).toBe('101.8');
    expect(formatFixed(cToF(38.4), 1)).toBe('101.1');
    expect(formatFixed(cToF(37.9), 1)).toBe('100.2');
    expect(formatFixed(cToF(37.6), 1)).toBe('99.7');
  });
  it('glucose', () => {
    expect(mgdlToMmol(180)).toBeCloseTo(10, 6);
  });
  it('GCS', () => {
    expect(formatGcs({ e: 3, v: 4, m: 6 })).toBe('13 (E3V4M6)');
    expect(gcsTotal({ e: 3, v: 4, m: 6 })?.total).toBe(13);
    expect(formatGcs({ e: 2, v: 'T', m: 5 })).toBe('7T (E2VTM5)');
    expect(formatGcs({ e: 4, v: 5, m: 6 })).toBe('15');
    expect(formatGcs({ e: 4, m: 6 })).toBeNull();
  });
  it('age in years', () => {
    expect(ageInYears({ value: 6, unit: 'm' })).toBe(0.5);
    expect(ageInYears(undefined)).toBeNull();
  });
});
