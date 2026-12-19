import type { Fluid, Vitals } from '../../db/types';
import { restoreRecord, softDeleteRecord } from '../../db/repo';
import { useSettings } from '../../app/settings';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { showToast } from '../../components/toast';
import { vitalsLine } from '../../lib/monitor/format';
import { formatHHMM, HOUR } from '../../lib/time';
import styles from './Monitor.module.css';

async function remove(table: 'vitals' | 'fluids', id: string, what: string) {
  await softDeleteRecord(table, id, Date.now());
  showToast(`${what} deleted`, {
    label: 'Undo',
    run: () => void restoreRecord(table, id, Date.now()),
  });
}

/** The entries logged in one clock hour, each deletable (to Trash, with Undo). */
export function HourEntriesSheet({
  bucket,
  vitals,
  fluids,
  onClose,
}: {
  bucket: number;
  vitals: Vitals[];
  fluids: Fluid[];
  onClose: () => void;
}) {
  const units = useSettings();
  const inHour = <T extends { at: number }>(rows: T[]) =>
    rows.filter((r) => r.at >= bucket && r.at < bucket + HOUR);
  const sets = inHour(vitals);
  const io = inHour(fluids);
  return (
    <BottomSheet
      title={`Entries ${formatHHMM(bucket)}–${formatHHMM(bucket + HOUR)}`}
      onClose={onClose}
    >
      <p className="muted">To correct an entry, delete it and add it again.</p>
      <ul className={styles.entryList}>
        {sets.map((v) => (
          <li key={v.id}>
            <span>
              <strong>{formatHHMM(v.at)}</strong> · {vitalsLine(v, units) || 'vitals'}
            </span>
            <Button variant="ghost" onClick={() => void remove('vitals', v.id, 'Vitals')}>
              Delete
            </Button>
          </li>
        ))}
        {io.map((f) => (
          <li key={f.id}>
            <span>
              <strong>{formatHHMM(f.at)}</strong> · {f.dir === 'in' ? 'In' : 'Out'} {f.kind}
              {f.label ? ` ${f.label}` : ''} {f.volumeMl} mL
            </span>
            <Button
              variant="ghost"
              onClick={() => void remove('fluids', f.id, f.dir === 'in' ? 'Intake' : 'Output')}
            >
              Delete
            </Button>
          </li>
        ))}
        {sets.length + io.length === 0 && <li className="muted">Nothing left in this hour.</li>}
      </ul>
    </BottomSheet>
  );
}
