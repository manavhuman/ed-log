import { useState } from 'react';
import type { Note, Visit } from '../../db/types';
import { useRecordData } from '../../db/hooks';
import { formatHHMM } from '../../lib/time';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { NoteForm } from './NoteForm';
import { noteText } from '../../lib/record/notes';
import styles from '../rx/Rx.module.css';

/** Notes, reviews, events and adverse events — chronological (SPEC §5.3 Notes). */
export function NotesTab({ visit }: { visit: Visit }) {
  const data = useRecordData(visit.id);
  const [editing, setEditing] = useState<Note | null>(null);
  return (
    <div className={styles.tab}>
      <section className={styles.card} aria-labelledby="note-add-h">
        <h2 id="note-add-h">Add</h2>
        <NoteForm visit={visit} />
      </section>
      <section className={styles.card} aria-labelledby="note-list-h">
        <h2 id="note-list-h">Events</h2>
        {data && data.notes.length === 0 && <p className="muted">Nothing yet.</p>}
        <ul className={styles.hour}>
          {data?.notes.map((n) => (
            <li key={n.id} className={styles.item}>
              <span className={styles.itemText}>
                <span className={styles.time}>{formatHHMM(n.at)}</span>
                {noteText(n.kind, n.text)}
              </span>
              <Button variant="ghost" onClick={() => setEditing(n)} aria-label={`Edit ${n.text}`}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      </section>
      {editing && (
        <BottomSheet title="Edit note" onClose={() => setEditing(null)}>
          <NoteForm visit={visit} editing={editing} onDone={() => setEditing(null)} />
        </BottomSheet>
      )}
    </div>
  );
}
