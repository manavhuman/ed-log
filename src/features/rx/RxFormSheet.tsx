import { useState } from 'react';
import type { Treatment, TreatmentKind, Visit } from '../../db/types';
import { FREQS, ROUTES, TREATMENT_KINDS } from '../../db/types';
import { updateTreatment } from '../../db/repo';
import { toPayload } from '../../lib/record/rx';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Choice, opts } from '../../components/Choice';
import { Checkbox, NumberField, TextAreaField, TextField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import {
  checkRx,
  DRUG_FORMS,
  emptyRx,
  FLUID_FORMS,
  KIND_LABEL,
  rxFromTreatment,
  withKind,
  type RxFormState,
} from './rxForm';
import { deleteTreatment, logTreatment } from './logRx';
import styles from './Rx.module.css';

const stamp = () => Date.now();
const KINDS = TREATMENT_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }));

/** Full Rx form: add (optionally pre-filled) or edit one entry. */
export function RxFormSheet({
  visit,
  editing,
  prefill,
  onClose,
}: {
  visit: Visit;
  editing?: Treatment;
  prefill?: Parameters<typeof emptyRx>[1];
  onClose: () => void;
}) {
  const [s, setS] = useState<RxFormState>(() =>
    editing ? rxFromTreatment(editing) : emptyRx(stamp(), prefill),
  );
  const [now] = useState(stamp);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const set = (patch: Partial<RxFormState>) => setS((p) => ({ ...p, ...patch }));
  const check = checkRx(s, {
    now,
    arrivalAt: visit.arrivalAt,
    closedAt: visit.status === 'closed' ? visit.disposition?.at : undefined,
  });
  const err = (k: keyof typeof check.errors) => (tried ? check.errors[k] : undefined);

  const save = async () => {
    setTried(true);
    if (!check.value || busy) return;
    setBusy(true);
    const { at, note, ...rest } = check.value;
    try {
      if (editing) {
        await updateTreatment(editing.id, { ...toPayloadAll(rest), at, note }, stamp());
        showToast('Saved');
      } else {
        await logTreatment(visit.id, { ...rest, note }, at, stamp());
      }
      onClose();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
    }
  };

  const drugLike = s.kind === 'drug' || s.kind === 'other';
  const takesVolume = s.kind !== 'procedure';
  return (
    <BottomSheet title={editing ? 'Edit treatment' : 'Add treatment'} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <TimeChips
          value={s.at}
          onChange={(at) => set({ at })}
          now={now}
          error={err('at')}
          warning={check.warnings.at}
        />
        <Choice<TreatmentKind>
          label="Kind"
          options={KINDS}
          value={s.kind}
          allowClear={false}
          onChange={(k) => k && setS((p) => withKind(p, k))}
        />
        {(s.kind === 'drug' || s.kind === 'fluid') && (
          <Choice
            label="Form"
            look="chips"
            options={opts(s.kind === 'drug' ? DRUG_FORMS : FLUID_FORMS)}
            value={s.form}
            onChange={(form) => set({ form })}
          />
        )}
        <TextField
          autoFocus={!editing && !prefill?.name}
          label="Name"
          value={s.name}
          onChange={(name) => set({ name })}
          error={err('name')}
          autoComplete="off"
        />
        {drugLike && (
          <>
            <TextField
              autoFocus={!editing && Boolean(prefill?.name)}
              label="Dose"
              value={s.dose}
              onChange={(dose) => set({ dose })}
              placeholder="e.g. 4 mg"
              autoComplete="off"
            />
            <Choice
              label="Route"
              look="chips"
              options={opts(ROUTES)}
              value={s.route}
              onChange={(route) => set({ route })}
            />
            <Choice
              label="Frequency"
              look="chips"
              options={opts(FREQS)}
              value={s.freq}
              onChange={(freq) => set({ freq })}
            />
          </>
        )}
        {takesVolume && (
          <>
            <NumberField
              label="Volume"
              unit="mL"
              value={s.volume}
              onChange={(volume) => set({ volume })}
              error={err('volume')}
              warning={check.warnings.volume}
            />
            <Checkbox
              label="Count in intake"
              checked={s.countsAsIntake}
              onChange={(countsAsIntake) => set({ countsAsIntake })}
            />
          </>
        )}
        {s.kind === 'procedure' && (
          <Checkbox label="Done by me" checked={s.byMe} onChange={(byMe) => set({ byMe })} />
        )}
        <TextAreaField label="Note" rows={2} value={s.note} onChange={(note) => set({ note })} />
        {failure && (
          <p className={styles.formError} role="alert">
            {failure}
          </p>
        )}
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={busy}>
            {editing ? 'Save' : 'Log'}
          </Button>
          {editing && (
            <Button
              variant="danger"
              onClick={() => void deleteTreatment(editing, stamp()).then(onClose)}
            >
              Delete
            </Button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}

/** An edit replaces every optional field, so blanks clear what was there. */
function toPayloadAll(v: Parameters<typeof toPayload>[0]) {
  const p = toPayload(v);
  return {
    kind: p.kind,
    form: p.form,
    name: p.name,
    dose: p.dose,
    route: p.route,
    freq: p.freq,
    volumeMl: p.volumeMl,
    countsAsIntake: p.countsAsIntake,
    byMe: p.byMe,
  };
}
