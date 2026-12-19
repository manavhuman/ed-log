import type { ReactNode } from 'react';
import type { Triage } from '../db/types';
import { triageLabel } from '../lib/format';
import styles from './Badges.module.css';

const TRIAGE_CLASS: Record<Triage, string> = {
  RED: 'red',
  ESI1: 'red',
  ESI2: 'red',
  YELLOW: 'amber',
  ESI3: 'amber',
  GREEN: 'green',
  ESI4: 'green',
  ESI5: 'green',
};

/** Small coloured dot with a letter/number, so colour is never the only signal. */
export function TriageDot({ triage }: { triage?: Triage }) {
  if (!triage)
    return <span className={`${styles.dot} ${styles.none}`} role="img" aria-label="No triage" />;
  const short = triage.startsWith('ESI') ? triage.slice(3) : triage[0];
  return (
    <span
      className={`${styles.dot} ${styles[TRIAGE_CLASS[triage]]}`}
      title={triageLabel(triage)}
      role="img"
      aria-label={`Triage ${triageLabel(triage)}`}
    >
      {short}
    </span>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'red' | 'amber' | 'green' | 'accent';
  children: ReactNode;
}) {
  return <span className={`${styles.badge} ${styles[`b_${tone}`]}`}>{children}</span>;
}
