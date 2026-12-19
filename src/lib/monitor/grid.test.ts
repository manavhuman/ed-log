import { describe, expect, it } from 'vitest';
import { buildGrid, uoSeries, vitalsSeries } from './grid';
import { formatBp, formatCbg, formatO2, formatTemp, news2BadgeLabel, vitalsLine } from './format';
import { formatFixed } from '../calc/units';
import { news2 } from '../calc/news2';
import { HOUR } from '../time';
import * as demo from '../../test/fixtures/demo001';

const data = {
  fluids: demo.fluids,
  treatments: demo.treatments,
  infusions: demo.infusions,
  capAt: demo.NOW,
};

describe('monitor grid', () => {
  const rows = buildGrid(demo.vitals, data, demo.WEIGHT);
  it('one row per hour bucket with an entry, newest first', () => {
    expect(rows.map((r) => r.bucket)).toEqual([14, 13, 12, 11, 10, 9, 8].map((h) => demo.t(h)));
    expect(rows.at(-1)?.sets[0]?.at).toBe(demo.t(8, 45));
  });
  it('hour I/O: 12:00 row has RL 150 + norad 6, urine 45', () => {
    const r12 = rows.find((r) => r.bucket === demo.t(12))!;
    expect(r12.inMl).toBeCloseTo(156, 6);
    expect(r12.outMl).toBe(45);
    expect(formatFixed(r12.uo!, 2)).toBe('0.63');
    const r9 = rows.find((r) => r.bucket === demo.t(9))!;
    expect(r9.inMl).toBeCloseTo(1000 + 2, 6); // bolus + norad 09:40–10:00
    expect(r9.outMl).toBeNull();
    expect(r9.uo).toBeNull();
  });
  it('series', () => {
    const hr = vitalsSeries(demo.vitals, (v) => v.hr, demo.NOW - 12 * HOUR, demo.NOW);
    expect(hr.map((p) => p.value)).toEqual([124, 122, 116, 110, 104, 100, 96]);
    expect(uoSeries(rows, demo.WEIGHT, demo.NOW - 12 * HOUR, demo.NOW)).toHaveLength(5);
  });
});

describe('monitor formatting', () => {
  const v = demo.vitals[4]!; // 12:00
  it('mobile line', () => {
    expect(vitalsLine(v, { tempUnit: 'F', glucoseUnit: 'mg/dL' })).toBe(
      'HR 104 · BP 102/62 (75) · RR 24 · SpO2 96 HFNC · T 100.2 · CBG 224',
    );
  });
  it('pieces', () => {
    expect(formatO2(v.o2)).toBe('HFNC 40 L/min, FiO2 0.5');
    expect(formatO2({ device: 'RA' })).toBe('RA');
    expect(formatTemp(demo.vitals[0]!.tempC!, 'F')).toBe('101.8 °F');
    expect(formatTemp(38.4, 'C')).toBe('38.4 °C');
    expect(formatCbg('HI', 'mg/dL')).toBe('HI');
    expect(formatCbg(180, 'mmol/L')).toBe('10.0');
    expect(formatBp(82, 50)).toBe('82/50 (61)');
  });
  it('NEWS2 badge shows the time when not latest', () => {
    const r = news2(v, { scale: 1 });
    expect(news2BadgeLabel(r, demo.t(12), false)).toBe('NEWS2 6 @12:00');
    expect(news2BadgeLabel(r, demo.t(12), true)).toBe('NEWS2 6');
  });
});
