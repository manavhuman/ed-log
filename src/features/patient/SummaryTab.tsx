import type { Patient, Visit } from '../../db/types';
import { AnthroCard } from './AnthroCard';
import { SnapshotCard } from '../monitor/SnapshotCard';
import { useMonitorData, useRecordData } from '../../db/hooks';
import { DiagnosisCard } from './DiagnosisCard';
import { PlanCard } from './PlanCard';
import { InvestigationsCard } from './InvestigationsCard';
import { AssessmentCard } from './AssessmentCard';
import { TriageHintCard } from './TriageHintCard';
import styles from './cards.module.css';

export function SummaryTab({ patient, visit }: { patient: Patient; visit: Visit }) {
  const record = useRecordData(visit.id);
  const monitor = useMonitorData(visit.id);
  const allergy =
    patient.allergies.status === 'known'
      ? patient.allergies.text
      : patient.allergies.status === 'nkda'
        ? 'NKDA'
        : 'not recorded';
  return (
    <>
      <TriageHintCard visit={visit} firstSet={monitor?.vitals[0]} />
      <SnapshotCard patient={patient} visit={visit} />
      {record && (
        <>
          <DiagnosisCard visit={visit} rows={record.diagnoses} />
          <PlanCard visit={visit} rows={record.planItems} />
          <InvestigationsCard visit={visit} rows={record.investigations} />
        </>
      )}
      <AnthroCard patient={patient} visit={visit} />
      <section className={styles.card} aria-labelledby="arrival-h">
        <h2 id="arrival-h">Arrival</h2>
        <dl className={styles.facts}>
          {visit.complaints.length > 0 && (
            <>
              <dt>C/O</dt>
              <dd>
                {visit.complaints
                  .map((c) => (c.duration ? `${c.text} × ${c.duration}` : c.text))
                  .join(', ')}
              </dd>
            </>
          )}
          {patient.comorbidities.length > 0 && (
            <>
              <dt>K/C/O</dt>
              <dd>{patient.comorbidities.join(', ')}</dd>
            </>
          )}
          <dt>Allergies</dt>
          <dd className={patient.allergies.status === 'known' ? styles.alert : undefined}>
            {allergy}
          </dd>
          {visit.arrivalMode && (
            <>
              <dt>Mode</dt>
              <dd>
                {visit.arrivalMode}
                {visit.referredFrom ? ` from ${visit.referredFrom}` : ''}
              </dd>
            </>
          )}
          {visit.mlc && (
            <>
              <dt>MLC</dt>
              <dd>{visit.mlcNo ?? 'yes'}</dd>
            </>
          )}
        </dl>
      </section>
      <AssessmentCard visit={visit} />
    </>
  );
}
