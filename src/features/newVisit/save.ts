// Save handlers for the new-patient / new-visit flow — one repo transaction each.
import { admit } from '../../db/repo';
import type { Patient, Visit } from '../../db/types';
import { anthroEntries, toPatientFields, toVisitFields, type VisitFormState } from './formState';

/** Ask the browser not to evict our data (SPEC §9) — once a patient exists. */
function requestPersistence() {
  void navigator.storage?.persist?.().catch(() => false);
}

export async function saveNewPatient(
  mrNo: string | undefined,
  s: VisitFormState,
  monitorEveryMin: number,
): Promise<Visit> {
  const { visit } = await admit(
    { patient: { mrNo, ...toPatientFields(s) }, visit: toVisitFields(s), anthro: anthroEntries(s) },
    Date.now(),
    { monitorEveryMin },
  );
  requestPersistence();
  return visit;
}

export async function saveReturningPatient(
  patient: Patient,
  s: VisitFormState,
  monitorEveryMin: number,
): Promise<Visit> {
  const { visit } = await admit(
    {
      patientId: patient.id,
      patient: toPatientFields(s),
      visit: toVisitFields(s),
      anthro: anthroEntries(s),
    },
    Date.now(),
    { monitorEveryMin },
  );
  return visit;
}
