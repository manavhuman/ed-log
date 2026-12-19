import { useId, useState } from 'react';
import { suggestTreatments, type PickCandidate } from '../../lib/record/rx';
import fields from '../../components/fields.module.css';
import styles from './Rx.module.css';

/**
 * Quick-add with autocomplete (SPEC §5.3 Rx): typing `ond` offers `Inj. Ondansetron 4 mg IV STAT`
 * if I've logged it. ↑/↓ move, Enter picks; Enter with no match opens the full form.
 */
export function RxQuickAdd({
  candidates,
  onPick,
  onMore,
}: {
  candidates: readonly PickCandidate[];
  onPick: (c: PickCandidate) => void;
  onMore: (typed: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const list = text.trim() ? suggestTreatments(text, candidates) : [];
  const open = list.length > 0;
  const current = Math.min(active, list.length - 1);

  const choose = (c: PickCandidate) => {
    setText('');
    setActive(0);
    onPick(c);
  };

  return (
    <div className={`${fields.field} ${styles.combo}`}>
      <label className={fields.label} htmlFor={id}>
        Quick add
      </label>
      <input
        id={id}
        className={fields.input}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${id}-o${current}` : undefined}
        placeholder="Type a drug, fluid or procedure"
        autoComplete="off"
        enterKeyHint="go"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && open) {
            e.preventDefault();
            setActive((current + 1) % list.length);
          } else if (e.key === 'ArrowUp' && open) {
            e.preventDefault();
            setActive((current - 1 + list.length) % list.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const c = list[current];
            if (c) choose(c);
            else if (text.trim()) {
              onMore(text.trim());
              setText('');
            }
          } else if (e.key === 'Escape') setText('');
        }}
      />
      {open && (
        <ul className={styles.listbox} role="listbox" id={`${id}-list`} aria-label="Suggestions">
          {list.map((c, i) => (
            <li
              key={c.text}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === current}
              className={styles.option}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
            >
              <span>{c.text}</span>
              <span className={styles.source}>
                {c.source === 'history' ? 'log now' : 'add details'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {text.trim() !== '' && (
        <button
          type="button"
          className={fields.chip}
          onClick={() => {
            onMore(text.trim());
            setText('');
          }}
        >
          + “{text.trim()}” with details…
        </button>
      )}
    </div>
  );
}
