import { useState } from 'react';
import type { Visit } from '../../db/types';
import { updateVisit } from '../../db/repo';
import { Button } from '../../components/Button';
import { TextAreaField } from '../../components/Field';
import { showToast } from '../../components/toast';
import { AssessmentExam, type Exam } from './AssessmentExam';
import cards from './cards.module.css';
import rx from '../rx/Rx.module.css';

const stamp = () => Date.now();
const HISTORY = [
  { key: 'hopi', label: 'HOPI' },
  { key: 'pastHistory', label: 'Past history' },
  { key: 'drugHistory', label: 'Drug history' },
  { key: 'personalHistory', label: 'Personal history' },
] as const;
type HistoryKey = (typeof HISTORY)[number]['key'];

const blank = (s: string | undefined) => (s?.trim() ? s.trim() : undefined);

function AssessmentForm({ visit, onDone }: { visit: Visit; onDone: () => void }) {
  const [hx, setHx] = useState<Record<HistoryKey, string>>(() => ({
    hopi: visit.hopi ?? '',
    pastHistory: visit.pastHistory ?? '',
    drugHistory: visit.drugHistory ?? '',
    personalHistory: visit.personalHistory ?? '',
  }));
  const [exam, setExam] = useState<Exam>(visit.exam);

  const save = async () => {
    await updateVisit(
      visit.id,
      {
        hopi: blank(hx.hopi),
        pastHistory: blank(hx.pastHistory),
        drugHistory: blank(hx.drugHistory),
        personalHistory: blank(hx.personalHistory),
        exam: {
          piccle: exam.piccle,
          gc: exam.gc,
          cvs: blank(exam.cvs),
          rs: blank(exam.rs),
          pa: blank(exam.pa),
          cns: blank(exam.cns),
          local: blank(exam.local),
        },
      },
      stamp(),
    );
    showToast('Assessment saved');
    onDone();
  };

  return (
    <form
      className={rx.form}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {HISTORY.map(({ key, label }) => (
        <TextAreaField
          key={key}
          label={label}
          rows={2}
          value={hx[key]}
          onChange={(v) => setHx((p) => ({ ...p, [key]: v }))}
        />
      ))}
      <AssessmentExam exam={exam} set={setExam} />
      <div className={rx.actions}>
        <Button type="submit" variant="primary">
          Save assessment
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Initial assessment, collapsed by default (SPEC §5.3). */
export function AssessmentCard({ visit }: { visit: Visit }) {
  const [open, setOpen] = useState(false);
  const filled = [visit.hopi, visit.pastHistory, visit.exam.gc, visit.exam.cvs, visit.exam.rs].some(
    Boolean,
  );
  return (
    <section className={cards.card} aria-labelledby="assess-h">
      <div className={cards.cardHead}>
        <h2 id="assess-h">Initial assessment</h2>
        <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Close' : filled ? 'Edit' : 'Add'}
        </Button>
      </div>
      {open ? (
        <AssessmentForm visit={visit} onDone={() => setOpen(false)} />
      ) : (
        filled && (
          <p className="muted">
            {[visit.hopi, visit.exam.gc && `GC ${visit.exam.gc.toLowerCase()}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )
      )}
    </section>
  );
}
