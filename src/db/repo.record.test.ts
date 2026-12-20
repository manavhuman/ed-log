import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import {
  ActiveVisitExistsError,
  addDiagnosis,
  addInvestigation,
  addNote,
  addPlanItem,
  addTreatment,
  closeVisit,
  createPatient,
  moveItem,
  reopenVisit,
  setInvestigationStatus,
  setPlanStatus,
  softDeleteRecord,
  startInfusion,
  startVisit,
  stopInfusion,
  updateTreatment,
  ValidationError,
} from './repo';
import { pickText, toPayload } from '../lib/record/rx';
import { HOUR } from '../lib/time';
import { resetDb } from '../test/db';

const NOW = Date.UTC(2026, 11, 19, 8, 30);
beforeEach(resetDb);

async function visit() {
  const p = await createPatient({ mrNo: '123456' }, NOW);
  return startVisit(p.id, { arrivalAt: NOW - HOUR }, NOW);
}

describe('treatments and learned quick picks', () => {
  it('logs, learns, counts uses, and re-learns a removed pick', async () => {
    const v = await visit();
    const payload = toPayload({
      kind: 'drug',
      form: 'Inj',
      name: 'Ondansetron',
      dose: '4 mg',
      route: 'IV',
      freq: 'STAT',
    });
    const learn = { text: pickText(payload), payload };
    await addTreatment({ ...payload, visitId: v.id, at: NOW, learn }, NOW);
    await addTreatment({ ...payload, visitId: v.id, at: NOW + 1, learn }, NOW + 1);
    const picks = await db.quickPicks.toArray();
    expect(picks).toHaveLength(1);
    expect(picks[0]).toMatchObject({
      kind: 'drug',
      text: 'Inj. Ondansetron 4 mg IV STAT',
      uses: 2,
      lastUsedAt: NOW + 1,
    });
    await softDeleteRecord('quickPicks', picks[0]!.id, NOW + 2);
    await addTreatment({ ...payload, visitId: v.id, at: NOW + 3, learn }, NOW + 3);
    expect(await db.quickPicks.get(picks[0]!.id)).toMatchObject({ uses: 1 });
    expect((await db.quickPicks.get(picks[0]!.id))?.deletedAt).toBeUndefined();
    expect(await db.treatments.count()).toBe(3);
  });

  it('procedures learn as "procedure"; validation', async () => {
    const v = await visit();
    const p = toPayload({ kind: 'procedure', name: 'R IJV CVC', byMe: true });
    await addTreatment(
      {
        ...p,
        visitId: v.id,
        at: NOW,
        note: 'USG-guided',
        learn: { text: pickText(p), payload: p },
      },
      NOW,
    );
    expect((await db.quickPicks.toArray())[0]).toMatchObject({
      kind: 'procedure',
      text: 'R IJV CVC',
    });
    await expect(
      addTreatment({ kind: 'drug', name: '  ', visitId: v.id, at: NOW }, NOW),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      addTreatment({ kind: 'fluid', name: 'NS', volumeMl: 10001, visitId: v.id, at: NOW }, NOW),
    ).rejects.toBeInstanceOf(ValidationError);
    const t = (await db.treatments.toArray())[0]!;
    await updateTreatment(t.id, { note: undefined }, NOW + 1);
    expect((await db.treatments.get(t.id))?.note).toBeUndefined();
    expect(await db.audit.where('[table+recordId]').equals(['treatments', t.id]).count()).toBe(1);
  });
});

