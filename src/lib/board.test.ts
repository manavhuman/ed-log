import { describe, expect, it } from 'vitest';
import { buildBoard, compareBeds } from './board';
import type { Patient, Triage, Visit } from '../db/types';
import { HOUR } from './time';

const NOW = Date.UTC(2026, 11, 19, 8, 30);

let n = 0;
function make(p: {
  triage?: Triage;
  bed?: string;
  hoursAgo: number;
  status?: 'active' | 'closed';
  name?: string;
  mr?: string;
  co?: string;
}) {
  n += 1;
  const patient: Patient = {
    id: `p${n}`,
    createdAt: 0,
    updatedAt: 0,
    mrNo: p.mr ?? `10000${n}`,
    isTempId: false,
    name: p.name,
    allergies: { status: 'unknown' },
    comorbidities: [],
  };
  const visit: Visit = {
    id: `v${n}`,
    createdAt: 0,
    updatedAt: 0,
    patientId: patient.id,
    arrivalAt: NOW - p.hoursAgo * HOUR,
    triage: p.triage,
    bed: p.bed,
    mlc: false,
    complaints: p.co ? [{ text: p.co }] : [],
    exam: {
      piccle: {
        pallor: 'na',
        icterus: 'na',
        cyanosis: 'na',
        clubbing: 'na',
        lymphadenopathy: 'na',
        oedema: 'na',
      },
    },
    monitorEveryMin: 60,
    news2Scale: 1,
    status: p.status ?? 'active',
  };
  return { patient, visit };
}

function board(
  items: ReturnType<typeof make>[],
  opts: Partial<Parameters<typeof buildBoard>[2]> = {},
) {
  return buildBoard(
    items.map((i) => i.visit),
    new Map(items.map((i) => [i.patient.id, i.patient])),
    { filter: 'active', query: '', sort: 'triage', now: NOW, ...opts },
  ).map((r) => r.visit.id);
}

describe('board', () => {
  const g = make({ triage: 'GREEN', hoursAgo: 7, bed: 'G1' });
  const y1 = make({ triage: 'YELLOW', hoursAgo: 2, bed: 'Y10', name: 'Asha', co: 'Fever' });
  const y2 = make({ triage: 'YELLOW', hoursAgo: 3, bed: 'Y2' });
  const r = make({ triage: 'RED', hoursAgo: 1, bed: 'R2', mr: '123456' });
  const none = make({ hoursAgo: 4 });
  const closed = make({ triage: 'RED', hoursAgo: 30, status: 'closed' });
  const all = [g, y1, y2, r, none, closed];

  it('sorts active by triage, then longest in ED', () => {
    expect(board(all)).toEqual([r.visit.id, y2.visit.id, y1.visit.id, g.visit.id, none.visit.id]);
  });

  it('can sort by bed (natural order, no bed last)', () => {
    expect(board(all, { sort: 'bed' })).toEqual([
      g.visit.id,
      r.visit.id,
      y2.visit.id,
      y1.visit.id,
      none.visit.id,
    ]);
  });

  it('filters closed / today / all', () => {
    expect(board(all, { filter: 'closed' })).toEqual([closed.visit.id]);
    expect(board(all, { filter: 'all' })).toHaveLength(6);
    expect(board(all, { filter: 'all' }).at(-1)).toBe(closed.visit.id);
    // Today (IST) = arrived after 00:00 on 19 Dec: 7 h ago was 07:00 → included; 30 h ago → not.
    expect(board(all, { filter: 'today' })).not.toContain(closed.visit.id);
  });

  it('searches MR No. (ignoring spaces), name, bed and complaint', () => {
    expect(board(all, { query: '123 456' })).toEqual([r.visit.id]);
    expect(board(all, { query: 'asha' })).toEqual([y1.visit.id]);
    expect(board(all, { query: 'y10' })).toEqual([y1.visit.id]);
    expect(board(all, { query: 'fev' })).toEqual([y1.visit.id]);
  });

  it('compares beds naturally', () => {
    expect(['R10', 'R2', undefined, 'A1'].sort(compareBeds)).toEqual([
      'A1',
      'R2',
      'R10',
      undefined,
    ]);
  });

  it('search finds a diagnosis', () => {
    const diagnoses = new Map([[r.visit.id, [{ text: 'Septic shock — ?CAP' }]]]);
    expect(board(all, { query: 'septic', diagnoses })).toEqual([r.visit.id]);
    expect(board(all, { query: 'septic' })).toEqual([]);
  });
});
