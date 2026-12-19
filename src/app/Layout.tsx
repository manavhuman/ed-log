import { Link, Outlet, useMatch } from 'react-router';
import { UpdateToast } from '../components/UpdateToast';
import { Toaster } from '../components/Toaster';
import { BoardPanel } from '../features/board/BoardPanel';
import styles from './Layout.module.css';

export function Layout() {
  const atHome = useMatch('/') !== null;
  const inPatient = useMatch('/v/*') !== null;
  return (
    <div className={styles.shell} data-home={atHome} data-patient={inPatient}>
      <header className={styles.header}>
        <Link to="/" className={styles.title}>
          ED Log
        </Link>
        <Link to="/settings" className={styles.iconButton} aria-label="Settings">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.49.49 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.49.49 0 0 0-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65a7.3 7.3 0 0 0 1.69-.98l2.49 1.01c.22.08.49 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.66Z"
            />
          </svg>
        </Link>
      </header>
      <div className={styles.panes}>
        <aside className={styles.board} aria-label="Board">
          <BoardPanel />
        </aside>
        <main className={styles.detail}>
          <Outlet />
        </main>
      </div>
      <Toaster />
      <UpdateToast />
    </div>
  );
}
