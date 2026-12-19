import { useState } from 'react';
import { NEWS2_PARAM_LABEL, type News2Result } from '../../lib/calc/news2';
import styles from './Monitor.module.css';

export function bandClass(r: News2Result): string | undefined {
  if (r.kind !== 'score') return undefined;
  switch (r.band) {
    case 'high':
      return styles.high;
    case 'medium':
    case 'low–medium':
      return styles.medium;
    case 'low':
      return undefined;
  }
}

/**
 * NEWS2 for one set. A score shows its band colour (+ "(from GCS)"); "–" and "n/a" are buttons
 * that reveal what's missing or why (SPEC §7.1). `compact` = the laptop table cell.
 */
export function News2Text({ result, compact = false }: { result: News2Result; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const prefix = compact ? '' : 'NEWS2 ';
  if (result.kind === 'score') {
    return (
      <span className={bandClass(result)} title={`NEWS2 ${result.total} (${result.band})`}>
        {prefix}
        {result.total}
        {result.band === 'low–medium' ? '\u00a0!' : ''}
        {result.fromGcs ? ' (from GCS)' : ''}
      </span>
    );
  }
  const detail =
    result.kind === 'na'
      ? result.reason
      : `missing ${result.missing.map((m) => NEWS2_PARAM_LABEL[m]).join(', ')}`;
  return (
    <>
      <button
        type="button"
        className={styles.linkish}
        aria-expanded={open}
        aria-label={`NEWS2 ${result.kind === 'na' ? 'not applicable' : 'incomplete'}: show why`}
        onClick={() => setOpen((o) => !o)}
      >
        {prefix}
        {result.kind === 'na' ? 'n/a' : '–'}
      </button>
      {open && <span className={styles.why}> ({detail})</span>}
    </>
  );
}
