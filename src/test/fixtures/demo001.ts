// DEMO-001 monitoring data — SPEC Appendix C (fixed clock 19 Dec 2026 14:00 IST). Fictional.
import type { FluidFields, InfusionFields, TreatmentFields, VitalsFields } from '../../db/types';
import { fToC } from '../../lib/calc/vitals';

export const t = (hh: number, mm = 0): number => new Date(2026, 11, 19, hh, mm).getTime();
export const NOW = t(14);
export const ARRIVAL = t(8, 40);
export const WEIGHT = 72;
const V = 'v1';

const HFNC = { device: 'HFNC' as const, flowLpm: 40, fio2: 0.5 };
const NRBM = { device: 'NRBM' as const, flowLpm: 15 };
const set = (at: number, v: Omit<VitalsFields, 'visitId' | 'at' | 'acvpu'>): VitalsFields => ({
  visitId: V,
  at,
  acvpu: 'A',
  ...v,
});

export const vitals: VitalsFields[] = [
  set(t(8, 45), {
    hr: 124,
    sbp: 82,
    dbp: 50,
    rr: 30,
    spo2: 88,
    o2: { device: 'RA' },
    tempC: fToC(101.8),
    cbg: 312,
    gcs: { e: 4, v: 5, m: 6 },
  }),
  set(t(9), { hr: 122, sbp: 84, dbp: 52, rr: 28, spo2: 93, o2: NRBM }),
  set(t(10), { hr: 116, sbp: 88, dbp: 54, rr: 28, spo2: 94, o2: NRBM, tempC: 38.4, cbg: 268 }),
  set(t(11), { hr: 110, sbp: 96, dbp: 58, rr: 26, spo2: 95, o2: HFNC }),
  set(t(12), { hr: 104, sbp: 102, dbp: 62, rr: 24, spo2: 96, o2: HFNC, tempC: 37.9, cbg: 224 }),
  set(t(13), { hr: 100, sbp: 108, dbp: 66, rr: 22, spo2: 96, o2: HFNC }),
  set(t(14), {
    hr: 96,
    sbp: 112,
    dbp: 70,
    rr: 22,
    spo2: 96,
    o2: HFNC,
    tempC: 37.6,
    cbg: 198,
    gcs: { e: 4, v: 5, m: 6 },
  }),
];

export const fluids: FluidFields[] = [
  [10, 20],
  [11, 35],
  [12, 45],
  [13, 50],
  [14, 60],
].map(([h, ml]) => ({
  visitId: V,
  at: t(h!),
  dir: 'out' as const,
  kind: 'Urine',
  volumeMl: ml!,
}));

export const treatments: TreatmentFields[] = [
  {
    visitId: V,
    at: t(9),
    kind: 'fluid',
    form: 'IVF',
    name: 'RL',
    volumeMl: 1000,
    countsAsIntake: true,
    note: 'bolus',
  },
  { visitId: V, at: t(9, 5), kind: 'drug', form: 'Inj', name: 'Ceftriaxone', dose: '2 g' },
];

export const norad: InfusionFields = {
  visitId: V,
  label: 'Noradrenaline',
  drug: { amount: 8, unit: 'mg', inVolumeMl: 50 },
  doseUnit: 'mcg/kg/min',
  rateLog: [{ at: t(9, 40), rateMlH: 6 }],
};
export const rl: InfusionFields = {
  visitId: V,
  label: 'RL',
  rateLog: [
    { at: t(10), rateMlH: 100 },
    { at: t(12), rateMlH: 150 },
  ],
  stoppedAt: t(13, 30),
};
export const infusions = [norad, rl];
