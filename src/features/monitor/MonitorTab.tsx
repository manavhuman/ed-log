import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Patient, Visit } from '../../db/types';
import { Button } from '../../components/Button';
import { useMonitorView } from './useMonitorView';
import { FluidStrip } from './FluidStrip';
import { HourlySheet } from './HourlySheet';
import { InfusionsPanel } from './InfusionsPanel';
import { MonitorGrid } from './MonitorGrid';
import { MonitorSettings } from './MonitorSettings';
import { HourEntriesSheet } from './HourEntriesSheet';
import { Sparklines } from './Sparklines';
import { TriageHintCard } from '../patient/TriageHintCard';
import { news2Context } from './news2Context';
import styles from './Monitor.module.css';

/** Monitor tab (SPEC §6.3). `?entry=1` opens the hourly sheet (after "Save & add vitals"). */
export function MonitorTab({ patient, visit }: { patient: Patient; visit: Visit }) {
  const [params, setParams] = useSearchParams();
  const [entryOpen, setEntryOpen] = useState(() => params.get('entry') === '1');
  const [hour, setHour] = useState<number | null>(null);
  const view = useMonitorView(patient, visit);
  if (!view) return null;

  const close = () => {
    setEntryOpen(false);
    if (params.has('entry')) setParams({}, { replace: true });
  };

  return (
    <div className={styles.tab}>
      <TriageHintCard visit={visit} firstSet={view.data.vitals[0]} />
      <Button variant="primary" onClick={() => setEntryOpen(true)}>
        + Hourly entry
      </Button>
      <FluidStrip visit={visit} data={view.io} weightKg={view.weightKg} />
      <InfusionsPanel
        visitId={visit.id}
        infusions={view.data.infusions}
        weightKg={view.weightKg}
        now={view.capAt}
      />
      <Sparklines
        vitals={view.data.vitals}
        rows={view.rows}
        weightKg={view.weightKg}
        now={view.capAt}
      />
      <section className={styles.card} aria-labelledby="grid-h">
        <h2 id="grid-h">By hour</h2>
        <MonitorGrid rows={view.rows} ctx={news2Context(visit)} onOpenHour={setHour} />
      </section>
      <MonitorSettings visit={visit} />
      {hour !== null && (
        <HourEntriesSheet
          bucket={hour}
          vitals={view.data.vitals}
          fluids={view.data.fluids}
          onClose={() => setHour(null)}
        />
      )}
      {entryOpen && <HourlySheet visit={visit} data={view.data} onClose={close} />}
    </div>
  );
}
