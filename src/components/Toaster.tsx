import { hideToast, useToast } from './toast';
import styles from './Toast.module.css';

export function Toaster() {
  const toast = useToast();
  if (!toast) return null;
  return (
    <div className={`${styles.toast} ${styles.raised}`} role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.action && (
        <button
          className={styles.action}
          onClick={() => {
            toast.action?.run();
            hideToast();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button className={styles.dismiss} onClick={hideToast} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
