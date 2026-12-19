import { useId, useState } from 'react';
import { showToast } from './toast';
import fields from './fields.module.css';

/** A one-line "add" box: type, then Enter or Add. Optional suggestions via a datalist. */
export function InlineAdd({
  label,
  placeholder,
  suggestions = [],
  onAdd,
}: {
  label: string;
  placeholder?: string;
  suggestions?: readonly string[];
  onAdd: (text: string) => Promise<unknown> | void;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await onAdd(t);
      setText('');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={fields.inputRow}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        className={fields.input}
        value={text}
        placeholder={placeholder ?? label}
        autoComplete="off"
        enterKeyHint="done"
        list={suggestions.length > 0 ? `${id}-dl` : undefined}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void add();
          }
        }}
      />
      {suggestions.length > 0 && (
        <datalist id={`${id}-dl`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      <button
        type="button"
        className={fields.chip}
        onClick={() => void add()}
        disabled={!text.trim() || busy}
      >
        Add
      </button>
    </div>
  );
}
