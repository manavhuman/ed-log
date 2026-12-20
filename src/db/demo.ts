// Demo data (SPEC §13) — fictional only, every row has isDemo. Written through the repo.
// The generator takes `now`: DEMO-001 arrives now − 5h 20m and everything shifts with it.
// Phase 4 builds DEMO-001 (Appendix C, the case sheet snapshot); Phase 5 adds the rest.
import { fToC } from '../lib/calc/vitals';
import { MINUTE } from '../lib/time';
import {
  addAnthro,
  addDiagnosis,
  addHourlyEntry,
  addInvestigation,
  addNote,
  addPlanItem,
  addTreatment,
  changeInfusionRate,
  createPatient,
  setInvestigationStatus,
  setPlanStatus,
  startInfusion,
  startVisit,
  stopInfusion,
} from './repo';
import type { VitalsFields } from './types';

const isDemo = true;

/** DEMO-001, 58 y/M septic shock — exactly Appendix C when `now` is 14:00. */
export async function loadDemo001(now: number): Promise<{ patientId: string; visitId: string }> {
  // Clock time on the demo day, relative to now (= 14:00).
  const t = (hh: number, mm = 0) => now - (14 * 60 - (hh * 60 + mm)) * MINUTE;
  // Each write gets a later "now" so entries at the same minute keep entry order.
  let k = 0;
  const w = () => now + k++;

  const p = await createPatient(
    {
      mrNo: 'DEMO-001',
      sex: 'M',
      allergies: { status: 'nkda' },
      comorbidities: ['T2DM', 'HTN'],
      isDemo,
    },
    w(),
  );
  const v = await startVisit(
    p.id,
    {
      arrivalAt: t(8, 40),
      seenAt: t(8, 45),
      age: { value: 58, unit: 'y' },
      bed: 'R2',
      arrivalMode: 'Ambulance',
      triage: 'RED',
      mlc: false,
      complaints: [
        { text: 'Fever', duration: '3 d' },
        { text: 'Breathlessness', duration: '1 d' },
        { text: 'Decreased urine output', duration: '1 d' },
      ],
      exam: {
        gc: 'Poor',
        piccle: {
          pallor: 'absent',
          icterus: 'absent',
          cyanosis: 'absent',
          clubbing: 'absent',
          lymphadenopathy: 'absent',
          oedema: 'absent',
        },
        cvs: 'S1 S2 +, no murmur',
        rs: 'B/L AE +, crepts R infrascapular',
        pa: 'soft, non-tender',
        cns: 'conscious, oriented, NFND',
      },
      monitorEveryMin: 60,
      news2Scale: 1,
      isDemo,
    },
    w(),
  );
  const visitId = v.id;
  const anthro = { patientId: p.id, visitId, at: t(8, 50), isDemo };
  await addAnthro({ ...anthro, kind: 'weight', value: 72, method: 'measured' }, w());
  await addAnthro({ ...anthro, kind: 'height', value: 170, method: 'stated' }, w());

  const HFNC = { device: 'HFNC' as const, flowLpm: 40, fio2: 0.5 };
  const NRBM = { device: 'NRBM' as const, flowLpm: 15 };
  const GCS15 = { e: 4 as const, v: 5 as const, m: 6 as const };
  const sets: [number, Omit<VitalsFields, 'visitId' | 'at'>, number?][] = [
    [
      t(8, 45),
      {
        hr: 124,
        sbp: 82,
        dbp: 50,
        rr: 30,
        spo2: 88,
        o2: { device: 'RA' },
        tempC: fToC(101.8),
        cbg: 312,
        gcs: GCS15,
      },
    ],
    [t(9), { hr: 122, sbp: 84, dbp: 52, rr: 28, spo2: 93, o2: NRBM }],
    [t(10), { hr: 116, sbp: 88, dbp: 54, rr: 28, spo2: 94, o2: NRBM, tempC: 38.4, cbg: 268 }, 20],
    [t(11), { hr: 110, sbp: 96, dbp: 58, rr: 26, spo2: 95, o2: HFNC }, 35],
    [t(12), { hr: 104, sbp: 102, dbp: 62, rr: 24, spo2: 96, o2: HFNC, tempC: 37.9, cbg: 224 }, 45],
    [t(13), { hr: 100, sbp: 108, dbp: 66, rr: 22, spo2: 96, o2: HFNC }, 50],
    [
      t(14),
      { hr: 96, sbp: 112, dbp: 70, rr: 22, spo2: 96, o2: HFNC, tempC: 37.6, cbg: 198, gcs: GCS15 },
      60,
    ],
  ];
  for (const [at, vitals, urine] of sets) {
    await addHourlyEntry(
      {
        visitId,
        at,
        vitals: { ...vitals, acvpu: 'A' },
        fluids: urine ? [{ dir: 'out', kind: 'Urine', volumeMl: urine }] : [],
        isDemo,
      },
      w(),
    );
  }

  const tx = { visitId, isDemo };
  await addTreatment(
    {
      ...tx,
      at: t(9),
      kind: 'fluid',
      form: 'IVF',
      name: 'RL',
      volumeMl: 1000,
      countsAsIntake: true,
      note: 'bolus',
    },
    w(),
  );
  for (const [name, dose] of [
    ['Ceftriaxone', '2 g'],
    ['Azithromycin', '500 mg'],
    ['Paracetamol', '1 g'],
  ] as const)
    await addTreatment(
      { ...tx, at: t(9, 5), kind: 'drug', form: 'Inj', name, dose, route: 'IV', freq: 'STAT' },
      w(),
    );
  await addTreatment(
    { ...tx, at: t(9, 15), kind: 'procedure', name: 'Foley catheterisation', byMe: true },
    w(),
  );
  await addTreatment(
    { ...tx, at: t(11, 20), kind: 'procedure', name: 'R IJV CVC', note: 'USG-guided', byMe: true },
    w(),
  );

  await startInfusion(
    {
      visitId,
      label: 'Noradrenaline',
      drug: { amount: 8, unit: 'mg', inVolumeMl: 50 },
      doseUnit: 'mcg/kg/min',
      rateMlH: 6,
      at: t(9, 40),
      isDemo,
    },
    w(),
  );
  const rl = await startInfusion({ visitId, label: 'RL', rateMlH: 100, at: t(10), isDemo }, w());
  await changeInfusionRate(rl.id, 150, t(12), w());
  await stopInfusion(rl.id, t(13, 30), w());

  for (const [text, status] of [
    ['Septic shock — ?CAP', 'working'],
    ['AKI', 'provisional'],
    ['T2DM with hyperglycaemia', 'working'],
  ] as const)
    await addDiagnosis({ visitId, text, status, isDemo }, w());

  const results: [string, number, string][] = [
    ['ABG', t(9), 'pH 7.28, pCO2 30, HCO3 14, lactate 4.8'],
    ['CBC', t(10, 10), 'Hb 12.1, TLC 18,400, Plt 1.9 L'],
    ['RFT', t(10, 40), 'urea 86, Cr 2.1'],
  ];
  for (const [name, at, result] of results) {
    const inv = await addInvestigation({ visitId, name, at: t(8, 55), isDemo }, w());
    await setInvestigationStatus(inv.id, { status: 'resulted', at, result }, w());
  }
  for (const [name, since] of [
    ['Blood C/S ×2', t(8, 55)],
    ['CXR', t(9, 10)],
  ] as const) {
    const inv = await addInvestigation({ visitId, name, at: since, isDemo }, w());
    await setInvestigationStatus(inv.id, { status: 'awaiting', at: since }, w());
  }

  await addNote(
    {
      visitId,
      at: t(11, 25),
      kind: 'adverse',
      text: 'SpO2 86% while positioning for CVC — resolved in 2 min',
      isDemo,
    },
    w(),
  );
  await addNote(
    { visitId, at: t(12, 30), kind: 'review', text: 'MICU team — accepted, bed awaited', isDemo },
    w(),
  );

  for (const text of [
    'Repeat ABG + lactate at 15:00',
    'Titrate norad to MAP ≥ 65',
    'Shift to MICU when bed available',
  ])
    await addPlanItem({ visitId, text, isDemo }, w());
  const done = await addPlanItem({ visitId, text: 'Blood C/S before antibiotics', isDemo }, w());
  await setPlanStatus(done.id, 'done', w(), t(8, 55));

  return { patientId: p.id, visitId };
}
