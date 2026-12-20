// Lab panels and analytes for numeric entry (Labs tab, Manav 20 Dec 2026). Pure data.
// Reference ranges are common adult defaults, editable in Settings to match the hospital lab.
import type { LabAnalyte, LabPanel } from '../../db/types';

export interface LabRange {
  lo?: number;
  hi?: number;
  /** Female range when it differs (Hb, Hct, Cr). */
  loF?: number;
  hiF?: number;
}

export interface AnalyteDef {
  key: LabAnalyte;
  /** Labs table and trend label. */
  label: string;
  /** Label inside the investigation result text (Appendix A style: `urea 86, Cr 2.1`). */
  textLabel: string;
  unit: string;
  /** Decimal places shown; `fixed` keeps trailing zeros (pH 7.30, K 4.0). */
  dp: number;
  fixed?: boolean;
  /** Indian digit grouping (TLC 18,400 · 1,20,000). */
  grouped?: boolean;
  /** Printed after the number (Plt `1.9 L` = lakh/µL). */
  suffix?: string;
  /** Typo guard: values outside are refused. */
  limits: [number, number];
  range: LabRange;
  /** Entry hint shown under the field. */
  hint?: string;
}

const a = (d: AnalyteDef): AnalyteDef => d;

export const ANALYTES: Readonly<Record<LabAnalyte, AnalyteDef>> = {
  hb: a({
    key: 'hb',
    label: 'Hb',
    textLabel: 'Hb',
    unit: 'g/dL',
    dp: 1,
    fixed: true,
    limits: [1, 25],
    range: { lo: 13, hi: 17, loF: 12, hiF: 15 },
  }),
  tlc: a({
    key: 'tlc',
    label: 'TLC',
    textLabel: 'TLC',
    unit: '/µL',
    dp: 0,
    grouped: true,
    limits: [100, 500000],
    range: { lo: 4000, hi: 11000 },
    hint: 'per µL, e.g. 18400',
  }),
  plt: a({
    key: 'plt',
    label: 'Plt',
    textLabel: 'Plt',
    unit: 'lakh/µL',
    dp: 2,
    suffix: ' L',
    limits: [0.01, 20],
    range: { lo: 1.5, hi: 4.5 },
    hint: 'in lakh, e.g. 1.9',
  }),
  hct: a({
    key: 'hct',
    label: 'Hct',
    textLabel: 'Hct',
    unit: '%',
    dp: 1,
    limits: [5, 80],
    range: { lo: 40, hi: 50, loF: 36, hiF: 46 },
  }),
  urea: a({
    key: 'urea',
    label: 'Urea',
    textLabel: 'urea',
    unit: 'mg/dL',
    dp: 1,
    limits: [1, 500],
    range: { lo: 15, hi: 40 },
  }),
  cr: a({
    key: 'cr',
    label: 'Cr',
    textLabel: 'Cr',
    unit: 'mg/dL',
    dp: 2,
    limits: [0.1, 30],
    range: { lo: 0.7, hi: 1.3, loF: 0.6, hiF: 1.1 },
  }),
  na: a({
    key: 'na',
    label: 'Na',
    textLabel: 'Na',
    unit: 'mEq/L',
    dp: 1,
    limits: [90, 200],
    range: { lo: 135, hi: 145 },
  }),
  k: a({
    key: 'k',
    label: 'K',
    textLabel: 'K',
    unit: 'mEq/L',
    dp: 1,
    fixed: true,
    limits: [1, 12],
    range: { lo: 3.5, hi: 5 },
  }),
  cl: a({
    key: 'cl',
    label: 'Cl',
    textLabel: 'Cl',
    unit: 'mEq/L',
    dp: 1,
    limits: [50, 150],
    range: { lo: 98, hi: 107 },
  }),
  mg: a({
    key: 'mg',
    label: 'Mg',
    textLabel: 'Mg',
    unit: 'mg/dL',
    dp: 2,
    limits: [0.3, 10],
    range: { lo: 1.7, hi: 2.4 },
  }),
  tbil: a({
    key: 'tbil',
    label: 'T. bili',
    textLabel: 'T. bili',
    unit: 'mg/dL',
    dp: 2,
    limits: [0, 60],
    range: { lo: 0.3, hi: 1.2 },
  }),
  dbil: a({
    key: 'dbil',
    label: 'D. bili',
    textLabel: 'D. bili',
    unit: 'mg/dL',
    dp: 2,
    limits: [0, 40],
    range: { hi: 0.3 },
  }),
  ast: a({
    key: 'ast',
    label: 'AST',
    textLabel: 'AST',
    unit: 'U/L',
    dp: 0,
    limits: [0, 20000],
    range: { hi: 40 },
  }),
  alt: a({
    key: 'alt',
    label: 'ALT',
    textLabel: 'ALT',
    unit: 'U/L',
    dp: 0,
    limits: [0, 20000],
    range: { hi: 40 },
  }),
  alp: a({
    key: 'alp',
    label: 'ALP',
    textLabel: 'ALP',
    unit: 'U/L',
    dp: 0,
    limits: [0, 5000],
    range: { lo: 40, hi: 130 },
  }),
  alb: a({
    key: 'alb',
    label: 'Albumin',
    textLabel: 'Alb',
    unit: 'g/dL',
    dp: 1,
    fixed: true,
    limits: [0.5, 7],
    range: { lo: 3.5, hi: 5 },
  }),
  ph: a({
    key: 'ph',
    label: 'pH',
    textLabel: 'pH',
    unit: '',
    dp: 2,
    fixed: true,
    limits: [6.5, 8],
    range: { lo: 7.35, hi: 7.45 },
  }),
  pco2: a({
    key: 'pco2',
    label: 'pCO2',
    textLabel: 'pCO2',
    unit: 'mmHg',
    dp: 1,
    limits: [5, 200],
    range: { lo: 35, hi: 45 },
  }),
  po2: a({
    key: 'po2',
    label: 'pO2',
    textLabel: 'pO2',
    unit: 'mmHg',
    dp: 0,
    limits: [10, 700],
    range: { lo: 80 },
  }),
  hco3: a({
    key: 'hco3',
    label: 'HCO3',
    textLabel: 'HCO3',
    unit: 'mmol/L',
    dp: 1,
    limits: [1, 60],
    range: { lo: 22, hi: 26 },
  }),
  be: a({
    key: 'be',
    label: 'BE',
    textLabel: 'BE',
    unit: 'mmol/L',
    dp: 1,
    limits: [-40, 40],
    range: { lo: -2, hi: 2 },
  }),
  lactate: a({
    key: 'lactate',
    label: 'Lactate',
    textLabel: 'lactate',
    unit: 'mmol/L',
    dp: 1,
    fixed: true,
    limits: [0, 30],
    range: { hi: 2 },
  }),
  ica: a({
    key: 'ica',
    label: 'iCa',
    textLabel: 'iCa',
    unit: 'mmol/L',
    dp: 2,
    limits: [0.2, 3],
    range: { lo: 1.12, hi: 1.32 },
  }),
  fio2: a({
    key: 'fio2',
    label: 'FiO2',
    textLabel: 'FiO2',
    unit: '',
    dp: 2,
    limits: [0.21, 1],
    range: {},
    hint: 'at the time of the sample, e.g. 0.5',
  }),
  vph: a({
    key: 'vph',
    label: 'pH (V)',
    textLabel: 'pH',
    unit: '',
    dp: 2,
    fixed: true,
    limits: [6.5, 8],
    range: { lo: 7.31, hi: 7.41 },
  }),
  vpco2: a({
    key: 'vpco2',
    label: 'pCO2 (V)',
    textLabel: 'pCO2',
    unit: 'mmHg',
    dp: 1,
    limits: [5, 200],
    range: { lo: 41, hi: 51 },
  }),
  pt: a({
    key: 'pt',
    label: 'PT',
    textLabel: 'PT',
    unit: 's',
    dp: 1,
    limits: [5, 200],
    range: { lo: 11, hi: 13.5 },
  }),
  inr: a({
    key: 'inr',
    label: 'INR',
    textLabel: 'INR',
    unit: '',
    dp: 2,
    limits: [0.5, 20],
    range: { lo: 0.8, hi: 1.2 },
  }),
  aptt: a({
    key: 'aptt',
    label: 'aPTT',
    textLabel: 'aPTT',
    unit: 's',
    dp: 1,
    limits: [10, 250],
    range: { lo: 25, hi: 35 },
  }),
};

