import { describe, expect, it } from 'vitest';
import { dueLabel, vitalsDue } from './due';
import { HOUR, MINUTE } from '../time';

const last = 10 * HOUR;
const at = (offsetMin: number) => dueLabel(vitalsDue(last, 60, last + HOUR + offsetMin * MINUTE));

describe('vitals-due badge (SPEC §6.2)', () => {
  it('labels', () => {
    expect(dueLabel(vitalsDue(null, 60, 0))).toBe('no vitals');
    expect(at(-16)).toBeNull();
    expect(at(-15)).toBe('due in 15m');
    expect(at(-12)).toBe('due in 12m');
    expect(at(0)).toBe('due now');
    expect(at(15)).toBe('due now');
    expect(at(40)).toBe('overdue 40m');
    expect(at(80)).toBe('overdue 1h 20m');
  });
  it('states', () => {
    expect(vitalsDue(last, 60, last + 2 * HOUR).kind).toBe('overdue');
    expect(vitalsDue(last, 30, last + 20 * MINUTE).kind).toBe('soon');
  });
});

describe('what counts as a vitals set for the due badge', () => {
  it('a CBG- or pain-only entry does not reset the clock', async () => {
    const { lastObservationAt } = await import('./due');
    const sets = [
      { visitId: 'v', at: 1000, hr: 90 },
      { visitId: 'v', at: 2000, cbg: 180 },
      { visitId: 'v', at: 3000, pain: 4 },
    ];
    expect(lastObservationAt(sets)).toBe(1000);
    expect(lastObservationAt([{ visitId: 'v', at: 5, cbg: 'HI' as const }])).toBeNull();
  });
});
