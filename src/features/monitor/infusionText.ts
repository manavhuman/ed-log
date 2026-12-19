import type { Infusion } from '../../db/types';
import { formatDose, formatDrug, infusionDose } from '../../lib/calc/infusion';

export const INFUSION_LABELS = [
  'Noradrenaline',
  'Adrenaline',
  'Vasopressin',
  'Dobutamine',
  'Dopamine',
  'Insulin (regular)',
  'Nitroglycerin',
  'Labetalol',
  'Amiodarone',
  'Heparin',
  'Midazolam',
  'Fentanyl',
  'Propofol',
  'Furosemide',
  'Potassium chloride',
  'Magnesium sulphate',
  'RL',
  'NS',
  'DNS',
  'D5',
  'D10',
  'Plasma-Lyte',
];

/** `0.22 mcg/kg/min` · `needs weight` · null (no drug/dose unit). */
export function doseText(
  inf: Pick<Infusion, 'drug' | 'doseUnit'>,
  rateMlH: number,
  weightKg: number | null,
  withUnit = true,
): string | null {
  const d = infusionDose(rateMlH, inf, weightKg);
  if (!d) return null;
  switch (d.kind) {
    case 'dose':
      return formatDose(d.value, d.unit, withUnit);
    case 'needs weight':
      return 'needs weight';
    case 'unit mismatch':
      return 'unit doesn’t fit the drug';
  }
}

/** `Noradrenaline 8 mg/50 mL` */
export function infusionTitle(inf: Pick<Infusion, 'label' | 'drug'>): string {
  return inf.drug ? `${inf.label} ${formatDrug(inf.drug)}` : inf.label;
}

const SHORT: Record<string, string> = {
  noradrenaline: 'Norad',
  norepinephrine: 'Norad',
  adrenaline: 'Adr',
  epinephrine: 'Adr',
  vasopressin: 'Vaso',
  dobutamine: 'Dobu',
  dopamine: 'Dopa',
  nitroglycerin: 'NTG',
};

/** Short board label: `Norad`, else the first word (max 8 characters). */
export function shortLabel(label: string): string {
  const first = label.trim().split(/\s+/)[0] ?? label;
  return SHORT[first.toLowerCase()] ?? first.slice(0, 8);
}
