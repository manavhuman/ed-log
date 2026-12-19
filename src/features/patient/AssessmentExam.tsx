import type { PiccleSign, TriState, Visit } from '../../db/types';
import { PICCLE_SIGNS } from '../../db/types';
import { NORMAL_EXAM } from '../../lib/record/record';
import { Choice, opts } from '../../components/Choice';
import { TextField } from '../../components/Field';
import fields from '../../components/fields.module.css';
import styles from './record.module.css';

export type Exam = Visit['exam'];
type SystemKey = 'cvs' | 'rs' | 'pa' | 'cns' | 'local';
const SYSTEMS: { key: SystemKey; label: string }[] = [
  { key: 'cvs', label: 'CVS' },
  { key: 'rs', label: 'RS' },
  { key: 'pa', label: 'P/A' },
  { key: 'cns', label: 'CNS' },
  { key: 'local', label: 'Local' },
];
const PICCLE_LABEL: Record<PiccleSign, string> = {
  pallor: 'Pallor',
  icterus: 'Icterus',
  cyanosis: 'Cyanosis',
  clubbing: 'Clubbing',
  lymphadenopathy: 'Lymphadenopathy',
  oedema: 'Oedema',
};
const TRI = [
  { value: 'absent' as const, label: 'Absent' },
  { value: 'present' as const, label: 'Present' },
];

/** GC, PICCLE (tri-state: tap again = not examined) and systems with "Normal" templates. */
export function AssessmentExam({ exam, set }: { exam: Exam; set: (e: Exam) => void }) {
  const piccle = (sign: PiccleSign, v: TriState) =>
    set({ ...exam, piccle: { ...exam.piccle, [sign]: v } });
  return (
    <>
      <Choice
        label="General condition"
        options={opts(['Fair', 'Poor', 'Critical'] as const)}
        value={exam.gc}
        onChange={(gc) => set({ ...exam, gc })}
      />
      <div className={styles.piccle}>
        <div className={fields.inputRow}>
          <span className={fields.label}>PICCLE</span>
          <button
            type="button"
            className={fields.chip}
            onClick={() =>
              set({
                ...exam,
                piccle: Object.fromEntries(
                  PICCLE_SIGNS.map((s) => [s, 'absent']),
                ) as Exam['piccle'],
              })
            }
          >
            All absent
          </button>
        </div>
        {PICCLE_SIGNS.map((sign) => (
          <Choice
            key={sign}
            label={PICCLE_LABEL[sign]}
            options={TRI}
            value={exam.piccle[sign] === 'na' ? undefined : exam.piccle[sign]}
            onChange={(v) => piccle(sign, v ?? 'na')}
          />
        ))}
      </div>
      {SYSTEMS.map(({ key, label }) => (
        <div key={key} className={fields.inputRow}>
          <TextField
            label={label}
            value={exam[key] ?? ''}
            onChange={(v) => set({ ...exam, [key]: v })}
            autoComplete="off"
          />
          {key !== 'local' && (
            <button
              type="button"
              className={fields.chip}
              aria-label={`${label} normal`}
              onClick={() => set({ ...exam, [key]: NORMAL_EXAM[key] })}
            >
              Normal
            </button>
          )}
        </div>
      ))}
    </>
  );
}
