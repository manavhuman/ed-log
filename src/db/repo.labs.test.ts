import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import {
  addInvestigation,
  addLabResult,
  createPatient,
  deleteLabResult,
  restoreLabResult,
  setInvestigationStatus,
  startVisit,
  updateLabResult,
  ValidationError,
} from './repo';
import { HOUR, MINUTE } from '../lib/time';
import { resetDb } from '../test/db';

const NOW = Date.UTC(2026, 11, 19, 8, 30);
beforeEach(resetDb);

async function visit() {
  const p = await createPatient({ mrNo: '123456' }, NOW);
  return startVisit(p.id, { arrivalAt: NOW - HOUR }, NOW);
}

describe('lab results', () => {
  it('results the oldest open investigation of that panel and can be undone', async () => {
    const v = await visit();
    const cbc = await addInvestigation({ visitId: v.id, name: 'cbc', at: NOW - 50 * MINUTE }, NOW);
    await setInvestigationStatus(cbc.id, { status: 'awaiting', at: NOW - 40 * MINUTE }, NOW);
    const lab = await addLabResult(
      {
        visitId: v.id,
        at: NOW,
        panel: 'CBC',
        values: { hb: 12.1, tlc: 18400, plt: 1.9 },
        resultText: 'Hb 12.1, TLC 18,400 ↑, Plt 1.9 L',
      },
      NOW,
    );
    expect(lab.investigationId).toBe(cbc.id);
    expect(lab.prevInvestigation).toEqual({ status: 'awaiting', statusAt: NOW - 40 * MINUTE });
    expect(await db.investigations.get(cbc.id)).toMatchObject({
      status: 'resulted',
      statusAt: NOW,
      result: 'Hb 12.1, TLC 18,400 ↑, Plt 1.9 L',
    });

    await deleteLabResult(lab.id, NOW + MINUTE);
    const back = await db.investigations.get(cbc.id);
    expect(back).toMatchObject({ status: 'awaiting', statusAt: NOW - 40 * MINUTE });
    expect(back?.result).toBeUndefined();
    expect((await db.labs.get(lab.id))?.deletedAt).toBe(NOW + MINUTE);

    await restoreLabResult(lab.id, NOW + 2 * MINUTE);
    expect((await db.investigations.get(cbc.id))?.status).toBe('resulted');
    expect((await db.labs.get(lab.id))?.deletedAt).toBeUndefined();
  });

  it('creates a resulted investigation when none is open; delete trashes it', async () => {
    const v = await visit();
    const lab = await addLabResult(
      {
        visitId: v.id,
        at: NOW,
        panel: 'ABG',
        values: { ph: 7.28, pco2: 30, hco3: 14, lactate: 4.8 },
        critical: true,
        resultText: 'pH 7.28 ↓',
      },
      NOW,
    );
    const inv = await db.investigations.get(lab.investigationId);
    expect(inv).toMatchObject({ name: 'ABG', status: 'resulted', critical: true });
    expect(lab.prevInvestigation).toBeUndefined();
    expect(await db.quickPicks.where('[kind+text]').equals(['investigation', 'ABG']).count()).toBe(
      1,
    );
    // A second ABG makes a second investigation (serial gases).
    const again = await addLabResult(
      {
        visitId: v.id,
        at: NOW + HOUR,
        panel: 'ABG',
        values: { ph: 7.34 },
        resultText: 'pH 7.34 ↓',
      },
      NOW + HOUR,
    );
    expect(again.investigationId).not.toBe(lab.investigationId);
    await deleteLabResult(lab.id, NOW + 2 * HOUR);
    expect((await db.investigations.get(lab.investigationId))?.deletedAt).toBe(NOW + 2 * HOUR);
  });

  it('edits flow to the investigation; bad values are refused', async () => {
    const v = await visit();
    const lab = await addLabResult(
      { visitId: v.id, at: NOW, panel: 'RFT', values: { urea: 86 }, resultText: 'urea 86 ↑' },
      NOW,
    );
    await updateLabResult(
      lab.id,
      { at: NOW - MINUTE, values: { urea: 86, cr: 2.1 }, resultText: 'urea 86 ↑, Cr 2.1 ↑' },
      NOW + MINUTE,
    );
    expect(await db.investigations.get(lab.investigationId)).toMatchObject({
      statusAt: NOW - MINUTE,
      result: 'urea 86 ↑, Cr 2.1 ↑',
    });
    await expect(
      addLabResult({ visitId: v.id, at: NOW, panel: 'CBC', values: {}, resultText: 'x' }, NOW),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      addLabResult(
        { visitId: v.id, at: NOW, panel: 'CBC', values: { plt: 190000 }, resultText: 'x' },
        NOW,
      ),
    ).rejects.toThrow('Plt must be 0.01–20 lakh/µL');
  });
});
