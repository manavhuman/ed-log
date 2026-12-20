import { Dexie, type EntityTable, type Table } from 'dexie';
import type {
  Anthro,
  Audit,
  Diagnosis,
  Fluid,
  Infusion,
  Investigation,
  Lab,
  Note,
  Patient,
  PlanItem,
  QuickPick,
  Setting,
  Treatment,
  Visit,
  Vitals,
} from './types';

export class EdLogDb extends Dexie {
  patients!: EntityTable<Patient, 'id'>;
  visits!: EntityTable<Visit, 'id'>;
  anthro!: EntityTable<Anthro, 'id'>;
  vitals!: EntityTable<Vitals, 'id'>;
  fluids!: EntityTable<Fluid, 'id'>;
  infusions!: EntityTable<Infusion, 'id'>;
  treatments!: EntityTable<Treatment, 'id'>;
  diagnoses!: EntityTable<Diagnosis, 'id'>;
  planItems!: EntityTable<PlanItem, 'id'>;
  investigations!: EntityTable<Investigation, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  quickPicks!: EntityTable<QuickPick, 'id'>;
  labs!: EntityTable<Lab, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  audit!: Table<Audit, number>;

  constructor(name = 'edlog') {
    super(name);
    // SPEC §4. Any change needs a version bump, a migration and a test (schema.test.ts).
    this.version(1).stores({
      patients: 'id, &mrNo, updatedAt',
      visits: 'id, patientId, arrivalAt, status, updatedAt',
      anthro: 'id, patientId, at',
      vitals: 'id, visitId, at',
      fluids: 'id, visitId, at',
      infusions: 'id, visitId',
      treatments: 'id, visitId, at',
      diagnoses: 'id, visitId',
      planItems: 'id, visitId, status',
      investigations: 'id, visitId, status',
      notes: 'id, visitId, at',
      quickPicks: 'id, kind, [kind+text]',
      settings: 'key',
      audit: '++seq, [table+recordId], at',
    });
    // Version 2 (Phase 4): numeric lab results. A new table only — existing rows are untouched.
    this.version(2).stores({ labs: 'id, visitId, at' });
  }
}

export const db = new EdLogDb();
