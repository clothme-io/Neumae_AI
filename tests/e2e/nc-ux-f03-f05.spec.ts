import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';
async function enterProject(page: Page) {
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
  await page.getByLabel('Project name').fill('Transparent pricing');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(
    page.getByRole('heading', { name: 'Transparent pricing', exact: true }),
  ).toBeVisible();
}
test('manual provider comparison displays separate fees and carries only the valid markup preference into plan', async ({
  page,
}) => {
  await enterProject(page);
  await page.getByRole('link', { name: 'Marketplace', exact: true }).last().click();
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByRole('button', { name: 'Compare Hetzner', exact: true }).click();
  await page.getByRole('button', { name: 'Compare Hostinger', exact: true }).click();
  await page.getByLabel('Hetzner monthly provider cost (USD, your input)').fill('100');
  await page.getByLabel('Hostinger monthly provider cost (USD, your input)').fill('80');
  await expect(page.getByText('$110.00', { exact: true })).toBeVisible();
  await expect(page.getByText('$88.00', { exact: true })).toBeVisible();
  await page.getByLabel('Neumae markup (%)').fill('20');
  await expect(page.getByText('$120.00', { exact: true })).toBeVisible();
  await expect(page.getByText('$96.00', { exact: true })).toBeVisible();
  await page.getByLabel('Neumae markup (%)').fill('9.99');
  await expect(page.getByRole('button', { name: 'Continue to configuration' })).toBeDisabled();
  await page.getByRole('button', { name: '15%', exact: true }).click();
  await page.getByRole('button', { name: 'Select Hetzner preference' }).click();
  await expect(page.getByText('$115.00', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await page.getByRole('button', { name: 'Continue to configuration' }).click();
  await page.getByLabel('Service name').fill('Server plan');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('Neumae markup (%)')).toHaveValue('15');
  await expect(page.getByLabel('Provider preference')).toHaveValue('Hetzner');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await page.getByRole('button', { name: 'Configuration', exact: true }).click();
  await expect(page.getByText('15%', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Management', exact: true }).click();
  await page.getByRole('button', { name: 'Explore example controls' }).click();
  await page.getByRole('button', { name: 'Start example', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Delete example', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Stop example', exact: true }).click();
  await page.getByRole('button', { name: 'Resize example', exact: true }).click();
  await expect(page.getByText('Example resized to Medium')).toBeVisible();
  await page.getByRole('button', { name: 'Delete example', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm example deletion', exact: true }).click();
  await expect(page.getByText('Example deleted', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await expect(page.getByText('Not deployed', { exact: true })).toBeVisible();
});
test('contributor submission is local only and never publishes', async ({ page }) => {
  await enterProject(page);
  await page.getByRole('link', { name: 'Templates', exact: true }).last().click();
  await page.getByRole('button', { name: 'Contribute a template', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save submission draft' })).toBeDisabled();
  await page.getByLabel('Template title').fill('My backend recipe');
  await page.getByLabel('What does this template do?').fill('A reusable web stack');
  await page.getByLabel('Proposed default markup (%)').fill('25');
  await expect(page.getByRole('button', { name: 'Save submission draft' })).toBeDisabled();
  await page
    .getByLabel('Update and maintenance coverage')
    .fill('Security and compatibility updates');
  await page.getByRole('button', { name: 'Save submission draft' }).click();
  await expect(page.getByText('Proposed default markup: 25% · customer minimum 10%')).toBeVisible();
  await expect(
    page.getByText('Local submission draft saved. It has not been submitted or published.'),
  ).toBeVisible();
  await expect(page.getByText('Not assessed', { exact: true })).toHaveCount(5);
  await page.getByRole('button', { name: 'Browse templates', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My backend recipe', exact: true })).toHaveCount(
    0,
  );
});
