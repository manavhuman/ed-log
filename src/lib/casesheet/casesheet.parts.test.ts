import { beforeEach, describe, expect, it } from 'vitest';
import { loadDemo001 } from '../../db/demo';
import { getCaseSheetData } from '../../db/queries';
import { addDiagnosis, addLabResult, closeVisit, updatePatient, updateVisit } from '../../db/repo';
import { resetDb } from '../../test/db';
import { HOUR, MINUTE } from '../time';
import { piccleText } from './header';
import { buildCaseSheetModel } from './model';
import { parseWhatsApp, toPrintHtml, toWhatsApp } from './serialize';
import { escapeWa, maskMr, sample } from './text';
import type { CaseSheetOptions, SheetSettings } from './types';
import { visitDays } from './window';

const NOW = new Date(2026, 11, 19, 14, 0).getTime();
const S: SheetSettings = {
  doctorName: '',
  designation: '',
  hospitalLine: '',
  tempUnit: 'F',
  glucoseUnit: 'mg/dL',
  fluidDayStart: '08:00',
  news2Enabled: true,
};
const O: CaseSheetOptions = {
  now: NOW,
  range: { kind: 'visit' },
  format: 'full',
  includeName: false,
  maskMrNo: false,
  monitoringStyle: 'trend',
  statusEmoji: true,
  includeAssessment: true,
  includeNotes: true,
};

let visitId: string;
let patientId: string;
beforeEach(async () => {
  await resetDb();
  ({ visitId, patientId } = await loadDemo001(NOW));
});
const sheet = async (o: Partial<CaseSheetOptions> = {}, s: Partial<SheetSettings> = {}) =>
  toWhatsApp(
    buildCaseSheetModel((await getCaseSheetData(visitId))!, { ...O, ...o }, { ...S, ...s }),
  );

