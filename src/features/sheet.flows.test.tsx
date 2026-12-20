import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../app/routes';
import { SettingsProvider } from '../app/settings';
import { db } from '../db/schema';
import { addInvestigation, createPatient, startVisit } from '../db/repo';
import { loadDemo001 } from '../db/demo';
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

describe('Sheet tab (SPEC §8)', () => {
  it('previews the case sheet with formatting and copies the WhatsApp text', async () => {
    const { visitId } = await loadDemo001(Date.now());
    const user = userEvent.setup(); // installs its own clipboard, so stub after it
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderAt(`/v/${visitId}/sheet`);
    const preview = await screen.findByRole('region', { name: 'Case sheet preview' });
    expect(within(preview).getByText('ED CASE SHEET').tagName).toBe('STRONG');
    expect(preview.textContent).toContain('Treatment given:');
    expect(preview.textContent).not.toContain('*');
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledOnce();
    expect((writeText.mock.calls[0] as unknown as [string])[0]).toMatch(/^\*ED CASE SHEET\* · /);
    expect(await screen.findByText('Copied ✓')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Brief' }));
    expect(preview.textContent).toMatch(/^ED BRIEF · /);
    expect(screen.queryByRole('button', { name: 'Print' })).toBeNull();
    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/\?text=\*ED%20BRIEF\*/,
    );
  });

  it('table-style monitoring shows a monospace block', async () => {
    const { visitId } = await loadDemo001(Date.now());
    const user = userEvent.setup();
    renderAt(`/v/${visitId}/sheet`);
    await user.click(await screen.findByText('Options'));
    await user.click(screen.getByLabelText('Monitoring as table'));
    const preview = screen.getByRole('region', { name: 'Case sheet preview' });
    expect(preview.querySelector('pre')?.textContent).toMatch(/^Time {3}HR BP {6}RR SpO2 {2}UO/);
  });
});

describe('Labs tab (Manav, 20 Dec 2026)', () => {
  it('entering CBC values results the awaiting CBC with flags', async () => {
    const now = Date.now();
    const p = await createPatient({ mrNo: '123456', sex: 'M' }, now);
    const v = await startVisit(p.id, { arrivalAt: now - 3_600_000 }, now);
    const cbc = await addInvestigation({ visitId: v.id, name: 'CBC', at: now - 1_800_000 }, now);
    const user = userEvent.setup();
    renderAt(`/v/${v.id}/labs`);
    await user.click(await screen.findByRole('button', { name: 'CBC (awaiting)' }));
    const sheet = await screen.findByRole('dialog', { name: 'CBC result' });
    await user.type(within(sheet).getByLabelText('Hb'), '9.8');
    await user.type(within(sheet).getByLabelText('TLC'), '18400');
    await user.type(within(sheet).getByLabelText('Plt'), '190000');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(within(sheet).getByText('Plt must be 0.01–20 lakh/µL')).toBeTruthy();
    await user.clear(within(sheet).getByLabelText('Plt'));
    await user.type(within(sheet).getByLabelText('Plt'), '1.9');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));

    const table = await screen.findByRole('region', { name: 'CBC results' });
    expect(within(table).getByText('9.8 ↓')).toBeTruthy();
    expect(within(table).getByText('18,400 ↑')).toBeTruthy();
    await waitFor(async () =>
      expect(await db.investigations.get(cbc.id)).toMatchObject({
        status: 'resulted',
        result: 'Hb 9.8 ↓, TLC 18,400 ↑, Plt 1.9 L',
      }),
    );
  });
});
