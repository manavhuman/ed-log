import { useMemo, useState } from 'react';
import type { Treatment, Visit } from '../../db/types';
import { useQuickPicks, useRecordData } from '../../db/hooks';
import { SEED_DRUGS, SEED_PROCEDURES } from '../../db/seed';
import { frequentPicks, seedPayload, type PickCandidate } from '../../lib/record/rx';
import { Button } from '../../components/Button';
import fields from '../../components/fields.module.css';
import { RxQuickAdd } from './RxQuickAdd';
import { RxList } from './RxList';
import { RxFormSheet } from './RxFormSheet';
import { logTreatment } from './logRx';
import type { emptyRx } from './rxForm';
import styles from './Rx.module.css';

const stamp = () => Date.now();
const SEEDS: PickCandidate[] = [
  ...SEED_DRUGS.map((text) => ({
    text,
    payload: seedPayload(text),
    uses: 0,
    source: 'seed' as const,
  })),
  ...SEED_PROCEDURES.map((text) => ({
    text,
    payload: seedPayload(text, true),
    uses: 0,
    source: 'seed' as const,
  })),
];

type Sheet =
  { mode: 'add'; prefill?: Parameters<typeof emptyRx>[1] } | { mode: 'edit'; row: Treatment };

export function RxTab({ visit }: { visit: Visit }) {
  const data = useRecordData(visit.id);
  const picks = useQuickPicks(['drug', 'procedure']);
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const candidates = useMemo<PickCandidate[]>(() => {
    const mine: PickCandidate[] = (picks ?? [])
      .filter((p) => p.payload?.name)
      .map((p) => ({
        text: p.text,
        payload: { kind: 'drug', name: p.text, ...p.payload },
        uses: p.uses,
        lastUsedAt: p.lastUsedAt,
        pinned: p.pinned,
        source: 'history',
      }));
    return [...mine, ...SEEDS];
  }, [picks]);
  const frequent = frequentPicks(candidates);

  // My own entries log at once; a seed name has no dose yet, so it opens the form.
  const pick = (c: PickCandidate) => {
    if (c.source === 'history') void logTreatment(visit.id, c.payload, stamp(), stamp());
    else setSheet({ mode: 'add', prefill: c.payload });
  };

  return (
    <div className={styles.tab}>
      <section className={styles.card} aria-labelledby="rx-add-h">
        <h2 id="rx-add-h" className="sr-only">
          Add treatment
        </h2>
        <RxQuickAdd
          candidates={candidates}
          onPick={pick}
          onMore={(name) => setSheet({ mode: 'add', prefill: { kind: 'drug', name } })}
        />
        {frequent.length > 0 && (
          <div className={fields.field}>
            <span className={fields.label}>Frequent</span>
            <div className={fields.chips} role="group" aria-label="Frequent — tap to log now">
              {frequent.map((c) => (
                <button key={c.text} type="button" className={fields.chip} onClick={() => pick(c)}>
                  {c.text}
                </button>
              ))}
            </div>
          </div>
        )}
        <Button onClick={() => setSheet({ mode: 'add' })}>+ Full form</Button>
        <p className="muted">Infusions are managed in Monitor.</p>
      </section>

      <section className={styles.card} aria-labelledby="rx-list-h">
        <h2 id="rx-list-h">Treatment given</h2>
        {data && (
          <RxList
            rows={data.treatments}
            onRepeat={(t) => void logTreatment(visit.id, { ...t, note: t.note }, stamp(), stamp())}
            onEdit={(row) => setSheet({ mode: 'edit', row })}
          />
        )}
      </section>

      {sheet && (
        <RxFormSheet
          visit={visit}
          editing={sheet.mode === 'edit' ? sheet.row : undefined}
          prefill={sheet.mode === 'add' ? sheet.prefill : undefined}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
