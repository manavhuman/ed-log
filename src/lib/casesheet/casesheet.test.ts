import { beforeEach, describe, expect, it } from 'vitest';
import { loadDemo001 } from '../../db/demo';
import { getCaseSheetData } from '../../db/queries';
import { resetDb } from '../../test/db';
import { buildCaseSheetModel } from './model';
import { buildHandoverModel } from './brief';
import { toWhatsApp } from './serialize';
import spec from '../../../SPEC.md?raw';
import type { CaseSheetData, CaseSheetOptions, SheetSettings } from './types';

const NOW = new Date(2026, 11, 19, 14, 0).getTime();
const SETTINGS: SheetSettings = {
  doctorName: 'Dr Manav',
  designation: 'DNB EM Resident',
  hospitalLine: 'Patel Hospital · Emergency Medicine',
  tempUnit: 'F',
  glucoseUnit: 'mg/dL',
  fluidDayStart: '08:00',
  news2Enabled: true,
};
const OPTIONS: CaseSheetOptions = {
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

/** The fenced block that follows `heading` in SPEC.md. */
function specBlock(heading: string, fence: string): string {
  const from = spec.indexOf(heading);
  const open = spec.indexOf(`${fence}text\n`, from) + fence.length + 5;
  return spec.slice(open, spec.indexOf(`\n${fence}\n`, open));
}

let data: CaseSheetData;
beforeEach(async () => {
  await resetDb();
  const { visitId } = await loadDemo001(NOW);
  data = (await getCaseSheetData(visitId))!;
});

describe('case sheet — Appendix A', () => {
  it('matches Appendix A character for character', () => {
    const text = toWhatsApp(buildCaseSheetModel(data, OPTIONS, SETTINGS));
    expect(text).toBe(specBlock('## Appendix A', '```'));
  });

  it('table style matches Appendix A2', () => {
    const text = toWhatsApp(
      buildCaseSheetModel(data, { ...OPTIONS, monitoringStyle: 'table' }, SETTINGS),
    );
    const a2 = specBlock('### A2', '````');
    expect(text).toContain(a2);
    const rows = a2.split('\n').slice(2, -1);
    expect(Math.max(...rows.map((r) => r.length))).toBeLessThanOrEqual(32);
  });

  it('handover block for DEMO-001 matches Appendix B', () => {
    const text = toWhatsApp(
      buildHandoverModel(
        [data],
        { now: NOW, includeName: false, maskMrNo: false, statusEmoji: true },
        SETTINGS,
      ),
    );
    const b = specBlock('## Appendix B', '```');
    const patient1 = b.split('\n\n')[1]!;
    expect(text.split('\n\n')[1]).toBe(patient1);
    expect(text.split('\n')[0]).toBe('*ED HANDOVER* · 19 Dec 2026 · 14:00');
    expect(text.split('\n')[1]).toBe('Active: 1 (Red 1)');
    expect(text.endsWith('— Dr Manav, DNB EM Resident · 14:00')).toBe(true);
  });
});
