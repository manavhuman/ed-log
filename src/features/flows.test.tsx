import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../app/routes';
import { SettingsProvider } from '../app/settings';
import { db } from '../db/schema';
import { addHourlyEntry, createPatient, startVisit } from '../db/repo';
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

describe('new patient flow (SPEC §5.2)', () => {
  it('creates a patient + visit from an MR No. and opens it', async () => {
    const user = userEvent.setup();
    const router = renderAt('/new');
    await user.type(screen.getByLabelText('MR No.'), '123456{Enter}');
    await user.type(await screen.findByLabelText('Name'), 'Ramesh K');
    await user.type(screen.getByLabelText('Age'), '58');
    await user.click(screen.getByRole('button', { name: 'M' }));
    await user.click(screen.getByRole('button', { name: 'RED' }));
    await user.type(screen.getByLabelText('Weight'), '72');
    await user.type(screen.getByLabelText('Height'), '170');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/v\//));
    expect(await screen.findByText('BMI 24.9')).toBeTruthy();
    expect(screen.getByText('PBW 66 kg')).toBeTruthy();
    expect(screen.getByText('Vt 6–8 mL/kg = 400–530 mL')).toBeTruthy();
    const patients = await db.patients.toArray();
    expect(patients).toHaveLength(1);
    expect(patients[0]).toMatchObject({ mrNo: '123456', name: 'Ramesh K', sex: 'M' });
    expect(await db.visits.count()).toBe(1);
    expect(await db.anthro.count()).toBe(2);
    // The board (left pane / home) lists it.
    expect(screen.getAllByText('123456').length).toBeGreaterThan(0);
  });

  it('an existing MR No. offers to open the current visit instead of duplicating', async () => {
    const p = await createPatient({ mrNo: '123456', name: 'Ramesh K' }, Date.now());
    await startVisit(p.id, { arrivalAt: Date.now() }, Date.now());
    const user = userEvent.setup();
    renderAt('/new');
    await user.type(screen.getByLabelText('MR No.'), '123 456');
    expect(await screen.findByRole('button', { name: 'Open current visit' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Continue with/ })).toBeNull();
  });

  it('"No MR No. yet" creates a temporary ID with a banner', async () => {
    const user = userEvent.setup();
    renderAt('/new');
    await user.click(screen.getByRole('button', { name: 'No MR No. yet' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: /MR No\. TMP-\d{6}-01/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Set the real MR No.' })).toBeTruthy();
  });
});

describe('board (SPEC §5.1)', () => {
  it('shows active visits sorted by triage', async () => {
    const now = Date.now();
    const a = await createPatient({ mrNo: '111111' }, now);
    await startVisit(a.id, { arrivalAt: now - 3_600_000, triage: 'GREEN', bed: 'G1' }, now);
    const b = await createPatient({ mrNo: '222222' }, now);
    await startVisit(b.id, { arrivalAt: now - 600_000, triage: 'RED', bed: 'R1' }, now);
    renderAt('/');
    const rows = await screen.findAllByRole('link', { name: /\d{6}/ });
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('222222'),
      expect.stringContaining('111111'),
    ]);
  });
});

describe('hourly monitoring (SPEC §6)', () => {
  it('"Save & add arrival vitals" opens the hourly sheet; a full set saves with NEWS2', async () => {
    const user = userEvent.setup();
    const router = renderAt('/new');
    await user.type(screen.getByLabelText('MR No.'), '123456{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Save & add arrival vitals' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/\/monitor$/));
    const sheet = await screen.findByRole('dialog', { name: 'Hourly entry' });
    expect(sheet).toBeTruthy();

    const type = async (label: string, text: string) =>
      user.type(within(sheet).getByLabelText(label), text);
    await type('HR', '124');
    await type('SBP', '82');
    await type('DBP', '50');
    await type('RR', '30');
    await type('SpO2', '88');
    await type('Temp', '101.8');
    await type('Urine', '20');
    await user.click(within(sheet).getByRole('button', { name: 'RA' }));
    await user.click(within(sheet).getByRole('button', { name: 'A' }));
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/^Saved \d\d:\d\d · NEWS2 12$/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const grid = await screen.findByRole('table', { name: 'Monitoring by hour' });
    const rows = within(grid).getAllByRole('row');
    expect(rows).toHaveLength(2); // header + one hour
    expect(rows[1]?.textContent).toMatch(/12482\/50 \(61\)/);
    expect(within(rows[1]!).getAllByRole('cell').at(-1)?.textContent).toBe('12');
    expect(await db.vitals.count()).toBe(1);
    expect((await db.fluids.toArray())[0]).toMatchObject({ kind: 'Urine', volumeMl: 20 });
  });

  it('blocks an empty entry and an impossible value', async () => {
    const now = Date.now();
    const p = await createPatient({ mrNo: '222222' }, now);
    const v = await startVisit(p.id, { arrivalAt: now }, now);
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/monitor?entry=1`);
    const sheet = await screen.findByRole('dialog', { name: 'Hourly entry' });
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(within(sheet).getByText('Enter at least one value')).toBeTruthy();
    await user.type(within(sheet).getByLabelText('SpO2'), '101');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(within(sheet).getByText('0–100')).toBeTruthy();
    expect(await db.vitals.count()).toBe(0);
  });
});

describe('NEWS2 explanations and entry correction', () => {
  it('"–" reveals what is missing; an entry can be deleted from its hour', async () => {
    const now = Date.now();
    const p = await createPatient({ mrNo: '333333' }, now);
    const v = await startVisit(p.id, { arrivalAt: now - 3_600_000 }, now);
    await addHourlyEntry({ visitId: v.id, at: now, vitals: { hr: 90, rr: 18 }, fluids: [] }, now);
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/monitor`);
    const grid = await screen.findByRole('table', { name: 'Monitoring by hour' });
    await user.click(within(grid).getByRole('button', { name: /NEWS2 incomplete/ }));
    expect(within(grid).getByText(/missing SpO2, air\/O2, SBP, ACVPU\/GCS, Temp/)).toBeTruthy();

    await user.click(within(grid).getByRole('button', { name: /^Entries at/ }));
    const sheet = await screen.findByRole('dialog', { name: /^Entries/ });
    await user.click(within(sheet).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Vitals deleted')).toBeTruthy();
    expect((await db.vitals.toArray())[0]?.deletedAt).toBeDefined();
  });
});
