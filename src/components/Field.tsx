import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import styles from './fields.module.css';

interface FieldMessages {
  error?: string;
  warning?: string;
  hint?: string;
}

/** Label + control + error/warning line. `children` receives the control's id. */
export function Field({
  label,
  error,
  warning,
  hint,
  children,
}: FieldMessages & { label: string; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId();
  const msgId = `${id}-msg`;
  const message = error ?? warning ?? hint;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children(id, message ? msgId : undefined)}
      {message && (
        <span
          id={msgId}
          className={error ? styles.error : warning ? styles.warning : styles.label}
          role={error ? 'alert' : undefined}
        >
          {message}
        </span>
      )}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> &
  FieldMessages & {
    label: string;
    value: string;
    onChange: (value: string) => void;
    unit?: string;
  };

export function TextField({
  label,
  error,
  warning,
  hint,
  value,
  onChange,
  unit,
  ...rest
}: InputProps) {
  return (
    <Field label={label} error={error} warning={warning} hint={hint}>
      {(id, describedBy) => (
        <div className={styles.inputRow}>
          <input
            id={id}
            className={styles.input}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            {...rest}
          />
          {unit && <span className={styles.unit}>{unit}</span>}
        </div>
      )}
    </Field>
  );
}

/** Number input as text, so `,` works as decimal separator and blank stays blank. */
export function NumberField({ integer, ...props }: InputProps & { integer?: boolean }) {
  return (
    <TextField
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      enterKeyHint="next"
      {...props}
    />
  );
}

export function TextAreaField({
  label,
  error,
  warning,
  hint,
  value,
  onChange,
  rows = 3,
  ...rest
}: FieldMessages & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <Field label={label} error={error} warning={warning} hint={hint}>
      {(id, describedBy) => (
        <textarea
          id={id}
          className={styles.input}
          value={value}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
