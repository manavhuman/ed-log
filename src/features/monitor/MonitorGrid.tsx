import type { Vitals } from '../../db/types';
import { useSettings } from '../../app/settings';
import { useMediaQuery } from '../../app/useMediaQuery';
import type { News2Context } from '../../lib/calc/news2';
import { formatNet } from '../../lib/calc/fluids';
import { formatFixed } from '../../lib/calc/units';
import type { GridRow } from '../../lib/monitor/grid';
import { formatHHMM } from '../../lib/time';
import { vitalsCells, type Cell } from './gridCells';
import { News2Text } from './News2Text';
import styles from './Monitor.module.css';

interface Props {
  rows: GridRow<Vitals>[];
  ctx: News2Context;
  /** Opens the hour's entries (to delete one). */
  onOpenHour: (bucket: number) => void;
}

const ml = (n: number | null) => (n === null ? '' : formatFixed(n, 0));

function CellText({ c }: { c: Cell }) {
  return (
    <span className={c.tone ? styles[c.tone] : undefined} title={c.tone ? 'NEWS2 flag' : undefined}>
      {c.label ? `${c.label} ` : ''}
      {c.text}
      {c.tone === 't3' ? '\u00a0!' : ''}
    </span>
  );
}

/** Hour-bucket grid, newest first: phone list or laptop table (SPEC §6.3). */
export function MonitorGrid({ rows, ctx, onOpenHour }: Props) {
  const units = useSettings();
  const wide = useMediaQuery('(min-width: 1024px)');
  if (rows.length === 0) return <p className="muted">No entries yet.</p>;
  if (!wide) {
    return (
      <ol className={styles.list} aria-label="Monitoring by hour">
        {rows.map((r) => {
          const sets = r.sets.length ? r.sets : [null];
          return sets.map((v, i) => {
            const vc = v ? vitalsCells(v, ctx, units, true) : null;
            const io =
              i === 0
                ? [
                    r.inMl !== null ? `In ${ml(r.inMl)}` : null,
                    r.outMl !== null ? `Out ${ml(r.outMl)}` : null,
                  ].filter(Boolean)
                : [];
            return (
              <li key={v?.id ?? r.bucket} className={i > 0 ? styles.subRow : undefined}>
                <button
                  type="button"
                  className={styles.timeBtn}
                  aria-label={`Entries at ${formatHHMM(v?.at ?? r.bucket)}`}
                  onClick={() => onOpenHour(r.bucket)}
                >
                  {formatHHMM(v?.at ?? r.bucket)}
                </button>
                {vc?.cells.map((c) => (
                  <span key={c.key}>
                    {' · '}
                    <CellText c={c} />
                  </span>
                ))}
                {io.map((t) => (
                  <span key={t}> · {t}</span>
                ))}
                {r.uo !== null && i === 0 && (
                  <span className={r.uo < 0.5 ? styles.amber : undefined}>
                    {' · '}UO {formatFixed(r.uo, 2)}
                  </span>
                )}
                {vc && (
                  <>
                    {' · '}
                    <News2Text result={vc.score} />
                  </>
                )}
              </li>
            );
          });
        })}
      </ol>
    );
  }
  return (
    <div className={styles.tableWrap}>
      <table className={styles.grid} aria-label="Monitoring by hour">
        <thead>
          <tr>
            {[
              'Time',
              'HR',
              'BP (MAP)',
              'RR',
              'SpO2 / O2',
              'T',
              'ACVPU/GCS',
              'CBG',
              'In',
              'Out',
            ].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
            <th scope="col" title="Approximate: infusions are counted forward over the hour">
              Net ≈
            </th>
            <th scope="col">UO mL/kg/h</th>
            <th scope="col">NEWS2</th>
          </tr>
        </thead>
        <tbody>
          {rows.flatMap((r) => {
            const sets = r.sets.length ? r.sets : [null];
            return sets.map((v, i) => {
              const vc = v ? vitalsCells(v, ctx, units) : null;
              const cell = (k: Cell['key']) => {
                const c = vc?.cells.find((x) => x.key === k);
                return <td>{c ? <CellText c={{ ...c, label: '' }} /> : null}</td>;
              };
              const first = i === 0;
              return (
                <tr key={v?.id ?? r.bucket} className={first ? undefined : styles.subRow}>
                  <th scope="row">
                    <button
                      type="button"
                      className={styles.timeBtn}
                      aria-label={`Entries at ${formatHHMM(v?.at ?? r.bucket)}`}
                      onClick={() => onOpenHour(r.bucket)}
                    >
                      {formatHHMM(v?.at ?? r.bucket)}
                    </button>
                  </th>
                  {cell('hr')}
                  {cell('bp')}
                  {cell('rr')}
                  {cell('spo2')}
                  {cell('temp')}
                  {cell('cons')}
                  {cell('cbg')}
                  <td>{first ? ml(r.inMl) : ''}</td>
                  <td>{first ? ml(r.outMl) : ''}</td>
                  <td>{first && r.netMl !== null ? formatNet(r.netMl) : ''}</td>
                  <td className={first && r.uo !== null && r.uo < 0.5 ? styles.amber : undefined}>
                    {first && r.uo !== null ? formatFixed(r.uo, 2) : ''}
                  </td>
                  <td>{vc ? <News2Text result={vc.score} compact /> : null}</td>
                </tr>
              );
            });
          })}
        </tbody>
      </table>
    </div>
  );
}
