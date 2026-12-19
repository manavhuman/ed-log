import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from './BottomSheet.module.css';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet on phones, side panel on laptops. Esc or the backdrop closes it. */
export function BottomSheet({ title, onClose, children }: Props) {
  const titleId = useId();
  const body = useRef<HTMLDivElement>(null);
  // Latest onClose without re-running the effect: parents re-render (clock ticks) and pass new
  // arrows, which must not steal focus mid-typing.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    // Focus the first field of the content (not the ✕), once, when the sheet opens.
    if (!body.current?.contains(document.activeElement)) {
      const el = body.current;
      (
        el?.querySelector<HTMLElement>('input, select, textarea') ??
        el?.querySelector<HTMLElement>('button')
      )?.focus();
    }
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div ref={body} className={styles.body}>
          {children}
        </div>
      </div>
    </div>
  );
}
