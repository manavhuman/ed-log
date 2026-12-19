import { NavLink } from 'react-router';
import type { BoardRow } from '../../lib/board';
import { formatAgeSex } from '../../lib/format';
import { formatDate, formatDuration, isSameLocalDay } from '../../lib/time';
import { Badge, TriageDot } from '../../components/Badges';
import styles from './BoardRowItem.module.css';

export function BoardRowItem({
  row,
  now,
  showName,
}: {
  row: BoardRow;
  now: number;
  showName: boolean;
}) {
  const { visit, patient } = row;
  const closed = visit.status === 'closed';
  const end = closed ? (visit.disposition?.at ?? now) : now;
  const inEd = formatDuration(end - visit.arrivalAt) ?? '–';
  const ageSex = formatAgeSex(visit.age, patient.sex);
  const summary = visit.complaints[0]?.text;

  return (
    <NavLink to={`/v/${visit.id}`} className={styles.row}>
      <span className={styles.line1}>
        <TriageDot triage={visit.triage} />
        {visit.bed && <span className={styles.bed}>{visit.bed}</span>}
        <span className={styles.mr}>{patient.mrNo}</span>
        {ageSex && <span>{ageSex}</span>}
        {showName && patient.name && <span className={styles.name}>{patient.name}</span>}
        <span className={styles.time} title={closed ? 'ED stay' : 'Time in ED'}>
          {closed && !isSameLocalDay(visit.arrivalAt, now) ? formatDate(visit.arrivalAt) : inEd}
        </span>
      </span>
      <span className={styles.line2}>
        <span className={styles.summary}>{summary ?? 'No complaint logged'}</span>
        {patient.isTempId && <Badge tone="amber">Temp ID</Badge>}
        {closed && <Badge>Closed</Badge>}
        {visit.isDemo && <Badge tone="accent">DEMO</Badge>}
      </span>
    </NavLink>
  );
}
