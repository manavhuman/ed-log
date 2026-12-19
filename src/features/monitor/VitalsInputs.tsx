import type { Vitals } from '../../db/types';
import { NumberField } from '../../components/Field';
import { Choice, opts } from '../../components/Choice';
import { formatCbg, formatTemp, type GlucoseUnit, type TempUnit } from '../../lib/monitor/format';
import { FIO2_DEVICES, FLOW_DEVICES, O2_DEVICES, type HourlyFormState } from './hourlyForm';
import { GcsInput } from './GcsInput';
import styles from './HourlySheet.module.css';

interface Props {
  s: HourlyFormState;
  set: (patch: Partial<HourlyFormState>) => void;
  errors: Record<string, string>;
  warnings: Record<string, string>;
  /** Previous set: shown as grey placeholders, never copied forward. */
  prev?: Vitals;
  tempUnit: TempUnit;
  glucoseUnit: GlucoseUnit;
  show: (key: string) => boolean;
}

const ph = (n: number | string | undefined) => (n === undefined ? undefined : String(n));

export function VitalsInputs({
  s,
  set,
  errors,
  warnings,
  prev,
  tempUnit,
  glucoseUnit,
  show,
}: Props) {
  const err = (k: string) => (show(k) ? errors[k] : undefined);
  const field = (k: 'hr' | 'rr' | 'spo2' | 'pain', label: string, unit?: string) => (
    <NumberField
      integer
      autoFocus={k === 'hr'}
      label={label}
      unit={unit}
      value={s[k]}
      onChange={(x) => set({ [k]: x })}
      placeholder={ph(prev?.[k])}
      error={err(k)}
      warning={warnings[k]}
    />
  );
  return (
    <div className={styles.vitals}>
      {field('hr', 'HR', '/min')}
      <div className={styles.bp}>
        <NumberField
          integer
          label="SBP"
          value={s.sbp}
          onChange={(sbp) => set({ sbp })}
          placeholder={ph(prev?.sbp)}
          error={err('sbp')}
          warning={warnings.sbp}
        />
        <span aria-hidden className={styles.slash}>
          /
        </span>
        <NumberField
          integer
          label="DBP"
          value={s.dbp}
          onChange={(dbp) => set({ dbp })}
          placeholder={ph(prev?.dbp)}
          error={err('dbp')}
        />
      </div>
      {field('rr', 'RR', '/min')}
      {field('spo2', 'SpO2', '%')}
      <div className={styles.wide}>
        <Choice
          label="O2"
          look="chips"
          options={opts(O2_DEVICES)}
          value={s.o2Device}
          onChange={(o2Device) => set({ o2Device })}
        />
      </div>
      {s.o2Device && FLOW_DEVICES.includes(s.o2Device) && (
        <NumberField
          label="Flow"
          unit="L/min"
          value={s.flow}
          onChange={(flow) => set({ flow })}
          placeholder={ph(prev?.o2?.flowLpm)}
          error={err('flow')}
        />
      )}
      {s.o2Device && FIO2_DEVICES.includes(s.o2Device) && (
        <NumberField
          label="FiO2"
          value={s.fio2}
          onChange={(fio2) => set({ fio2 })}
          placeholder={ph(prev?.o2?.fio2) ?? '0.4'}
          error={err('fio2')}
        />
      )}
      <NumberField
        label="Temp"
        unit={`°${tempUnit}`}
        value={s.temp}
        onChange={(temp) => set({ temp })}
        placeholder={
          prev?.tempC !== undefined ? formatTemp(prev.tempC, tempUnit, false) : undefined
        }
        error={err('temp')}
        warning={warnings.temp}
      />
      <div className={styles.cbg}>
        <NumberField
          integer={glucoseUnit === 'mg/dL'}
          label="CBG"
          unit={glucoseUnit}
          value={s.cbgFlag ?? s.cbg}
          disabled={s.cbgFlag !== undefined}
          onChange={(cbg) => set({ cbg })}
          placeholder={formatCbg(prev?.cbg, glucoseUnit) ?? undefined}
          error={err('cbg')}
        />
        <Choice
          label="CBG HI/LO"
          look="chips"
          options={opts(['HI', 'LO'] as const)}
          value={s.cbgFlag}
          onChange={(cbgFlag) => set({ cbgFlag, cbg: '' })}
        />
      </div>
      <div className={styles.wide}>
        <Choice
          label="ACVPU"
          options={opts(['A', 'C', 'V', 'P', 'U'] as const)}
          value={s.acvpu}
          onChange={(acvpu) => set({ acvpu })}
        />
      </div>
      <div className={styles.wide}>
        <GcsInput value={s.gcs} onChange={(gcs) => set({ gcs })} />
      </div>
      {field('pain', 'Pain', '/10')}
    </div>
  );
}