describe('diagnosis, plan, investigations, notes', () => {
  it('diagnoses get increasing order, can move, and are learned', async () => {
    const v = await visit();
    const a = await addDiagnosis(
      { visitId: v.id, text: 'Septic shock — ?CAP', status: 'working' },
      NOW,
    );
    const b = await addDiagnosis({ visitId: v.id, text: 'AKI' }, NOW);
    const c = await addDiagnosis({ visitId: v.id, text: 'T2DM' }, NOW);
    expect([a.order, b.order, c.order, b.status]).toEqual([0, 1, 2, 'provisional']);
    await moveItem('diagnoses', c.id, -1, NOW + 1);
    const order = async () =>
      (await db.diagnoses.toArray()).sort((x, y) => x.order - y.order).map((d) => d.text);
    expect(await order()).toEqual(['Septic shock — ?CAP', 'T2DM', 'AKI']);
    await moveItem('diagnoses', a.id, -1, NOW + 2); // already first: no change
    expect(await order()).toEqual(['Septic shock — ?CAP', 'T2DM', 'AKI']);
    expect(await db.quickPicks.where('kind').equals('diagnosis').count()).toBe(3);
  });

  it('plan: done is time-stamped, pending clears it, cancel keeps the row', async () => {
    const v = await visit();
    const p = await addPlanItem({ visitId: v.id, text: 'Blood C/S before antibiotics' }, NOW);
    await setPlanStatus(p.id, 'done', NOW + 5);
    expect(await db.planItems.get(p.id)).toMatchObject({ status: 'done', doneAt: NOW + 5 });
    await setPlanStatus(p.id, 'pending', NOW + 6);
    expect((await db.planItems.get(p.id))?.doneAt).toBeUndefined();
    await setPlanStatus(p.id, 'cancelled', NOW + 7);
    expect((await db.planItems.get(p.id))?.status).toBe('cancelled');
  });

  it('investigations: ordered → awaiting → resulted needs a result', async () => {
    const v = await visit();
    const i = await addInvestigation({ visitId: v.id, name: 'ABG' }, NOW);
    expect(i).toMatchObject({ status: 'ordered', statusAt: NOW });
    await setInvestigationStatus(i.id, { status: 'awaiting', at: NOW + 1 }, NOW + 1);
    await expect(
      setInvestigationStatus(i.id, { status: 'resulted', at: NOW + 2, result: ' ' }, NOW + 2),
    ).rejects.toBeInstanceOf(ValidationError);
    await setInvestigationStatus(
      i.id,
      { status: 'resulted', at: NOW + 3, result: 'pH 7.28, lactate 4.8', critical: true },
      NOW + 3,
    );
    expect(await db.investigations.get(i.id)).toMatchObject({
      status: 'resulted',
      statusAt: NOW + 3,
      result: 'pH 7.28, lactate 4.8',
      critical: true,
    });
    expect(await db.quickPicks.where('kind').equals('investigation').count()).toBe(1);
  });

  it('notes need text', async () => {
    const v = await visit();
    await expect(
      addNote({ visitId: v.id, at: NOW, kind: 'adverse', text: '' }, NOW),
    ).rejects.toBeInstanceOf(ValidationError);
    const n = await addNote({ visitId: v.id, at: NOW, kind: 'review', text: ' MICU team ' }, NOW);
    expect(n.text).toBe('MICU team');
  });
});

describe('close and reopen', () => {
  it('closes with a disposition and reopens; audit keeps the old one', async () => {
    const v = await visit();
    const { visit: closed } = await closeVisit(
      v.id,
      { type: 'Admitted – ICU/HDU', to: ' MICU ', at: NOW + HOUR, note: '' },
      NOW + HOUR,
    );
    expect(closed.status).toBe('closed');
    expect(closed.disposition).toEqual({ type: 'Admitted – ICU/HDU', to: 'MICU', at: NOW + HOUR });
    const open = await reopenVisit(v.id, NOW + 2 * HOUR);
    expect(open.status).toBe('active');
    expect(open.disposition).toBeUndefined();
    const audits = await db.audit.where('[table+recordId]').equals(['visits', v.id]).toArray();
    expect(audits.at(-1)?.before).toMatchObject({ status: 'closed' });
  });

  it('stops running infusions at the disposition time; Undo restarts them', async () => {
    const v = await visit();
    const running = await startInfusion(
      { visitId: v.id, label: 'Noradrenaline', rateMlH: 6, at: NOW - 30 * 60_000 },
      NOW,
    );
    const stopped = await startInfusion(
      { visitId: v.id, label: 'RL', rateMlH: 100, at: NOW - 50 * 60_000 },
      NOW,
    );
    await stopInfusion(stopped.id, NOW - 10 * 60_000, NOW);
    const { stoppedInfusionIds } = await closeVisit(
      v.id,
      { type: 'Discharged', at: NOW + HOUR },
      NOW + HOUR,
    );
    expect(stoppedInfusionIds).toEqual([running.id]);
    expect((await db.infusions.get(running.id))?.stoppedAt).toBe(NOW + HOUR);
    expect((await db.infusions.get(stopped.id))?.stoppedAt).toBe(NOW - 10 * 60_000);
    // A plain reopen keeps them stopped; Undo (with the ids) restarts.
    await reopenVisit(v.id, NOW + 2 * HOUR, stoppedInfusionIds);
    expect((await db.infusions.get(running.id))?.stoppedAt).toBeUndefined();
    expect((await db.infusions.get(stopped.id))?.stoppedAt).toBe(NOW - 10 * 60_000);
  });

  it('rejects a disposition before arrival, and a reopen when another visit is active', async () => {
    const v = await visit();
    await expect(
      closeVisit(v.id, { type: 'Discharged', at: NOW - 2 * HOUR }, NOW),
    ).rejects.toBeInstanceOf(ValidationError);
    await closeVisit(v.id, { type: 'Discharged', at: NOW }, NOW);
    await startVisit(v.patientId, { arrivalAt: NOW + HOUR }, NOW + HOUR);
    await expect(reopenVisit(v.id, NOW + 2 * HOUR)).rejects.toBeInstanceOf(ActiveVisitExistsError);
  });
});
