import { useMemo, useState } from 'react';
import type { Visit } from '../../db/types';
import { useCaseSheetData } from '../../db/hooks';
import { useSettings } from '../../app/settings';
import { useNow } from '../../app/useNow';
import { buildCaseSheetModel } from '../../lib/casesheet/model';
import { toPrintHtml, toWhatsApp } from '../../lib/casesheet/serialize';
import type { CaseSheetOptions } from '../../lib/casesheet/types';
import { visitDays } from '../../lib/casesheet/window';
import { SheetOptions } from './SheetOptions';
import { SheetPreview } from './SheetPreview';
import { ShareBar } from './ShareBar';
import { defaultSheetOptions, sheetSettings } from './sheetSettings';
import styles from './Sheet.module.css';

type Choices = Omit<CaseSheetOptions, 'now'>;

/** Sheet tab: options, live preview, Copy / Share / WhatsApp / Print (SPEC §8). */
export function SheetTab({ visit }: { visit: Visit }) {
  const settings = useSettings();
  const now = useNow();
  const data = useCaseSheetData(visit.id);
  const [choices, setChoices] = useState<Choices>(() => defaultSheetOptions(settings, now));
  const options = { ...choices, now };

  const out = useMemo(() => {
    if (!data) return null;
    const model = buildCaseSheetModel(data, { ...choices, now }, sheetSettings(settings));
    return { text: toWhatsApp(model), html: toPrintHtml(model) };
  }, [data, choices, now, settings]);

  if (!out) return null;
  return (
    <section className={styles.tab} aria-label="Case sheet">
      <SheetOptions
        value={options}
        onChange={(patch) => setChoices((c) => ({ ...c, ...patch }))}
        days={visitDays(visit, now)}
      />
      {!settings.doctorName.trim() && (
        <p className="muted">Add your name in Settings to sign the sheet.</p>
      )}
      <SheetPreview text={out.text} label="Case sheet preview" />
      <ShareBar text={out.text} html={options.format === 'full' ? out.html : undefined} />
    </section>
  );
}
