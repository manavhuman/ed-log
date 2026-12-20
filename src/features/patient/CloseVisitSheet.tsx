import { useState } from 'react';
import type { DispositionType, Visit } from '../../db/types';
import { DISPOSITION_TYPES } from '../../db/types';
import { closeVisit, reopenVisit } from '../../db/repo';
import { useMonitorData } from '../../db/hooks';
import { checkEventTime, dispositionLine } from '../../lib/record/record';
import { formatHHMM, fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/time';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Choice, opts } from '../../components/Choice';
import { TextAreaField, TextField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import rx from '../rx/Rx.module.css';

const stamp = () => Date.now();
const NEEDS_TO: readonly DispositionType[] = [
  'Admitted – ward',
  'Admitted – ICU/HDU',
  'OT',
  'Cath lab',
  'Referred out',
];

/** Close visit with a disposition (SPEC §4 Visit.disposition). Undo reopens it. */
export function CloseVisitSheet({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const [now] = useState(stamp);
  const [type, setType] = useState<DispositionType>();
  const [to, setTo] = useState('');
  const [at, setAt] = useState(() => toDateTimeLocalValue(now));
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const data = useMonitorData(visit.id);
  const running = data?.infusions.filter((i) => i.stoppedAt === undefined).length ?? 0;
  const lastAt = Math.max(
    0,
    ...(data ? [...data.vitals, ...data.fluids, ...data.treatments].map((r) => r.at) : []),
  );
  const time = fromDateTimeLocalValue(at);
  const timeError = checkEventTime(time, visit.arrivalAt, now);

  const save = async () => {
    setTried(true);
    if (!type || timeError || time === null) return;
    try {
      const { visit: v, stoppedInfusionIds } = await closeVisit(
        visit.id,
        { type, to: NEEDS_TO.includes(type) ? to : undefined, at: time, note },
        stamp(),
      );
      showToast(`Closed · ${v.disposition ? dispositionLine(v.disposition) : type}`, {
        label: 'Undo',
        run: () => void reopenVisit(visit.id, Date.now(), stoppedInfusionIds),
      });
      onClose();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not save. Try again.');
    }
  };

  return (
    <BottomSheet title="Close visit" onClose={onClose}>
      <form
        className={rx.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Choice<DispositionType>
          label="Disposition"
          look="chips"
          options={opts(DISPOSITION_TYPES)}
          value={type}
          onChange={setType}
        />
        {tried && !type && (
          <p className={rx.formError} role="alert">
            Choose a disposition
          </p>
        )}
        {type && NEEDS_TO.includes(type) && (
          <TextField
            label={type === 'Referred out' ? 'Referred to' : 'To'}
            value={to}
            onChange={setTo}
            placeholder={type === 'Referred out' ? 'Hospital' : 'MICU, Ward 5…'}
            autoComplete="off"
          />
        )}
        <TimeChips
          label="Time"
          value={at}
          onChange={setAt}
          now={now}
          error={tried ? timeError : undefined}
        />
        <TextAreaField label="Note" rows={2} value={note} onChange={setNote} />
        {time !== null && lastAt > time && (
          <p className={rx.warning} role="note">
            Some entries are after this time (last {formatHHMM(lastAt)}). They won’t count in I/O.
          </p>
        )}
        {running > 0 && (
          <p className="muted" role="note">
            {running === 1 ? '1 infusion is' : `${running} infusions are`} still running. Closing
            stops {running === 1 ? 'it' : 'them'} at this time.
          </p>
        )}
        {failure && (
          <p className={rx.formError} role="alert">
            {failure}
          </p>
        )}
        <Button type="submit" variant="primary">
          Close visit
        </Button>
      </form>
    </BottomSheet>
  );
}
