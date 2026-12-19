import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import {
  ActiveVisitExistsError,
  InvalidMrNoError,
  MrNoTakenError,
  addAnthro,
  admit,
  changeMrNo,
  createPatient,
  deleteVisit,
  purgeTrash,
  restorePatient,
  restoreRecord,
  restoreVisit,
  softDeleteRecord,
  startVisit,
  updatePatient,
  updateVisit,
} from './repo';
import { DAY, HOUR } from '../lib/time';
import { resetDb } from '../test/db';

const NOW = Date.UTC(2026, 11, 19, 8, 30); // 19 Dec 2026 14:00 IST

beforeEach(resetDb);

async function patientWithVisit(mrNo = '123456') {
  const p = await createPatient({ mrNo, name: 'Test', sex: 'M' }, NOW);
  const v = await startVisit(p.id, { arrivalAt: NOW - 2 * HOUR, bed: 'R2', triage: 'RED' }, NOW);
  return { p, v };
}

describe('patients and visits', () => {
  it('creates a patient and a visit with defaults', async () => {
    const { p, v } = await patientWithVisit();
    expect(p).toMatchObject({
      mrNo: '123456',
      isTempId: false,
      allergies: { status: 'unknown' },
      comorbidities: [],
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(v).toMatchObject({
      patientId: p.id,
      status: 'active',
      mlc: false,
      complaints: [],
      monitorEveryMin: 60,
      news2Scale: 1,
    });
    expect(v.exam.piccle.pallor).toBe('na');
    expect(await db.visits.count()).toBe(1);
  });

  it('stores MR No. trimmed, uppercase, without spaces', async () => {
    const p = await createPatient({ mrNo: '  ab-12 34 ' }, NOW);
    expect(p.mrNo).toBe('AB-1234');
  });

  it('rejects invalid MR Nos.', async () => {
    await expect(createPatient({ mrNo: 'AB#12' }, NOW)).rejects.toBeInstanceOf(InvalidMrNoError);
  });

  it('MR uniqueness ignores case and spaces', async () => {
    await createPatient({ mrNo: '123456' }, NOW);
    await expect(createPatient({ mrNo: ' 123 456' }, NOW)).rejects.toBeInstanceOf(MrNoTakenError);
    await createPatient({ mrNo: 'ab-12' }, NOW);
    await expect(createPatient({ mrNo: 'AB-12' }, NOW)).rejects.toBeInstanceOf(MrNoTakenError);
  });

  it('only one active visit per patient', async () => {
    const { p, v } = await patientWithVisit();
    const err = await startVisit(p.id, { arrivalAt: NOW }, NOW).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ActiveVisitExistsError);
    expect((err as ActiveVisitExistsError).visitId).toBe(v.id);
    await updateVisit(v.id, { status: 'closed' }, NOW);
    await expect(startVisit(p.id, { arrivalAt: NOW }, NOW)).resolves.toBeTruthy();
  });
});

describe('temporary IDs and Change MR No.', () => {
  it('numbers temp IDs per day', async () => {
    const a = await createPatient({}, NOW);
    const b = await createPatient({ mrNo: ' ' }, NOW);
    expect(a.mrNo).toBe('TMP-261219-01');
    expect(b.mrNo).toBe('TMP-261219-02');
    expect(a.isTempId).toBe(true);
    const next = await createPatient({}, NOW + DAY);
    expect(next.mrNo).toBe('TMP-261220-01');
  });

  it('changing the MR No. re-keys nothing else', async () => {
    const p = await createPatient({}, NOW);
    const v = await startVisit(p.id, { arrivalAt: NOW }, NOW);
    const w = await addAnthro(
      { patientId: p.id, visitId: v.id, at: NOW, kind: 'weight', value: 72, method: 'measured' },
      NOW,
    );
    const changed = await changeMrNo(p.id, '654321', NOW + 1000);
    expect(changed).toMatchObject({ id: p.id, mrNo: '654321', isTempId: false });
    expect((await db.visits.get(v.id))?.patientId).toBe(p.id);
    expect((await db.anthro.get(w.id))?.patientId).toBe(p.id);
    expect(await db.visits.get(v.id)).toEqual(v);
    const audit = await db.audit.where('[table+recordId]').equals(['patients', p.id]).toArray();
    expect(audit).toHaveLength(1);
    expect((audit[0]?.before as { mrNo: string }).mrNo).toBe('TMP-261219-01');
  });

  it('cannot change to an MR No. another patient owns', async () => {
    await createPatient({ mrNo: '111111' }, NOW);
    const p = await createPatient({}, NOW);
    await expect(changeMrNo(p.id, '111 111', NOW)).rejects.toBeInstanceOf(MrNoTakenError);
  });
});

describe('audit', () => {
  it('writes an audit row with the previous version on every update', async () => {
    const { p } = await patientWithVisit();
    await updatePatient(p.id, { name: 'Second' }, NOW);
    await updatePatient(p.id, { name: 'Third' }, NOW); // same clock: updatedAt still moves on
    const rows = await db.audit.where('[table+recordId]').equals(['patients', p.id]).sortBy('seq');
    expect(rows.map((r) => (r.before as { name: string }).name)).toEqual(['Test', 'Second']);
    const now = await db.patients.get(p.id);
    expect(now?.name).toBe('Third');
    expect(now?.updatedAt).toBe(NOW + 2);
  });

  it('a patch key set to undefined removes the field', async () => {
    const { v } = await patientWithVisit();
    const after = await updateVisit(v.id, { bed: undefined }, NOW + 5);
    expect('bed' in after).toBe(false);
  });
});

describe('soft delete and restore', () => {
  it('deleting the only visit also trashes the patient; Undo restores both', async () => {
    const { p, v } = await patientWithVisit();
    const res = await deleteVisit(v.id, NOW + 10);
    expect(res.patientDeleted).toBe(true);
    expect((await db.visits.get(v.id))?.deletedAt).toBe(NOW + 10);
    expect((await db.patients.get(p.id))?.deletedAt).toBe(NOW + 10);

    // A trashed patient still owns the MR No.
    const err = await createPatient({ mrNo: '123456' }, NOW).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MrNoTakenError);
    expect((err as MrNoTakenError).isDeleted).toBe(true);

    await restoreVisit(v.id, NOW + 20);
    expect((await db.visits.get(v.id))?.deletedAt).toBeUndefined();
    expect((await db.patients.get(p.id))?.deletedAt).toBeUndefined();
  });

  it('keeps the patient when other visits remain', async () => {
    const { p, v } = await patientWithVisit();
    await updateVisit(v.id, { status: 'closed' }, NOW);
    const v2 = await startVisit(p.id, { arrivalAt: NOW }, NOW);
    expect((await deleteVisit(v2.id, NOW + 1)).patientDeleted).toBe(false);
    expect((await db.patients.get(p.id))?.deletedAt).toBeUndefined();
  });

  it('restorePatient brings back the visits trashed with it', async () => {
    const { p, v } = await patientWithVisit();
    await deleteVisit(v.id, NOW + 10);
    await restorePatient(p.id, NOW + 20);
    expect((await db.visits.get(v.id))?.deletedAt).toBeUndefined();
  });
});

