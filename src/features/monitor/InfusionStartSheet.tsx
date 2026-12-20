import { useId, useState } from 'react';
import type { DoseUnit, DrugUnit } from '../../db/types';
import { startInfusion } from '../../db/repo';
import { useNow } from '../../app/useNow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Choice, opts } from '../../components/Choice';
import { NumberField, TextField } from '../../components/Field';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import { doseUnitFits } from '../../lib/calc/infusion';
import { parseDecimal } from '../../lib/validate';
import { fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import { doseText, INFUSION_LABELS } from '../../lib/monitor/infusionText';
import styles from './HourlySheet.module.css';

const DRUG_UNITS: readonly DrugUnit[] = ['mg', 'mcg', 'g', 'units', 'mEq'];
const DOSE_UNITS: readonly DoseUnit[] = [
  'mcg/kg/min',
  'mcg/min',
  'mcg/kg/h',
  'mcg/h',
  'mg/min',
  'mg/h',
  'mg/kg/h',
  'units/min',
  'units/h',
  'units/kg/h',
  'mEq/h',
];

/** Wall-clock time for a write (event handlers only). */
const stamp = () => Date.now();

export function rateError(text: string): string | undefined {
  const r = parseDecimal(text);
  if (r === null) return 'Enter the rate';
  if (Number.isNaN(r) || r < 0.1 || r > 2000) return '0.1–2000 mL/h';
  return undefined;
}

/** Start an infusion: label, optional drug (amount in volume + dose unit), rate, time. */
export function InfusionStartSheet({
  visitId,
  weightKg,
  onClose,
}: {
  visitId: string;
  weightKg: number | null;
  onClose: () => void;
}) {
  const now = useNow(5_000);
  const listId = useId();
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<DrugUnit>('mg');
  const [volume, setVolume] = useState('');
  const [doseUnit, setDoseUnit] = useState<DoseUnit | undefined>();
  const [rate, setRate] = useState('');
  const [at, setAt] = useState(() => toDateTimeLocalValue(Date.now()));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const amt = parseDecimal(amount);
  const vol = parseDecimal(volume);
  const hasDrug = amount.trim() !== '' || volume.trim() !== '';
  const errors = {
    label: label.trim() ? undefined : 'Enter what is running',
    amount: hasDrug && !(amt !== null && amt > 0) ? 'Enter the amount' : undefined,
    volume:
      hasDrug && !(vol !== null && vol > 0 && vol <= 10000) ? 'Enter the volume (mL)' : undefined,
    rate: rateError(rate),
    at: (() => {
      const t = fromDateTimeLocalValue(at);
      if (t === null) return 'Enter the time';
      return t > now + 5 * MINUTE ? 'Can’t be in the future' : undefined;
    })(),
  };
  const fits = DOSE_UNITS.filter((u) => doseUnitFits(unit, u));
  const drug = hasDrug && amt && vol ? { amount: amt, unit, inVolumeMl: vol } : undefined;
  const r = parseDecimal(rate);
  const preview = drug && doseUnit && r ? doseText({ drug, doseUnit }, r, weightKg) : null;

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean) || r === null || busy) return;
    const t = fromDateTimeLocalValue(at);
    if (t === null) return;
    const ok = doseUnit && fits.includes(doseUnit) ? doseUnit : undefined;
    setBusy(true);
    try {
      await startInfusion(
        { visitId, label, drug, doseUnit: drug ? ok : undefined, rateMlH: r, at: t },
        stamp(),
      );
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not save. Try again.');
      setBusy(false);
      return;
    }
    showToast(`${label.trim()} started`);
    onClose();
  };
  const show = (e: string | undefined) => (tried ? e : undefined);

  return (
    <BottomSheet title="Start infusion" onClose={onClose}>
      <div className={styles.form}>
        <datalist id={listId}>
          {INFUSION_LABELS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
        <TextField
          label="Drug / fluid"
          value={label}
          onChange={setLabel}
          list={listId}
          error={show(errors.label)}
        />
        <div className={styles.vitals}>
          <NumberField
            label="Drug amount"
            value={amount}
            onChange={setAmount}
            error={show(errors.amount)}
            hint="optional"
          />
          <NumberField
            label="In volume"
            unit="mL"
            value={volume}
            onChange={setVolume}
            error={show(errors.volume)}
          />
        </div>
        {hasDrug && (
          <>
            <Choice
              label="Amount unit"
              options={opts(DRUG_UNITS)}
              value={unit}
              allowClear={false}
              onChange={(u) => {
                if (!u) return;
                setUnit(u);
                // A dose unit that no longer fits the amount unit is cleared, not kept silently.
                if (doseUnit && !doseUnitFits(u, doseUnit)) setDoseUnit(undefined);
              }}
            />
            <Choice
              label="Show dose as"
              look="chips"
              options={opts(fits)}
              value={doseUnit && fits.includes(doseUnit) ? doseUnit : undefined}
              onChange={setDoseUnit}
            />
          </>
        )}
        <NumberField
          label="Rate"
          unit="mL/h"
          value={rate}
          onChange={setRate}
          error={show(errors.rate)}
          hint={preview ? `= ${preview}` : undefined}
        />
        <TimeChips label="Started" value={at} onChange={setAt} now={now} error={errors.at} />
        {failure && (
          <p className={styles.formError} role="alert">
            {failure}
          </p>
        )}
        <Button variant="primary" disabled={busy} onClick={() => void save()}>
          Start
        </Button>
      </div>
    </BottomSheet>
  );
}
