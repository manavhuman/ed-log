import type { SeriesPoint } from '../lib/monitor/grid';
import styles from './Sparkline.module.css';

interface Props {
  label: string;
  points: readonly SeriesPoint[];
  from: number;
  to: number;
  format: (v: number) => string;
  unit?: string;
}

const W = 120;
const H = 32;

/** Tiny inline-SVG trend with the latest value. */
export function Sparkline({ label, points, from, to, format, unit }: Props) {
  const last = points.at(-1);
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (at: number) => ((at - from) / (to - from || 1)) * (W - 4) + 2;
  const y = (v: number) => H - 3 - ((v - lo) / span) * (H - 6);
  const path = points.map((p) => `${x(p.at).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const summary = points.length
    ? `${label}: ${points.map((p) => format(p.value)).join(' → ')}${unit ? ` ${unit}` : ''}`
    : `${label}: none logged`;
  return (
    <figure className={styles.spark}>
      <figcaption className={styles.caption}>
        <span>{label}</span>
        <strong>
          {last ? format(last.value) : '–'}
          {last && unit ? <span className={styles.unit}> {unit}</span> : null}
        </strong>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} preserveAspectRatio="none">
        {points.length > 1 && <polyline points={path} className={styles.line} />}
        {last && <circle cx={x(last.at)} cy={y(last.value)} r={2.5} className={styles.dot} />}
      </svg>
    </figure>
  );
}
