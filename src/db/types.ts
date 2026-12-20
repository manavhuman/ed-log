// Data model — SPEC §4. Every stored record carries BaseRecord fields.

export type Ms = number;

export interface BaseRecord {
  id: string;
  createdAt: Ms;
  updatedAt: Ms;
  deletedAt?: Ms;
  isDemo?: boolean;
}

export type Sex = 'M' | 'F' | 'O';
export type AllergyStatus = 'unknown' | 'nkda' | 'known';

export interface PatientFields {
  mrNo: string;
  isTempId: boolean;
  name?: string;
  sex?: Sex;
  allergies: { status: AllergyStatus; text?: string };
  comorbidities: string[];
  notes?: string;
}
export type Patient = BaseRecord & PatientFields;

export type AgeUnit = 'y' | 'm' | 'd';
export type ArrivalMode = 'Walk-in' | 'Ambulance' | 'Referred' | 'Police' | 'Other';
export const ARRIVAL_MODES: readonly ArrivalMode[] = [
  'Walk-in',
  'Ambulance',
  'Referred',
  'Police',
  'Other',
];
export type AiimsTriage = 'RED' | 'YELLOW' | 'GREEN';
export type EsiTriage = 'ESI1' | 'ESI2' | 'ESI3' | 'ESI4' | 'ESI5';
export type Triage = AiimsTriage | EsiTriage;
export const AIIMS_TRIAGE: readonly AiimsTriage[] = ['RED', 'YELLOW', 'GREEN'];
export const ESI_TRIAGE: readonly EsiTriage[] = ['ESI1', 'ESI2', 'ESI3', 'ESI4', 'ESI5'];

export type PiccleSign =
  'pallor' | 'icterus' | 'cyanosis' | 'clubbing' | 'lymphadenopathy' | 'oedema';
export const PICCLE_SIGNS: readonly PiccleSign[] = [
  'pallor',
  'icterus',
  'cyanosis',
  'clubbing',
  'lymphadenopathy',
  'oedema',
];
export type TriState = 'na' | 'absent' | 'present';

export type DispositionType =
  | 'Admitted – ward'
  | 'Admitted – ICU/HDU'
  | 'OT'
  | 'Cath lab'
  | 'Discharged'
  | 'Referred out'
  | 'LAMA/DAMA'
  | 'Absconded'
  | 'Death'
  | 'Brought dead';
export const DISPOSITION_TYPES: readonly DispositionType[] = [
  'Admitted – ward',
  'Admitted – ICU/HDU',
  'OT',
  'Cath lab',
  'Discharged',
  'Referred out',
  'LAMA/DAMA',
  'Absconded',
  'Death',
  'Brought dead',
];

export interface Complaint {
  text: string;
  duration?: string;
}

export interface VisitFields {
  patientId: string;
  arrivalAt: Ms;
  seenAt?: Ms;
  age?: { value: number; unit: AgeUnit };
  pregnant?: boolean;
  bed?: string;
  arrivalMode?: ArrivalMode;
  referredFrom?: string;
  triage?: Triage;
  mlc: boolean;
  mlcNo?: string;
  complaints: Complaint[];
  hopi?: string;
  pastHistory?: string;
  drugHistory?: string;
  personalHistory?: string;
  exam: {
    gc?: 'Fair' | 'Poor' | 'Critical';
    piccle: Record<PiccleSign, TriState>;
    cvs?: string;
    rs?: string;
    pa?: string;
    cns?: string;
    local?: string;
  };
  monitorEveryMin: number;
  news2Scale: 1 | 2;
  status: 'active' | 'closed';
  disposition?: { type: DispositionType; to?: string; at: Ms; note?: string };
}
export type Visit = BaseRecord & VisitFields;

export type AnthroKind = 'weight' | 'height';
export type AnthroMethod = 'measured' | 'estimated' | 'stated';
export const ANTHRO_METHODS: readonly AnthroMethod[] = ['measured', 'estimated', 'stated'];
export interface AnthroFields {
  patientId: string;
  visitId?: string;
  at: Ms;
  kind: AnthroKind;
  value: number; // kg | cm
  method: AnthroMethod;
}
export type Anthro = BaseRecord & AnthroFields;

