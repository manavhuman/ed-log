import type { PlanItem, Visit } from '../../db/types';
import { addPlanItem, setPlanStatus } from '../../db/repo';
import { sortPlan } from '../../lib/record/record';
import { formatHHMM } from '../../lib/time';
import { InlineAdd } from '../../components/InlineAdd';
import { showToast } from '../../components/toast';
import { useLongPress } from '../../components/useLongPress';
import cards from './cards.module.css';
import styles from './record.module.css';

const stamp = () => Date.now();

async function cancel(p: PlanItem) {
  const before = p.status;
  await setPlanStatus(p.id, 'cancelled', stamp());
  showToast(`Cancelled: ${p.text}`, {
    label: 'Undo',
    run: () => void setPlanStatus(p.id, before, Date.now(), p.doneAt ?? Date.now()),
  });
}

function PlanRow({ item }: { item: PlanItem }) {
  const toggle = () =>
    void setPlanStatus(item.id, item.status === 'pending' ? 'done' : 'pending', stamp());
  const press = useLongPress(toggle, () => item.status !== 'cancelled' && void cancel(item));
  const cls =
    item.status === 'done' ? styles.done : item.status === 'cancelled' ? styles.cancelled : '';
  return (
    <li className={styles.row}>
      <button
        type="button"
        className={`${styles.tick} ${cls}`}
        aria-pressed={item.status === 'done'}
        aria-label={`${item.text}${item.status === 'cancelled' ? ' (cancelled)' : ''}`}
        onKeyDown={(e) => {
          if ((e.key === 'Delete' || e.key === 'Backspace') && item.status !== 'cancelled') {
            e.preventDefault();
            void cancel(item);
          }
        }}
        {...press}
      >
        <span className={styles.box} aria-hidden="true">
          {item.status === 'done' ? '✓' : ''}
        </span>
        <span className={styles.text}>{item.text}</span>
        {item.status === 'done' && item.doneAt !== undefined && (
          <span className={styles.when}>{formatHHMM(item.doneAt)}</span>
        )}
      </button>
    </li>
  );
}

/** Plan checklist: tap to tick (time-stamped), long-press or Delete to cancel (SPEC §5.3). */
export function PlanCard({ visit, rows }: { visit: Visit; rows: readonly PlanItem[] }) {
  const list = sortPlan(rows);
  return (
    <section className={cards.card} aria-labelledby="plan-h">
      <h2 id="plan-h">Plan</h2>
      {list.length > 0 && (
        <>
          <ul className={styles.list}>
            {list.map((p) => (
              <PlanRow key={p.id} item={p} />
            ))}
          </ul>
          <p className={styles.hint}>Tap to tick · long-press (or Delete key) to cancel</p>
        </>
      )}
      <InlineAdd
        label="Add plan item"
        onAdd={(text) => addPlanItem({ visitId: visit.id, text }, stamp())}
      />
    </section>
  );
}
