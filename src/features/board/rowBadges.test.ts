import { describe, expect, it } from 'vitest';
import { rowBadges } from './rowBadges';
import type { Infusion, Investigation, PlanItem, Visit, Vitals } from '../../db/types';
import { HOUR, MINUTE } from '../../lib/time';
import * as demo from '../../test/fixtures/demo001';

const base = { createdAt: 0, updatedAt: 0 };
const visit = {
  ...base,
  id: 'v1',
  patientId: 'p1',
  arrivalAt: demo.ARRIVAL,
  status: 'active',
  monitorEveryMin: 60,
  news2Scale: 1,
  mlc: false,
  complaints: [],
  exam: { piccle: {} },
} as unknown as Visit;
const vitals = demo.vitals.map((v, i) => ({ ...base, id: `s${i}`, ...v })) as Vitals[];
const infusions = demo.infusions.map((v, i) => ({ ...base, id: `i${i}`, ...v })) as Infusion[];

function mon(sets: Vitals[], pending: { plan?: PlanItem[]; inv?: Investigation[] } = {}) {
  return {
    vitalsByVisit: new Map([['v1', sets]]),
    infusionsByVisit: new Map([['v1', infusions]]),
    weightByPatient: new Map([['p1', 72]]),
    planByVisit: new Map([['v1', pending.plan ?? []]]),
    investigationsByVisit: new Map([['v1', pending.inv ?? []]]),
  };
}

describe('board badges (SPEC §5.1, §6.2)', () => {
  it('DEMO-001 at 14:00: NEWS2 5, norad chip, nothing due yet', () => {
    const b = rowBadges(visit, 'p1', mon(vitals), demo.NOW);
    expect(b.news2).toEqual({ label: 'NEWS2 5', tone: 'amber' });
    expect(b.infusions).toEqual(['Norad 0.22']);
    expect(b.due).toBeNull();
  });
  it('latest set incomplete → last complete score with its time', () => {
    const b = rowBadges(visit, 'p1', mon(vitals.slice(0, 6)), demo.t(13, 10));
    expect(b.news2?.label).toBe('NEWS2 6 @12:00');
  });
  it('due / overdue / no vitals', () => {
    expect(rowBadges(visit, 'p1', mon(vitals), demo.NOW + 50 * MINUTE).due).toEqual({
      label: 'due in 10m',
      tone: 'neutral',
    });
    expect(rowBadges(visit, 'p1', mon(vitals), demo.NOW + HOUR + 40 * MINUTE).due).toEqual({
      label: 'overdue 40m',
      tone: 'red',
    });
    expect(rowBadges(visit, 'p1', mon([]), demo.NOW).due?.label).toBe('no vitals');
  });
  it('⏳ counts pending plan items and unresulted investigations', () => {
    const plan = [
      { ...base, id: 'a', visitId: 'v1', text: 'x', status: 'pending', order: 0 },
      { ...base, id: 'b', visitId: 'v1', text: 'y', status: 'done', order: 1, doneAt: 1 },
    ] as PlanItem[];
    const inv = [
      { ...base, id: 'c', visitId: 'v1', name: 'CXR', status: 'awaiting', statusAt: 1 },
      {
        ...base,
        id: 'd',
        visitId: 'v1',
        name: 'CBC',
        status: 'resulted',
        statusAt: 1,
        result: 'ok',
      },
    ] as Investigation[];
    expect(rowBadges(visit, 'p1', mon(vitals, { plan, inv }), demo.NOW).pending).toBe(2);
  });
  it('closed visits get no badges', () => {
    const closed = { ...visit, status: 'closed' } as Visit;
    expect(rowBadges(closed, 'p1', mon(vitals), demo.NOW)).toEqual({
      due: null,
      news2: null,
      pending: 0,
      infusions: [],
    });
  });
});
