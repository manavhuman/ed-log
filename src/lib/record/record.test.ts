import { describe, expect, it } from 'vitest';
import {
  boardSummary,
  checkEventTime,
  dispositionLine,
  nextDiagnosisStatus,
  nextInvestigationStatus,
  pendingCount,
  sortInvestigations,
  sortPlan,
} from './record';
import { aiimsRedCriteria, triageHint } from './triageHint';
import type { Diagnosis, Investigation, PlanItem, Visit } from '../../db/types';
import { ARRIVAL, NOW, t, vitals } from '../../test/fixtures/demo001';

const base = { createdAt: 0, updatedAt: 0 };
const plan = (id: string, status: PlanItem['status'], order: number, doneAt?: number) =>
  ({ ...base, id, visitId: 'v', text: id, status, order, doneAt }) as PlanItem;
const inv = (id: string, status: Investigation['status'], statusAt: number) =>
  ({ ...base, id, visitId: 'v', name: id, status, statusAt }) as Investigation;

describe('status cycles', () => {
  it('diagnosis: provisional → working → final → ruled out → provisional', () => {
    expect(nextDiagnosisStatus('provisional')).toBe('working');
    expect(nextDiagnosisStatus('working')).toBe('final');
    expect(nextDiagnosisStatus('final')).toBe('ruled out');
    expect(nextDiagnosisStatus('ruled out')).toBe('provisional');
  });
  it('investigation: ordered → awaiting → resulted', () => {
    expect(nextInvestigationStatus('ordered')).toBe('awaiting');
    expect(nextInvestigationStatus('awaiting')).toBe('resulted');
    expect(nextInvestigationStatus('resulted')).toBeNull();
  });
});

describe('DEMO-001 lists', () => {
  const planItems = [
    plan('Blood C/S before antibiotics', 'done', 3, t(8, 55)),
    plan('Repeat ABG', 'pending', 0),
    plan('Titrate norad', 'pending', 1),
    plan('Old idea', 'cancelled', 4),
    plan('MICU', 'pending', 2),
  ];
  const invs = [
    inv('CXR', 'awaiting', t(9, 10)),
    inv('RFT', 'resulted', t(10, 40)),
    inv('ABG', 'resulted', t(9, 0)),
    inv('Blood C/S ×2', 'awaiting', t(8, 55)),
    inv('CBC', 'resulted', t(10, 10)),
  ];
  it('⏳ count = 3 pending plan + 2 awaiting investigations', () => {
    expect(pendingCount(planItems, invs)).toBe(5);
    expect(pendingCount([{ ...planItems[1]!, deletedAt: 1 }], [])).toBe(0);
  });
  it('plan: pending, done, cancelled', () => {
    expect(sortPlan(planItems).map((p) => p.id)).toEqual([
      'Repeat ABG',
      'Titrate norad',
      'MICU',
      'Blood C/S before antibiotics',
      'Old idea',
    ]);
  });
  it('investigations: pending oldest first, then resulted by time', () => {
    expect(sortInvestigations(invs).map((i) => i.id)).toEqual([
      'Blood C/S ×2',
      'CXR',
      'ABG',
      'CBC',
      'RFT',
    ]);
  });
});

describe('board summary and disposition', () => {
  const visit = { complaints: [{ text: 'Fever' }] } as unknown as Visit;
  const dx = (text: string, status: Diagnosis['status'], order: number) =>
    ({ ...base, id: text, visitId: 'v', text, status, order }) as Diagnosis;
  it('top diagnosis that is not ruled out, else first complaint', () => {
    expect(
      boardSummary(visit, [dx('AKI', 'provisional', 1), dx('Septic shock', 'working', 0)]),
    ).toBe('Septic shock');
    expect(boardSummary(visit, [dx('PE', 'ruled out', 0), dx('CAP', 'working', 1)])).toBe('CAP');
    expect(boardSummary(visit, [])).toBe('Fever');
  });
  it('disposition line and time checks', () => {
    expect(dispositionLine({ type: 'Admitted – ICU/HDU', to: 'MICU', at: t(14, 30) })).toBe(
      'Admitted – ICU/HDU (MICU) 14:30',
    );
    expect(dispositionLine({ type: 'Discharged', at: t(12, 0) })).toBe('Discharged 12:00');
    expect(checkEventTime(ARRIVAL - 1, ARRIVAL, NOW)).toMatch(/before arrival \(08:40\)/);
    expect(checkEventTime(NOW + 6 * 60_000, ARRIVAL, NOW)).toBeTruthy();
    expect(checkEventTime(NOW, ARRIVAL, NOW)).toBeUndefined();
    expect(checkEventTime(null, ARRIVAL, NOW)).toBeTruthy();
  });
});

describe('AIIMS triage hint (SPEC §5.2)', () => {
  it('DEMO-001 first set', () => {
    expect(aiimsRedCriteria(vitals[0]!)).toEqual([
      'RR > 22',
      'SpO2 < 90%',
      'HR > 120',
      'SBP < 90',
      'DBP < 60',
      'SI > 1',
    ]);
  });
  it('each boundary is strict', () => {
    expect(
      aiimsRedCriteria({ visitId: 'v', at: 0, rr: 22, spo2: 90, hr: 50, sbp: 90, dbp: 60 }),
    ).toEqual([]);
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, hr: 120, sbp: 130 })).toEqual([]);
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, rr: 9, hr: 49 })).toEqual([
      'RR < 10',
      'HR < 50',
    ]);
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, sbp: 221, dbp: 111 })).toEqual([
      'SBP > 220',
      'DBP > 110',
    ]);
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, hr: 100, sbp: 100 })).toEqual([]); // SI exactly 1
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, acvpu: 'P' })).toEqual(['ACVPU P']);
    expect(aiimsRedCriteria({ visitId: 'v', at: 0, acvpu: 'C' })).toEqual([]);
  });
  it('shows only for AIIMS, when triage isn’t RED', () => {
    const v = { visitId: 'v', at: 0, sbp: 80, hr: 110 };
    expect(triageHint(v, 'YELLOW', 'AIIMS')).toBe('Meets AIIMS red criteria: SBP < 90, SI > 1');
    expect(triageHint(v, undefined, 'AIIMS')).not.toBeNull();
    expect(triageHint(v, 'RED', 'AIIMS')).toBeNull();
    expect(triageHint(v, 'ESI2', 'AIIMS')).toBeNull();
    expect(triageHint(v, 'GREEN', 'ESI')).toBeNull();
    expect(triageHint(undefined, 'GREEN', 'AIIMS')).toBeNull();
  });
});
