import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './Toast.module.css';

/** Shows "Update available — Reload" when a new version is downloaded. Never reloads by itself. */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  if (needRefresh) {
    return (
      <div className={styles.toast} role="status">
        <span>Update available</span>
        <button className={styles.action} onClick={() => void updateServiceWorker(true)}>
          Reload
        </button>
        <button className={styles.dismiss} onClick={() => setNeedRefresh(false)} aria-label="Later">
          ✕
        </button>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div className={styles.toast} role="status">
        <span>Ready to work offline</span>
        <button
          className={styles.dismiss}
          onClick={() => setOfflineReady(false)}
          aria-label="Close"
        >
          ✕
        </button>
      </div>
    );
  }

  return null;
}
