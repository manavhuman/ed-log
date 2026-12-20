import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { EdLogDb } from './schema';

const NAME = 'edlog-migration-test';
afterEach(() => Dexie.delete(NAME));

describe('schema migrations', () => {
  it('v1 → v2 keeps existing rows and adds the labs table', async () => {
    // A version 1 database as Phase 0–3 created it.
    const v1 = new Dexie(NAME);
    v1.version(1).stores({
      patients: 'id, &mrNo, updatedAt',
      visits: 'id, patientId, arrivalAt, status, updatedAt',
      investigations: 'id, visitId, status',
    });
    await v1.open();
    await v1.table('patients').add({ id: 'p1', mrNo: '123456', createdAt: 1, updatedAt: 1 });
    await v1.table('investigations').add({ id: 'i1', visitId: 'v1', status: 'ordered' });
    v1.close();

    const v2 = new EdLogDb(NAME);
    await v2.open();
    expect(v2.verno).toBe(2);
    expect((await v2.patients.get('p1'))?.mrNo).toBe('123456');
    expect((await v2.investigations.get('i1'))?.status).toBe('ordered');
    expect(await v2.labs.count()).toBe(0);
    await v2.labs.add({
      id: 'l1',
      visitId: 'v1',
      at: 5,
      panel: 'RFT',
      values: { urea: 86 },
      investigationId: 'i1',
      resultText: 'urea 86',
      createdAt: 5,
      updatedAt: 5,
    });
    expect(await v2.labs.where('visitId').equals('v1').count()).toBe(1);
    v2.close();
  });
});
