import { parseWhatsApp } from '../../lib/casesheet/serialize';
import styles from './Sheet.module.css';

/** The WhatsApp text with its formatting applied, as WhatsApp would show it (SPEC §8.1). */
export function SheetPreview({ text, label }: { text: string; label: string }) {
  return (
    <div className={styles.preview} role="region" aria-label={label}>
      {parseWhatsApp(text).map((t, i) =>
        t.kind === 'mono' ? (
          <pre key={i} className={styles.mono}>
            {t.text}
          </pre>
        ) : t.bold ? (
          <strong key={i}>{t.text}</strong>
        ) : t.strike ? (
          <s key={i}>{t.text}</s>
        ) : (
          <span key={i}>{t.text}</span>
        ),
      )}
    </div>
  );
}
