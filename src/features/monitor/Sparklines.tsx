import type { Vitals } from '../../db/types';
import { useSettings } from '../../app/settings';
import { Sparkline } from '../../components/Sparkline';
import { formatFixed } from '../../lib/calc/units';
import { map } from '../../lib/calc/vitals';
import { tempIn } from '../../lib/monitor/format';
import { uoSeries, vitalsSeries, type GridRow } from '../../lib/monitor/grid';
import { HOUR } from '../../lib/time';
import styles from './Monitor.module.css';

/** HR, MAP, SpO2, RR, Temp and UO over the last 12 h (SPEC §6.3). */
export function Sparklines({
  vitals,
  rows,
  weightKg,
  now,
}: {
  vitals: Vitals[];
  rows: GridRow<Vitals>[];
  weightKg: number | null;
  now: number;
}) {
  const { tempUnit } = useSettings();
  const from = now - 12 * HOUR;
  const s = (pick: (v: Vitals) => number | null | undefined) =>
    vitalsSeries(vitals, pick, from, now);
  const int = (v: number) => formatFixed(v, 0);
  const one = (v: number) => formatFixed(v, 1);
  const lines = [
    { label: 'HR', points: s((v) => v.hr), format: int },
    { label: 'MAP', points: s((v) => map(v.sbp, v.dbp)), format: int },
    { label: 'SpO2', points: s((v) => v.spo2), format: int, unit: '%' },
    { label: 'RR', points: s((v) => v.rr), format: int },
    {
      label: 'Temp',
      points: s((v) => (v.tempC === undefined ? null : tempIn(v.tempC, tempUnit))),
      format: one,
      unit: `°${tempUnit}`,
    },
    {
      label: 'UO',
      points: uoSeries(rows, weightKg, from, now),
      format: weightKg ? (v: number) => formatFixed(v, 2) : int,
      unit: weightKg ? 'mL/kg/h' : 'mL',
    },
  ].filter((l) => l.points.length > 0);
  if (lines.length === 0) return null;
  return (
    <section className={styles.card} aria-labelledby="trend-h">
      <h2 id="trend-h">Last 12 h</h2>
      <div className={styles.sparks}>
        {lines.map((l) => (
          <Sparkline key={l.label} {...l} from={from} to={now} />
        ))}
      </div>
    </section>
  );
}
