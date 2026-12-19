import type { Visit } from '../../db/types';
import { updateVisit } from '../../db/repo';
import { Choice } from '../../components/Choice';
import styles from './Monitor.module.css';

const EVERY = [15, 30, 60, 120, 240] as const;

/** Per-patient monitoring interval and NEWS2 scale (SPEC §4, §7.1). */
export function MonitorSettings({ visit }: { visit: Visit }) {
  return (
    <div className={styles.settings}>
      <Choice
        label="Vitals every (min)"
        options={EVERY.map((n) => ({ value: String(n), label: String(n) }))}
        value={String(visit.monitorEveryMin)}
        allowClear={false}
        onChange={(v) =>
          v && void updateVisit(visit.id, { monitorEveryMin: Number(v) }, Date.now())
        }
      />
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={visit.news2Scale === 2}
          onChange={(e) =>
            void updateVisit(visit.id, { news2Scale: e.target.checked ? 2 : 1 }, Date.now())
          }
        />
        <span>
          SpO2 target 88–92%{' '}
          <span className="muted">(NEWS2 scale 2, e.g. hypercapnic failure)</span>
        </span>
      </label>
    </div>
  );
}
