import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { useNow } from '../../app/useNow';
import { validateForm, type VisitFormState } from './formState';
import { ArrivalSection, IdentitySection } from './IdentityArrival';
import {
  AllergySection,
  AnthroSection,
  ComorbiditySection,
  ComplaintsSection,
} from './HistoryAnthro';
import styles from './VisitForm.module.css';

interface Props {
  initial: VisitFormState;
  /** 'new' shows weight/height entry; 'edit' doesn't (use the Summary log). */
  mode: 'new' | 'edit';
  lastWeightKg?: number;
  /** Shown above weight/height, e.g. last values from a previous visit. */
  anthroNote?: ReactNode;
  submitLabel: string;
  onSubmit: (s: VisitFormState) => Promise<void>;
  onCancel: () => void;
}

export function VisitForm({
  initial,
  mode,
  lastWeightKg,
  anthroNote,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const [s, setState] = useState(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const set = (patch: Partial<VisitFormState>) => setState((prev) => ({ ...prev, ...patch }));
  const now = useNow(5_000);
  const { errors, warnings } = validateForm(s, now, lastWeightKg);
  const shownErrors = tried ? errors : {};

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setFailure(undefined);
    try {
      await onSubmit(s);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Could not save');
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
      <IdentitySection s={s} set={set} errors={shownErrors} />
      <ArrivalSection s={s} set={set} errors={shownErrors} />
      <ComplaintsSection s={s} set={set} errors={shownErrors} />
      <ComorbiditySection s={s} set={set} errors={shownErrors} />
      <AllergySection s={s} set={set} errors={shownErrors} />
      {mode === 'new' && (
        <>
          {anthroNote && <p className={styles.info}>{anthroNote}</p>}
          <AnthroSection s={s} set={set} errors={shownErrors} warnings={warnings} />
        </>
      )}
      {failure && (
        <p className={styles.formError} role="alert">
          {failure}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={busy}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
