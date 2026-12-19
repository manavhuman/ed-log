import { Link } from 'react-router';
import type { Patient } from '../../db/types';
import { usePatientVisits } from '../../db/hooks';
import { formatDateTime, formatDuration } from '../../lib/time';
import { Badge, TriageDot } from '../../components/Badges';
import { BottomSheet } from '../../components/BottomSheet';
import styles from './PreviousVisitsSheet.module.css';

export function PreviousVisitsSheet({
  patient,
  currentVisitId,
  onClose,
}: {
  patient: Patient;
  currentVisitId: string;
  onClose: () => void;
}) {
  const visits = usePatientVisits(patient.id);
  const others = visits?.filter((v) => v.id !== currentVisitId) ?? [];
  return (
    <BottomSheet title={`Previous visits · ${patient.mrNo}`} onClose={onClose}>
      {visits && others.length === 0 && <p className="muted">No other visits.</p>}
      <ul className={styles.list}>
        {others.map((v) => (
          <li key={v.id}>
            <Link to={`/v/${v.id}`} className={styles.item} onClick={onClose}>
              <span className={styles.line}>
                <TriageDot triage={v.triage} />
                <strong>{formatDateTime(v.arrivalAt)}</strong>
                {v.status === 'active' ? (
                  <Badge tone="accent">Active</Badge>
                ) : (
                  <Badge>Closed</Badge>
                )}
              </span>
              <span className="muted">
                {v.complaints.map((c) => c.text).join(', ') || 'No complaint logged'}
                {v.disposition
                  ? ` · ${v.disposition.type} · stay ${formatDuration(v.disposition.at - v.arrivalAt) ?? '–'}`
                  : ''}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
