import { enterPreviewCredentials } from './support/account';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function enter(page: Page, identity: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page, identity);
  await expect(page).toHaveURL(/\/labs$/);
}
async function sidebar(page: Page, label: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: label, exact: true })
    .click();
}
async function audit(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(r.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
const checks = [
  'Reproducible integrated evaluation',
  'Regression and compatibility',
  'Safety, privacy and security',
  'Data rights and licensing',
  'Model card and attribution',
  'Checkpoint retention and rollback',
];
test('Casey creates and submits a versioned candidate from a recommended proposal in light mode', async ({
  page,
}) => {
  await enter(page, 'casey');
  await page.getByRole('button', { name: 'Light theme' }).click();
  await sidebar(page, 'Improvement proposals');
  await page.getByRole('link', { name: /Paired evaluation coverage protocol/ }).click();
  await page.getByRole('link', { name: 'Prepare release candidate' }).click();
  await expect(
    page.getByRole('checkbox', { name: /Paired evaluation coverage protocol/ }),
  ).toBeChecked();
  await page.getByRole('checkbox', { name: /Response format consistency/ }).check();
  await page
    .getByRole('textbox', { name: 'Integration plan', exact: true })
    .fill('Combine the example paired coverage change.');
  await page
    .getByRole('textbox', { name: 'Checkpoint retention and rollback plan', exact: true })
    .fill('Keep the fictional baseline and revert the example.');
  await page.getByRole('button', { name: 'Create release candidate draft' }).click();
  await expect(page.getByRole('heading', { name: 'Text reference · v0.3-rc.1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Response format consistency' })).toBeVisible();
  await expect(page.getByText('Contributors: Casey Chen, Jordan Lee')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Integration rationale' })
    .fill('Synthetic integration handoff.');
  await page.getByRole('button', { name: 'Submit candidate for evaluation' }).click();
  await expect(page.getByText('This step belongs to a different preview role.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Independent integrated evaluation' }),
  ).toHaveCount(0);
  await audit(page);
});
test('Riley reviews a regression in dark mobile and cannot authorize publication', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await enter(page, 'riley');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await sidebar(page, 'Release management');
  await expect(
    page.getByRole('heading', { name: 'Release management', exact: true }),
  ).toBeVisible();
  await audit(page);
  await page.getByRole('link', { name: /RC-0001/ }).click();
  await page.getByLabel('Synthetic comparison scenario').selectOption('regression');
  await expect(page.getByText('Regression', { exact: true })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Evaluation rationale' })
    .fill('Fictional regression recorded.');
  await page.getByRole('button', { name: 'Record integrated evaluation' }).click();
  await expect(
    page.getByText('Complete all six integrated review checks before recording an outcome.'),
  ).toBeVisible();
  for (const check of checks)
    await page.getByRole('checkbox', { name: check, exact: true }).check();
  await page.getByRole('button', { name: 'Record integrated evaluation' }).click();
  await expect(page.getByText('Candidate blocked by regression')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record preview release decision' })).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
});
test('Morgan has a separate release review and can simulate authorization but not publish', async ({
  page,
}) => {
  await enter(page, 'morgan');
  await page.getByRole('link', { name: 'Open release management' }).click();
  await page.getByRole('link', { name: /RC-0002/ }).click();
  await expect(page.getByRole('heading', { name: 'Separate release review' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Preview decision' }).selectOption('authorize-preview');
  await page
    .getByRole('textbox', { name: 'Release decision rationale' })
    .fill('Fictional review of integrated gates.');
  await page.getByRole('button', { name: 'Record preview release decision' }).click();
  await expect(page.getByText('Actual release remains locked.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /publish/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View proposal' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Baseline documentation' }).click();
  await expect(page.getByText('Not released', { exact: true }).first()).toBeVisible();
});
test('guest and ungranted personal users cannot access release dossiers', async ({ page }) => {
  await page.goto('/labs/releases/RC-0001');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await enterPreviewCredentials(page, 'jordan');
  await expect(page).toHaveURL('/labs/releases');
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Release management' }),
  ).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Release management unavailable' })).toBeVisible();
});

test('Riley records passing synthetic evaluation separately from release authorization', async ({
  page,
}) => {
  await enter(page, 'riley');
  await sidebar(page, 'Release management');
  await page.getByRole('link', { name: /RC-0001/ }).click();
  await page
    .getByRole('textbox', { name: 'Evaluation rationale' })
    .fill('Synthetic integrated evidence reviewed.');
  for (const check of checks)
    await page.getByRole('checkbox', { name: check, exact: true }).check();
  await page.getByRole('button', { name: 'Record integrated evaluation' }).click();
  await expect(
    page.getByText('Synthetic evaluation recorded. Separate release review remains.'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recorded comparison' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record preview release decision' })).toHaveCount(
    0,
  );
});
