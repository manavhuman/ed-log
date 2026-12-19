import { describe, expect, it } from 'vitest';
import {
  displayNews2,
  news2,
  scoreHr,
  scoreRr,
  scoreSbp,
  scoreSpo2Scale1,
  scoreSpo2Scale2,
  scoreTemp,
  type News2Context,
  type News2Input,
} from './news2';
import { fToC } from './vitals';

const S1: News2Context = { scale: 1 };
const base: News2Input = {
  rr: 18,
  spo2: 97,
  o2: { device: 'RA' },
  sbp: 128,
  hr: 84,
  acvpu: 'A',
  tempC: 37.0,
};

function score(v: News2Input, ctx = S1) {
  const r = news2(v, ctx);
  if (r.kind !== 'score') throw new Error(`expected a score, got ${r.kind}`);
  return r;
}

describe('NEWS2 vectors (SPEC §7.4)', () => {
  it('septic patient → 12, high', () => {
    const r = score({
      rr: 30,
      spo2: 88,
      o2: { device: 'RA' },
      sbp: 82,
      hr: 124,
      acvpu: 'A',
      tempC: fToC(101.8),
    });
    expect(r.total).toBe(12);
    expect(r.band).toBe('high');
  });
  it('normal → 0, low', () => {
    expect(score(base)).toMatchObject({ total: 0, band: 'low' });
  });
  it('consciousness V → 3, low–medium', () => {
    expect(score({ ...base, acvpu: 'V' })).toMatchObject({ total: 3, band: 'low–medium' });
  });
  it('scale 2 on O2 → 8, high', () => {
    const r = score(
      { rr: 22, spo2: 95, o2: { device: 'NP' }, sbp: 105, hr: 105, acvpu: 'A', tempC: 37.5 },
      { scale: 2 },
    );
    expect(r).toMatchObject({ total: 8, band: 'high' });
  });
  it('scale 2 on air, SpO2 93 → 0, low', () => {
    const r = score(
      { rr: 16, spo2: 93, o2: { device: 'RA' }, sbp: 115, hr: 88, acvpu: 'A', tempC: 36.5 },
      { scale: 2 },
    );
    expect(r).toMatchObject({ total: 0, band: 'low' });
  });
  it('medium band 5–6', () => {
    // RR 22 (2) + O2 (2) + HR 95 (1) = 5
    expect(score({ ...base, rr: 22, o2: { device: 'NP' }, hr: 95 })).toMatchObject({
      total: 5,
      band: 'medium',
    });
  });
});

describe('NEWS2 band boundaries', () => {
  it.each([
    [40, 3],
    [41, 1],
    [50, 1],
    [51, 0],
    [90, 0],
    [91, 1],
    [110, 1],
    [111, 2],
    [130, 2],
    [131, 3],
  ])('HR %i → %i', (hr, s) => expect(scoreHr(hr)).toBe(s));
  it.each([
    [90, 3],
    [91, 2],
    [100, 2],
    [101, 1],
    [110, 1],
    [111, 0],
    [219, 0],
    [220, 3],
  ])('SBP %i → %i', (sbp, s) => expect(scoreSbp(sbp)).toBe(s));
  it.each([
    [8, 3],
    [9, 1],
    [11, 1],
    [12, 0],
    [20, 0],
    [21, 2],
    [24, 2],
    [25, 3],
  ])('RR %i → %i', (rr, s) => expect(scoreRr(rr)).toBe(s));
  it.each([
    [91, 3],
    [92, 2],
    [93, 2],
    [94, 1],
    [95, 1],
    [96, 0],
  ])('SpO2 scale 1 %i → %i', (x, s) => expect(scoreSpo2Scale1(x)).toBe(s));
  it.each([
    [83, false, 3],
    [84, false, 2],
    [85, false, 2],
    [86, false, 1],
    [87, false, 1],
    [88, false, 0],
    [92, true, 0],
    [93, false, 0],
    [93, true, 1],
    [94, true, 1],
    [95, true, 2],
    [96, true, 2],
    [97, true, 3],
    [99, false, 0],
  ])('SpO2 scale 2 %i (O2 %s) → %i', (x, o2, s) => expect(scoreSpo2Scale2(x, o2)).toBe(s));
  it.each([
    [35.0, 3],
    [35.1, 1],
    [36.0, 1],
    [36.1, 0],
    [38.0, 0],
    [38.1, 1],
    [39.0, 1],
    [39.1, 2],
    [38.04, 0], // rounds to 38.0
    [38.05, 1], // rounds half-up to 38.1
  ])('Temp %f → %i', (t, s) => expect(scoreTemp(t)).toBe(s));
});

describe('NEWS2 rules', () => {
  it('incomplete lists what is missing', () => {
    expect(news2({ ...base, tempC: undefined, o2: undefined }, S1)).toEqual({
      kind: 'incomplete',
      missing: ['o2', 'temp'],
    });
  });
  it('consciousness from GCS when ACVPU is blank', () => {
    const r = score({ ...base, acvpu: undefined, gcs: { e: 4, v: 5, m: 6 } });
    expect(r.fromGcs).toBe(true);
    expect(r.parts.consciousness).toBe(0);
    expect(
      score({ ...base, acvpu: undefined, gcs: { e: 4, v: 4, m: 6 } }).parts.consciousness,
    ).toBe(3);
    expect(news2({ ...base, acvpu: undefined, gcs: { e: 4, v: 'T', m: 6 } }, S1).kind).toBe(
      'incomplete',
    );
  });
  it('n/a: under 16, pregnant, IMV', () => {
    expect(news2(base, { scale: 1, ageYears: 15 })).toMatchObject({ kind: 'na' });
    expect(news2(base, { scale: 1, ageYears: 16 }).kind).toBe('score');
    expect(news2(base, { scale: 1, pregnant: true })).toMatchObject({ kind: 'na' });
    expect(news2({ ...base, o2: { device: 'IMV' } }, S1)).toMatchObject({ kind: 'na' });
  });
  it('display: last complete score with its time when the latest set is incomplete', () => {
    const sets = [
      { ...base, at: 1000, rr: 22 }, // 2
      { at: 2000, hr: 100 },
    ];
    const d = displayNews2(sets, S1)!;
    expect(d.isLatest).toBe(false);
    expect(d.at).toBe(1000);
    expect(d.result).toMatchObject({ kind: 'score', total: 2 });
    expect(displayNews2([{ at: 1, hr: 90 }], S1)?.result.kind).toBe('incomplete');
    expect(displayNews2([], S1)).toBeNull();
  });
});

describe('DEMO-001 NEWS2 (SPEC §7.4)', () => {
  it('08:45 / 10:00 / 12:00 / 14:00 = 12 / 12 / 6 / 5; 09:00, 11:00, 13:00 incomplete', async () => {
    const demo = await import('../../test/fixtures/demo001');
    const scores = demo.vitals.map((v) => {
      const r = news2(v, S1);
      return r.kind === 'score' ? r.total : '–';
    });
    expect(scores).toEqual([12, '–', 12, '–', 6, '–', 5]);
  });
});
