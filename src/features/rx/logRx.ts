// Logging a treatment from the UI: learn the quick pick, toast with Undo.
import { addTreatment, restoreRecord, softDeleteRecord } from '../../db/repo';
import type { Ms, Treatment } from '../../db/types';
import { pickText, toPayload, treatmentLine, type TreatmentPayload } from '../../lib/record/rx';
import { formatHHMM } from '../../lib/time';
import { showToast } from '../../components/toast';

export async function logTreatment(
  visitId: string,
  t: TreatmentPayload & { note?: string },
  at: Ms,
  now: Ms,
): Promise<Treatment> {
  const payload = toPayload(t);
  const row = await addTreatment(
    { ...payload, note: t.note, visitId, at, learn: { text: pickText(payload), payload } },
    now,
  );
  showToast(`Logged ${formatHHMM(at)} · ${treatmentLine(row)}`, {
    label: 'Undo',
    run: () => void softDeleteRecord('treatments', row.id, Date.now()),
  });
  return row;
}

export async function deleteTreatment(row: Treatment, now: Ms): Promise<void> {
  await softDeleteRecord('treatments', row.id, now);
  showToast(`Deleted ${treatmentLine(row)}`, {
    label: 'Undo',
    run: () => void restoreRecord('treatments', row.id, Date.now()),
  });
}
