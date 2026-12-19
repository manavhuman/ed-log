import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../app/routes';
import { SettingsProvider } from '../app/settings';
import { db } from '../db/schema';
import { addHourlyEntry, addTreatment, createPatient, startVisit } from '../db/repo';
import { resetDb } from '../test/db';

beforeEach(resetDb);

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <SettingsProvider>
      <RouterProvider router={router} />
    </SettingsProvider>,
  );
  return router;
}

async function seedVisit(patch: Partial<Parameters<typeof startVisit>[1]> = {}) {
  const now = Date.now();
  const p = await createPatient({ mrNo: '123456' }, now);
  return startVisit(p.id, { arrivalAt: now - 3_600_000, ...patch }, now);
}

describe('Rx tab (SPEC §5.3)', () => {
  it('seed name → form with dose → logged; Repeat makes it Frequent and first in autocomplete', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/rx`);
    await user.type(await screen.findByRole('combobox'), 'ond');
    expect(screen.getByRole('option', { name: /Inj\. Ondansetron/ })).toBeTruthy();
    await user.keyboard('{Enter}');
    const sheet = await screen.findByRole('dialog', { name: 'Add treatment' });
    expect(within(sheet).getByLabelText('Name')).toHaveProperty('value', 'Ondansetron');
    await user.type(within(sheet).getByLabelText('Dose'), '4 mg');
    await user.click(within(within(sheet).getByRole('group', { name: 'Route' })).getByText('IV'));
    await user.click(within(sheet).getByRole('button', { name: 'STAT' }));
    await user.click(within(sheet).getByRole('button', { name: 'Log' }));

    expect(
      await screen.findByText(/^Logged \d\d:\d\d · Inj\. Ondansetron 4 mg IV STAT$/),
    ).toBeTruthy();
    const list = await screen.findByRole('region', { name: 'Treatment given' });
    await user.click(within(list).getByRole('button', { name: /Repeat/ }));
    await waitFor(async () => expect(await db.treatments.count()).toBe(2));
    const frequent = await screen.findByRole('group', { name: /Frequent/ });
    expect(within(frequent).getByRole('button').textContent).toBe('Inj. Ondansetron 4 mg IV STAT');

    await user.type(screen.getByRole('combobox'), 'ond');
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options[0]).toMatch(/^Inj\. Ondansetron 4 mg IV STAT/);
    await user.keyboard('{Enter}'); // my own entry logs at once
    await waitFor(async () => expect(await db.treatments.count()).toBe(3));
  });

  it('a fluid counts in intake by default and needs a volume', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/rx`);
    await user.click(await screen.findByRole('button', { name: '+ Full form' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add treatment' });
    await user.click(within(sheet).getByRole('button', { name: 'Fluid' }));
    await user.type(within(sheet).getByLabelText('Name'), 'RL');
    expect(within(sheet).getByLabelText('Count in intake')).toHaveProperty('checked', true);
    await user.click(within(sheet).getByRole('button', { name: 'Log' }));
    expect(within(sheet).getByText('Enter the volume to count it in intake')).toBeTruthy();
    await user.type(within(sheet).getByLabelText('Volume'), '1000');
    await user.type(within(sheet).getByLabelText('Note'), 'bolus');
    await user.click(within(sheet).getByRole('button', { name: 'Log' }));
    expect(await screen.findByText('IVF RL 1000 mL bolus')).toBeTruthy();
    expect((await db.treatments.toArray())[0]).toMatchObject({
      kind: 'fluid',
      form: 'IVF',
      volumeMl: 1000,
      countsAsIntake: true,
    });
  });
});

describe('Summary record cards', () => {
  it('diagnosis cycles status; plan ticks with time; investigation advances to a result', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.type(await screen.findByLabelText('Add diagnosis'), 'AKI{Enter}');
    const status = await screen.findByRole('button', { name: /AKI: provisional/ });
    await user.click(status);
    await screen.findByRole('button', { name: /AKI: working/ });

    await user.type(screen.getByLabelText('Add plan item'), 'Repeat ABG{Enter}');
    const item = await screen.findByRole('button', { name: 'Repeat ABG' });
    await user.click(item);
    await waitFor(() => expect(item.getAttribute('aria-pressed')).toBe('true'));
    expect((await db.planItems.toArray())[0]?.doneAt).toBeDefined();

    await user.click(screen.getByRole('button', { name: '+ ABG' }));
    await user.click(await screen.findByRole('button', { name: /ABG: Ordered .* Tap to advance/ }));
    await user.click(
      await screen.findByRole('button', { name: /ABG: Awaiting .* Tap to advance/ }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'ABG' });
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(within(sheet).getByText('Enter the result')).toBeTruthy();
    await user.type(within(sheet).getByLabelText('Result'), 'pH 7.28');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/pH 7\.28/)).toBeTruthy();
  });

  it('AIIMS hint from the first vitals set; "Set triage RED" changes it only on tap', async () => {
    const v = await seedVisit({ triage: 'YELLOW' });
    await addHourlyEntry(
      { visitId: v.id, at: v.arrivalAt, vitals: { hr: 110, sbp: 80, dbp: 50 }, fluids: [] },
      Date.now(),
    );
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    expect(
      await screen.findByText('⚠️ Meets AIIMS red criteria: SBP < 90, DBP < 60, SI > 1'),
    ).toBeTruthy();
    expect((await db.visits.get(v.id))?.triage).toBe('YELLOW');
    await user.click(screen.getByRole('button', { name: 'Set triage RED' }));
    await waitFor(async () => expect((await db.visits.get(v.id))?.triage).toBe('RED'));
    await waitFor(() => expect(screen.queryByText(/Meets AIIMS red criteria/)).toBeNull());
  });

  it('initial assessment: Normal template fills CVS and saves', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.click(await screen.findByRole('button', { name: 'Add', expanded: false }));
    await user.click(screen.getByRole('button', { name: 'CVS normal' }));
    expect(screen.getByLabelText('CVS')).toHaveProperty('value', 'S1 S2 +, no murmur');
    await user.click(screen.getByRole('button', { name: 'All absent' }));
    await user.click(screen.getByRole('button', { name: 'Save assessment' }));
    await waitFor(async () =>
      expect((await db.visits.get(v.id))?.exam).toMatchObject({
        cvs: 'S1 S2 +, no murmur',
        piccle: { pallor: 'absent', oedema: 'absent' },
      }),
    );
  });
});

