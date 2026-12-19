import { useState, type ReactNode } from 'react';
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
  /** `next`: 'vitals' when "Save & add arrival vitals" was pressed. */
  onSubmit: (s: VisitFormState, next: 'vitals' | 'open') => Promise<void>;
  /** New visits: primary "Save & add arrival vitals", secondary Save (SPEC §5.2). */
  offerVitals?: boolean;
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
  offerVitals = false,
}: Props) {
  const [s, setState] = useState(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const set = (patch: Partial<VisitFormState>) => setState((prev) => ({ ...prev, ...patch }));
  const now = useNow(5_000);
  const { errors, warnings } = validateForm(s, now, lastWeightKg);
  const shownErrors = tried ? errors : {};

  const submit = async (e: { preventDefault(): void }, next: 'vitals' | 'open') => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setFailure(undefined);
    try {
      await onSubmit(s, next);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Could not save');
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(e) => void submit(e, offerVitals ? 'vitals' : 'open')}
      noValidate
    >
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
          {offerVitals ? 'Save & add arrival vitals' : submitLabel}
        </Button>
        {offerVitals && (
          <Button variant="secondary" disabled={busy} onClick={(e) => void submit(e, 'open')}>
            {submitLabel}
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
