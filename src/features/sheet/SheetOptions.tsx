import { Checkbox } from '../../components/Field';
import type { CaseSheetOptions, SheetRange } from '../../lib/casesheet/types';
import { formatDate } from '../../lib/time';
import styles from './Sheet.module.css';

type Props = {
  value: CaseSheetOptions;
  onChange: (patch: Partial<CaseSheetOptions>) => void;
  /** Local days the visit spans; day choices appear only when there are 2 or more. */
  days: number[];
};

const sameRange = (a: SheetRange, b: SheetRange) =>
  a.kind === b.kind && (a.kind !== 'day' || (b.kind === 'day' && a.day === b.day));

/** Range, format and content options (SPEC §8.1). */
export function SheetOptions({ value, onChange, days }: Props) {
  const ranges: { range: SheetRange; label: string }[] = [
    { range: { kind: 'visit' }, label: 'Whole visit' },
    ...(days.length > 1
      ? days.map((d) => ({
          range: { kind: 'day' as const, day: d },
          label: formatDate(d).replace(/ \d{4}$/, ''),
        }))
      : []),
    { range: { kind: 'last24' }, label: 'Last 24 h' },
  ];
  const full = value.format === 'full';
  return (
    <div className={styles.options}>
      <div className={styles.segmented} role="group" aria-label="Format">
        {(['full', 'brief'] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={value.format === f}
            onClick={() => onChange({ format: f })}
          >
            {f === 'full' ? 'Full' : 'Brief'}
          </button>
        ))}
      </div>
      {full && (
        <div className={styles.chips} role="group" aria-label="Range">
          {ranges.map((r) => (
            <button
              key={r.label}
              type="button"
              aria-pressed={sameRange(value.range, r.range)}
              onClick={() => onChange({ range: r.range })}
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
      <details className={styles.more}>
        <summary>Options</summary>
        <div className={styles.checks}>
          <Checkbox
            label="Include name"
            checked={value.includeName}
            onChange={(v) => onChange({ includeName: v })}
          />
          <Checkbox
            label="Mask MR No."
            checked={value.maskMrNo}
            onChange={(v) => onChange({ maskMrNo: v })}
          />
          <Checkbox
            label="Status emoji"
            checked={value.statusEmoji}
            onChange={(v) => onChange({ statusEmoji: v })}
          />
          {full && (
            <>
              <Checkbox
                label="Monitoring as table"
                checked={value.monitoringStyle === 'table'}
                onChange={(v) => onChange({ monitoringStyle: v ? 'table' : 'trend' })}
              />
              <Checkbox
                label="Initial assessment"
                checked={value.includeAssessment}
                onChange={(v) => onChange({ includeAssessment: v })}
              />
              <Checkbox
                label="Notes and events"
                checked={value.includeNotes}
                onChange={(v) => onChange({ includeNotes: v })}
              />
            </>
          )}
        </div>
      </details>
    </div>
  );
}
