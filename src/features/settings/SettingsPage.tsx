import { formatDateTime } from '../../lib/time';
import { LabRangesSection } from './LabRangesSection';
import styles from './SettingsPage.module.css';

export const DISCLAIMER =
  "Personal working log. Not the hospital's official medical record. Follow hospital policy and data-protection law when sharing patient information.";

export function SettingsPage() {
  return (
    <section className={styles.page}>
      <h1 className={styles.title}>Settings</h1>
      <LabRangesSection />
      <div className={styles.card}>
        <h2>About</h2>
        <dl className={styles.list}>
          <dt>Version</dt>
          <dd>{__APP_VERSION__}</dd>
          <dt>Built</dt>
          <dd>{formatDateTime(__BUILD_TIME__)}</dd>
        </dl>
        <p className="muted">{DISCLAIMER}</p>
      </div>
    </section>
  );
}
