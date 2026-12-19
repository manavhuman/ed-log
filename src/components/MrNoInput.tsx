import { useRef, useState } from 'react';
import { checkMrNo } from '../lib/mrNo';
import { Field } from './Field';
import styles from './fields.module.css';
import own from './MrNoInput.module.css';

interface Props {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  /** Extra error from outside (e.g. "already exists"). */
  error?: string;
  label?: string;
  onEnter?: () => void;
}

/** MR No. field: numeric keypad by default (6-digit MR Nos.), "ABC" switches to letters. */
export function MrNoInput({ value, onChange, autoFocus, error, label = 'MR No.', onEnter }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [letters, setLetters] = useState(false);
  const check = value.trim() ? checkMrNo(value) : undefined;
  return (
    <Field label={label} error={error ?? check?.error} warning={check?.warning}>
      {(id, describedBy) => (
        <div className={styles.inputRow}>
          <input
            ref={input}
            id={id}
            className={`${styles.input} ${own.mr}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onEnter) {
                e.preventDefault();
                onEnter();
              }
            }}
            inputMode={letters ? 'text' : 'numeric'}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            autoFocus={autoFocus}
            aria-invalid={(error ?? check?.error) ? true : undefined}
            aria-describedby={describedBy}
          />
          <button
            type="button"
            className={own.toggle}
            onClick={() => {
              setLetters((l) => !l);
              // Re-focus so the phone swaps keyboards straight away.
              input.current?.blur();
              setTimeout(() => input.current?.focus(), 0);
            }}
            aria-label={letters ? 'Use number keypad' : 'Use letter keyboard'}
          >
            {letters ? '123' : 'ABC'}
          </button>
        </div>
      )}
    </Field>
  );
}
