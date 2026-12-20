import { useState } from 'react';
import type { Infusion } from '../../db/types';
import { Button } from '../../components/Button';
import { rateAt, sortedRates, startedAt } from '../../lib/calc/infusion';
import { formatHHMM } from '../../lib/time';
import { doseText, infusionTitle } from '../../lib/monitor/infusionText';
import { InfusionStartSheet } from './InfusionStartSheet';
import { InfusionRateSheet } from './InfusionRateSheet';
import { InfusionHistorySheet } from './InfusionHistorySheet';
import styles from './Monitor.module.css';

type Open = { kind: 'start' } | { kind: 'rate' | 'stop' | 'edit'; inf: Infusion } | null;

/** Running and stopped infusions with rate, dose and start time (SPEC §6.3). */
export function InfusionsPanel({
  visitId,
  infusions,
  weightKg,
  now,
}: {
  visitId: string;
  infusions: Infusion[];
  weightKg: number | null;
  now: number;
}) {
  const [open, setOpen] = useState<Open>(null);
  const running = infusions.filter((i) => rateAt(i, now) !== null);
  const stopped = infusions
    .filter((i) => rateAt(i, now) === null)
    .sort((a, b) => (b.stoppedAt ?? 0) - (a.stoppedAt ?? 0));

  return (
    <section className={styles.card} aria-labelledby="inf-h">
      <div className={styles.cardHead}>
        <h2 id="inf-h">Infusions</h2>
        <Button variant="ghost" onClick={() => setOpen({ kind: 'start' })}>
          + Start
        </Button>
      </div>
      {infusions.length === 0 && <p className="muted">None running.</p>}
      <ul className={styles.infList}>
        {[...running, ...stopped].map((inf) => {
          const rate = rateAt(inf, now);
          const lastRate = sortedRates(inf.rateLog).at(-1)?.rateMlH ?? 0;
          const dose = doseText(inf, rate ?? lastRate, weightKg);
          const start = startedAt(inf);
          return (
            <li key={inf.id} className={rate === null ? styles.stopped : undefined}>
              <div>
                <strong>{infusionTitle(inf)}</strong>
                <div className={styles.infMeta}>
                  {rate !== null ? `${rate} mL/h` : `was ${lastRate} mL/h`}
                  {dose ? ` · ${dose}` : ''}
                  {start !== null ? ` · since ${formatHHMM(start)}` : ''}
                  {inf.stoppedAt !== undefined ? ` · stopped ${formatHHMM(inf.stoppedAt)}` : ''}
                  {rate === null && inf.stoppedAt === undefined ? ' · not started yet' : ''}
                </div>
              </div>
              <div className={styles.infActions}>
                {rate !== null && (
                  <>
                    <Button variant="secondary" onClick={() => setOpen({ kind: 'rate', inf })}>
                      Rate
                    </Button>
                    <Button variant="secondary" onClick={() => setOpen({ kind: 'stop', inf })}>
                      Stop
                    </Button>
                  </>
                )}
                <Button variant="ghost" onClick={() => setOpen({ kind: 'edit', inf })}>
                  Edit
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {open?.kind === 'start' && (
        <InfusionStartSheet visitId={visitId} weightKg={weightKg} onClose={() => setOpen(null)} />
      )}
      {(open?.kind === 'rate' || open?.kind === 'stop') && (
        <InfusionRateSheet
          inf={open.inf}
          mode={open.kind}
          weightKg={weightKg}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === 'edit' && (
        <InfusionHistorySheet inf={open.inf} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}
