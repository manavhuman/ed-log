import { useNavigate } from 'react-router';
import type { Patient } from '../../db/types';
import { usePatientVisits } from '../../db/hooks';
import { restorePatient } from '../../db/repo';
import { formatAgeSex } from '../../lib/format';
import { formatDateTime } from '../../lib/time';
import { Button } from '../../components/Button';
import { showToast } from '../../components/toast';
import styles from './NewVisitPage.module.css';

/** Shown when the typed MR No. already exists (SPEC §5.2). */
export function PatientMatchCard({
  patient,
  onStartNew,
}: {
  patient: Patient;
  onStartNew: () => void;
}) {
  const navigate = useNavigate();
  const visits = usePatientVisits(patient.id);
  const deleted = patient.deletedAt !== undefined;
  const active = visits?.find((v) => v.status === 'active');
  const last = visits?.[0];

  return (
    <section className={styles.card} aria-label="Existing patient">
      <div className={styles.cardHead}>
        <strong>{patient.mrNo}</strong>
        {patient.name && <span>{patient.name}</span>}
        <span className="muted">{formatAgeSex(last?.age, patient.sex)}</span>
      </div>
      {deleted ? (
        <>
          <p className="muted">
            This patient is in Trash. Restore them instead of making a duplicate.
          </p>
          <Button
            variant="primary"
            onClick={() =>
              void restorePatient(patient.id, Date.now()).then(() => showToast('Patient restored'))
            }
          >
            Restore patient
          </Button>
        </>
      ) : (
        <>
          {last && (
            <p className="muted">
              {visits?.length === 1 ? '1 visit' : `${visits?.length ?? 0} visits`} · last arrived{' '}
              {formatDateTime(last.arrivalAt)}
              {last.complaints[0] ? ` · ${last.complaints[0].text}` : ''}
            </p>
          )}
          {visits === undefined ? null : active ? (
            <Button variant="primary" onClick={() => void navigate(`/v/${active.id}`)}>
              Open current visit
            </Button>
          ) : (
            <Button variant="primary" onClick={onStartNew}>
              Start new visit
            </Button>
          )}
        </>
      )}
    </section>
  );
}
