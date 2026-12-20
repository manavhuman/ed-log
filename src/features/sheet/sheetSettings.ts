import type { Settings } from '../../db/settings';
import type { CaseSheetOptions, SheetSettings } from '../../lib/casesheet/types';

export function sheetSettings(s: Settings): SheetSettings {
  return {
    doctorName: s.doctorName,
    designation: s.designation,
    hospitalLine: s.hospitalLine,
    tempUnit: s.tempUnit,
    glucoseUnit: s.glucoseUnit,
    fluidDayStart: s.fluidDayStart,
    news2Enabled: s.news2Enabled,
    labRanges: s.labRanges,
  };
}

/** Sheet options from the Settings defaults (SPEC §12), before the tab's own changes. */
export function defaultSheetOptions(s: Settings, now: number): CaseSheetOptions {
  return {
    now,
    range: { kind: 'visit' },
    format: 'full',
    includeName: s.sheetIncludeName,
    maskMrNo: s.sheetMaskMrNo,
    monitoringStyle: s.sheetMonitoringStyle,
    statusEmoji: s.sheetStatusEmoji,
    includeAssessment: true,
    includeNotes: true,
  };
}
