import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useBoardData, useBoardMonitor } from '../../db/hooks';
import { setSetting } from '../../db/repo';
import { buildBoard, type BoardFilter } from '../../lib/board';
import { useNow } from '../../app/useNow';
import { useSettings } from '../../app/settings';
import { BoardRowItem } from './BoardRowItem';
import { HandoverSheet } from './HandoverSheet';
import { rowBadges } from './rowBadges';
import { boardSummary } from '../../lib/record/record';
import styles from './BoardPanel.module.css';

const FILTERS: { value: BoardFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'today', label: 'Today' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
];

export function BoardPanel() {
  const data = useBoardData();
  const settings = useSettings();
  const now = useNow();
  const [filter, setFilter] = useState<BoardFilter>('active');
  const [query, setQuery] = useState('');
  const [handover, setHandover] = useState(false);

  const rows = useMemo(
    () =>
      data
        ? buildBoard(data.visits, data.patients, {
            filter,
            query,
            sort: settings.boardSort,
            now,
            diagnoses: data.diagnoses,
          })
        : [],
    [data, filter, query, settings.boardSort, now],
  );
  const active = data?.visits.filter((v) => v.status === 'active') ?? [];
  const monitor = useBoardMonitor(
    active.map((v) => v.id),
    active.map((v) => v.patientId),
  );

  return (
    <div className={styles.panel}>
      <div className={styles.tools}>
        <input
          type="search"
          className={styles.search}
          placeholder="Search MR No., name, bed, diagnosis"
          aria-label="Search patients"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Link to="/new" className={styles.newButton}>
          New patient
        </Link>
      </div>
      <div className={styles.filters} role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={styles.filter}
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
        <button
          type="button"
          className={styles.handover}
          onClick={() => setHandover(true)}
          disabled={active.length === 0}
        >
          Handover
        </button>
        <button
          type="button"
          className={styles.sort}
          onClick={() =>
            void setSetting('boardSort', settings.boardSort === 'triage' ? 'bed' : 'triage')
          }
          aria-label={`Sorted by ${settings.boardSort}. Change sort`}
        >
          Sort: {settings.boardSort === 'triage' ? 'Triage' : 'Bed'}
        </button>
      </div>

      {data && rows.length === 0 && (
        <p className={styles.empty}>
          {query.trim()
            ? 'No match.'
            : filter === 'active'
              ? 'No patients in ED. Tap + to add one.'
              : 'Nothing here.'}
        </p>
      )}

      <ul className={styles.list}>
        {rows.map((r) => (
          <li key={r.visit.id}>
            <BoardRowItem
              row={r}
              now={now}
              showName={settings.boardShowNames}
              badges={rowBadges(r.visit, r.patient.id, monitor, now)}
              summary={boardSummary(r.visit, data?.diagnoses.get(r.visit.id) ?? [])}
            />
          </li>
        ))}
      </ul>

      {handover && <HandoverSheet onClose={() => setHandover(false)} />}

      <Link to="/new" className={styles.fab} aria-label="New patient">
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
        </svg>
      </Link>
    </div>
  );
}