export type O2Device = 'RA' | 'NP' | 'FM' | 'VM' | 'NRBM' | 'HFNC' | 'NIV' | 'IMV' | 'Other';
export interface VitalsFields {
  visitId: string;
  at: Ms;
  hr?: number;
  sbp?: number;
  dbp?: number;
  rr?: number;
  spo2?: number;
  o2?: { device: O2Device; flowLpm?: number; fio2?: number };
  tempC?: number;
  acvpu?: 'A' | 'C' | 'V' | 'P' | 'U';
  gcs?: { e?: 1 | 2 | 3 | 4; v?: 1 | 2 | 3 | 4 | 5 | 'T'; m?: 1 | 2 | 3 | 4 | 5 | 6 };
  cbg?: number | 'HI' | 'LO';
  pain?: number;
  note?: string;
}
export type Vitals = BaseRecord & VitalsFields;

export interface FluidFields {
  visitId: string;
  at: Ms;
  dir: 'in' | 'out';
  kind: string;
  label?: string;
  volumeMl: number;
  note?: string;
}
export type Fluid = BaseRecord & FluidFields;

export type DrugUnit = 'mg' | 'mcg' | 'g' | 'units' | 'mEq';
export type DoseUnit =
  | 'mcg/kg/min'
  | 'mcg/min'
  | 'mcg/kg/h'
  | 'mcg/h'
  | 'mg/min'
  | 'mg/h'
  | 'mg/kg/h'
  | 'units/min'
  | 'units/h'
  | 'units/kg/h'
  | 'mEq/h';
export interface InfusionFields {
  visitId: string;
  label: string;
  drug?: { amount: number; unit: DrugUnit; inVolumeMl: number };
  doseUnit?: DoseUnit;
  rateLog: { at: Ms; rateMlH: number }[];
  stoppedAt?: Ms;
}
export type Infusion = BaseRecord & InfusionFields;

export type TreatmentKind = 'drug' | 'fluid' | 'procedure' | 'other';
export const TREATMENT_KINDS: readonly TreatmentKind[] = ['drug', 'fluid', 'procedure', 'other'];
export type TreatmentForm =
  'Inj' | 'Tab' | 'Cap' | 'Syp' | 'Neb' | 'Inh' | 'Supp' | 'IVF' | 'Blood' | 'Other';
export const TREATMENT_FORMS: readonly TreatmentForm[] = [
  'Inj',
  'Tab',
  'Cap',
  'Syp',
  'Neb',
  'Inh',
  'Supp',
  'IVF',
  'Blood',
  'Other',
];
export type Route =
  'IV' | 'IM' | 'SC' | 'PO' | 'SL' | 'PR' | 'Neb' | 'Inh' | 'IO' | 'ET' | 'Topical' | 'Other';
export const ROUTES: readonly Route[] = [
  'IV',
  'IM',
  'SC',
  'PO',
  'SL',
  'PR',
  'Neb',
  'Inh',
  'IO',
  'ET',
  'Topical',
  'Other',
];
export type Freq =
  'STAT' | 'OD' | 'BD' | 'TDS' | 'QID' | 'HS' | 'SOS' | 'Q4H' | 'Q6H' | 'Q8H' | 'Q12H';
export const FREQS: readonly Freq[] = [
  'STAT',
  'OD',
  'BD',
  'TDS',
  'QID',
  'HS',
  'SOS',
  'Q4H',
  'Q6H',
  'Q8H',
  'Q12H',
];

export interface TreatmentFields {
  visitId: string;
  at: Ms;
  kind: TreatmentKind;
  form?: TreatmentForm;
  name: string;
  dose?: string;
  route?: Route;
  freq?: Freq;
  volumeMl?: number;
  countsAsIntake?: boolean;
  byMe?: boolean;
  note?: string;
}
export type Treatment = BaseRecord & TreatmentFields;

export type DiagnosisStatus = 'provisional' | 'working' | 'final' | 'ruled out';
export interface DiagnosisFields {
  visitId: string;
  text: string;
  status: DiagnosisStatus;
  order: number;
}
export type Diagnosis = BaseRecord & DiagnosisFields;

