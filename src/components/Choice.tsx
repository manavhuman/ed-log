import styles from './fields.module.css';

export interface Option<T extends string> {
  value: T;
  label: string;
}

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly Option<T>[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  /** Tapping the selected option clears it. */
  allowClear?: boolean;
  look?: 'segmented' | 'chips';
}

/** Single choice as pressed buttons (segmented control or chips). */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  allowClear = true,
  look = 'segmented',
}: ChoiceProps<T>) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <div
        className={look === 'chips' ? styles.chips : styles.segmented}
        role="group"
        aria-label={label}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={look === 'chips' ? styles.chip : styles.segment}
            aria-pressed={value === o.value}
            onClick={() => onChange(value === o.value && allowClear ? undefined : o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export const opts = <T extends string>(values: readonly T[]): Option<T>[] =>
  values.map((v) => ({ value: v, label: v }));