describe('Trash purge', () => {
  it('hard-deletes items trashed more than 30 days ago, with their rows and history', async () => {
    const { p, v } = await patientWithVisit();
    await addAnthro(
      { patientId: p.id, at: NOW, kind: 'weight', value: 72, method: 'measured' },
      NOW,
    );
    await db.vitals.add({
      id: 'vit1',
      createdAt: NOW,
      updatedAt: NOW,
      visitId: v.id,
      at: NOW,
      hr: 90,
    });
    await updatePatient(p.id, { name: 'Edited' }, NOW);
    const deletedAt = NOW + HOUR;
    await deleteVisit(v.id, deletedAt);

    expect(await purgeTrash(deletedAt + 29 * DAY)).toBe(0);
    expect(await db.visits.count()).toBe(1);

    const purged = await purgeTrash(deletedAt + 30 * DAY);
    expect(purged).toBe(4); // patient, visit, weight, vitals
    expect(await db.patients.count()).toBe(0);
    expect(await db.visits.count()).toBe(0);
    expect(await db.anthro.count()).toBe(0);
    expect(await db.vitals.count()).toBe(0);
    expect(await db.audit.count()).toBe(0);
  });

  it('leaves live records alone', async () => {
    await patientWithVisit();
    expect(await purgeTrash(NOW + 365 * DAY)).toBe(0);
    expect(await db.patients.count()).toBe(1);
  });
});

