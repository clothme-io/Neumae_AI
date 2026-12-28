import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';

async function openProject(page: Page) {
  await cloudPage(page);
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page);
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Projects', exact: true })
    .click();
  await page.getByRole('button', { name: 'Create a project', exact: true }).click();
  await page.getByLabel('Project name').fill('Marketplace and templates demo');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(
    page.getByRole('heading', { name: 'Marketplace and templates demo', exact: true }),
  ).toBeVisible();
}

test('provider preference comparison transfers scoped requirements without quoting or provisioning', async ({
  page,
}) => {
  await openProject(page);
  await page.getByRole('link', { name: 'Marketplace', exact: true }).last().click();
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Development');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Development$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByRole('button', { name: 'Compare Hetzner', exact: true }).click();
  await page.getByRole('button', { name: 'Compare Hostinger', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Provider comparison' })).toBeVisible();
  await page.getByRole('button', { name: 'Prefer Hetzner' }).click();
  await page.getByLabel('Region preference').selectOption('Canada');
  await page.getByLabel('Monthly budget preference (USD)').fill('42.50');
  await page.getByRole('button', { name: 'Continue to configuration' }).click();
  await expect(page.getByLabel('Project', { exact: true })).toBeDisabled();
  await expect(page.getByLabel('Environment', { exact: true })).toHaveValue('Development');
  await page.getByLabel('Service name').fill('Provider plan');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('Provider preference')).toHaveValue('Hetzner');
  await expect(page.getByLabel('Region preference')).toHaveValue('Canada');
  await expect(page.getByLabel('Maximum monthly budget (USD)')).toHaveValue('42.50');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await expect(page.getByText('Not deployed', { exact: true })).toBeVisible();
});

test('template saves linked plans in only the selected environment and works on mobile', async ({
  page,
}) => {
  await openProject(page);
  await page.getByRole('link', { name: 'Templates', exact: true }).last().click();
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Development');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Development$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await page.getByRole('button', { name: 'Configure Web application stack' }).click();
  await page.getByLabel('Template instance name').fill('My site');
  await page.getByLabel('Monthly budget preference (USD)').fill('10.01');
  await expect(page.getByLabel('Neumae markup (%)')).toHaveValue('20');
  await expect(page.getByText('$120.00', { exact: true })).toBeVisible();
  await page.getByLabel('Neumae markup (%)').fill('9.99');
  await expect(page.getByRole('button', { name: 'Save template plans' })).toBeDisabled();
  await page.getByRole('button', { name: '10% minimum' }).click();
  await expect(page.getByText('$110.00', { exact: true })).toBeVisible();
  await expect(
    page.getByText('USD 3.34 per month (budget preference)', { exact: true }),
  ).toHaveCount(2);
  await expect(
    page.getByText('USD 3.33 per month (budget preference)', { exact: true }),
  ).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await page.getByRole('button', { name: 'Save template plans' }).click();
  await expect(
    page.getByRole('button', { name: /My site \/ Application Plan only/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /My site \/ Database Plan only/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /My site \/ Cache Plan only/ })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Production');
  await expect(page.getByRole('button', { name: /My site \/ Application Plan only/ })).toHaveCount(
    0,
  );
});
