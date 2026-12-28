import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';
test('Kubernetes stack builder validates dependencies and markup and saves only a scoped blueprint', async ({
  page,
}) => {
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
  await page.getByLabel('Project name').fill('Stack project');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(page.getByRole('heading', { name: 'Stack project', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Templates', exact: true }).last().click();
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Development');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Development$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await page.getByRole('button', { name: 'Build a full stack' }).click();
  await expect(page.getByLabel('Neumae markup (%)')).toHaveValue('20');
  await page.getByRole('button', { name: 'Choose Kubernetes backend' }).click();
  await expect(page.getByLabel('Neumae markup (%)')).toHaveValue('25');
  await expect(page.getByText('Horizontal pod autoscaling', { exact: true })).toBeVisible();
  await page.getByLabel('Message queue', { exact: true }).uncheck();
  await expect(page.getByLabel('Background worker', { exact: true })).not.toBeChecked();
  await page.getByLabel('Background worker', { exact: true }).check();
  await expect(page.getByLabel('Message queue', { exact: true })).toBeChecked();
  await page.getByLabel('Stack name').fill('Production API');
  await page.getByLabel('Monthly stack budget preference (USD)').fill('120');
  await page.getByLabel('Provider preference').selectOption('Hetzner');
  await page.getByLabel('Estimated total monthly provider cost (USD, your input)').fill('100');
  await expect(page.getByText('$125.00', { exact: true })).toBeVisible();
  await expect(page.getByText('Illustrative subtotal exceeds budget preference.')).toBeVisible();
  await page.getByLabel('Neumae markup (%)').fill('9.99');
  await expect(page.getByRole('button', { name: 'Review stack blueprint' })).toBeDisabled();
  await page.getByRole('button', { name: '10% minimum' }).click();
  await expect(page.getByText('$110.00', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await page.getByRole('button', { name: 'Review stack blueprint' }).click();
  await page.getByRole('button', { name: 'Save stack blueprint' }).click();
  await expect(page.getByRole('heading', { name: 'Production API', exact: true })).toBeVisible();
  await expect(page.getByText('Blueprint only · not deployed · 0.1.0-preview')).toBeVisible();
  await page.getByText('View blueprint topology and update coverage').click();
  await expect(page.getByText('Kubernetes cluster', { exact: true })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Production');
  await expect(page.getByRole('heading', { name: 'Production API', exact: true })).toHaveCount(0);
});
