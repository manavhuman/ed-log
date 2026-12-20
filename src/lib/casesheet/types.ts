// Case sheet model (SPEC §8.1): sections → lines → spans. Serializers turn it into WhatsApp
// text or print HTML. Pure data — no React, no Dexie.
import type {
  Anthro,
  Diagnosis,
  Fluid,
  Infusion,
  Investigation,
  Lab,
  Ms,
  Note,
  Patient,
  PlanItem,
  Treatment,
  Visit,
  Vitals,
} from '../../db/types';
import type { LabRangeOverrides } from '../labs/labs';

/** Everything one visit's sheet needs. Rows are live (not deleted); any order. */
export interface CaseSheetData {
  patient: Patient;
  visit: Visit;
  anthro: readonly Anthro[];
  vitals: readonly Vitals[];
  fluids: readonly Fluid[];
  infusions: readonly Infusion[];
  treatments: readonly Treatment[];
  diagnoses: readonly Diagnosis[];
  planItems: readonly PlanItem[];
  investigations: readonly Investigation[];
  notes: readonly Note[];
  labs: readonly Lab[];
}

/** The Settings values the sheet uses. */
export interface SheetSettings {
  doctorName: string;
  designation: string;
  hospitalLine: string;
  tempUnit: 'F' | 'C';
  glucoseUnit: 'mg/dL' | 'mmol/L';
  fluidDayStart: string;
  news2Enabled: boolean;
  labRanges?: LabRangeOverrides;
}

/** Whole visit · one calendar day (any time in it) · last 24 h. */
export type SheetRange = { kind: 'visit' } | { kind: 'day'; day: Ms } | { kind: 'last24' };

export interface CaseSheetOptions {
  now: Ms;
  range: SheetRange;
  format: 'full' | 'brief';
  includeName: boolean;
  maskMrNo: boolean;
  monitoringStyle: 'trend' | 'table';
  statusEmoji: boolean;
  includeAssessment: boolean;
  includeNotes: boolean;
}

export interface Span {
  text: string;
  bold?: boolean;
  strike?: boolean;
}
export type Line = Span[];

export type Block =
  | { kind: 'lines'; lines: Line[] }
  /** WhatsApp monospace block (table-style monitoring): a title line, then fixed-width rows. */
  | { kind: 'mono'; title: Line; rows: string[] };

/** The full hourly table for print (SPEC §8.4). */
export interface PrintTable {
  head: string[];
  rows: string[][];
}

export interface CaseSheetModel {
  blocks: Block[];
  printTable?: PrintTable;
}
