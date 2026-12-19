import { useId, useState, type ReactNode } from 'react';
import styles from './fields.module.css';
import pick from './ChipPicker.module.css';

interface Props {
  label: string;
  /** Seed / learned suggestions, most useful first. */
  suggestions: readonly string[];
  /** Already chosen (left out of suggestions, case-insensitively). */
  chosen: readonly string[];
  onAdd: (text: string) => void;
  placeholder?: string;
  /** How many suggestions to show before typing. */
  initialCount?: number;
  children?: ReactNode;
}

/** Type-ahead chips: tap a suggestion, or type anything and press Enter / Add. */
export function ChipPicker({
  label,
  suggestions,
  chosen,
  onAdd,
  placeholder = 'Type to search or add',
  initialCount = 10,
  children,
}: Props) {
  const id = useId();
  const [text, setText] = useState('');
  const taken = new Set(chosen.map((c) => c.toLowerCase()));
  const q = text.trim().toLowerCase();
  const shown = suggestions
    .filter((s) => !taken.has(s.toLowerCase()) && (q === '' || s.toLowerCase().includes(q)))
    .slice(0, q === '' ? initialCount : 8);

  const add = (value: string) => {
    const v = value.trim();
    if (v === '' || taken.has(v.toLowerCase())) return;
    onAdd(v);
    setText('');
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children}
      <div className={styles.inputRow}>
        <input
          id={id}
          className={styles.input}
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(text);
            }
          }}
        />
        {q !== '' && (
          <button type="button" className={pick.add} onClick={() => add(text)}>
            Add
          </button>
        )}
      </div>
      {shown.length > 0 && (
        <div className={styles.chips} aria-label={`${label} suggestions`}>
          {shown.map((s) => (
            <button key={s} type="button" className={styles.chip} onClick={() => add(s)}>
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
