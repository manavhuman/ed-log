import { expect, test } from '@playwright/test';

test('app shell is installable and works offline after the first load', async ({
  page,
  context,
}) => {
  const otherOrigins: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).origin !== 'http://localhost:4173') otherOrigins.push(req.url());
  });

  await page.goto('./');
  await expect(page.getByText('No patients in ED. Tap + to add one.')).toBeVisible();

  // Manifest is linked and correct.
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifestHref).toBe('/ed-log/manifest.webmanifest');
  const manifest = (await (await page.request.get(manifestHref!)).json()) as Record<
    string,
    unknown
  >;
  expect(manifest).toMatchObject({
    name: 'ED Log',
    display: 'standalone',
    start_url: '/ed-log/',
    scope: '/ed-log/',
    theme_color: '#0F766E',
  });

  // Service worker takes control and precaches the build.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // Go offline and reload: the shell must still load, including other routes.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('No patients in ED. Tap + to add one.')).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText('Version')).toBeVisible();
  await page.goto('./#/new');
  await expect(page.getByRole('heading', { name: 'New patient' })).toBeVisible();

  expect(otherOrigins).toEqual([]);
});
