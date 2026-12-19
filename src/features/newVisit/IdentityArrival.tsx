import type { Dispatch } from 'react';
import { ARRIVAL_MODES, AIIMS_TRIAGE, ESI_TRIAGE, type Triage } from '../../db/types';
import { Choice, opts } from '../../components/Choice';
import { NumberField, TextField } from '../../components/Field';
import { useSettings } from '../../app/settings';
import { triageLabel } from '../../lib/format';
import type { FormMessages, VisitFormState } from './formState';
import styles from './VisitForm.module.css';

export type FormUpdate = Dispatch<Partial<VisitFormState>>;

interface SectionProps {
  s: VisitFormState;
  set: FormUpdate;
  errors: FormMessages;
}

export function IdentitySection({ s, set, errors }: SectionProps) {
  return (
    <fieldset className={styles.section}>
      <legend className="visually-hidden">Patient</legend>
      <TextField
        label="Name"
        value={s.name}
        onChange={(name) => set({ name })}
        autoComplete="off"
      />
      <div className={styles.row}>
        <NumberField
          label="Age"
          integer
          value={s.ageValue}
          onChange={(ageValue) => set({ ageValue })}
          error={errors.ageValue}
        />
        <Choice
          label="Unit"
          options={[
            { value: 'y', label: 'y' },
            { value: 'm', label: 'm' },
            { value: 'd', label: 'd' },
          ]}
          value={s.ageUnit}
          allowClear={false}
          onChange={(ageUnit) => ageUnit && set({ ageUnit })}
        />
        <Choice
          label="Sex"
          options={opts(['M', 'F', 'O'] as const)}
          value={s.sex}
          onChange={(sex) => set({ sex })}
        />
      </div>
      {s.sex === 'F' && (
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={s.pregnant}
            onChange={(e) => set({ pregnant: e.target.checked })}
          />
          Pregnant
        </label>
      )}
    </fieldset>
  );
}

export function ArrivalSection({ s, set, errors }: SectionProps) {
  const { triageScale } = useSettings();
  const triageOptions = (triageScale === 'ESI' ? ESI_TRIAGE : AIIMS_TRIAGE).map((t: Triage) => ({
    value: t,
    label: triageLabel(t),
  }));
  return (
    <fieldset className={styles.section}>
      <legend className="visually-hidden">Arrival</legend>
      <div className={styles.row}>
        <TextField
          label="Bed"
          value={s.bed}
          onChange={(bed) => set({ bed })}
          autoCapitalize="characters"
          autoComplete="off"
        />
        <TextField
          label="Arrival time"
          type="datetime-local"
          value={s.arrivalAt}
          onChange={(arrivalAt) => set({ arrivalAt })}
          error={errors.arrivalAt}
        />
      </div>
      <Choice
        label="Triage"
        look="chips"
        options={triageOptions}
        value={s.triage}
        onChange={(triage) => set({ triage })}
      />
      <Choice
        label="Mode of arrival"
        look="chips"
        options={opts(ARRIVAL_MODES)}
        value={s.arrivalMode}
        onChange={(arrivalMode) => set({ arrivalMode })}
      />
      {s.arrivalMode === 'Referred' && (
        <TextField
          label="Referred from"
          value={s.referredFrom}
          onChange={(referredFrom) => set({ referredFrom })}
        />
      )}
      <div className={styles.row}>
        <label className={styles.check}>
          <input type="checkbox" checked={s.mlc} onChange={(e) => set({ mlc: e.target.checked })} />
          MLC
        </label>
        {s.mlc && (
          <TextField label="MLC No." value={s.mlcNo} onChange={(mlcNo) => set({ mlcNo })} />
        )}
      </div>
    </fieldset>
  );
}
