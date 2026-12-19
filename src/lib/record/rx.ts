// Treatment lines, quick-pick learning and autocomplete — SPEC §5.3 Rx, §8.2 "Treatment given".
// Pure: no Dexie, no clock.
import type { Ms, TreatmentFields, TreatmentForm } from '../../db/types';
import { startOfHour } from '../time';
import { trimNumber } from '../format';

/** The parts of a treatment that a quick pick remembers (never time, visit or note). */
export type TreatmentPayload = Pick<
  TreatmentFields,
  'kind' | 'form' | 'name' | 'dose' | 'route' | 'freq' | 'volumeMl' | 'countsAsIntake' | 'byMe'
>;
type LineInput = Omit<TreatmentPayload, 'countsAsIntake' | 'byMe'> & { note?: string };

const FORM_PREFIX: Partial<Record<TreatmentForm, string>> = {
  Inj: 'Inj.',
  Tab: 'Tab.',
  Cap: 'Cap.',
  Syp: 'Syp.',
  Neb: 'Neb.',
  Inh: 'Inh.',
  Supp: 'Supp.',
};

const join = (parts: (string | undefined)[]) =>
  parts
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(' ');

/**
 * One treatment as the case sheet prints it, without the time (SPEC §8.2):
 * drug `Inj. Ceftriaxone 2 g IV STAT` · fluid `IVF RL 1000 mL bolus` · blood `PRBC 350 mL` ·
 * procedure `R IJV CVC (USG-guided)`.
 */
export function treatmentLine(t: LineInput): string {
  const vol = t.volumeMl !== undefined ? `${trimNumber(t.volumeMl)} mL` : undefined;
  switch (t.kind) {
    case 'drug':
      return join([t.form ? FORM_PREFIX[t.form] : undefined, t.name, t.dose, t.route, t.freq]);
    case 'fluid':
      if (t.form === 'Blood') return join([t.name, vol]);
      return join(['IVF', t.name, vol, t.note]);
    case 'procedure':
      return t.note?.trim() ? `${t.name.trim()} (${t.note.trim()})` : t.name.trim();
    case 'other':
      return (
        join([t.name, t.dose, t.route, t.freq, vol]) + (t.note?.trim() ? ` (${t.note.trim()})` : '')
      );
  }
}

/** True when `treatmentLine` already shows the note (so the UI needn't repeat it). */
export function lineShowsNote(kind: TreatmentFields['kind']): boolean {
  return kind !== 'drug';
}

export function toPayload(t: TreatmentPayload): TreatmentPayload {
  const p: TreatmentPayload = { kind: t.kind, name: t.name.trim() };
  if (t.form) p.form = t.form;
  if (t.dose?.trim()) p.dose = t.dose.trim();
  if (t.route) p.route = t.route;
  if (t.freq) p.freq = t.freq;
  if (t.volumeMl !== undefined) p.volumeMl = t.volumeMl;
  if (t.countsAsIntake) p.countsAsIntake = true;
  if (t.byMe) p.byMe = true;
  return p;
}

/** The quick-pick text: the line without the note. */
export function pickText(t: TreatmentPayload): string {
  return treatmentLine({ ...t, note: undefined });
}

const BLOOD = new Set(['PRBC', 'FFP', 'PLATELETS', 'CRYOPRECIPITATE', 'WHOLE BLOOD']);

/** Seed entry (`Inj. Ondansetron`, `IVF RL`, `PRBC`, or a procedure name) → payload. */
export function seedPayload(text: string, procedure = false): TreatmentPayload {
  if (procedure) return { kind: 'procedure', name: text };
  const m = /^(Inj|Tab|Cap|Syp|Neb|Inh|Supp)\.\s+(.+)$/.exec(text);
  if (m) return { kind: 'drug', form: m[1] as TreatmentForm, name: m[2]! };
  const ivf = /^IVF\s+(.+)$/.exec(text);
  if (ivf) return { kind: 'fluid', form: 'IVF', name: ivf[1]!, countsAsIntake: true };
  if (BLOOD.has(text.toUpperCase()))
    return { kind: 'fluid', form: 'Blood', name: text, countsAsIntake: true };
  return { kind: 'drug', name: text };
}

export interface PickCandidate {
  text: string;
  payload: TreatmentPayload;
  uses: number;
  lastUsedAt?: Ms;
  pinned?: boolean;
  /** `history` = learned from my own entries; `seed` = SPEC §13 list. */
  source: 'history' | 'seed';
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Every typed word must start some word of the candidate: `ond` → `Inj. Ondansetron 4 mg IV STAT`. */
export function matchesQuery(text: string, query: string): boolean {
  const q = words(query);
  if (q.length === 0) return false;
  const w = words(text);
  return q.every((t) => w.some((x) => x.startsWith(t)));
}

function byUse(a: PickCandidate, b: PickCandidate): number {
  return b.uses - a.uses || (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0);
}

/**
 * Autocomplete: my history first (most used, then most recent), then the seed list in its own
 * order. A history entry whose name starts with the first typed word ranks above other matches.
 */
export function suggestTreatments(
  query: string,
  candidates: readonly PickCandidate[],
  limit = 8,
): PickCandidate[] {
  const first = words(query)[0] ?? '';
  const seen = new Set<string>();
  const hits = candidates.filter((c) => matchesQuery(c.text, query));
  const history = hits
    .filter((c) => c.source === 'history')
    .sort((a, b) => {
      const pa = Number(a.payload.name.toLowerCase().startsWith(first));
      const pb = Number(b.payload.name.toLowerCase().startsWith(first));
      return pb - pa || byUse(a, b);
    });
  const seed = hits.filter((c) => c.source === 'seed');
  const out: PickCandidate[] = [];
  for (const c of [...history, ...seed]) {
    const key = c.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}

/** "Frequent" chips: pinned first, then entries used at least twice, most used first. */
export function frequentPicks(candidates: readonly PickCandidate[], limit = 8): PickCandidate[] {
  const mine = candidates.filter((c) => c.source === 'history');
  const pinned = mine.filter((c) => c.pinned).sort(byUse);
  const rest = mine.filter((c) => !c.pinned && c.uses >= 2).sort(byUse);
  return [...pinned, ...rest].slice(0, limit);
}

/** Groups rows by clock hour, newest hour first and newest row first inside an hour. */
export function groupByHour<T extends { at: Ms; createdAt?: Ms }>(
  rows: readonly T[],
): { bucket: Ms; rows: T[] }[] {
  const map = new Map<Ms, T[]>();
  // Stable sort by time; entries logged at the same minute keep their entry order.
  for (const r of [...rows].sort(
    (a, b) => a.at - b.at || (a.createdAt ?? 0) - (b.createdAt ?? 0),
  )) {
    const b = startOfHour(r.at);
    const list = map.get(b) ?? [];
    list.push(r);
    map.set(b, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([bucket, list]) => ({ bucket, rows: list.reverse() }));
}
