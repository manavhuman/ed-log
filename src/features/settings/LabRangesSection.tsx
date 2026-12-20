import { useState } from 'react';
import type { LabAnalyte } from '../../db/types';
import { setSetting } from '../../db/repo';
import { useSettings } from '../../app/settings';
import { ANALYTES, LAB_PANELS, type LabRange } from '../../lib/labs/catalog';
import { parseDecimal } from '../../lib/validate';
import styles from './SettingsPage.module.css';

const BOUNDS: { key: keyof LabRange; label: string }[] = [
  { key: 'lo', label: 'low' },
  { key: 'hi', label: 'high' },
  { key: 'loF', label: 'low (F)' },
  { key: 'hiF', label: 'high (F)' },
];

/** Lab reference ranges (defaults are common adult ranges; edit to match your lab). */
export function LabRangesSection() {
  const { labRanges } = useSettings();
  const [panel, setPanel] = useState(LAB_PANELS[0]!.panel);
  const keys = LAB_PANELS.find((p) => p.panel === panel)!.analytes;

  const save = (key: LabAnalyte, bound: keyof LabRange, text: string) => {
    const v = parseDecimal(text);
    const cur = { ...labRanges[key] };
    if (v === null || Number.isNaN(v)) delete cur[bound];
    else cur[bound] = v;
    const next = { ...labRanges, [key]: cur };
    if (Object.keys(cur).length === 0) delete next[key];
    void setSetting('labRanges', next);
  };

  return (
    <div className={styles.card}>
      <h2>Lab reference ranges</h2>
      <p className="muted">
        Values outside these are marked ↑ / ↓. Defaults are common adult ranges — change them to
        match your lab. Leave a box empty to use the default.
      </p>
      <label className={styles.inline}>
        Panel{' '}
        <select value={panel} onChange={(e) => setPanel(e.target.value as typeof panel)}>
          {LAB_PANELS.map((p) => (
            <option key={p.panel}>{p.panel}</option>
          ))}
        </select>
      </label>
      {keys.map((k) => {
        const d = ANALYTES[k];
        const hasF = d.range.loF !== undefined || d.range.hiF !== undefined;
        return (
          <fieldset key={k} className={styles.range}>
            <legend>
              {d.label} {d.unit && <span className="muted">{d.unit}</span>}
            </legend>
            {BOUNDS.filter((b) => hasF || !b.key.endsWith('F')).map((b) => (
              <label key={b.key}>
                <span className="muted">
                  {hasF && !b.key.endsWith('F') ? `${b.label} (M)` : b.label}
                </span>
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={d.range[b.key] === undefined ? '–' : String(d.range[b.key])}
                  defaultValue={labRanges[k]?.[b.key] ?? ''}
                  onBlur={(e) => save(k, b.key, e.target.value)}
                  aria-label={`${d.label} ${b.label}`}
                />
              </label>
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}
