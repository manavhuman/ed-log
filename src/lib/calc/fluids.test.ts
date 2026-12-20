import { describe, expect, it } from 'vitest';
import {
  fluidDayOutputWindow,
  fluidDayWindow,
  formatNet,
  hourWindow,
  inWindow,
  ioTotals,
  rollingWindow,
  sinceArrivalWindow,
  sixHourUrineFlag,
  urineFlagText,
  uoMlKgH,
  windowHours,
  type IoData,
} from './fluids';
import { infusionVolumeMl } from './infusion';
import { formatFixed } from './units';
import { HOUR } from '../time';
import * as demo from '../../test/fixtures/demo001';

const data: IoData = {
  fluids: demo.fluids,
  treatments: demo.treatments,
  infusions: demo.infusions,
  capAt: demo.NOW,
};

describe('DEMO-001 at 14:00 (SPEC §7.4)', () => {
  it('In 1451 · Out 210 · Net +1241', () => {
    const io = ioTotals(data, sinceArrivalWindow(demo.ARRIVAL, demo.NOW));
    expect(io.inMl).toBeCloseTo(1451, 6);
    expect(io.outMl).toBe(210);
    expect(formatNet(io.netMl!)).toBe('+1241');
  });
  it('RL infusion 425 mL, norad 26 mL', () => {
    expect(infusionVolumeMl(demo.rl, demo.ARRIVAL, demo.NOW, demo.NOW)).toBeCloseTo(425, 6);
    expect(infusionVolumeMl(demo.norad, demo.ARRIVAL, demo.NOW, demo.NOW)).toBeCloseTo(26, 6);
  });
  it('UO last 1 h 0.83 · since arrival 0.55 over 5.3 h', () => {
    const w1 = rollingWindow(demo.NOW, 1, demo.ARRIVAL);
    const last = ioTotals(data, w1);
    expect(last.urineMl).toBe(60); // the 13:00 entry is outside (13:00, 14:00]
    expect(formatFixed(uoMlKgH(last.urineMl, demo.WEIGHT, 1)!, 2)).toBe('0.83');
    const wa = sinceArrivalWindow(demo.ARRIVAL, demo.NOW);
    const hours = windowHours(wa, demo.NOW);
    expect(formatFixed(hours, 1)).toBe('5.3');
    expect(formatFixed(uoMlKgH(ioTotals(data, wa).urineMl, demo.WEIGHT, hours)!, 2)).toBe('0.55');
  });
  it('UO 40 mL in 1 h, 72 kg → 0.56', () => {
    expect(formatFixed(uoMlKgH(40, 72, 1)!, 2)).toBe('0.56');
  });
});

describe('windows', () => {
  it('hour buckets are [start, end)', () => {
    const w = hourWindow(demo.t(12));
    expect(inWindow(demo.t(12), w)).toBe(true);
    expect(inWindow(demo.t(13), w)).toBe(false);
  });
  it('rolling windows are (now − N h, now] and never before arrival', () => {
    const w = rollingWindow(demo.NOW, 6, demo.ARRIVAL);
    expect(w.from).toBe(demo.ARRIVAL);
    expect(inWindow(demo.ARRIVAL, w)).toBe(true);
    const w2 = rollingWindow(demo.NOW, 1, demo.ARRIVAL);
    expect(inWindow(demo.t(13), w2)).toBe(false);
    expect(inWindow(demo.NOW, w2)).toBe(true);
  });
  it('fluid day 08:00 → 08:00; boundary output belongs to the ending day', () => {
    const day = fluidDayWindow(demo.t(14), '08:00');
    expect(day.from).toBe(demo.t(8));
    expect(day.to).toBe(demo.t(8) + 24 * HOUR);
    const early = fluidDayWindow(demo.t(7, 59), '08:00');
    expect(early.from).toBe(demo.t(8) - 24 * HOUR);
    const prev = fluidDayOutputWindow(early);
    const out = { at: demo.t(8), dir: 'out' as const, kind: 'Urine', volumeMl: 100 };
    const inn = { at: demo.t(8), dir: 'in' as const, kind: 'IV', volumeMl: 100 };
    const d = { fluids: [out, inn], treatments: [], infusions: [], capAt: demo.NOW };
    expect(ioTotals(d, early, prev)).toMatchObject({ inMl: null, outMl: 100 });
    expect(ioTotals(d, day, fluidDayOutputWindow(day))).toMatchObject({ inMl: 100, outMl: null });
  });
  it('nothing logged is null, not 0; 0 mL is 0', () => {
    const empty = { fluids: [], treatments: [], infusions: [], capAt: demo.NOW };
    const io = ioTotals(empty, sinceArrivalWindow(demo.ARRIVAL, demo.NOW));
    expect(io).toMatchObject({ inMl: null, outMl: null, netMl: null, urineMl: null });
    const zero = {
      ...empty,
      fluids: [{ at: demo.t(10), dir: 'out' as const, kind: 'Urine', volumeMl: 0 }],
    };
    expect(ioTotals(zero, sinceArrivalWindow(demo.ARRIVAL, demo.NOW)).urineMl).toBe(0);
    expect(uoMlKgH(null, 72, 1)).toBeNull();
    expect(uoMlKgH(40, null, 1)).toBeNull();
  });
  it('closed visits stop at the disposition time', () => {
    const closed = { ...data, capAt: demo.t(12) };
    const io = ioTotals(closed, sinceArrivalWindow(demo.ARRIVAL, demo.NOW));
    // bolus 1000 + RL 10–12 (200) + norad 9:40–12 (14) ; urine 20+35+45
    expect(io.inMl).toBeCloseTo(1214, 6);
    expect(io.outMl).toBe(100);
  });
});

describe('6-hour urine flag', () => {
  it('only after 6 h in ED', () => {
    expect(sixHourUrineFlag(data, demo.ARRIVAL, demo.WEIGHT)).toBeNull();
  });
  it('flags < 0.5 mL/kg/h over the last 6 h', () => {
    const later = { ...data, capAt: demo.t(15) };
    // (09:00, 15:00]: 20+35+45+50+60 = 210 → 210/72/6 = 0.49
    expect(sixHourUrineFlag(later, demo.ARRIVAL, demo.WEIGHT)).toBe('low');
    expect(sixHourUrineFlag(later, demo.ARRIVAL, 60)).toBeNull(); // 0.58
    expect(sixHourUrineFlag(later, demo.ARRIVAL, null)).toBeNull();
    // No urine at all in the last 6 h → "none", even without a weight.
    const dry = { ...later, fluids: later.fluids.filter((f) => f.dir !== 'out') };
    expect(sixHourUrineFlag(dry, demo.ARRIVAL, null)).toBe('none');
    // Urine logged as 0 mL (anuria) → "low", even without a weight.
    const anuric = {
      ...later,
      fluids: later.fluids.map((f) => (f.dir === 'out' ? { ...f, volumeMl: 0 } : f)),
    };
    expect(sixHourUrineFlag(anuric, demo.ARRIVAL, null)).toBe('low');
    expect(urineFlagText('none')).toBe('No urine logged in last 6 h');
  });
});