export type PlanStatus = 'pending' | 'done' | 'cancelled';
export interface PlanItemFields {
  visitId: string;
  text: string;
  status: PlanStatus;
  doneAt?: Ms;
  order: number;
}
export type PlanItem = BaseRecord & PlanItemFields;

export type InvestigationStatus = 'ordered' | 'awaiting' | 'resulted';
export interface InvestigationFields {
  visitId: string;
  name: string;
  status: InvestigationStatus;
  statusAt: Ms;
  result?: string;
  critical?: boolean;
}
export type Investigation = BaseRecord & InvestigationFields;

/** Lab panels with numeric entry (Labs tab). The name matches the investigation it results. */
export type LabPanel =
  | 'CBC'
  | 'RFT'
  | 'Electrolytes'
  | 'Serum Mg'
  | 'LFT'
  | 'ABG'
  | 'VBG'
  | 'Lactate'
  | 'PT/INR'
  | 'aPTT';
export type LabAnalyte =
  | 'hb'
  | 'tlc'
  | 'plt'
  | 'hct'
  | 'urea'
  | 'cr'
  | 'na'
  | 'k'
  | 'cl'
  | 'mg'
  | 'tbil'
  | 'dbil'
  | 'ast'
  | 'alt'
  | 'alp'
  | 'alb'
  | 'ph'
  | 'pco2'
  | 'po2'
  | 'hco3'
  | 'be'
  | 'lactate'
  | 'ica'
  | 'fio2'
  | 'vph'
  | 'vpco2'
  | 'pt'
  | 'inr'
  | 'aptt';
export interface LabFields {
  visitId: string;
  at: Ms;
  panel: LabPanel;
  values: Partial<Record<LabAnalyte, number>>;
  critical?: boolean;
  note?: string;
  /** The investigation this entry resulted, and its text (`Hb 12.1, TLC 18,400 ↑, …`). */
  investigationId: string;
  resultText: string;
  /** The investigation's state before this entry resulted it (absent = the entry created it). */
  prevInvestigation?: Pick<InvestigationFields, 'status' | 'statusAt' | 'result' | 'critical'>;
}
export type Lab = BaseRecord & LabFields;

export type NoteKind = 'note' | 'review' | 'event' | 'adverse';
export interface NoteFields {
  visitId: string;
  at: Ms;
  kind: NoteKind;
  text: string;
}
export type Note = BaseRecord & NoteFields;

export type QuickPickKind =
  'complaint' | 'comorbidity' | 'drug' | 'investigation' | 'diagnosis' | 'procedure';
export interface QuickPickFields {
  kind: QuickPickKind;
  text: string;
  payload?: Partial<TreatmentFields>;
  uses: number;
  lastUsedAt?: Ms;
  pinned?: boolean;
}
export type QuickPick = BaseRecord & QuickPickFields;

export interface Setting {
  key: string;
  value: unknown;
}

export interface Audit {
  seq?: number;
  table: string;
  recordId: string;
  at: Ms;
  before: unknown;
}

/** Tables holding BaseRecord rows (everything except settings and audit). */
export interface RecordTables {
  patients: Patient;
  visits: Visit;
  anthro: Anthro;
  vitals: Vitals;
  fluids: Fluid;
  infusions: Infusion;
  treatments: Treatment;
  diagnoses: Diagnosis;
  planItems: PlanItem;
  investigations: Investigation;
  notes: Note;
  quickPicks: QuickPick;
  labs: Lab;
}
export type RecordTableName = keyof RecordTables;
export const RECORD_TABLES: readonly RecordTableName[] = [
  'patients',
  'visits',
  'anthro',
  'vitals',
  'fluids',
  'infusions',
  'treatments',
  'diagnoses',
  'planItems',
  'investigations',
  'notes',
  'quickPicks',
  'labs',
];
/** Tables whose rows belong to one visit (cascade with the visit). */
export const VISIT_CHILD_TABLES = [
  'vitals',
  'fluids',
  'infusions',
  'treatments',
  'diagnoses',
  'planItems',
  'investigations',
  'notes',
  'labs',
] as const satisfies readonly RecordTableName[];
