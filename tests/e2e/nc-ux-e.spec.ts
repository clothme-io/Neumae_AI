import { test, expect, type Page } from '@playwright/test';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';

async function enterCloud(page: Page) {
  await cloudPage(page);
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page);
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
}
async function navigate(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
test('observability separates workspace monitoring from fictional telemetry', async ({ page }) => {
  await enterCloud(page);
  await navigate(page, 'Observability');
  await expect(page.getByRole('heading', { name: 'Observability', exact: true })).toBeVisible();
  await expect(page.getByText('Live telemetry not connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Logs', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Logs unavailable' })).toBeVisible();
  await page.getByRole('button', { name: 'Explore example dashboard' }).click();
  await expect(page.getByText('Fictional telemetry dashboard', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Logs', exact: true }).click();
  await page.getByLabel('Severity', { exact: true }).selectOption('Error');
  await expect(page.getByText('Example upstream request timed out')).toBeVisible();
  await expect(page.getByText('Example health probe succeeded')).toHaveCount(0);
  await page.getByRole('button', { name: 'Traces', exact: true }).click();
  await page.getByRole('button', { name: 'Inspect spans' }).click();
  await expect(page.getByText('80 ms', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Return to workspace' }).click();
  await expect(page.getByText('Fictional telemetry dashboard', { exact: true })).toHaveCount(0);
});
test('pricing compares only opted-in fictional examples and preserves budget boundaries', async ({
  page,
}) => {
  await enterCloud(page);
  await navigate(page, 'Pricing');
  await expect(page.getByRole('heading', { name: 'Pricing & cost explorer' })).toBeVisible();
  await expect(page.getByText('Provider quotes unavailable', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Example metered plan' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Explore illustrative comparison' }).click();
  await expect(
    page.getByText('Fictional rates — not provider offers', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Example metered plan' })).toBeVisible();
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByLabel('Provider preference', { exact: true }).selectOption('Hetzner');
  await page.getByLabel('Monthly compute hours', { exact: true }).fill('731');
  await expect(page.getByText('Check your requirements', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Simple', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Example metered plan' })).toBeVisible();
  await page.getByLabel('Monthly budget preference (USD)').fill('1');
  await expect(
    page.getByText('No example fits your first-month budget', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Hide illustrative comparison' }).click();
  await expect(page.getByRole('heading', { name: 'Example metered plan' })).toHaveCount(0);
});
