// Board line-2 badges for an active visit: vitals due, NEWS2, running infusions (SPEC §5.1).
import type { Visit } from '../../db/types';
import type { BoardMonitor } from '../../db/hooks';
import { displayNews2 } from '../../lib/calc/news2';
import { infusionDose, rateAt, formatDose } from '../../lib/calc/infusion';
import { dueLabel, lastObservationAt, vitalsDue } from '../../lib/monitor/due';
import { news2BadgeLabel } from '../../lib/monitor/format';
import { pendingCount } from '../../lib/record/record';
import { news2Context } from '../monitor/news2Context';
import { shortLabel } from '../../lib/monitor/infusionText';

export type Tone = 'neutral' | 'amber' | 'red';
export interface RowBadges {
  due: { label: string; tone: Tone } | null;
  news2: { label: string; tone: Tone } | null;
  /** Pending plan items + ordered/awaiting investigations (0 = no badge). */
  pending: number;
  infusions: string[];
}

export function rowBadges(
  visit: Visit,
  patientId: string,
  mon: BoardMonitor | undefined,
  now: number,
): RowBadges {
  const none: RowBadges = { due: null, news2: null, pending: 0, infusions: [] };
  if (visit.status !== 'active' || !mon) return none;
  const vitals = mon.vitalsByVisit.get(visit.id) ?? [];
  const state = vitalsDue(lastObservationAt(vitals), visit.monitorEveryMin, now);
  const label = dueLabel(state);
  const tone: Tone = state.kind === 'soon' ? 'neutral' : state.kind === 'due' ? 'amber' : 'red';
  const due = label ? { label, tone } : null;

  const shown = displayNews2(vitals, news2Context(visit));
  let news2: RowBadges['news2'] = null;
  if (shown?.result.kind === 'na') news2 = { label: 'NEWS2 n/a', tone: 'neutral' };
  if (shown?.result.kind === 'score') {
    const band = shown.result.band;
    news2 = {
      // "!" marks low–medium (one parameter scored 3) so colour isn't the only signal.
      label: `${news2BadgeLabel(shown.result, shown.at, shown.isLatest)}${band === 'low–medium' ? ' !' : ''}`,
      tone: band === 'high' ? 'red' : band === 'low' ? 'neutral' : 'amber',
    };
  }

  const weight = mon.weightByPatient.get(patientId) ?? null;
  const infusions = (mon.infusionsByVisit.get(visit.id) ?? []).flatMap((inf) => {
    const rate = rateAt(inf, now);
    if (rate === null) return [];
    const d = infusionDose(rate, inf, weight);
    return d?.kind === 'dose'
      ? [`${shortLabel(inf.label)} ${formatDose(d.value, d.unit, false)}`]
      : [];
  });
  const pending = pendingCount(
    mon.planByVisit.get(visit.id) ?? [],
    mon.investigationsByVisit.get(visit.id) ?? [],
  );
  return { due, news2, pending, infusions };
}
