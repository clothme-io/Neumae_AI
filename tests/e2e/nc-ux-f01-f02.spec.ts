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
  await page.getByLabel('Project name').fill('Deployment demo');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(page.getByRole('heading', { name: 'Deployment demo', exact: true })).toBeVisible();
}
test('saved plans appear as not deployed and scope to project, environment and service', async ({
  page,
}) => {
  await enterProject(page);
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
  await page.getByLabel('Template instance name').fill('Example site');
  await page.getByLabel('Monthly budget preference (USD)').fill('30');
  await page.getByRole('button', { name: 'Save template plans' }).click();
  await expect(
    page.getByRole('button', { name: /Example site \/ Application Plan only/ }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Deployments', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Deployments', exact: true })).toBeVisible();
  await expect(page.getByText('Not deployed', { exact: true })).toHaveCount(3);
  await page
    .getByLabel('Service', { exact: true })
    .selectOption({ label: 'Example site / Application' });
  await expect(page.getByText('Not deployed', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Local project activity' })).toHaveCount(0);
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Production');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Production$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await expect(page.getByText('No saved plans in this selection')).toBeVisible();
  await expect(page.getByText('Not deployed', { exact: true })).toHaveCount(0);
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Development');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Development$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await page.getByRole('link', { name: 'Example site / Application', exact: true }).click();
  await page.getByRole('link', { name: 'Deployment activity', exact: true }).click();
  await expect(page.getByText('Not deployed', { exact: true })).toHaveCount(1);
});
test('example lifecycle is opt-in, reaches terminal states and resets on selection change', async ({
  page,
}) => {
  await enterProject(page);
  await page.getByRole('link', { name: 'Deployments', exact: true }).last().click();
  await expect(page.getByText('Fictional deployment example', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Explore example lifecycle' }).click();
  await expect(page.getByRole('heading', { name: 'Queued', exact: true })).toBeVisible();
  const next = page.getByRole('button', { name: 'Next example step' });
  await next.click();
  await next.click();
  await next.click();
  await expect(page.getByRole('heading', { name: 'Completed', exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
  await page.getByLabel('Example scenario').selectOption('Provisioning failure');
  await next.click();
  await next.click();
  await expect(page.getByRole('heading', { name: 'Failed', exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
  await page.getByLabel('Example scenario').selectOption('Cancelled job');
  for (let i = 0; i < 4; i++) await next.click();
  await expect(page.getByRole('heading', { name: 'Cancelled', exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await expect(async () => {
    await page.getByLabel('Environment', { exact: true }).selectOption('Development');
    await expect(page.getByRole('link', { name: 'Back to project', exact: true })).toHaveAttribute(
      'href',
      /environment=Development$/,
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10000 });
  await expect(page.getByText('Fictional deployment example', { exact: true })).toHaveCount(0);
  await expect(page.getByText('No saved plans in this selection')).toBeVisible();
});
