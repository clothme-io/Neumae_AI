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
}
async function navigate(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
test('project budget preferences update the existing scoped project without authorizing charges', async ({
  page,
}) => {
  await enterCloud(page);
  await navigate(page, 'Projects');
  await page.getByRole('button', { name: 'Create a project', exact: true }).click();
  await page.getByLabel('Project name').fill('Budget preview');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(page.getByRole('heading', { name: 'Budget preview', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Usage & billing', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Usage & billing', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Budgets', exact: true }).click();
  const budget = page.getByLabel('Monthly project budget (USD)');
  await budget.fill('-1');
  await expect(page.getByRole('button', { name: 'Save budget preference' })).toBeDisabled();
  await budget.fill('125.50');
  await page.getByLabel('Budget alert threshold preference').selectOption('50');
  await page.getByRole('button', { name: 'Save budget preference' }).click();
  await expect(page.getByText('Budget preference saved for this preview session.')).toBeVisible();
  await page.getByRole('link', { name: 'Back to project' }).click();
  await expect(page.getByText('$125.50', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Usage & billing', exact: true }).last().click();
  await page.getByRole('button', { name: 'Budgets', exact: true }).click();
  await expect(page.getByLabel('Monthly project budget (USD)')).toHaveValue('125.50');
  await expect(page.getByLabel('Budget alert threshold preference')).toHaveValue('50');
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Invoices unavailable' })).toBeVisible();
});
test('fictional billing remains separate and reconciles filtered usage and invoices', async ({
  page,
}) => {
  await enterCloud(page);
  await navigate(page, 'Usage & billing');
  await expect(page.getByText('Billing is not connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Explore example billing' }).click();
  await expect(page.getByText('Fictional billing example', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Usage', exact: true }).click();
  await page.getByLabel('Usage category').selectOption('Compute');
  await expect(page.locator('p').filter({ hasText: 'Filtered subtotal:' })).toContainText('$22.00');
  await expect(page.locator('p').filter({ hasText: 'Full period example total:' })).toContainText(
    '$44.70',
  );
  await expect(page.getByText('Object storage', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Budgets', exact: true }).click();
  await expect(page.getByText('Example threshold reached', { exact: true })).toBeVisible();
  await page.getByLabel('Example alert threshold').selectOption('100');
  await expect(page.getByText('Example threshold not reached', { exact: true })).toBeVisible();
  await page.getByLabel('Example billing period').selectOption('Example previous month');
  await expect(page.getByText('Example threshold reached', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Example invoice — not payable' })).toBeVisible();
  await expect(page.getByText('$74.40', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Inspect example line items' }).click();
  await expect(page.getByText('GPU compute', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );

  await page.getByRole('button', { name: 'Return to workspace billing' }).click();
  await expect(page.getByText('Fictional billing example', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Billing is not connected', { exact: true })).toBeVisible();
});
