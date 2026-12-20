import type { Lab, LabPanel, Sex } from '../../db/types';
import { ANALYTES, panelAnalytes } from '../../lib/labs/catalog';
import {
  AG_RANGE,
  analyteFlag,
  derivedValues,
  effectiveRange,
  flagArrow,
  formatLabValue,
  labFlag,
  type LabFlag,
  type LabRangeOverrides,
} from '../../lib/labs/labs';
import { timeOn } from '../../lib/casesheet/window';
import styles from './Labs.module.css';

interface Props {
  panel: LabPanel;
  /** This panel's entries, oldest first. */
  labs: Lab[];
  sex: Sex | undefined;
  overrides: LabRangeOverrides;
  now: number;
  onEdit: (lab: Lab) => void;
}

const cls = (f: LabFlag | null) =>
  f === 'high' ? styles.high : f === 'low' ? styles.low : undefined;

/** One panel: analytes down, result times across (oldest left); ↑/↓ outside the range. */
export function LabTable({ panel, labs, sex, overrides, now, onEdit }: Props) {
  const keys = panelAnalytes(panel).filter((k) => labs.some((l) => l.values[k] !== undefined));
  const derived = labs.map((l) => derivedValues(l.values));
  const derivedKeys = (['ag', 'pf'] as const).filter((k) =>
    derived.some((d) => d.some((x) => x.key === k)),
  );
  return (
    <section className={styles.card} aria-label={`${panel} results`}>
      <h2>{panel}</h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Test</span>
              </th>
              {labs.map((l) => (
                <th key={l.id} scope="col">
                  <button
                    type="button"
                    className="linkish"
                    onClick={() => onEdit(l)}
                    aria-label={`Edit ${panel} ${timeOn(l.at, now)}`}
                  >
                    {timeOn(l.at, now)}
                    {l.critical ? ' ⚠️' : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const range = effectiveRange(k, sex, overrides);
              return (
                <tr key={k}>
                  <th scope="row">
                    {ANALYTES[k].label}
                    {ANALYTES[k].unit && <span className={styles.unit}> {ANALYTES[k].unit}</span>}
                  </th>
                  {labs.map((l) => {
                    const v = l.values[k];
                    if (v === undefined) return <td key={l.id}>–</td>;
                    const f = analyteFlag(k, v, range);
                    return (
                      <td key={l.id} className={cls(f)}>
                        {formatLabValue(k, v)}
                        {flagArrow(f)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {derivedKeys.map((k) => (
              <tr key={k} className={styles.derived}>
                <th scope="row">{k === 'ag' ? 'AG (calc)' : 'P/F (calc)'}</th>
                {derived.map((d, i) => {
                  const x = d.find((y) => y.key === k);
                  if (!x) return <td key={labs[i]!.id}>–</td>;
                  const f = k === 'ag' ? labFlag(Number(x.text), AG_RANGE) : null;
                  return (
                    <td key={labs[i]!.id} className={cls(f)}>
                      {x.text}
                      {flagArrow(f)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
