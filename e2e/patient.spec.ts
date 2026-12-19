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
