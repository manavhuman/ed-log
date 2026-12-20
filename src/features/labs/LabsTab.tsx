import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Lab, LabPanel, Patient, Visit } from '../../db/types';
import { useLabs, useRecordData } from '../../db/hooks';
import { useSettings } from '../../app/settings';
import { useNow } from '../../app/useNow';
import { LAB_PANELS, panelForInvestigation } from '../../lib/labs/catalog';
import { LabEntrySheet } from './LabEntrySheet';
import { LabTable } from './LabTable';
import styles from './Labs.module.css';

type Open = { panel: LabPanel; lab?: Lab } | null;

/** Labs tab: numeric results per panel with trends (Manav, 20 Dec 2026). */
export function LabsTab({ patient, visit }: { patient: Patient; visit: Visit }) {
  const labs = useLabs(visit.id);
  const record = useRecordData(visit.id);
  const { labRanges } = useSettings();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const fromLink = panelForInvestigation(params.get('panel') ?? '');
  const [open, setOpen] = useState<Open>(fromLink ? { panel: fromLink } : null);

  const close = () => {
    setOpen(null);
    if (params.has('panel')) setParams({}, { replace: true });
  };
  const awaiting = new Set(
    (record?.investigations ?? [])
      .filter((i) => i.status !== 'resulted')
      .flatMap((i) => panelForInvestigation(i.name) ?? []),
  );
  const panels = LAB_PANELS.map((p) => p.panel).filter((p) => labs?.some((l) => l.panel === p));

  return (
    <section className={styles.tab} aria-label="Labs">
      <div className={styles.add} role="group" aria-label="Add a result">
        <span className="muted">Add result:</span>
        {LAB_PANELS.map(({ panel }) => (
          <button
            key={panel}
            type="button"
            className={styles.chip}
            onClick={() => setOpen({ panel })}
            aria-label={awaiting.has(panel) ? `${panel} (awaiting)` : panel}
          >
            {awaiting.has(panel) ? `⏳ ${panel}` : panel}
          </button>
        ))}
      </div>
      {labs && panels.length === 0 && (
        <p className="muted">
          No lab values yet. Choose a panel above. Saving also marks that investigation Resulted.
          Other results (cultures, imaging) stay in Investigations on Summary.
        </p>
      )}
      {panels.map((p) => (
        <LabTable
          key={p}
          panel={p}
          labs={(labs ?? []).filter((l) => l.panel === p)}
          sex={patient.sex}
          overrides={labRanges}
          now={now}
          onEdit={(lab) => setOpen({ panel: p, lab })}
        />
      ))}
      {open && (
        <LabEntrySheet
          patient={patient}
          visit={visit}
          panel={open.panel}
          lab={open.lab}
          onClose={close}
        />
      )}
    </section>
  );
}
