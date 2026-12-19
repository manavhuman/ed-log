import { useState } from 'react';
import { ANTHRO_METHODS, type AnthroKind, type AnthroMethod } from '../../db/types';
import { addAnthro } from '../../db/repo';
import { checkHeight, checkWeight, parseDecimal } from '../../lib/validate';
import { DAY, fromDateTimeLocalValue, MINUTE, toDateTimeLocalValue } from '../../lib/time';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Choice, opts } from '../../components/Choice';
import { NumberField, TextField } from '../../components/Field';
import { showToast } from '../../components/toast';
import { useNow } from '../../app/useNow';

interface Props {
  patientId: string;
  visitId: string;
  lastWeightKg?: number;
  /** Visit arrival, for the "more than 24 h before arrival" warning (SPEC §10). */
  arrivalAt: number;
  onClose: () => void;
}

export function AnthroForm({ patientId, visitId, lastWeightKg, arrivalAt, onClose }: Props) {
  const [kind, setKind] = useState<AnthroKind>('weight');
  const [text, setText] = useState('');
  const [method, setMethod] = useState<AnthroMethod>('measured');
  const [at, setAt] = useState(() => toDateTimeLocalValue(Date.now()));
  const [tried, setTried] = useState(false);
  const now = useNow(5_000);

  const value = parseDecimal(text);
  const check =
    value === null
      ? { error: 'Enter a value' }
      : kind === 'weight'
        ? checkWeight(value, lastWeightKg)
        : checkHeight(value);
  const atMs = fromDateTimeLocalValue(at);
  const timeError =
    atMs === null
      ? 'Enter the time'
      : atMs > now + 5 * MINUTE
        ? 'Can’t be in the future'
        : undefined;
  const timeWarning =
    !timeError && atMs !== null && atMs < arrivalAt - DAY
      ? 'More than 24 h before arrival — check it'
      : undefined;

  const save = async () => {
    setTried(true);
    if (check.error || timeError || value === null || atMs === null) return;
    await addAnthro({ patientId, visitId, at: atMs, kind, value, method }, Date.now());
    showToast(`${kind === 'weight' ? 'Weight' : 'Height'} saved`);
    onClose();
  };

  return (
    <BottomSheet title="Log weight / height" onClose={onClose}>
      <Choice
        label="What"
        options={[
          { value: 'weight', label: 'Weight' },
          { value: 'height', label: 'Height' },
        ]}
        value={kind}
        allowClear={false}
        onChange={(k) => k && setKind(k)}
      />
      <NumberField
        label={kind === 'weight' ? 'Weight' : 'Height'}
        unit={kind === 'weight' ? 'kg' : 'cm'}
        value={text}
        onChange={setText}
        error={
          tried || (value !== null && check.error !== 'Enter a value') ? check.error : undefined
        }
        warning={check.warning}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void save();
        }}
      />
      <Choice
        label="Method"
        options={opts(ANTHRO_METHODS)}
        value={method}
        allowClear={false}
        onChange={(m) => m && setMethod(m)}
      />
      <TextField
        label="Time"
        type="datetime-local"
        value={at}
        onChange={setAt}
        error={timeError}
        warning={timeWarning}
      />
      <Button variant="primary" onClick={() => void save()}>
        Save
      </Button>
    </BottomSheet>
  );
}
