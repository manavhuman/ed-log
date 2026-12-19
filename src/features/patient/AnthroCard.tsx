import { useState } from 'react';
import type { Anthro, Patient, Visit } from '../../db/types';
import { usePatientAnthro } from '../../db/hooks';
import { restoreRecord, softDeleteRecord } from '../../db/repo';
import { bmi, bsa, latestAnthro, pbw, tidalVolumeRange } from '../../lib/calc/anthropometry';
import { formatFixed, roundToStep } from '../../lib/calc/units';
import { formatAnthro } from '../../lib/format';
import { formatDateTime, formatHHMM, isSameLocalDay } from '../../lib/time';
import { useNow } from '../../app/useNow';
import { Button } from '../../components/Button';
import { showToast } from '../../components/toast';
import { AnthroForm } from './AnthroForm';
import styles from './cards.module.css';

/** BMI, PBW, Vt and BSA — whichever can be computed (SPEC §5.3, §7). */
export function derivedAnthro(w: Anthro | null, h: Anthro | null, patient: Patient, visit: Visit) {
  const out: string[] = [];
  const b = bmi(w?.value, h?.value);
  if (b !== null) out.push(`BMI ${formatFixed(b, 1)}`);
  const p = pbw(patient.sex, h?.value, visit.age);
  if (p !== null) out.push(`PBW ${formatFixed(p, 0)} kg`);
  const vt = tidalVolumeRange(p);
  if (vt) out.push(`Vt 6–8 mL/kg = ${roundToStep(vt.low, 10)}–${roundToStep(vt.high, 10)} mL`);
  const s = bsa(h?.value, w?.value);
  if (s !== null) out.push(`BSA ${formatFixed(s, 2)} m²`);
  return out;
}

async function removeAnthro(a: Anthro) {
  await softDeleteRecord('anthro', a.id, Date.now());
  showToast(`${a.kind === 'weight' ? 'Weight' : 'Height'} deleted`, {
    label: 'Undo',
    run: () => void restoreRecord('anthro', a.id, Date.now()),
  });
}

export function AnthroCard({ patient, visit }: { patient: Patient; visit: Visit }) {
  const rows = usePatientAnthro(patient.id);
  const now = useNow();
  const [logging, setLogging] = useState(false);
  if (!rows) return null;
  const w = latestAnthro(rows, 'weight');
  const h = latestAnthro(rows, 'height');
  const when = (at: number) => (isSameLocalDay(at, now) ? formatHHMM(at) : formatDateTime(at));
  const derived = derivedAnthro(w, h, patient, visit);

  return (
    <section className={styles.card} aria-labelledby="anthro-h">
      <div className={styles.cardHead}>
        <h2 id="anthro-h">Weight / height</h2>
        <Button variant="ghost" onClick={() => setLogging(true)}>
          + Log
        </Button>
      </div>
      {!w && !h && <p className="muted">No weight or height logged.</p>}
      {(w || h) && (
        <div className={styles.derived}>
          {w && (
            <span>
              <span className={styles.big}>{formatAnthro(w)}</span>{' '}
              <span className="muted">{when(w.at)}</span>
            </span>
          )}
          {h && (
            <span>
              <span className={styles.big}>{formatAnthro(h)}</span>{' '}
              <span className="muted">{when(h.at)}</span>
            </span>
          )}
        </div>
      )}
      {derived.length > 0 && (
        <div className={styles.derived}>
          {derived.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      )}
      {w === null && h !== null && <p className="muted">Add weight to see BMI, BSA and mL/kg/h.</p>}
      {rows.length > 0 && (
        <details className={styles.details}>
          <summary>History ({rows.length})</summary>
          <ul className={styles.history}>
            {rows.map((a) => (
              <li key={a.id}>
                <span>
                  {formatAnthro(a)} <span className="muted">· {formatDateTime(a.at)}</span>
                </span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label={`Delete ${a.kind} ${formatAnthro(a)}`}
                  onClick={() => void removeAnthro(a)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {logging && (
        <AnthroForm
          patientId={patient.id}
          visitId={visit.id}
          lastWeightKg={w?.value}
          arrivalAt={visit.arrivalAt}
          onClose={() => setLogging(false)}
        />
      )}
    </section>
  );
}