describe('review fixes', () => {
  it('never reuses a temp ID after it was changed to a real MR No.', async () => {
    const a = await createPatient({}, NOW);
    expect(a.mrNo).toBe('TMP-261219-01');
    await changeMrNo(a.id, '555555', NOW + 1);
    const b = await createPatient({}, NOW + 2);
    expect(b.mrNo).toBe('TMP-261219-02');
    // A new day starts again at 01.
    const c = await createPatient({}, NOW + DAY);
    expect(c.mrNo).toBe('TMP-261220-01');
  });

  it('a save that changes nothing writes no audit row and keeps updatedAt', async () => {
    const { p } = await patientWithVisit();
    const same = await updatePatient(p.id, { name: 'Test', sex: 'M' }, NOW + 5);
    expect(same.updatedAt).toBe(p.updatedAt);
    expect(await db.audit.count()).toBe(0);
  });

  it('soft delete and restore of a weight each write an audit row', async () => {
    const { p, v } = await patientWithVisit();
    const a = await addAnthro(
      { patientId: p.id, visitId: v.id, at: NOW, kind: 'weight', value: 72, method: 'measured' },
      NOW,
    );
    await softDeleteRecord('anthro', a.id, NOW + 1);
    expect((await db.anthro.get(a.id))?.deletedAt).toBe(NOW + 1);
    await restoreRecord('anthro', a.id, NOW + 2);
    expect((await db.anthro.get(a.id))?.deletedAt).toBeUndefined();
    const audit = (await db.audit.toArray()).filter((r) => r.recordId === a.id);
    expect(audit).toHaveLength(2);
    expect(audit[0]?.before).toMatchObject({ value: 72 });
  });

  it('admit creates patient, visit and anthro together', async () => {
    const { patient, visit } = await admit(
      {
        patient: { mrNo: '123456', name: 'A' },
        visit: { arrivalAt: NOW },
        anthro: [{ kind: 'weight', value: 70, method: 'measured' }],
      },
      NOW,
      { monitorEveryMin: 60 },
    );
    expect(visit.patientId).toBe(patient.id);
    expect((await db.anthro.toArray()).filter((r) => r.visitId === visit.id)).toHaveLength(1);
  });

  it('admit for a known patient with an active visit changes nothing', async () => {
    const { p, v } = await patientWithVisit();
    await expect(
      admit(
        { patientId: p.id, patient: { name: 'Changed' }, visit: { arrivalAt: NOW }, anthro: [] },
        NOW + 1,
        { monitorEveryMin: 60 },
      ),
    ).rejects.toMatchObject({ visitId: v.id });
    expect((await db.patients.get(p.id))?.name).toBe('Test');
    expect(await db.audit.count()).toBe(0);
  });

  it('admit rolls back the new patient if the visit fails', async () => {
    await createPatient({ mrNo: '111111' }, NOW);
    await expect(
      admit({ patient: { mrNo: '111111' }, visit: { arrivalAt: NOW }, anthro: [] }, NOW, {
        monitorEveryMin: 60,
      }),
    ).rejects.toBeInstanceOf(MrNoTakenError);
    expect(await db.patients.count()).toBe(1);
    expect(await db.visits.count()).toBe(0);
  });
});
