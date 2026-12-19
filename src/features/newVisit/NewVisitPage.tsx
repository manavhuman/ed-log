import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Anthro, Patient, Visit } from '../../db/types';
import { useMrNoMatches } from '../../db/hooks';
import { getPatientAnthro, getPatientVisits } from '../../db/queries';
import { checkMrNo, normalizeMrNo } from '../../lib/mrNo';
import { latestAnthro } from '../../lib/calc/anthropometry';
import { formatAnthro } from '../../lib/format';
import { formatDateTime } from '../../lib/time';
import { useSettings } from '../../app/settings';
import { useNow } from '../../app/useNow';
import { Button } from '../../components/Button';
import { MrNoInput } from '../../components/MrNoInput';
import { showToast } from '../../components/toast';
import { emptyForm, formForReturningPatient } from './formState';
import { PatientMatchCard } from './PatientMatchCard';
import { saveNewPatient, saveReturningPatient } from './save';
import { VisitForm } from './VisitForm';
import styles from './NewVisitPage.module.css';

type Step =
  | { kind: 'lookup' }
  | { kind: 'new'; mrNo?: string }
  | { kind: 'returning'; patient: Patient; lastVisit?: Visit; anthro: Anthro[] };

export function NewVisitPage() {
  const navigate = useNavigate();
  const { monitorEveryMin } = useSettings();
  const now = useNow();
  const [mr, setMr] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'lookup' });
  const matches = useMrNoMatches(mr);
  const typed = normalizeMrNo(mr);
  const check = checkMrNo(mr);
  const exact = matches?.find((p) => p.mrNo === typed);

  const opened = (next: 'vitals' | 'open') => (visit: Visit) => {
    showToast('Saved');
    void navigate(next === 'vitals' ? `/v/${visit.id}/monitor?entry=1` : `/v/${visit.id}`, {
      replace: true,
    });
  };

  if (step.kind === 'new') {
    return (
      <section className={styles.page}>
        <h1 className={styles.title}>New patient · {step.mrNo ?? 'temporary ID'}</h1>
        <VisitForm
          initial={emptyForm(now)}
          mode="new"
          submitLabel="Save"
          offerVitals
          onSubmit={(s, next) => saveNewPatient(step.mrNo, s, monitorEveryMin).then(opened(next))}
          onCancel={() => setStep({ kind: 'lookup' })}
        />
      </section>
    );
  }

  if (step.kind === 'returning') {
    const w = latestAnthro(step.anthro, 'weight');
    const h = latestAnthro(step.anthro, 'height');
    const note = [w, h]
      .filter((a): a is Anthro => a !== null)
      .map((a) => `Last ${a.kind}: ${formatAnthro(a)}, ${formatDateTime(a.at)}`)
      .join(' · ');
    return (
      <section className={styles.page}>
        <h1 className={styles.title}>New visit · {step.patient.mrNo}</h1>
        <VisitForm
          initial={formForReturningPatient(step.patient, step.lastVisit, now)}
          mode="new"
          lastWeightKg={w?.value}
          anthroNote={note || undefined}
          submitLabel="Save"
          offerVitals
          onSubmit={(s, next) =>
            saveReturningPatient(step.patient, s, monitorEveryMin).then(opened(next))
          }
          onCancel={() => setStep({ kind: 'lookup' })}
        />
      </section>
    );
  }

  const startReturning = async (patient: Patient) => {
    const [visits, anthro] = await Promise.all([
      getPatientVisits(patient.id),
      getPatientAnthro(patient.id),
    ]);
    setStep({ kind: 'returning', patient, lastVisit: visits[0], anthro });
  };
  const continueNew = () => {
    if (!exact && !check.error) setStep({ kind: 'new', mrNo: check.value });
  };
  const others = (matches ?? []).filter((p) => p.mrNo !== typed);

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>New patient</h1>
      <MrNoInput value={mr} onChange={setMr} autoFocus onEnter={continueNew} />
      {exact && <PatientMatchCard patient={exact} onStartNew={() => void startReturning(exact)} />}
      {others.length > 0 && (
        <ul className={styles.matches} aria-label="Similar MR Nos.">
          {others.map((p) => (
            <li key={p.id}>
              <button type="button" className={styles.match} onClick={() => setMr(p.mrNo)}>
                <strong>{p.mrNo}</strong> {p.name ?? ''}
                {p.deletedAt !== undefined && <span className="muted"> · in Trash</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.lookupActions}>
        {!exact && typed !== '' && !check.error && (
          <Button variant="primary" onClick={continueNew}>
            Continue with {typed}
          </Button>
        )}
        <Button variant="ghost" onClick={() => setStep({ kind: 'new' })}>
          No MR No. yet
        </Button>
      </div>
    </section>
  );
}