describe('Notes and close visit', () => {
  it('adds an adverse event with ⚠️', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/notes`);
    await user.click(await screen.findByRole('button', { name: 'Adverse event' }));
    await user.type(screen.getByLabelText('Adverse event'), 'SpO2 86% while positioning');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('⚠️ SpO2 86% while positioning')).toBeTruthy();
  });

  it('closes with a disposition from the menu and reopens', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.click(await screen.findByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Close visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Close visit' });
    await user.click(within(sheet).getByRole('button', { name: 'Close visit' }));
    expect(within(sheet).getByText('Choose a disposition')).toBeTruthy();
    await user.click(within(sheet).getByRole('button', { name: 'Admitted – ICU/HDU' }));
    await user.type(within(sheet).getByLabelText('To'), 'MICU');
    await user.click(within(sheet).getByRole('button', { name: 'Close visit' }));
    expect(
      await screen.findByText(/^Closed · Admitted – ICU\/HDU \(MICU\) \d\d:\d\d$/),
    ).toBeTruthy();
    expect((await db.visits.get(v.id))?.status).toBe('closed');
    const banner = screen.getAllByRole('note').find((n) => n.textContent?.startsWith('Closed'))!;
    await user.click(within(banner).getByRole('button', { name: 'Reopen' }));
    await waitFor(async () => expect((await db.visits.get(v.id))?.status).toBe('active'));
  });
});

describe('review fixes', () => {
  it('plan item: Delete key cancels, Undo restores', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.type(await screen.findByLabelText('Add plan item'), 'CT brain{Enter}');
    const item = await screen.findByRole('button', { name: 'CT brain' });
    item.focus();
    await user.keyboard('{Delete}');
    await screen.findByRole('button', { name: 'CT brain (cancelled)' });
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByRole('button', { name: 'CT brain' });
    expect((await db.planItems.toArray())[0]?.status).toBe('pending');
  });

  it('close sheet: "To" is dropped when the disposition no longer takes it', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.click(await screen.findByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Close visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Close visit' });
    await user.click(within(sheet).getByRole('button', { name: 'Admitted – ward' }));
    await user.type(within(sheet).getByLabelText('To'), 'Ward 5');
    await user.click(within(sheet).getByRole('button', { name: 'Discharged' }));
    await user.click(within(sheet).getByRole('button', { name: 'Close visit' }));
    await waitFor(async () =>
      expect((await db.visits.get(v.id))?.disposition?.type).toBe('Discharged'),
    );
    expect((await db.visits.get(v.id))?.disposition?.to).toBeUndefined();
  });

  it('investigation sheet: switching to Resulted sets the time to now', async () => {
    const v = await seedVisit();
    const user = userEvent.setup();
    renderAt(`/v/${v.id}`);
    await user.click(await screen.findByRole('button', { name: '+ CBC' }));
    const old = (await db.investigations.toArray())[0]!;
    await db.investigations.update(old.id, { statusAt: v.arrivalAt });
    await user.click(await screen.findByRole('button', { name: /^⏳ CBC/ }));
    const sheet = await screen.findByRole('dialog', { name: 'CBC' });
    await user.click(within(sheet).getByRole('button', { name: 'Resulted' }));
    await user.type(within(sheet).getByLabelText('Result'), 'R lower zone consolidation');
    const before = Date.now();
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () =>
      expect((await db.investigations.get(old.id))?.status).toBe('resulted'),
    );
    const at = (await db.investigations.get(old.id))!.statusAt;
    expect(at).toBeGreaterThan(v.arrivalAt);
    expect(before - at).toBeLessThan(120_000); // "now", to the minute
  });

  it('three drugs logged at the same minute list in entry order', async () => {
    const v = await seedVisit();
    const at = v.arrivalAt + 25 * 60_000;
    // Entered one after another (createdAt increases), all stamped 09:05.
    const t0 = Date.now();
    for (const [i, name] of ['Ceftriaxone', 'Azithromycin', 'Paracetamol'].entries())
      await addTreatment({ visitId: v.id, at, kind: 'drug', form: 'Inj', name }, t0 + i);
    renderAt(`/v/${v.id}/rx`);
    const list = await screen.findByRole('region', { name: 'Treatment given' });
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(3));
    const names = within(list)
      .getAllByRole('listitem')
      .map((li) => /Inj\. ([A-Z][a-z]+)/.exec(li.textContent ?? '')?.[1]);
    expect(names).toEqual(['Paracetamol', 'Azithromycin', 'Ceftriaxone']); // newest entry first
  });
});
