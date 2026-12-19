import { useState } from 'react';
import type { Investigation, InvestigationStatus, Visit } from '../../db/types';
import { addInvestigation, setInvestigationStatus } from '../../db/repo';
import { useQuickPicks } from '../../db/hooks';
import { SEED_INVESTIGATIONS } from '../../db/seed';
import { nextInvestigationStatus, sortInvestigations } from '../../lib/record/record';
import { formatHHMM } from '../../lib/time';
import { ChipPicker } from '../../components/ChipPicker';
import { InvestigationSheet } from './InvestigationSheet';
import cards from './cards.module.css';
import styles from './record.module.css';

const stamp = () => Date.now();
const LABEL: Record<InvestigationStatus, string> = {
  ordered: 'Ordered',
  awaiting: 'Awaiting',
  resulted: 'Resulted',
};

/** Investigations: quick-add chips; tap the status to advance; Resulted asks for the result. */
export function InvestigationsCard({
  visit,
  rows,
}: {
  visit: Visit;
  rows: readonly Investigation[];
}) {
  const learned = useQuickPicks(['investigation']);
  const [open, setOpen] = useState<{ inv: Investigation; to?: InvestigationStatus } | null>(null);
  const mine = [...(learned ?? [])].sort((a, b) => b.uses - a.uses).map((p) => p.text);
  const suggestions = [...new Set([...mine, ...SEED_INVESTIGATIONS])];
  const list = sortInvestigations(rows);

  const advance = (inv: Investigation) => {
    const next = nextInvestigationStatus(inv.status);
    if (next === 'awaiting')
      void setInvestigationStatus(inv.id, { status: 'awaiting', at: stamp() }, stamp());
    else setOpen({ inv, to: next ?? undefined });
  };

  return (
    <section className={cards.card} aria-labelledby="inv-h">
      <h2 id="inv-h">Investigations</h2>
      {list.length > 0 && (
        <ul className={styles.list}>
          {list.map((inv) => (
            <li key={inv.id} className={styles.row}>
              <button
                type="button"
                className={styles.tick}
                onClick={() => setOpen({ inv })}
                aria-description="Edit"
              >
                <span className={styles.text}>
                  {inv.status === 'resulted' ? '✅ ' : '⏳ '}
                  {inv.name}
                  {inv.status === 'resulted' && (
                    <>
                      {' '}
                      <span className={styles.when}>{formatHHMM(inv.statusAt)}</span>: {inv.result}
                      {inv.critical && <span className={styles.critical}> ⚠️ critical</span>}
                    </>
                  )}
                </span>
              </button>
              {inv.status !== 'resulted' && (
                <button
                  type="button"
                  className={styles.status}
                  aria-label={`${inv.name}: ${LABEL[inv.status]} since ${formatHHMM(inv.statusAt)}. Tap to advance`}
                  onClick={() => advance(inv)}
                >
                  {LABEL[inv.status]} {formatHHMM(inv.statusAt)} →
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ChipPicker
        label="Order"
        suggestions={suggestions}
        chosen={rows.filter((r) => r.status !== 'resulted').map((r) => r.name)}
        initialCount={8}
        onAdd={(name) => void addInvestigation({ visitId: visit.id, name }, stamp())}
      />
      {open && (
        <InvestigationSheet
          visit={visit}
          inv={open.inv}
          initialStatus={open.to}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
