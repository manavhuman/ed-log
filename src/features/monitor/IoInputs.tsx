import { useId } from 'react';
import { NumberField, TextField } from '../../components/Field';
import { Button } from '../../components/Button';
import { trimNumber } from '../../lib/format';
import {
  INTAKE_KINDS,
  INTAKE_LABELS,
  OUTPUT_KINDS,
  type HourlyFormState,
  type IoRow,
} from './hourlyForm';
import styles from './HourlySheet.module.css';

interface Props {
  s: HourlyFormState;
  set: (patch: Partial<HourlyFormState>) => void;
  errors: Record<string, string>;
  warnings: Record<string, string>;
  show: (key: string) => boolean;
  /** Running infusions with the volume they gave in the hour before the entry time. */
  running: { id: string; label: string; ml: number }[];
  prevUrine?: number;
}

let nextKey = 1;

function Rows({
  dir,
  rows,
  onChange,
  errors,
  warnings,
  show,
}: {
  dir: 'in' | 'out';
  rows: IoRow[];
  onChange: (rows: IoRow[]) => void;
} & Pick<Props, 'errors' | 'warnings' | 'show'>) {
  const listId = useId();
  const kinds: readonly string[] = dir === 'in' ? INTAKE_KINDS : OUTPUT_KINDS;
  const update = (key: number, patch: Partial<IoRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <>
      {dir === 'in' && (
        <datalist id={listId}>
          {INTAKE_LABELS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      )}
      {rows.map((r) => {
        const k = `${dir}-${r.key}`;
        return (
          <div key={r.key} className={styles.ioRow}>
            <label className={styles.kind}>
              <span className="sr-only">{dir === 'in' ? 'Intake kind' : 'Output kind'}</span>
              <select value={r.kind} onChange={(e) => update(r.key, { kind: e.target.value })}>
                {kinds.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <TextField
              label={dir === 'in' ? 'Fluid' : 'Label'}
              value={r.label}
              onChange={(label) => update(r.key, { label })}
              list={dir === 'in' ? listId : undefined}
              autoComplete="off"
            />
            <NumberField
              integer
              label="mL"
              value={r.ml}
              onChange={(ml) => update(r.key, { ml })}
              error={show(k) ? errors[k] : undefined}
              warning={warnings[k]}
            />
            <button
              type="button"
              className={styles.remove}
              aria-label="Remove row"
              onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
            >
              ✕
            </button>
          </div>
        );
      })}
    </>
  );
}

export function IoInputs({ s, set, errors, warnings, show, running, prevUrine }: Props) {
  return (
    <>
      <section className={styles.block} aria-label="Intake">
        <h3 className={styles.blockTitle}>Intake</h3>
        {running.map((r) => (
          <p key={r.id} className={styles.running}>
            {r.label} (infusion) · {trimNumber(r.ml)} mL in the last hour · counted automatically
          </p>
        ))}
        <Rows
          dir="in"
          rows={s.intake}
          onChange={(intake) => set({ intake })}
          errors={errors}
          warnings={warnings}
          show={show}
        />
        <Button
          variant="ghost"
          onClick={() =>
            set({ intake: [...s.intake, { key: nextKey++, kind: 'IV', label: '', ml: '' }] })
          }
        >
          + Intake
        </Button>
      </section>
      <section className={styles.block} aria-label="Output">
        <h3 className={styles.blockTitle}>Output</h3>
        <NumberField
          integer
          label="Urine"
          unit="mL"
          value={s.urine}
          onChange={(urine) => set({ urine })}
          placeholder={prevUrine !== undefined ? String(prevUrine) : undefined}
          hint="0 = measured, none passed · blank = not measured"
          error={show('urine') ? errors.urine : undefined}
          warning={warnings.urine}
        />
        <Rows
          dir="out"
          rows={s.outputs}
          onChange={(outputs) => set({ outputs })}
          errors={errors}
          warnings={warnings}
          show={show}
        />
        <Button
          variant="ghost"
          onClick={() =>
            set({
              outputs: [...s.outputs, { key: nextKey++, kind: 'RT aspirate', label: '', ml: '' }],
            })
          }
        >
          + Other output
        </Button>
      </section>
    </>
  );
}
