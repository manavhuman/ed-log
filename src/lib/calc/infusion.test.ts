import { describe, expect, it } from 'vitest';
import {
  convertAmount,
  doseUnitFits,
  formatDose,
  infusionDose,
  infusionVolumeMl,
  rateAt,
} from './infusion';
import { HOUR, MINUTE } from '../time';

describe('infusion dose (SPEC §7.3, §7.4)', () => {
  it('Norad 8 mg in 50 mL @ 6 mL/h, 72 kg → 0.22 mcg/kg/min', () => {
    const d = infusionDose(
      6,
      { drug: { amount: 8, unit: 'mg', inVolumeMl: 50 }, doseUnit: 'mcg/kg/min' },
      72,
    );
    expect(d?.kind).toBe('dose');
    if (d?.kind !== 'dose') return;
    expect(d.value).toBeCloseTo(0.22222, 5);
    expect(formatDose(d.value, d.unit)).toBe('0.22 mcg/kg/min');
  });
  it('Insulin 50 units in 50 mL @ 5 mL/h → 5.0 units/h', () => {
    const d = infusionDose(
      5,
      { drug: { amount: 50, unit: 'units', inVolumeMl: 50 }, doseUnit: 'units/h' },
      null,
    );
    expect(d).toMatchObject({ kind: 'dose' });
    if (d?.kind === 'dose') expect(formatDose(d.value, d.unit)).toBe('5.0 units/h');
  });
  it('other units', () => {
    const drug = { amount: 4, unit: 'mg' as const, inVolumeMl: 50 }; // 80 mcg/mL
    const at = (doseUnit: Parameters<typeof infusionDose>[1]['doseUnit']) => {
      const d = infusionDose(15, { drug, doseUnit }, 60);
      return d?.kind === 'dose' ? d.value : null;
    };
    expect(at('mcg/min')).toBeCloseTo(20, 6);
    expect(at('mcg/h')).toBeCloseTo(1200, 6);
    expect(at('mcg/kg/h')).toBeCloseTo(20, 6);
    expect(at('mg/h')).toBeCloseTo(1.2, 6);
    expect(at('mg/min')).toBeCloseTo(0.02, 6);
    expect(at('mg/kg/h')).toBeCloseTo(0.02, 6);
    const val = (d: ReturnType<typeof infusionDose>) => (d?.kind === 'dose' ? d.value : NaN);
    expect(
      val(
        infusionDose(
          10,
          { drug: { amount: 40, unit: 'units', inVolumeMl: 40 }, doseUnit: 'units/kg/h' },
          50,
        ),
      ),
    ).toBeCloseTo(0.2, 9);
    expect(
      val(
        infusionDose(
          12,
          { drug: { amount: 20, unit: 'units', inVolumeMl: 50 }, doseUnit: 'units/min' },
          null,
        ),
      ),
    ).toBeCloseTo(0.08, 9);
    expect(formatDose(0.08, 'units/min')).toBe('0.08 units/min');
    expect(formatDose(1.25, 'mg/h')).toBe('1.3 mg/h');
  });
  it('needs weight / unit mismatch / no drug', () => {
    const drug = { amount: 8, unit: 'mg' as const, inVolumeMl: 50 };
    expect(infusionDose(6, { drug, doseUnit: 'mcg/kg/min' }, null)).toEqual({
      kind: 'needs weight',
    });
    expect(
      infusionDose(6, { drug: { ...drug, unit: 'units' }, doseUnit: 'mcg/kg/min' }, 70),
    ).toEqual({ kind: 'unit mismatch' });
    expect(infusionDose(6, {}, 70)).toBeNull();
  });
  it('conversions', () => {
    expect(convertAmount(2, 'g', 'mg')).toBe(2000);
    expect(convertAmount(1, 'g', 'mcg')).toBe(1_000_000);
    expect(convertAmount(500, 'mcg', 'mg')).toBe(0.5);
    expect(convertAmount(10, 'mEq', 'mEq')).toBe(10);
    expect(doseUnitFits('units', 'mcg/kg/min')).toBe(false);
    expect(doseUnitFits('mcg', 'mg/h')).toBe(true);
  });
});

describe('rate log', () => {
  const t0 = 0;
  const rl = {
    rateLog: [
      { at: t0 + 2 * HOUR, rateMlH: 150 },
      { at: t0, rateMlH: 100 },
    ],
    stoppedAt: t0 + 3.5 * HOUR,
  };
  it('integrates segments up to stop (RL 100 → 150, stopped)', () => {
    expect(infusionVolumeMl(rl, t0, t0 + 10 * HOUR, t0 + 10 * HOUR)).toBeCloseTo(425, 6);
    expect(infusionVolumeMl(rl, t0 + HOUR, t0 + 2.5 * HOUR, t0 + 10 * HOUR)).toBeCloseTo(175, 6);
  });
  it('stops at capAt (now / disposition)', () => {
    const norad = { rateLog: [{ at: t0, rateMlH: 6 }] };
    expect(infusionVolumeMl(norad, t0, t0 + 99 * HOUR, t0 + 4 * HOUR + 20 * MINUTE)).toBeCloseTo(
      26,
      6,
    );
  });
  it('rateAt', () => {
    expect(rateAt(rl, t0 - 1)).toBeNull();
    expect(rateAt(rl, t0 + HOUR)).toBe(100);
    expect(rateAt(rl, t0 + 2 * HOUR)).toBe(150);
    expect(rateAt(rl, t0 + 3.5 * HOUR)).toBeNull();
  });
});
