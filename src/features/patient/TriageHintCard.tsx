import { useState } from 'react';
import type { Visit, Vitals } from '../../db/types';
import { updateVisit } from '../../db/repo';
import { useSettings } from '../../app/settings';
import { triageHint } from '../../lib/record/triageHint';
import { Button } from '../../components/Button';
import { showToast } from '../../components/toast';
import styles from './record.module.css';

const stamp = () => Date.now();

/** AIIMS red-criteria hint from the first vitals set. Changes triage only when I tap. */
export function TriageHintCard({ visit, firstSet }: { visit: Visit; firstSet?: Vitals }) {
  const { triageScale } = useSettings();
  const [dismissed, setDismissed] = useState(false);
  const hint = visit.status === 'active' ? triageHint(firstSet, visit.triage, triageScale) : null;
  if (!hint || dismissed) return null;
  const before = visit.triage;
  return (
    <div className={styles.hintCard} role="note">
      <p>⚠️ {hint}</p>
      <Button
        variant="danger"
        onClick={() =>
          void updateVisit(visit.id, { triage: 'RED' }, stamp()).then(() =>
            showToast('Triage set to RED', {
              label: 'Undo',
              run: () => void updateVisit(visit.id, { triage: before }, Date.now()),
            }),
          )
        }
      >
        Set triage RED
      </Button>
      <Button variant="ghost" onClick={() => setDismissed(true)}>
        Dismiss
      </Button>
    </div>
  );
}
