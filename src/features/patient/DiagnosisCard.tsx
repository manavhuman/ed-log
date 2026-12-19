import type { Diagnosis, Visit } from '../../db/types';
import {
  addDiagnosis,
  moveItem,
  restoreRecord,
  softDeleteRecord,
  updateRecord,
} from '../../db/repo';
import { useQuickPicks } from '../../db/hooks';
import { nextDiagnosisStatus } from '../../lib/record/record';
import { InlineAdd } from '../../components/InlineAdd';
import { showToast } from '../../components/toast';
import cards from './cards.module.css';
import styles from './record.module.css';

const stamp = () => Date.now();

async function remove(d: Diagnosis) {
  await softDeleteRecord('diagnoses', d.id, stamp());
  showToast(`Removed ${d.text}`, {
    label: 'Undo',
    run: () => void restoreRecord('diagnoses', d.id, Date.now()),
  });
}

/** Diagnoses: tap the status to cycle it, ↑/↓ to reorder, add inline (SPEC §5.3). */
export function DiagnosisCard({ visit, rows }: { visit: Visit; rows: readonly Diagnosis[] }) {
  const learned = useQuickPicks(['diagnosis']);
  const suggestions = [...(learned ?? [])]
    .sort((a, b) => b.uses - a.uses)
    .map((p) => p.text)
    .filter((t) => !rows.some((r) => r.text.toLowerCase() === t.toLowerCase()));
  return (
    <section className={cards.card} aria-labelledby="dx-h">
      <h2 id="dx-h">Diagnosis</h2>
      {rows.length > 0 && (
        <ol className={styles.list}>
          {rows.map((d, i) => (
            <li key={d.id} className={styles.row}>
              <span className={`${styles.text} ${d.status === 'ruled out' ? styles.ruledOut : ''}`}>
                {i + 1}. {d.text}
              </span>
              <button
                type="button"
                className={styles.status}
                aria-label={`${d.text}: ${d.status}. Tap to change status`}
                onClick={() =>
                  void updateRecord(
                    'diagnoses',
                    d.id,
                    { status: nextDiagnosisStatus(d.status) },
                    stamp(),
                  )
                }
              >
                {d.status}
              </button>
              <button
                type="button"
                className={styles.icon}
                aria-label={`Move ${d.text} up`}
                disabled={i === 0}
                onClick={() => void moveItem('diagnoses', d.id, -1, stamp())}
              >
                ↑
              </button>
              <button
                type="button"
                className={styles.icon}
                aria-label={`Move ${d.text} down`}
                disabled={i === rows.length - 1}
                onClick={() => void moveItem('diagnoses', d.id, 1, stamp())}
              >
                ↓
              </button>
              <button
                type="button"
                className={styles.icon}
                aria-label={`Remove ${d.text}`}
                onClick={() => void remove(d)}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      )}
      <InlineAdd
        label="Add diagnosis"
        suggestions={suggestions}
        onAdd={(text) => addDiagnosis({ visitId: visit.id, text }, stamp())}
      />
    </section>
  );
}
