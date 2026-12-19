import type { VitalsFields } from '../../db/types';
import { formatGcs } from '../../lib/calc/vitals';
import styles from './HourlySheet.module.css';

type Gcs = NonNullable<VitalsFields['gcs']>;

const ROWS = [
  { key: 'e', label: 'E', values: [1, 2, 3, 4] },
  { key: 'v', label: 'V', values: [1, 2, 3, 4, 5, 'T'] },
  { key: 'm', label: 'M', values: [1, 2, 3, 4, 5, 6] },
] as const;

/** GCS as three one-tap rows (E 1–4, V 1–5/T, M 1–6); tap again to clear. */
export function GcsInput({ value, onChange }: { value: Gcs; onChange: (g: Gcs) => void }) {
  const total = formatGcs(value);
  return (
    <fieldset className={styles.gcs}>
      <legend className={styles.legend}>GCS{total ? ` ${total}` : ''}</legend>
      {ROWS.map((row) => (
        <div key={row.key} className={styles.gcsRow} role="group" aria-label={`GCS ${row.label}`}>
          <span className={styles.gcsKey}>{row.label}</span>
          {row.values.map((n) => {
            const on = value[row.key] === n;
            return (
              <button
                key={n}
                type="button"
                className={styles.gcsBtn}
                aria-pressed={on}
                aria-label={`${row.label}${n}`}
                onClick={() => onChange({ ...value, [row.key]: on ? undefined : n })}
              >
                {n}
              </button>
            );
          })}
        </div>
      ))}
    </fieldset>
  );
}
