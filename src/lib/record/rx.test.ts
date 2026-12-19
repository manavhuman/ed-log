import { describe, expect, it } from 'vitest';
import {
  frequentPicks,
  groupByHour,
  matchesQuery,
  pickText,
  seedPayload,
  suggestTreatments,
  toPayload,
  treatmentLine,
  type PickCandidate,
} from './rx';
import { t } from '../../test/fixtures/demo001';

describe('treatment lines (SPEC §8.2, Appendix A)', () => {
  it('drug, fluid, blood, procedure, other', () => {
    expect(
      treatmentLine({
        kind: 'drug',
        form: 'Inj',
        name: 'Ceftriaxone',
        dose: '2 g',
        route: 'IV',
        freq: 'STAT',
      }),
    ).toBe('Inj. Ceftriaxone 2 g IV STAT');
    expect(treatmentLine({ kind: 'drug', form: 'Neb', name: 'Salbutamol' })).toBe(
      'Neb. Salbutamol',
    );
    expect(
      treatmentLine({ kind: 'fluid', form: 'IVF', name: 'RL', volumeMl: 1000, note: 'bolus' }),
    ).toBe('IVF RL 1000 mL bolus');
    expect(
      treatmentLine({ kind: 'fluid', form: 'Blood', name: 'PRBC', volumeMl: 350, note: 'O +ve' }),
    ).toBe('PRBC 350 mL');
    expect(treatmentLine({ kind: 'procedure', name: 'R IJV CVC', note: 'USG-guided' })).toBe(
      'R IJV CVC (USG-guided)',
    );
    expect(treatmentLine({ kind: 'procedure', name: 'Foley catheterisation' })).toBe(
      'Foley catheterisation',
    );
    expect(treatmentLine({ kind: 'other', name: 'Ice packs', note: 'axillae' })).toBe(
      'Ice packs (axillae)',
    );
  });

  it('quick-pick text leaves the note out; payload drops blanks', () => {
    const p = toPayload({
      kind: 'fluid',
      form: 'IVF',
      name: ' RL ',
      dose: ' ',
      volumeMl: 1000,
      countsAsIntake: true,
    });
    expect(p).toEqual({
      kind: 'fluid',
      form: 'IVF',
      name: 'RL',
      volumeMl: 1000,
      countsAsIntake: true,
    });
    expect(pickText(p)).toBe('IVF RL 1000 mL');
  });

  it('parses the seed list', () => {
    expect(seedPayload('Inj. Ondansetron')).toEqual({
      kind: 'drug',
      form: 'Inj',
      name: 'Ondansetron',
    });
    expect(seedPayload('IVF Plasma-Lyte')).toMatchObject({
      kind: 'fluid',
      form: 'IVF',
      name: 'Plasma-Lyte',
      countsAsIntake: true,
    });
    expect(seedPayload('FFP')).toMatchObject({
      kind: 'fluid',
      form: 'Blood',
      countsAsIntake: true,
    });
    expect(seedPayload('ICD', true)).toEqual({ kind: 'procedure', name: 'ICD' });
  });
});

const hist = (text: string, uses: number, lastUsedAt = 0, pinned = false): PickCandidate => ({
  text,
  payload: { kind: 'drug', form: 'Inj', name: text.split(' ')[1]! },
  uses,
  lastUsedAt,
  pinned,
  source: 'history',
});
const seed = (text: string): PickCandidate => ({
  text,
  payload: seedPayload(text),
  uses: 0,
  source: 'seed',
});

describe('autocomplete', () => {
  it('word-prefix matching', () => {
    expect(matchesQuery('Inj. Ondansetron 4 mg IV STAT', 'ond')).toBe(true);
    expect(matchesQuery('Inj. Ondansetron 4 mg IV STAT', 'inj ond')).toBe(true);
    expect(matchesQuery('Inj. Ondansetron 4 mg IV STAT', 'dans')).toBe(false);
    expect(matchesQuery('anything', '  ')).toBe(false);
  });

  it('`ond` offers my logged dose first, then the seed', () => {
    const list = [
      seed('Inj. Ondansetron'),
      hist('Inj. Ondansetron 4 mg IV STAT', 3, 100),
      hist('Inj. Ondansetron 8 mg IV STAT', 1, 200),
      seed('Inj. Pantoprazole'),
    ];
    expect(suggestTreatments('ond', list).map((c) => c.text)).toEqual([
      'Inj. Ondansetron 4 mg IV STAT',
      'Inj. Ondansetron 8 mg IV STAT',
      'Inj. Ondansetron',
    ]);
  });

  it('frequent chips: pinned, then used ≥ 2 times', () => {
    const list = [
      hist('Inj. A', 1),
      hist('Inj. B', 5),
      hist('Inj. C', 2, 9),
      hist('Inj. D', 0, 0, true),
      seed('Inj. E'),
    ];
    expect(frequentPicks(list).map((c) => c.text)).toEqual(['Inj. D', 'Inj. B', 'Inj. C']);
  });
});

describe('group by hour', () => {
  it('newest hour first; same-minute entries by entry order (createdAt), newest first', () => {
    // Rows arrive in random (uuid) order from IndexedDB.
    const rows = [
      { id: 'pcm', at: t(9, 5), createdAt: 3 },
      { id: 'cef', at: t(9, 5), createdAt: 1 },
      { id: 'rl', at: t(9, 0), createdAt: 0 },
      { id: 'azi', at: t(9, 5), createdAt: 2 },
      { id: 'cvc', at: t(11, 20), createdAt: 4 },
    ];
    const g = groupByHour(rows);
    expect(g.map((x) => x.bucket)).toEqual([t(11, 0), t(9, 0)]);
    expect(g[1]!.rows.map((r) => r.id)).toEqual(['pcm', 'azi', 'cef', 'rl']);
  });
});