export const LAB_PANELS: readonly { panel: LabPanel; analytes: readonly LabAnalyte[] }[] = [
  { panel: 'CBC', analytes: ['hb', 'tlc', 'plt', 'hct'] },
  { panel: 'RFT', analytes: ['urea', 'cr'] },
  { panel: 'Electrolytes', analytes: ['na', 'k', 'cl'] },
  {
    panel: 'ABG',
    analytes: ['ph', 'pco2', 'po2', 'hco3', 'be', 'lactate', 'na', 'k', 'cl', 'ica', 'fio2'],
  },
  { panel: 'VBG', analytes: ['vph', 'vpco2', 'hco3', 'lactate', 'na', 'k', 'cl'] },
  { panel: 'LFT', analytes: ['tbil', 'dbil', 'ast', 'alt', 'alp', 'alb'] },
  { panel: 'PT/INR', analytes: ['pt', 'inr'] },
  { panel: 'aPTT', analytes: ['aptt'] },
  { panel: 'Serum Mg', analytes: ['mg'] },
  { panel: 'Lactate', analytes: ['lactate'] },
];

export function panelAnalytes(panel: LabPanel): readonly LabAnalyte[] {
  return LAB_PANELS.find((p) => p.panel === panel)?.analytes ?? [];
}

/** The lab panel an investigation name refers to (`cbc`, ` ABG ` → CBC, ABG), or null. */
export function panelForInvestigation(name: string): LabPanel | null {
  const n = name.trim().toLowerCase();
  return LAB_PANELS.find((p) => p.panel.toLowerCase() === n)?.panel ?? null;
}

/** Every analyte once, in panel order — the Settings list and the trend order. */
export const ANALYTE_ORDER: readonly LabAnalyte[] = [
  ...new Set(LAB_PANELS.flatMap((p) => p.analytes)),
];
