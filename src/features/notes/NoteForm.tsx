import { useState } from 'react';
import type { Note, NoteKind, Visit } from '../../db/types';
import { addNote, restoreRecord, softDeleteRecord, updateNote } from '../../db/repo';
import { checkLogTime } from '../../lib/record/record';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/time';
import { Button } from '../../components/Button';
import { Choice } from '../../components/Choice';
import { TextAreaField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import { NOTE_KINDS } from '../../lib/record/notes';
import styles from '../rx/Rx.module.css';

const stamp = () => Date.now();

/** Add a note / review / event / adverse event, or edit one (`editing`). */
export function NoteForm({
  visit,
  editing,
  onDone,
}: {
  visit: Visit;
  editing?: Note;
  onDone?: () => void;
}) {
  const [now, setNow] = useState(stamp);
  const [kind, setKind] = useState<NoteKind>(editing?.kind ?? 'note');
  const [text, setText] = useState(editing?.text ?? '');
  const [at, setAt] = useState(() => toDateTimeLocalValue(editing?.at ?? now));
  const [showTime, setShowTime] = useState(Boolean(editing));
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const time = showTime ? fromDateTimeLocalValue(at) : stamp();
  const timeCheck = showTime ? checkLogTime(time, visit.arrivalAt, now) : {};
  const timeError = timeCheck.error;
  const textError = text.trim() === '' ? 'Enter the text' : undefined;

  const save = async () => {
    setTried(true);
    if (textError || timeError || time === null || busy) return;
    setBusy(true);
    try {
      if (editing) await updateNote(editing.id, { kind, text, at: time }, stamp());
      else await addNote({ visitId: visit.id, kind, text, at: time }, stamp());
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
      return;
    }
    setBusy(false);
    if (!editing) setKind('note'); // the next quick note starts as a plain note
    showToast(editing ? 'Saved' : 'Added');
    setText('');
    setTried(false);
    setShowTime(false);
    setNow(stamp());
    onDone?.();
  };

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Choice<NoteKind>
        label="Kind"
        look="chips"
        options={NOTE_KINDS}
        value={kind}
        allowClear={false}
        onChange={(k) => k && setKind(k)}
      />
      <TextAreaField
        label={NOTE_KINDS.find((k) => k.value === kind)!.label}
        value={text}
        onChange={setText}
        placeholder={kind === 'review' ? 'Cardiology — plan CAG' : undefined}
        error={tried ? textError : undefined}
      />
      {showTime ? (
        <TimeChips
          value={at}
          onChange={setAt}
          now={now}
          error={tried ? timeError : undefined}
          warning={timeCheck.warning}
        />
      ) : (
        <button type="button" className="linkish" onClick={() => setShowTime(true)}>
          Time: now · change
        </button>
      )}
      {failure && (
        <p className={styles.formError} role="alert">
          {failure}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={busy}>
          {editing ? 'Save' : 'Add'}
        </Button>
        {editing && (
          <Button
            variant="danger"
            onClick={() =>
              void softDeleteRecord('notes', editing.id, stamp()).then(() => {
                showToast('Note deleted', {
                  label: 'Undo',
                  run: () => void restoreRecord('notes', editing.id, Date.now()),
                });
                onDone?.();
              })
            }
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
