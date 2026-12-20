// Settings and their defaults — SPEC §12. Stored as key/value rows in the `settings` table.
import type { LabAnalyte, Setting } from './types';
import type { LabRange } from '../lib/labs/catalog';

export interface Settings {
  doctorName: string;
  designation: string;
  hospitalLine: string;
  triageScale: 'AIIMS' | 'ESI';
  tempUnit: 'F' | 'C';
  glucoseUnit: 'mg/dL' | 'mmol/L';
  fluidDayStart: string; // "08:00"
  monitorEveryMin: number;
  news2Enabled: boolean;
  sheetIncludeName: boolean;
  sheetMaskMrNo: boolean;
  sheetMonitoringStyle: 'trend' | 'table';
  sheetStatusEmoji: boolean;
  boardShowNames: boolean;
  boardSort: 'triage' | 'bed';
  autoLockMin: number;
  backupReminderHours: number;
  retentionDays: 0 | 30 | 90 | 180;
  theme: 'system' | 'light' | 'dark';
  textScale: number;
  /** Lab reference range overrides (Settings → Lab ranges); missing = catalogue default. */
  labRanges: Partial<Record<LabAnalyte, LabRange>>;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  doctorName: '',
  designation: '',
  hospitalLine: '',
  triageScale: 'AIIMS',
  tempUnit: 'F',
  glucoseUnit: 'mg/dL',
  fluidDayStart: '08:00',
  monitorEveryMin: 60,
  news2Enabled: true,
  sheetIncludeName: false,
  sheetMaskMrNo: false,
  sheetMonitoringStyle: 'trend',
  sheetStatusEmoji: true,
  boardShowNames: true,
  boardSort: 'triage',
  autoLockMin: 5,
  backupReminderHours: 24,
  retentionDays: 0,
  theme: 'system',
  textScale: 1,
  labRanges: {},
};

/** Defaults overlaid with stored rows; unknown keys and wrongly typed values are ignored. */
export function mergeSettings(rows: readonly Setting[]): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  const target = out as unknown as Record<string, unknown>;
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    const def = (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[row.key];
    if (typeof row.value !== typeof def) continue;
    if (typeof def === 'object' && (row.value === null || Array.isArray(row.value))) continue;
    target[row.key] = row.value;
  }
  return out;
}
