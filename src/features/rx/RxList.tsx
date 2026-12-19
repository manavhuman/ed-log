import type { Treatment } from '../../db/types';
import { groupByHour, treatmentLine } from '../../lib/record/rx';
import { formatHHMM, HOUR } from '../../lib/time';
import { Button } from '../../components/Button';
import styles from './Rx.module.css';

/** Treatments grouped by hour, newest first, each with Repeat and Edit (SPEC §5.3). */
export function RxList({
  rows,
  onRepeat,
  onEdit,
}: {
  rows: readonly Treatment[];
  onRepeat: (t: Treatment) => void;
  onEdit: (t: Treatment) => void;
}) {
  if (rows.length === 0) return <p className="muted">Nothing logged yet.</p>;
  return (
    <div>
      {groupByHour(rows).map((g) => (
        <section
          key={g.bucket}
          aria-label={`${formatHHMM(g.bucket)} to ${formatHHMM(g.bucket + HOUR)}`}
        >
          <h3 className={styles.hourHead}>{formatHHMM(g.bucket)}</h3>
          <ul className={styles.hour}>
            {g.rows.map((t) => {
              const meta = [
                t.kind === 'drug' && t.note ? t.note : undefined,
                t.countsAsIntake ? 'counted in intake' : undefined,
                t.byMe ? 'done by me' : undefined,
              ].filter(Boolean);
              return (
                <li key={t.id} className={styles.item}>
                  <span className={styles.itemText}>
                    <span className={styles.time}>{formatHHMM(t.at)}</span>
                    {treatmentLine(t)}
                    {meta.length > 0 && <span className={styles.meta}>{meta.join(' · ')}</span>}
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() => onRepeat(t)}
                    aria-label={`Repeat ${treatmentLine(t)} now`}
                  >
                    Repeat
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => onEdit(t)}
                    aria-label={`Edit ${treatmentLine(t)}`}
                  >
                    Edit
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
