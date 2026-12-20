import { Button } from '../../components/Button';
import { showToast } from '../../components/toast';
import { groupIndian } from '../../lib/labs/labs';
import { copyText, printHtml, shareText, whatsAppUrl } from '../../lib/share';
import styles from './Sheet.module.css';

/** Copy · Share · WhatsApp · Print, and the character count (SPEC §8.4). */
export function ShareBar({ text, html }: { text: string; html?: string }) {
  const wa = whatsAppUrl(text);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const copy = async () => {
    showToast((await copyText(text)) ? 'Copied ✓' : 'Couldn’t copy — select the text instead');
  };
  return (
    <div className={styles.shareBar}>
      <div className={styles.buttons}>
        <Button variant="primary" onClick={() => void copy()}>
          Copy
        </Button>
        {canShare && <Button onClick={() => void shareText(text)}>Share</Button>}
        {wa && (
          <a className={styles.linkButton} href={wa} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        )}
        {html !== undefined && <Button onClick={() => printHtml(html)}>Print</Button>}
      </div>
      <p className="muted">
        {groupIndian(Array.from(text).length)} characters
        {!wa && ' · Too long for a link — use Copy or Share'}
      </p>
    </div>
  );
}
