import { NavLink, useParams } from 'react-router';
import { usePatient, useVisit } from '../../db/hooks';
import { PatientHeader } from './PatientHeader';
import { SummaryTab } from './SummaryTab';
import { MonitorTab } from '../monitor/MonitorTab';
import { RxTab } from '../rx/RxTab';
import { NotesTab } from '../notes/NotesTab';
import { LabsTab } from '../labs/LabsTab';
import { SheetTab } from '../sheet/SheetTab';
import styles from './PatientPage.module.css';

const TABS = [
  { path: '', label: 'Summary' },
  { path: 'monitor', label: 'Monitor' },
  { path: 'labs', label: 'Labs' },
  { path: 'rx', label: 'Rx' },
  { path: 'notes', label: 'Notes' },
  { path: 'sheet', label: 'Sheet' },
] as const;

export function PatientPage() {
  const { visitId, tab = '' } = useParams();
  const visit = useVisit(visitId);
  const patient = usePatient(visit?.patientId);

  if (visit === undefined || (visit && patient === undefined)) return null; // loading
  if (!visit || !patient) {
    return (
      <p className="muted">
        This visit isn’t available (it may be in Trash). <NavLink to="/">Back to board</NavLink>
      </p>
    );
  }

  const current = TABS.find((t) => t.path === tab) ?? TABS[0];
  return (
    <article className={styles.page}>
      <div className={styles.sticky}>
        <PatientHeader patient={patient} visit={visit} />
        <nav className={styles.tabs} aria-label="Patient sections">
          {TABS.map((t) => (
            <NavLink
              key={t.path}
              to={t.path ? `/v/${visit.id}/${t.path}` : `/v/${visit.id}`}
              end
              className={styles.tab}
              replace
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className={styles.content}>
        {current.path === 'monitor' ? (
          <MonitorTab patient={patient} visit={visit} />
        ) : current.path === 'labs' ? (
          <LabsTab patient={patient} visit={visit} />
        ) : current.path === 'sheet' ? (
          <SheetTab visit={visit} />
        ) : current.path === 'rx' ? (
          <RxTab visit={visit} />
        ) : current.path === 'notes' ? (
          <NotesTab visit={visit} />
        ) : (
          <SummaryTab patient={patient} visit={visit} />
        )}
      </div>
    </article>
  );
}
