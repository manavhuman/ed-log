import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Patient, Visit } from '../../db/types';
import { ActiveVisitExistsError, deleteVisit, reopenVisit, restoreVisit } from '../../db/repo';
import { dispositionLine } from '../../lib/record/record';
import { formatAgeSex, triageLabel } from '../../lib/format';
import { formatDuration } from '../../lib/time';
import { copyText } from '../../lib/share';
import { useNow } from '../../app/useNow';
import { Badge, TriageDot } from '../../components/Badges';
import { OverflowMenu } from '../../components/OverflowMenu';
import { showToast } from '../../components/toast';
import { ChangeMrSheet } from './ChangeMrSheet';
import { PreviousVisitsSheet } from './PreviousVisitsSheet';
import { CloseVisitSheet } from './CloseVisitSheet';
import styles from './PatientHeader.module.css';

export function PatientHeader({ patient, visit }: { patient: Patient; visit: Visit }) {
  const navigate = useNavigate();
  const now = useNow();
  const [sheet, setSheet] = useState<'mr' | 'visits' | 'close' | null>(null);
  const closed = visit.status === 'closed';
  const inEd = formatDuration((closed ? (visit.disposition?.at ?? now) : now) - visit.arrivalAt);
  const allergy = patient.allergies;

  const remove = async () => {
    await deleteVisit(visit.id, Date.now());
    void navigate('/');
    showToast('Visit moved to Trash', {
      label: 'Undo',
      run: () => void restoreVisit(visit.id, Date.now()).then(() => navigate(`/v/${visit.id}`)),
    });
  };

  const reopen = async () => {
    try {
      await reopenVisit(visit.id, Date.now());
      showToast(
        'Visit reopened. Infusions stopped at close stay stopped — restart in Monitor if needed.',
      );
    } catch (e) {
      showToast(
        e instanceof ActiveVisitExistsError
          ? 'This patient already has an active visit'
          : 'Could not reopen',
      );
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <Link to="/" className={styles.back} aria-label="Back to board">
          ‹
        </Link>
        <button
          type="button"
          className={styles.mr}
          onClick={() =>
            void copyText(patient.mrNo).then((ok) =>
              showToast(ok ? 'MR No. copied ✓' : 'Could not copy'),
            )
          }
          aria-label={`MR No. ${patient.mrNo}, tap to copy`}
        >
          {patient.mrNo}
        </button>
        {patient.name && <span className={styles.name}>{patient.name}</span>}
        <span className={styles.spacer} />
        <OverflowMenu
          items={[
            { label: 'Edit details', onSelect: () => void navigate(`/v/${visit.id}/edit`) },
            { label: 'Change MR No.', onSelect: () => setSheet('mr') },
            closed
              ? { label: 'Reopen visit', onSelect: () => void reopen() }
              : { label: 'Close visit', onSelect: () => setSheet('close') },
            { label: 'Previous visits', onSelect: () => setSheet('visits') },
            { label: 'Delete visit', danger: true, onSelect: () => void remove() },
          ]}
        />
      </div>
      <div className={styles.meta}>
        <TriageDot triage={visit.triage} />
        {visit.triage && <span>{triageLabel(visit.triage)}</span>}
        {formatAgeSex(visit.age, patient.sex) && (
          <span>{formatAgeSex(visit.age, patient.sex)}</span>
        )}
        {visit.pregnant && <Badge tone="amber">Pregnant</Badge>}
        {visit.bed && <span className={styles.bed}>Bed {visit.bed}</span>}
        <span title={closed ? 'ED stay' : 'Time in ED'}>
          {closed ? 'Stay' : 'In ED'} {inEd ?? '–'}
        </span>
        {visit.mlc && <Badge tone="amber">MLC{visit.mlcNo ? ` ${visit.mlcNo}` : ''}</Badge>}
        {allergy.status === 'known' && <Badge tone="red">Allergy: {allergy.text}</Badge>}
        {allergy.status === 'nkda' && <Badge>NKDA</Badge>}
        {allergy.status === 'unknown' && <Badge>Allergy ?</Badge>}
        {visit.isDemo && <Badge tone="accent">DEMO</Badge>}
      </div>
      {patient.isTempId && (
        <div className={styles.banner} role="note">
          Temporary ID.
          <button type="button" onClick={() => setSheet('mr')}>
            Set the real MR No.
          </button>
        </div>
      )}
      {closed && visit.disposition && (
        <div className={styles.banner} role="note">
          Closed · {dispositionLine(visit.disposition)}
          <button type="button" onClick={() => void reopen()}>
            Reopen
          </button>
        </div>
      )}
      {sheet === 'close' && <CloseVisitSheet visit={visit} onClose={() => setSheet(null)} />}
      {sheet === 'mr' && <ChangeMrSheet patient={patient} onClose={() => setSheet(null)} />}
      {sheet === 'visits' && (
        <PreviousVisitsSheet
          patient={patient}
          currentVisitId={visit.id}
          onClose={() => setSheet(null)}
        />
      )}
    </header>
  );
}
