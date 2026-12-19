import { useMemo, useState } from 'react';
import type { Visit } from '../../db/types';
import type { MonitorData } from '../../db/hooks';
import { addHourlyEntry, removeHourlyEntry } from '../../db/repo';
import { useSettings } from '../../app/settings';
import { useNow } from '../../app/useNow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { TimeChips } from '../../components/TimeChips';
import { showToast } from '../../components/toast';
import { news2 } from '../../lib/calc/news2';
import { infusionVolumeMl, rateAt } from '../../lib/calc/infusion';
import { news2Label } from '../../lib/monitor/format';
import { formatHHMM, fromDateTimeLocalValue, HOUR, startOfHour } from '../../lib/time';
import { checkHourly, emptyHourly, type HourlyFormState } from './hourlyForm';
import { VitalsInputs } from './VitalsInputs';
import { IoInputs } from './IoInputs';
import { news2Context } from './news2Context';
import styles from './HourlySheet.module.css';

interface Props {
  visit: Visit;
  data: MonitorData;
  onClose: () => void;
}

/** The hourly entry sheet — vitals + intake + output in one go (SPEC §6.1). */
export function HourlySheet({ visit, data, onClose }: Props) {
  const { tempUnit, glucoseUnit } = useSettings();
  const now = useNow(5_000);
  const [s, setS] = useState<HourlyFormState>(() => emptyHourly(Date.now()));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const set = (patch: Partial<HourlyFormState>) => setS((x) => ({ ...x, ...patch }));

  const at = fromDateTimeLocalValue(s.at) ?? now;
  const running = useMemo(
    () =>
      data.infusions
        .filter((inf) => rateAt(inf, at) !== null || infusionVolumeMl(inf, at - HOUR, at, now) > 0)
        .map((inf) => ({
          id: inf.id,
          label: inf.label,
          ml: infusionVolumeMl(inf, at - HOUR, at, now),
        })),
    [data.infusions, at, now],
  );
  const rxFluidNames = data.treatments
    .filter((t) => t.countsAsIntake && startOfHour(t.at) === startOfHour(at))
    .map((t) => t.name.trim().toLowerCase());
  const check = checkHourly(s, {
    now,
    arrivalAt: visit.arrivalAt,
    tempUnit,
    glucoseUnit,
    runningLabels: data.infusions
      .filter((inf) => rateAt(inf, at) !== null)
      .map((inf) => inf.label.trim().toLowerCase()),
    rxFluidNames,
  });
  const prev = data.vitals.at(-1);
  const prevUrine = [...data.fluids].reverse().find((f) => f.kind === 'Urine')?.volumeMl;

  const save = async () => {
    setTried(true);
    const entry = check.entry;
    if (!entry || busy) return;
    setBusy(true);
    let ids;
    try {
      ids = await addHourlyEntry({ ...entry, visitId: visit.id }, Date.now());
    } catch {
      setFailure('Could not save. Try again.');
      setBusy(false);
      return;
    }
    const score = entry.vitals ? ` · ${news2Label(news2(entry.vitals, news2Context(visit)))}` : '';
    showToast(`Saved ${formatHHMM(entry.at)}${score}`, {
      label: 'Undo',
      run: () => void removeHourlyEntry(ids, Date.now()),
    });
    onClose();
  };

  return (
    <BottomSheet title="Hourly entry" onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <TimeChips
          value={s.at}
          onChange={(v) => set({ at: v })}
          now={now}
          error={check.errors.at}
          warning={check.warnings.at}
        />
        <VitalsInputs
          s={s}
          set={set}
          errors={check.errors}
          warnings={check.warnings}
          prev={prev}
          tempUnit={tempUnit}
          glucoseUnit={glucoseUnit}
          show={() => true}
        />
        <IoInputs
          s={s}
          set={set}
          errors={check.errors}
          warnings={check.warnings}
          show={() => true}
          running={running}
          prevUrine={prevUrine}
        />
        {tried && check.errors.form && (
          <p className={styles.formError} role="alert">
            {check.errors.form}
          </p>
        )}
        <div className={styles.actions}>
          {failure && (
            <p className={styles.formError} role="alert">
              {failure}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={busy}>
            Save
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
