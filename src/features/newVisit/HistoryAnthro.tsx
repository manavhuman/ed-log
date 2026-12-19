import { ANTHRO_METHODS } from '../../db/types';
import { SEED_COMORBIDITIES, SEED_COMPLAINTS } from '../../db/seed';
import { ChipPicker } from '../../components/ChipPicker';
import { Choice, opts } from '../../components/Choice';
import { NumberField, TextField } from '../../components/Field';
import type { FormMessages, VisitFormState } from './formState';
import type { FormUpdate } from './IdentityArrival';
import styles from './VisitForm.module.css';

interface SectionProps {
  s: VisitFormState;
  set: FormUpdate;
  errors: FormMessages;
  warnings?: FormMessages;
}

export function ComplaintsSection({ s, set }: SectionProps) {
  const update = (i: number, duration: string) =>
    set({ complaints: s.complaints.map((c, j) => (j === i ? { ...c, duration } : c)) });
  return (
    <ChipPicker
      label="C/O"
      suggestions={SEED_COMPLAINTS}
      chosen={s.complaints.map((c) => c.text)}
      onAdd={(text) => set({ complaints: [...s.complaints, { text }] })}
      placeholder="Fever, chest pain…"
    >
      {s.complaints.length > 0 && (
        <ul className={styles.chosen}>
          {s.complaints.map((c, i) => (
            <li key={c.text}>
              <span className={styles.chosenText}>{c.text}</span>
              <span className="muted">×</span>
              <input
                className={styles.duration}
                aria-label={`Duration of ${c.text}`}
                placeholder="3 d"
                value={c.duration ?? ''}
                onChange={(e) => update(i, e.target.value)}
                autoComplete="off"
              />
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${c.text}`}
                onClick={() => set({ complaints: s.complaints.filter((_, j) => j !== i) })}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </ChipPicker>
  );
}

export function ComorbiditySection({ s, set }: SectionProps) {
  return (
    <ChipPicker
      label="K/C/O"
      suggestions={SEED_COMORBIDITIES}
      chosen={s.comorbidities}
      onAdd={(text) => set({ comorbidities: [...s.comorbidities, text] })}
      placeholder="DM, HTN…"
      initialCount={13}
    >
      {s.comorbidities.length > 0 && (
        <ul className={styles.chosen}>
          {s.comorbidities.map((c) => (
            <li key={c}>
              <span className={styles.chosenText}>{c}</span>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${c}`}
                onClick={() => set({ comorbidities: s.comorbidities.filter((x) => x !== c) })}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </ChipPicker>
  );
}

export function AllergySection({ s, set, errors }: SectionProps) {
  return (
    <div className={styles.section}>
      <Choice
        label="Allergies"
        options={[
          { value: 'unknown', label: 'Unknown' },
          { value: 'nkda', label: 'NKDA' },
          { value: 'known', label: 'Known' },
        ]}
        value={s.allergyStatus}
        allowClear={false}
        onChange={(allergyStatus) => allergyStatus && set({ allergyStatus })}
      />
      {s.allergyStatus === 'known' && (
        <TextField
          label="Allergic to"
          value={s.allergyText}
          onChange={(allergyText) => set({ allergyText })}
          error={errors.allergyText}
        />
      )}
    </div>
  );
}

export function AnthroSection({ s, set, errors, warnings }: SectionProps) {
  const methods = opts(ANTHRO_METHODS);
  return (
    <div className={styles.section}>
      <div className={styles.row}>
        <NumberField
          label="Weight"
          unit="kg"
          value={s.weight}
          onChange={(weight) => set({ weight })}
          error={errors.weight}
          warning={warnings?.weight}
        />
        <Choice
          label="Weight by"
          options={methods}
          value={s.weightMethod}
          allowClear={false}
          onChange={(m) => m && set({ weightMethod: m })}
        />
      </div>
      <div className={styles.row}>
        <NumberField
          label="Height"
          unit="cm"
          value={s.height}
          onChange={(height) => set({ height })}
          error={errors.height}
        />
        <Choice
          label="Height by"
          options={methods}
          value={s.heightMethod}
          allowClear={false}
          onChange={(m) => m && set({ heightMethod: m })}
        />
      </div>
    </div>
  );
}
