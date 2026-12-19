import { HOUR, MINUTE, startOfHour, toDateTimeLocalValue } from '../lib/time';
import { TextField } from './Field';
import styles from './fields.module.css';

interface Props {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  now: number;
  error?: string;
  warning?: string;
}

/** Time with quick chips: Now · :00 this hour · −15 m · −30 m · −1 h, plus a full picker. */
export function TimeChips({ label = 'Time', value, onChange, now, error, warning }: Props) {
  const chips: [string, number][] = [
    ['Now', now],
    [':00 this hour', startOfHour(now)],
    ['−15 m', now - 15 * MINUTE],
    ['−30 m', now - 30 * MINUTE],
    ['−1 h', now - HOUR],
  ];
  return (
    <div className={styles.field}>
      <div className={styles.chips} role="group" aria-label={`${label} shortcuts`}>
        {chips.map(([text, at]) => {
          const v = toDateTimeLocalValue(at);
          return (
            <button
              key={text}
              type="button"
              className={styles.chip}
              aria-pressed={value === v}
              onClick={() => onChange(v)}
            >
              {text}
            </button>
          );
        })}
      </div>
      <TextField
        label={label}
        type="datetime-local"
        value={value}
        onChange={onChange}
        error={error}
        warning={warning}
      />
    </div>
  );
}
