import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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
  await expect(page.getByRole('heading', { name: 'What would you like to do?' })).toBeVisible();
}

test('goal-first cloud home and guided training plan never authorize deployment', async ({
  page,
}) => {
  await enterCloud(page);
  const choices = page.getByRole('region', { name: 'Create a service' });
  await expect(choices.getByRole('link')).toHaveCount(8);
  await choices.getByRole('link', { name: /Train a model/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Maximum training budget (USD)').fill('-10');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(
    page.getByText('Enter a positive USD amount with at most two decimal places.'),
  ).toBeVisible();
  await page.getByLabel('Maximum training budget (USD)').fill('50.00');
  await page.getByRole('button', { name: 'Advanced mode' }).click();
  await page.getByLabel('Provider preference').selectOption('Hetzner');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByRole('heading', { name: 'Review your configuration' })).toBeVisible();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await expect(page.getByText('$50.00 USD', { exact: true })).toBeVisible();
  await expect(page.getByText('Hetzner', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /deploy|purchase|pay/i })).toHaveCount(0);
  await page.getByRole('link', { name: 'Return to Cloud' }).click();
  await expect(choices.getByRole('link')).toHaveCount(8);
});

test('mobile goal home and database configuration fit and are accessible', async ({ page }) => {
  await enterCloud(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['home', 'database']) {
    if (route === 'database') {
      await page
        .getByRole('link', { name: /database/i })
        .first()
        .click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      result.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
});

test('a guest cannot directly enter the creation route', async ({ page }) => {
  await cloudPage(page, '/cloud/create/database');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your plan' })).toHaveCount(0);
});
