import { useState } from 'react';
import type { Lab, LabPanel, Patient, Visit } from '../../db/types';
import { addLabResult, deleteLabResult, restoreLabResult, updateLabResult } from '../../db/repo';
import { useSettings } from '../../app/settings';
import { ANALYTES, panelAnalytes } from '../../lib/labs/catalog';
import { derivedValues, labResultText } from '../../lib/labs/labs';
import { checkLogTime } from '../../lib/record/record';
import { formatHHMM, fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/time';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Checkbox, NumberField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import { fieldHint, formFromValues, parseLabForm, type LabForm } from './labForm';
import rx from '../rx/Rx.module.css';
import styles from './Labs.module.css';

const stamp = () => Date.now();

interface Props {
  patient: Patient;
  visit: Visit;
  panel: LabPanel;
  /** Editing an existing entry. */
  lab?: Lab;
  onClose: () => void;
}

/** Numbers for one panel; saving results the matching investigation (Labs, Manav 20 Dec 2026). */
export function LabEntrySheet({ patient, visit, panel, lab, onClose }: Props) {
  const { labRanges } = useSettings();
  const [now] = useState(stamp);
  const [at, setAt] = useState(() => toDateTimeLocalValue(lab?.at ?? now));
  const [form, setForm] = useState<LabForm>(() => (lab ? formFromValues(lab.values) : {}));
  const [critical, setCritical] = useState(lab?.critical ?? false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const time = fromDateTimeLocalValue(at);
  const timeCheck = checkLogTime(time, visit.arrivalAt, now);
  const { values, errors } = parseLabForm(panel, form);
  const empty = Object.keys(values).length === 0 && Object.keys(errors).length === 0;
  const derived = derivedValues(values);

  const save = async () => {
    setTried(true);
    if (busy || timeCheck.error || time === null || empty || Object.keys(errors).length) return;
    setBusy(true);
    const resultText = labResultText(panel, values, patient.sex, labRanges);
    try {
      if (lab) {
        await updateLabResult(lab.id, { at: time, values, critical, resultText }, stamp());
      } else {
        const saved = await addLabResult(
          { visitId: visit.id, at: time, panel, values, critical, resultText },
          stamp(),
        );
        showToast(`Saved ${panel} ${formatHHMM(time)}`, {
          label: 'Undo',
          run: () => void deleteLabResult(saved.id, Date.now()),
        });
      }
      onClose();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!lab) return;
    await deleteLabResult(lab.id, stamp());
    showToast(`Removed ${panel} ${formatHHMM(lab.at)}`, {
      label: 'Undo',
      run: () => void restoreLabResult(lab.id, Date.now()),
    });
    onClose();
  };

  return (
    <BottomSheet title={`${panel} result`} onClose={onClose}>
      <form
        className={rx.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <TimeChips
          label="Result time"
          value={at}
          onChange={setAt}
          now={now}
          error={tried ? timeCheck.error : undefined}
          warning={timeCheck.warning}
        />
        <div className={styles.fields}>
          {panelAnalytes(panel).map((key) => {
            const d = ANALYTES[key];
            const typed = form[key] ?? '';
            const h = fieldHint(key, typed, patient.sex, labRanges);
            return (
              <NumberField
                key={key}
                label={d.label}
                unit={d.unit || undefined}
                value={typed}
                onChange={(v) => setForm((f) => ({ ...f, [key]: v }))}
                error={errors[key]}
                warning={h.warning}
                hint={h.hint}
              />
            );
          })}
        </div>
        {derived.length > 0 && (
          <p className="muted">
            Calculated: {derived.map((x) => `${x.label} ${x.text}`).join(' · ')}
          </p>
        )}
        <Checkbox label="Critical result ⚠️" checked={critical} onChange={setCritical} />
        {tried && empty && (
          <p className={rx.formError} role="alert">
            Enter at least one value
          </p>
        )}
        {failure && (
          <p className={rx.formError} role="alert">
            {failure}
          </p>
        )}
        <div className={rx.actions}>
          <Button type="submit" variant="primary" disabled={busy}>
            Save
          </Button>
          {lab && (
            <Button variant="danger" onClick={() => void remove()}>
              Remove
            </Button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}
