import { describe, expect, it } from 'vitest';
import {
  checkLabValue,
  cleanValues,
  derivedValues,
  effectiveRange,
  formatLabValue,
  groupIndian,
  labFlag,
  labResultText,
} from './labs';
import { ANALYTE_ORDER, LAB_PANELS, panelForInvestigation } from './catalog';

describe('formatting', () => {
  it('groups the Indian way', () => {
    expect(groupIndian(999)).toBe('999');
    expect(groupIndian(18400)).toBe('18,400');
    expect(groupIndian(120000)).toBe('1,20,000');
    expect(groupIndian(12345678)).toBe('1,23,45,678');
  });
  it('formats per analyte', () => {
    expect(formatLabValue('tlc', 18400)).toBe('18,400');
    expect(formatLabValue('plt', 1.9)).toBe('1.9 L');
    expect(formatLabValue('plt', 0.45)).toBe('0.45 L');
    expect(formatLabValue('ph', 7.3)).toBe('7.30');
    expect(formatLabValue('k', 4)).toBe('4.0');
    expect(formatLabValue('cr', 2.1)).toBe('2.1');
    expect(formatLabValue('urea', 86)).toBe('86');
    expect(formatLabValue('hb', 12.1)).toBe('12.1');
    expect(formatLabValue('be', -8.5)).toBe('-8.5');
  });
});

describe('ranges and flags', () => {
  it('uses sex-specific ranges; unknown sex gets the widest', () => {
    expect(effectiveRange('hb', 'M')).toEqual({ lo: 13, hi: 17 });
    expect(effectiveRange('hb', 'F')).toEqual({ lo: 12, hi: 15 });
    expect(effectiveRange('hb', undefined)).toEqual({ lo: 12, hi: 17 });
    expect(effectiveRange('na', 'F')).toEqual({ lo: 135, hi: 145 });
  });
  it('applies valid overrides only', () => {
    expect(effectiveRange('k', 'M', { k: { lo: 3.6, hi: 5.1 } })).toEqual({ lo: 3.6, hi: 5.1 });
    expect(effectiveRange('k', 'M', { k: { hi: Number.NaN } })).toEqual({ lo: 3.5, hi: 5 });
  });
  it('flags outside the range, not at the bounds', () => {
    expect(labFlag(5.4, { lo: 3.5, hi: 5 })).toBe('high');
    expect(labFlag(5, { lo: 3.5, hi: 5 })).toBeNull();
    expect(labFlag(3.4, { lo: 3.5, hi: 5 })).toBe('low');
    expect(labFlag(1.2, { hi: 2 })).toBeNull();
  });
  it('guards against typos', () => {
    expect(checkLabValue('plt', 190000)).toBe('Plt must be 0.01–20 lakh/µL');
    expect(checkLabValue('ph', 7.28)).toBeNull();
    expect(checkLabValue('fio2', 50)).toBe('FiO2 must be 0.21–1');
  });
});

describe('derived values', () => {
  it('anion gap and P/F need all inputs in the entry', () => {
    const d = derivedValues({ na: 136, cl: 100, hco3: 14, po2: 80, fio2: 0.5 });
    expect(d.map((x) => [x.label, x.value])).toEqual([
      ['AG', 22],
      ['P/F', 160],
    ]);
    expect(derivedValues({ na: 136, hco3: 14 })).toEqual([]);
  });
});

describe('result text', () => {
  it('matches the Appendix A style with flags', () => {
    expect(labResultText('CBC', { hb: 12.1, tlc: 18400, plt: 1.9 }, 'M')).toBe(
      'Hb 12.1 ↓, TLC 18,400 ↑, Plt 1.9 L',
    );
    expect(labResultText('RFT', { urea: 86, cr: 2.1 }, 'M')).toBe('urea 86 ↑, Cr 2.1 ↑');
    expect(
      labResultText('ABG', { ph: 7.28, pco2: 30, hco3: 14, lactate: 4.8, na: 136, cl: 100 }, 'M'),
    ).toBe('pH 7.28 ↓, pCO2 30 ↓, HCO3 14 ↓, lactate 4.8 ↑, Na 136, Cl 100, AG 22 ↑');
  });
  it('drops values that are not in the panel', () => {
    expect(cleanValues('RFT', { urea: 40, hb: 9, cr: Number.NaN })).toEqual({ urea: 40 });
  });
});

describe('catalogue', () => {
  it('maps investigation names to panels', () => {
    expect(panelForInvestigation(' cbc ')).toBe('CBC');
    expect(panelForInvestigation('PT/INR')).toBe('PT/INR');
    expect(panelForInvestigation('CXR')).toBeNull();
  });
  it('lists each analyte once', () => {
    const all = LAB_PANELS.flatMap((p) => p.analytes);
    expect(new Set(all).size).toBe(ANALYTE_ORDER.length);
  });
});
