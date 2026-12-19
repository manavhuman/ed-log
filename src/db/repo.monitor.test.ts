import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import {
  addHourlyEntry,
  changeInfusionRate,
  createPatient,
  editInfusion,
  EmptyEntryError,
  InfusionTimeError,
  removeHourlyEntry,
  startInfusion,
  startVisit,
  stopInfusion,
} from './repo';
import { HOUR, MINUTE } from '../lib/time';
import { resetDb } from '../test/db';

const NOW = Date.UTC(2026, 11, 19, 8, 30);
beforeEach(resetDb);

async function visit() {
  const p = await createPatient({ mrNo: '123456' }, NOW);
  return startVisit(p.id, { arrivalAt: NOW - HOUR }, NOW);
}

describe('hourly entry', () => {
  it('saves one vitals set and its I/O rows together; Undo soft-deletes them', async () => {
    const v = await visit();
    const ids = await addHourlyEntry(
      {
        visitId: v.id,
        at: NOW,
        vitals: { hr: 104, sbp: 102, dbp: 62, o2: { device: 'HFNC', flowLpm: 40, fio2: 0.5 } },
        fluids: [
          { dir: 'in', kind: 'IV', label: 'NS', volumeMl: 100 },
          { dir: 'out', kind: 'Urine', volumeMl: 0 },
        ],
      },
      NOW,
    );
    expect(ids.vitalsId).toBeTruthy();
    expect(ids.fluidIds).toHaveLength(2);
    const set = await db.vitals.get(ids.vitalsId!);
    expect(set).toMatchObject({ visitId: v.id, at: NOW, hr: 104 });
    expect(set).not.toHaveProperty('rr'); // blank stays absent, not 0
    const urine = (await db.fluids.toArray()).find((f) => f.kind === 'Urine');
    expect(urine?.volumeMl).toBe(0); // 0 = measured, none passed

    await removeHourlyEntry(ids, NOW + 1);
    expect((await db.vitals.get(ids.vitalsId!))?.deletedAt).toBe(NOW + 1);
    expect((await db.fluids.toArray()).every((f) => f.deletedAt === NOW + 1)).toBe(true);
    expect(await db.audit.count()).toBe(3);
  });

  it('I/O only (no vitals) is fine; nothing at all is rejected', async () => {
    const v = await visit();
    const ids = await addHourlyEntry(
      { visitId: v.id, at: NOW, vitals: {}, fluids: [{ dir: 'out', kind: 'Urine', volumeMl: 40 }] },
      NOW,
    );
    expect(ids.vitalsId).toBeUndefined();
    await expect(
      addHourlyEntry({ visitId: v.id, at: NOW, vitals: {}, fluids: [] }, NOW),
    ).rejects.toBeInstanceOf(EmptyEntryError);
  });
});

describe('infusions', () => {
  it('start → change rate → stop, with an audit row per change', async () => {
    const v = await visit();
    const inf = await startInfusion(
      {
        visitId: v.id,
        label: ' RL ',
        rateMlH: 100,
        at: NOW,
      },
      NOW,
    );
    expect(inf.label).toBe('RL');
    expect(inf.rateLog).toEqual([{ at: NOW, rateMlH: 100 }]);
    await changeInfusionRate(inf.id, 150, NOW + 2 * HOUR, NOW + 2 * HOUR);
    await stopInfusion(inf.id, NOW + 3.5 * HOUR, NOW + 3.5 * HOUR);
    const after = await db.infusions.get(inf.id);
    expect(after?.rateLog).toHaveLength(2);
    expect(after?.stoppedAt).toBe(NOW + 3.5 * HOUR);
    expect(await db.audit.count()).toBe(2);
  });

  it('rejects rate 0, changes before the last change, and changes after a stop', async () => {
    const v = await visit();
    await expect(
      startInfusion({ visitId: v.id, label: 'NS', rateMlH: 0, at: NOW }, NOW),
    ).rejects.toBeInstanceOf(InfusionTimeError);
    await expect(
      startInfusion({ visitId: v.id, label: 'NS', rateMlH: 2001, at: NOW }, NOW),
    ).rejects.toBeInstanceOf(InfusionTimeError);
    const inf = await startInfusion({ visitId: v.id, label: 'NS', rateMlH: 50, at: NOW }, NOW);
    await expect(changeInfusionRate(inf.id, 80, NOW - MINUTE, NOW)).rejects.toBeInstanceOf(
      InfusionTimeError,
    );
    await expect(stopInfusion(inf.id, NOW, NOW)).rejects.toBeInstanceOf(InfusionTimeError);
    await stopInfusion(inf.id, NOW + HOUR, NOW + HOUR);
    await expect(changeInfusionRate(inf.id, 80, NOW + 2 * HOUR, NOW)).rejects.toBeInstanceOf(
      InfusionTimeError,
    );
  });

  it('edit history sorts the log and validates the stop time', async () => {
    const v = await visit();
    const inf = await startInfusion({ visitId: v.id, label: 'NS', rateMlH: 50, at: NOW }, NOW);
    const edited = await editInfusion(
      inf.id,
      {
        label: 'NS',
        rateLog: [
          { at: NOW + HOUR, rateMlH: 75 },
          { at: NOW - HOUR, rateMlH: 50 },
        ],
        stoppedAt: undefined,
      },
      NOW + 1,
    );
    expect(edited.rateLog.map((r) => r.rateMlH)).toEqual([50, 75]);
    await expect(
      editInfusion(
        inf.id,
        { label: 'NS', rateLog: [{ at: NOW, rateMlH: 50 }], stoppedAt: NOW - 1 },
        NOW + 2,
      ),
    ).rejects.toBeInstanceOf(InfusionTimeError);
  });
});
