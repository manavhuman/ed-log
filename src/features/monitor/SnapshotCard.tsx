import { Link } from 'react-router';
import type { Patient, Visit } from '../../db/types';
import { useSettings } from '../../app/settings';
import { displayNews2 } from '../../lib/calc/news2';
import {
  formatNet,
  ioTotals,
  rollingWindow,
  sinceArrivalWindow,
  windowHours,
} from '../../lib/calc/fluids';
import { formatFixed } from '../../lib/calc/units';
import { vitalsLine } from '../../lib/monitor/format';
import { dueLabel, lastObservationAt, vitalsDue } from '../../lib/monitor/due';
import { formatHHMM } from '../../lib/time';
import { useMonitorView } from './useMonitorView';
import { uoText } from './FluidStrip';
import { News2Text } from './News2Text';
import { news2Context } from './news2Context';
import styles from './Monitor.module.css';

/** Summary snapshot: latest vitals + NEWS2, I/O since arrival, UO last hour (SPEC §5.3). */
export function SnapshotCard({ patient, visit }: { patient: Patient; visit: Visit }) {
  const units = useSettings();
  const view = useMonitorView(patient, visit);
  if (!view) return null;
  const { data, io, weightKg, capAt } = view;
  const latest = data.vitals.at(-1);
  const shown = displayNews2(data.vitals, news2Context(visit));
  const since = ioTotals(io, sinceArrivalWindow(visit.arrivalAt, capAt));
  const w1 = rollingWindow(capAt, 1, visit.arrivalAt);
  const last1 = ioTotals(io, w1);
  const dueState =
    visit.status === 'active' && latest
      ? vitalsDue(lastObservationAt(data.vitals), visit.monitorEveryMin, capAt)
      : null;
  const due = dueState ? dueLabel(dueState) : null;
  const dueClass =
    dueState?.kind === 'soon' ? 'muted' : dueState?.kind === 'due' ? styles.flag : styles.alert;

  return (
    <section className={styles.card} aria-labelledby="snap-h">
      <div className={styles.cardHead}>
        <h2 id="snap-h">Now</h2>
        <Link to={`/v/${visit.id}/monitor?entry=1`}>+ Hourly entry</Link>
      </div>
      {latest ? (
        <p className={styles.uo}>
          <strong>{formatHHMM(latest.at)}</strong> · {vitalsLine(latest, units)}
          {shown && (
            <>
              {' · '}
              <News2Text result={shown.result} />
              {!shown.isLatest && ` @${formatHHMM(shown.at)}`}
            </>
          )}
        </p>
      ) : (
        <p className="muted">No vitals yet.</p>
      )}
      {due && <p className={dueClass}>Vitals {due}</p>}
      <p className={styles.uo}>
        I/O since arrival: In {since.inMl === null ? '–' : formatFixed(since.inMl, 0)} · Out{' '}
        {since.outMl === null ? '–' : formatFixed(since.outMl, 0)} · Net{' '}
        {since.netMl === null ? '–' : formatNet(since.netMl)} mL
        <br />
        UO last 1 h: {uoText(last1.urineMl, weightKg, windowHours(w1, capAt))}
      </p>
    </section>
  );
}
