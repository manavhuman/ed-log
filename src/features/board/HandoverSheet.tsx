import { useMemo, useState } from 'react';
import { useActiveSheetData, useBoardData } from '../../db/hooks';
import { useSettings } from '../../app/settings';
import { useNow } from '../../app/useNow';
import { buildBoard } from '../../lib/board';
import { buildHandoverModel } from '../../lib/casesheet/brief';
import { toPrintHtml, toWhatsApp } from '../../lib/casesheet/serialize';
import { BottomSheet } from '../../components/BottomSheet';
import { Checkbox } from '../../components/Field';
import { SheetPreview } from '../sheet/SheetPreview';
import { ShareBar } from '../sheet/ShareBar';
import { sheetSettings } from '../sheet/sheetSettings';

/** Shift handover of every active patient, in board order (SPEC §8.3, Appendix B). */
export function HandoverSheet({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const now = useNow();
  const board = useBoardData();
  const sheets = useActiveSheetData();
  const [includeName, setIncludeName] = useState(settings.sheetIncludeName);
  const [maskMrNo, setMaskMrNo] = useState(settings.sheetMaskMrNo);

  const out = useMemo(() => {
    if (!board || !sheets) return null;
    const byVisit = new Map(sheets.map((d) => [d.visit.id, d]));
    const order = buildBoard(board.visits, board.patients, {
      filter: 'active',
      query: '',
      sort: settings.boardSort,
      now,
    });
    const rows = order.flatMap((r) => byVisit.get(r.visit.id) ?? []);
    const model = buildHandoverModel(
      rows,
      { now, includeName, maskMrNo, statusEmoji: settings.sheetStatusEmoji },
      sheetSettings(settings),
    );
    return { text: toWhatsApp(model), html: toPrintHtml(model), count: rows.length };
  }, [board, sheets, settings, now, includeName, maskMrNo]);

  return (
    <BottomSheet title="Shift handover" onClose={onClose}>
      {out && (
        <>
          <div role="group" aria-label="Handover options">
            <Checkbox label="Include names" checked={includeName} onChange={setIncludeName} />
            <Checkbox label="Mask MR No." checked={maskMrNo} onChange={setMaskMrNo} />
          </div>
          {out.count === 0 ? (
            <p className="muted">No active patients.</p>
          ) : (
            <>
              <SheetPreview text={out.text} label="Handover preview" />
              <ShareBar text={out.text} html={out.html} />
            </>
          )}
        </>
      )}
    </BottomSheet>
  );
}
