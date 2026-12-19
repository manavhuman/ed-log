import { Link } from 'react-router';
import styles from './BoardPage.module.css';

export function BoardPage() {
  return (
    <section aria-labelledby="board-title">
      <h1 id="board-title" className="visually-hidden">
        Patients in ED
      </h1>
      <p className={styles.empty}>No patients in ED. Tap + to add one.</p>
      <Link to="/new" className={styles.fab} aria-label="New patient">
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
        </svg>
      </Link>
    </section>
  );
}
