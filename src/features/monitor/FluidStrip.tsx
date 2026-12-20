import type { Visit } from '../../db/types';
import { useSettings } from '../../app/settings';
import {
  fluidDayOutputWindow,
  fluidDayWindow,
  formatNet,
  ioTotals,
  rollingWindow,
  sinceArrivalWindow,
  sixHourUrineFlag,
  uoMlKgH,
  urineFlagText,
  windowHours,
  type IoData,
  type IoTotals,
} from '../../lib/calc/fluids';
import { formatFixed } from '../../lib/calc/units';
import styles from './Monitor.module.css';

const ml = (n: number | null) => (n === null ? '–' : formatFixed(n, 0));
const net = (n: number | null) => (n === null ? '–' : formatNet(n));

/** "0.83 mL/kg/h" · "no UO logged" · "add weight to see mL/kg/h" */
export function uoText(urineMl: number | null, weightKg: number | null, hours: number): string {
  if (urineMl === null) return 'no UO logged';
  const r = uoMlKgH(urineMl, weightKg, hours);
  if (r === null) return `${formatFixed(urineMl, 0)} mL (add weight to see mL/kg/h)`;
  return `${formatFixed(urineMl, 0)} mL (${formatFixed(r, 2)} mL/kg/h)`;
}

/** Fluid balance: last hour · current fluid day · since arrival (SPEC §6.3, §7.2). */
export function FluidStrip({
  visit,
  data,
  weightKg,
}: {
  visit: Visit;
  data: IoData;
  weightKg: number | null;
}) {
  const { fluidDayStart } = useSettings();
  const now = data.capAt;
  const day = fluidDayWindow(now, fluidDayStart);
  const since = sinceArrivalWindow(visit.arrivalAt, now);
  const last1 = rollingWindow(now, 1, visit.arrivalAt);
  const cols: [string, IoTotals][] = [
    ['Last 1 h', ioTotals(data, last1)],
    [`Since ${fluidDayStart}`, ioTotals(data, day, fluidDayOutputWindow(day))],
    ['Since arrival', ioTotals(data, since)],
  ];
  const flag = sixHourUrineFlag(data, visit.arrivalAt, weightKg);
  const sinceHours = windowHours(since, now);
  return (
    <section className={styles.card} aria-labelledby="io-h">
      <h2 id="io-h">Fluid balance (mL)</h2>
      <table className={styles.io}>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Total</span>
            </th>
            {cols.map(([label]) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">In</th>
            {cols.map(([k, t]) => (
              <td key={k}>{ml(t.inMl)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Out</th>
            {cols.map(([k, t]) => (
              <td key={k}>{ml(t.outMl)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Net</th>
            {cols.map(([k, t]) => (
              <td key={k}>
                <strong>{net(t.netMl)}</strong>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className={styles.uo}>
        UO last 1 h: {uoText(cols[0]![1].urineMl, weightKg, windowHours(last1, now))}
        <br />
        UO since arrival: {uoText(cols[2]![1].urineMl, weightKg, sinceHours)} over{' '}
        {formatFixed(sinceHours, 1)} h
      </p>
      {flag && (
        <p className={styles.flag} role="status">
          ⚠️ {urineFlagText(flag)}
        </p>
      )}
    </section>
  );
}
