import { useState } from 'react';
import type { Infusion } from '../../db/types';
import { editInfusion, InfusionTimeError, restoreRecord, softDeleteRecord } from '../../db/repo';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { NumberField, TextField } from '../../components/Field';
import { showToast } from '../../components/toast';
import { parseDecimal } from '../../lib/validate';
import { fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import styles from './HourlySheet.module.css';

interface Row {
  key: number;
  at: string;
  rate: string;
}

async function removeInfusion(inf: Infusion) {
  await softDeleteRecord('infusions', inf.id, Date.now());
  showToast(`${inf.label} deleted`, {
    label: 'Undo',
    run: () => void restoreRecord('infusions', inf.id, Date.now()),
  });
}

/** Edit the rate log and stop time of an infusion, or delete it. */
export function InfusionHistorySheet({ inf, onClose }: { inf: Infusion; onClose: () => void }) {
  const [label, setLabel] = useState(inf.label);
  const [rows, setRows] = useState<Row[]>(() =>
    [...inf.rateLog]
      .sort((a, b) => a.at - b.at)
      .map((r, i) => ({ key: i, at: toDateTimeLocalValue(r.at), rate: String(r.rateMlH) })),
  );
  const [stopped, setStopped] = useState(
    inf.stoppedAt !== undefined ? toDateTimeLocalValue(inf.stoppedAt) : '',
  );
  const [error, setError] = useState<string>();
  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const save = async () => {
    const rateLog = rows.map((r) => ({
      at: fromDateTimeLocalValue(r.at),
      rateMlH: parseDecimal(r.rate),
    }));
    if (rateLog.some((r) => r.at === null || r.rateMlH === null || Number.isNaN(r.rateMlH)))
      return setError('Every row needs a time and a rate');
    const stoppedAt = stopped ? fromDateTimeLocalValue(stopped) : null;
    if (stopped && stoppedAt === null) return setError('Check the stop time');
    const latest = Date.now() + 5 * MINUTE;
    if (rateLog.some((r) => r.at! > latest) || (stoppedAt ?? 0) > latest)
      return setError('Times can’t be in the future');
    try {
      await editInfusion(
        inf.id,
        {
          label: label.trim() || inf.label,
          drug: inf.drug,
          doseUnit: inf.doseUnit,
          rateLog: rateLog.map((r) => ({ at: r.at!, rateMlH: r.rateMlH! })),
          stoppedAt: stoppedAt ?? undefined,
        },
        Date.now(),
      );
      showToast('Infusion updated');
      onClose();
    } catch (e) {
      setError(e instanceof InfusionTimeError ? e.message : 'Could not save. Try again.');
    }
  };

  return (
    <BottomSheet title="Edit infusion" onClose={onClose}>
      <div className={styles.form}>
        <TextField label="Drug / fluid" value={label} onChange={setLabel} />
        {rows.map((r, i) => (
          <div key={r.key} className={styles.ioRow}>
            <span className={styles.kind}>{i === 0 ? 'Start' : 'Change'}</span>
            <TextField
              label="Time"
              type="datetime-local"
              value={r.at}
              onChange={(at) => update(r.key, { at })}
            />
            <NumberField label="mL/h" value={r.rate} onChange={(rate) => update(r.key, { rate })} />
            <button
              type="button"
              className={styles.remove}
              aria-label="Remove rate change"
              disabled={rows.length === 1}
              onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
            >
              ✕
            </button>
          </div>
        ))}
        <TextField
          label="Stopped at (blank = running)"
          type="datetime-local"
          value={stopped}
          onChange={setStopped}
        />
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
        <Button variant="primary" onClick={() => void save()}>
          Save
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            void removeInfusion(inf);
            onClose();
          }}
        >
          Delete infusion
        </Button>
      </div>
    </BottomSheet>
  );
}