describe('helpers', () => {
  it('escapes WhatsApp markers in typed text', () => {
    expect(escapeWa('*bold* _it_ ~s~ `c`')).toBe('∗bold∗ ˍitˍ ∼s∼ ˋcˋ');
  });
  it('masks the MR No.', () => {
    expect(maskMr('123456')).toBe('…3456');
    expect(maskMr('1234')).toBe('1234');
  });
  it('samples 5 of n', () => {
    expect(sample([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5]);
    expect(sample([0, 1, 2, 3, 4, 5, 6])).toEqual([0, 2, 3, 5, 6]);
  });
  it('writes PICCLE', () => {
    const p = {
      pallor: 'present',
      icterus: 'present',
      cyanosis: 'absent',
      clubbing: 'absent',
      lymphadenopathy: 'absent',
      oedema: 'na',
    };
    expect(piccleText(p)).toBe('Pallor +, icterus +; no cyanosis, clubbing, LAP');
    expect(piccleText({ ...p, pallor: 'na', icterus: 'na' })).toBe('No cyanosis, clubbing, LAP');
    expect(piccleText({ ...p, cyanosis: 'na', clubbing: 'na', lymphadenopathy: 'na' })).toBe(
      'Pallor +, icterus +',
    );
  });
  it('parses WhatsApp formatting for the preview', () => {
    expect(parseWhatsApp('*MR:* 1 · ~AKI~ ruled out\n```\nTime\n```')).toEqual([
      { kind: 'text', text: 'MR:', bold: true },
      { kind: 'text', text: ' 1 · ' },
      { kind: 'text', text: 'AKI', strike: true },
      { kind: 'text', text: ' ruled out\n' },
      { kind: 'mono', text: 'Time' },
    ]);
    expect(parseWhatsApp('2 * 3 * 4')).toEqual([{ kind: 'text', text: '2 * 3 * 4' }]);
  });
});

describe('options and states', () => {
  it('emoji off, name and masked MR, no signature without a name', async () => {
    await updatePatient(patientId, { name: 'Ramesh_K' }, NOW);
    const t = await sheet({ statusEmoji: false, includeName: true, maskMrNo: true });
    expect(t).toContain('*MR:* …-001 · RameshˍK · 58 y/M');
    expect(t).toContain('[done] ABG 09:00');
    expect(t).toContain('[pending] CXR');
    expect(t).toContain('- 11:25 ! SpO2 86%');
    expect(t).not.toContain('✅');
    expect(t).not.toMatch(/\n— /);
  });

  it('leaves out assessment and notes when asked', async () => {
    const t = await sheet({ includeAssessment: false, includeNotes: false });
    expect(t).not.toContain('- CVS:');
    expect(t).not.toContain('GC poor');
    expect(t).not.toContain('*Events:*');
    expect(t).toContain('NEWS2 12 (high)');
  });

  it('closed visit: ED stay, disposition, infusions stopped at close', async () => {
    await closeVisit(
      visitId,
      { type: 'Admitted – ICU/HDU', to: 'MICU', at: NOW + 10 * MINUTE },
      NOW,
    );
    const t = await sheet({ now: NOW + HOUR });
    expect(t).toContain('ED stay: 5h 30m');
    expect(t).toContain('*Disposition:* Admitted – ICU/HDU (MICU) 14:10');
    expect(t).toContain('@ 6 mL/h (0.22 mcg/kg/min) → stopped 14:10');
  });

  it('strikes ruled-out diagnoses; final has no status', async () => {
    await addDiagnosis({ visitId, text: 'Dengue', status: 'ruled out' }, NOW);
    await addDiagnosis({ visitId, text: 'UTI', status: 'final' }, NOW + 1);
    const t = await sheet();
    expect(t).toContain('4. ~Dengue~ ruled out\n5. UTI\n');
  });

  it('labs trend lists analytes with two or more values', async () => {
    await addLabResult(
      {
        visitId,
        at: NOW - 4 * HOUR,
        panel: 'Lactate',
        values: { lactate: 4.8 },
        resultText: 'lactate 4.8 ↑',
      },
      NOW,
    );
    await addLabResult(
      {
        visitId,
        at: NOW - 30 * MINUTE,
        panel: 'ABG',
        values: { lactate: 2.9, ph: 7.34 },
        resultText: 'pH 7.34 ↓, lactate 2.9 ↑',
      },
      NOW,
    );
    const t = await sheet();
    expect(t).toContain('*Labs trend:*\nLactate 4.8 → 2.9 (10:00–13:30)\n\n*Treatment given:*');
    expect(t).toContain('✅ Lactate 10:00: lactate 4.8 ↑');
  });

  it('flags no urine logged after 6 h in ED', async () => {
    const t = await sheet({ now: NOW + 7 * HOUR });
    expect(t).toContain('⚠️ No urine logged in last 6 h');
  });

  it('a day range covers that calendar day', async () => {
    await updateVisit(visitId, { arrivalAt: NOW - 20 * HOUR }, NOW);
    const data = (await getCaseSheetData(visitId))!;
    const days = visitDays(data.visit, NOW);
    expect(days).toHaveLength(2);
    const t = await sheet({ range: { kind: 'day', day: days[0]! } });
    expect(t.split('\n')[0]).toBe('*ED CASE SHEET* · 18 Dec 2026');
    expect(t).not.toContain('*Treatment given:*');
    expect(t).not.toContain('*Monitoring*');
  });

  it('last 24 h on a closed visit is anchored on the disposition time', async () => {
    await closeVisit(visitId, { type: 'Discharged', at: NOW }, NOW);
    const t = await sheet({ now: NOW + 30 * HOUR, range: { kind: 'last24' } });
    expect(t.split('\n')[0]).toBe('*ED CASE SHEET* · 19 Dec 2026 · last 24 h');
    expect(t).toContain('*Treatment given:*');
    expect(t).toContain('*Monitoring*');
  });

  it('table style stays ≤ 32 wide on a multi-day visit; GCS per §7', async () => {
    await updateVisit(visitId, { arrivalAt: NOW - 20 * HOUR }, NOW);
    const t = await sheet({ monitoringStyle: 'table' });
    const table = t.split('```')[1]!;
    for (const row of table.split('\n')) expect(row.length).toBeLessThanOrEqual(32);
    expect(t).toContain('GCS 15'); // §7: components only below 15 or intubated
  });

  it('print HTML escapes text and includes the hourly table', async () => {
    await updateVisit(visitId, { bed: '<R2>' }, NOW);
    const html = toPrintHtml(buildCaseSheetModel((await getCaseSheetData(visitId))!, O, S));
    expect(html).toContain('Bed &lt;R2&gt;');
    expect(html).toContain('<strong>ED CASE SHEET</strong>');
    expect(html).toContain('<caption>Hourly observations</caption>');
    expect((html.match(/<tr>/g) ?? []).length).toBe(8);
  });
});
