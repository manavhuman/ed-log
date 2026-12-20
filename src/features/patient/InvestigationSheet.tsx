import { useState } from 'react';
import { Link } from 'react-router';
import type { Investigation, InvestigationStatus, Visit } from '../../db/types';
import { restoreRecord, setInvestigationStatus, softDeleteRecord } from '../../db/repo';
import { checkLogTime } from '../../lib/record/record';
import { panelForInvestigation } from '../../lib/labs/catalog';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/time';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Choice } from '../../components/Choice';
import { Checkbox, TextAreaField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import styles from '../rx/Rx.module.css';

const stamp = () => Date.now();
const STATUSES: { value: InvestigationStatus; label: string }[] = [
  { value: 'ordered', label: 'Ordered' },
  { value: 'awaiting', label: 'Awaiting' },
  { value: 'resulted', label: 'Resulted' },
];

/** Result entry and editing for one investigation (status, time, result, critical). */
export function InvestigationSheet({
  visit,
  inv,
  initialStatus,
  onClose,
}: {
  visit: Visit;
  inv: Investigation;
  /** Open on this status (e.g. "resulted" when advancing from Awaiting). */
  initialStatus?: InvestigationStatus;
  onClose: () => void;
}) {
  const [now] = useState(stamp);
  const moving = initialStatus !== undefined && initialStatus !== inv.status;
  const [status, setStatus] = useState<InvestigationStatus>(initialStatus ?? inv.status);
  const [at, setAt] = useState(() => toDateTimeLocalValue(moving ? now : inv.statusAt));
  const [result, setResult] = useState(inv.result ?? '');
  const [critical, setCritical] = useState(inv.critical ?? false);
  const [tried, setTried] = useState(false);
  const time = fromDateTimeLocalValue(at);
  const timeCheck = checkLogTime(time, visit.arrivalAt, now);
  const timeError = timeCheck.error;
  const panel = panelForInvestigation(inv.name);
  const resultError = status === 'resulted' && !result.trim() ? 'Enter the result' : undefined;

  const save = async () => {
    setTried(true);
    if (timeError || resultError || time === null) return;
    await setInvestigationStatus(inv.id, { status, at: time, result, critical }, stamp());
    onClose();
  };
  const remove = async () => {
    await softDeleteRecord('investigations', inv.id, stamp());
    showToast(`Removed ${inv.name}`, {
      label: 'Undo',
      run: () => void restoreRecord('investigations', inv.id, Date.now()),
    });
    onClose();
  };

  return (
    <BottomSheet title={inv.name} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Choice<InvestigationStatus>
          label="Status"
          options={STATUSES}
          value={status}
          allowClear={false}
          onChange={(s) => {
            if (!s) return;
            setStatus(s);
            // A new status happens now; going back to the saved one restores its time.
            setAt(toDateTimeLocalValue(s === inv.status ? inv.statusAt : now));
          }}
        />
        <TimeChips
          label={
            status === 'resulted' ? 'Result time' : status === 'awaiting' ? 'Sent at' : 'Ordered at'
          }
          value={at}
          onChange={setAt}
          now={now}
          error={tried ? timeError : undefined}
          warning={timeCheck.warning}
        />
        {status === 'resulted' && panel && (
          <p className="muted">
            Numbers?{' '}
            <Link to={`/v/${visit.id}/labs?panel=${encodeURIComponent(panel)}`} onClick={onClose}>
              Enter {panel} values in Labs
            </Link>{' '}
            — trends and ↑/↓ flags.
          </p>
        )}
        {status === 'resulted' && (
          <>
            <TextAreaField
              label="Result"
              value={result}
              onChange={setResult}
              autoFocus
              placeholder="pH 7.28, pCO2 30, HCO3 14, lactate 4.8"
              error={tried ? resultError : undefined}
            />
            <Checkbox label="Critical result ⚠️" checked={critical} onChange={setCritical} />
          </>
        )}
        <div className={styles.actions}>
          <Button type="submit" variant="primary">
            Save
          </Button>
          <Button variant="danger" onClick={() => void remove()}>
            Remove
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
