import { expect, test } from '@playwright/test';

test('a new patient is stored on the device and survives an offline reload', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();

  await page.getByRole('link', { name: 'New patient' }).first().click();
  await page.getByLabel('MR No.').fill('123456');
  await page.getByLabel('MR No.').press('Enter');
  await page.getByLabel('Name').fill('Test Patient');
  await page.getByLabel('Bed').fill('r2');
  await page.getByRole('button', { name: 'RED', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/#\/v\//);
  await expect(page.getByRole('button', { name: /MR No\. 123456/ })).toBeVisible();

  await context.setOffline(true);
  await page.goto('./');
  await page.reload();
  await expect(page.getByRole('link', { name: /123456/ })).toBeVisible();
  await expect(page.getByText('R2', { exact: true })).toBeVisible();
});

test('an hourly entry is saved and still there after an offline reload', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.getByRole('link', { name: 'New patient' }).first().click();
  await page.getByLabel('MR No.').fill('654321');
  await page.getByLabel('MR No.').press('Enter');
  await page.getByRole('button', { name: 'Save & add arrival vitals' }).click();
  const sheet = page.getByRole('dialog', { name: 'Hourly entry' });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel('HR', { exact: true }).fill('96');
  await sheet.getByLabel('Urine').fill('60');
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/^Saved \d\d:\d\d · NEWS2 –$/)).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  const grid = page.getByLabel('Monitoring by hour');
  await expect(grid).toBeVisible();
  await expect(grid).toContainText('96');
  await expect(grid).toContainText('60');
});
