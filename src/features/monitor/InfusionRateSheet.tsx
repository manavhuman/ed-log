import { useState } from 'react';
import type { Infusion } from '../../db/types';
import { changeInfusionRate, editInfusion, InfusionTimeError, stopInfusion } from '../../db/repo';
import { useNow } from '../../app/useNow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { NumberField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import { rateAt } from '../../lib/calc/infusion';
import { parseDecimal } from '../../lib/validate';
import { formatHHMM, fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import { doseText, infusionTitle } from '../../lib/monitor/infusionText';
import { rateError } from './InfusionStartSheet';
import styles from './HourlySheet.module.css';

/** Change the rate or stop an infusion; the time defaults to now (SPEC §6.3). */
export function InfusionRateSheet({
  inf,
  mode,
  weightKg,
  onClose,
}: {
  inf: Infusion;
  mode: 'rate' | 'stop';
  weightKg: number | null;
  onClose: () => void;
}) {
  const now = useNow(5_000);
  const [rate, setRate] = useState('');
  const [at, setAt] = useState(() => toDateTimeLocalValue(Date.now()));
  const [error, setError] = useState<string>();
  const [tried, setTried] = useState(false);
  const current = rateAt(inf, now);
  const r = parseDecimal(rate);
  const t = fromDateTimeLocalValue(at);
  const timeError =
    t === null ? 'Enter the time' : t > now + 5 * MINUTE ? 'Can’t be in the future' : error;
  const rErr = mode === 'rate' ? rateError(rate) : undefined;
  const preview = mode === 'rate' && r && !rErr ? doseText(inf, r, weightKg) : null;

  // Undo puts back the rate log and stop time as they were when the sheet opened.
  const undo = {
    label: 'Undo',
    run: () =>
      void editInfusion(
        inf.id,
        {
          label: inf.label,
          drug: inf.drug,
          doseUnit: inf.doseUnit,
          rateLog: inf.rateLog,
          stoppedAt: inf.stoppedAt,
        },
        Date.now(),
      ),
  };

  const save = async () => {
    setTried(true);
    if (t === null || rErr || t > now + 5 * MINUTE) return;
    try {
      if (mode === 'rate' && r !== null) {
        await changeInfusionRate(inf.id, r, t, Date.now());
        showToast(`${inf.label} → ${r} mL/h at ${formatHHMM(t)}`, undo);
      } else {
        await stopInfusion(inf.id, t, Date.now());
        showToast(`${inf.label} stopped at ${formatHHMM(t)}`, undo);
      }
      onClose();
    } catch (e) {
      if (e instanceof InfusionTimeError) setError(e.message);
      else setError('Could not save. Try again.');
    }
  };

  return (
    <BottomSheet title={mode === 'rate' ? 'Change rate' : 'Stop infusion'} onClose={onClose}>
      <div className={styles.form}>
        <p className="muted">
          {infusionTitle(inf)}
          {current !== null ? ` · now ${current} mL/h` : ''}
        </p>
        {mode === 'rate' && (
          <NumberField
            label="New rate"
            unit="mL/h"
            value={rate}
            onChange={setRate}
            placeholder={current !== null ? String(current) : undefined}
            error={tried ? rErr : undefined}
            hint={preview ? `= ${preview}` : undefined}
          />
        )}
        <TimeChips
          value={at}
          onChange={(v) => {
            setAt(v);
            setError(undefined);
          }}
          now={now}
          error={timeError}
        />
        <Button variant={mode === 'stop' ? 'danger' : 'primary'} onClick={() => void save()}>
          {mode === 'rate' ? 'Save rate' : 'Stop'}
        </Button>
      </div>
    </BottomSheet>
  );
}
