import { describe, expect, it } from 'vitest';
import { checkHourly, emptyHourly, parseFio2, type HourlyContext } from './hourlyForm';
import { DAY, MINUTE, toDateTimeLocalValue } from '../../lib/time';

const NOW = Date.UTC(2026, 11, 19, 8, 30);
const ctx: HourlyContext = {
  now: NOW,
  arrivalAt: NOW - 3_600_000,
  tempUnit: 'F',
  runningLabels: ['rl'],
  rxFluidNames: ['ns'],
};
const form = (patch: Partial<ReturnType<typeof emptyHourly>>) => ({
  ...emptyHourly(NOW),
  ...patch,
});

describe('hourly entry validation (SPEC §6.1, §10)', () => {
  it('needs at least one value', () => {
    const r = checkHourly(emptyHourly(NOW), ctx);
    expect(r.errors.form).toBeTruthy();
    expect(r.entry).toBeNull();
  });

  it('maps values; temperature entered in °F is stored in °C', () => {
    const r = checkHourly(
      form({ hr: '124', sbp: '82', dbp: '50', temp: '101,8', o2Device: 'RA', urine: '0' }),
      ctx,
    );
    expect(r.entry?.vitals).toMatchObject({ hr: 124, sbp: 82, dbp: 50, o2: { device: 'RA' } });
    expect(r.entry?.vitals?.tempC).toBeCloseTo(38.7778, 4);
    expect(r.entry?.fluids).toEqual([{ dir: 'out', kind: 'Urine', volumeMl: 0 }]);
  });

  it('hard limits block saving', () => {
    const r = checkHourly(
      form({ hr: '72.5', sbp: '100', dbp: '110', rr: '81', spo2: '101', temp: '120', pain: '11' }),
      ctx,
    );
    expect(Object.keys(r.errors).sort()).toEqual(['dbp', 'hr', 'pain', 'rr', 'spo2', 'temp']);
    expect(r.entry).toBeNull();
    expect(checkHourly(form({ cbg: '5' }), ctx).errors.cbg).toBeTruthy();
    expect(checkHourly(form({ urine: '10001' }), ctx).errors.urine).toBeTruthy();
  });

  it('soft warnings allow saving', () => {
    const r = checkHourly(form({ hr: '190', sbp: '260', dbp: '120', urine: '2500' }), ctx);
    expect(Object.keys(r.warnings).sort()).toEqual(['hr', 'sbp', 'urine']);
    expect(r.entry).not.toBeNull();
    const t = checkHourly(form({ temp: '88', at: toDateTimeLocalValue(NOW - 2 * DAY) }), ctx);
    expect(t.warnings.temp).toBeTruthy(); // 31.1 °C
    expect(t.warnings.at).toBeTruthy();
  });

  it('time can’t be more than 5 minutes ahead', () => {
    const r = checkHourly(form({ hr: '80', at: toDateTimeLocalValue(NOW + 10 * MINUTE) }), ctx);
    expect(r.errors.at).toBeTruthy();
  });

  it('O2 flow/FiO2 by device; FiO2 accepts a percentage', () => {
    expect(parseFio2('0.5').value).toBe(0.5);
    expect(parseFio2('40').value).toBe(0.4);
    expect(parseFio2('0.1').error).toBeTruthy();
    const r = checkHourly(form({ o2Device: 'HFNC', flow: '40', fio2: '50' }), ctx);
    expect(r.entry?.vitals?.o2).toEqual({ device: 'HFNC', flowLpm: 40, fio2: 0.5 });
    const np = checkHourly(form({ o2Device: 'NP', flow: '2', fio2: '50' }), ctx);
    expect(np.entry?.vitals?.o2).toEqual({ device: 'NP', flowLpm: 2 });
  });

  it('CBG HI/LO', () => {
    expect(checkHourly(form({ cbgFlag: 'HI' }), ctx).entry?.vitals?.cbg).toBe('HI');
  });

  it('warns on double-counting', () => {
    const r = checkHourly(
      form({
        intake: [
          { key: 1, kind: 'IV', label: 'RL', ml: '100' },
          { key: 2, kind: 'IV', label: 'NS', ml: '500' },
          { key: 3, kind: 'Oral', label: 'Water', ml: '200' },
        ],
      }),
      ctx,
    );
    expect(r.warnings['in-1']).toBe('This infusion is already counted automatically.');
    expect(r.warnings['in-2']).toBe('Already counted from Rx.');
    expect(r.warnings['in-3']).toBeUndefined();
    expect(r.entry?.fluids).toHaveLength(3);
  });
});

describe('glucose unit', () => {
  it('mmol/L entry is stored in mg/dL', () => {
    const r = checkHourly(form({ cbg: '12,4' }), { ...ctx, glucoseUnit: 'mmol/L' });
    expect(r.entry?.vitals?.cbg).toBeCloseTo(223.2, 6);
    expect(checkHourly(form({ cbg: '0.2' }), { ...ctx, glucoseUnit: 'mmol/L' }).errors.cbg).toBe(
      '0.6–111 mmol/L',
    );
  });
});
