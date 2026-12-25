import { enterPreviewCredentials } from './support/account';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function signIn(page: Page, id: string) {
  await page.goto('/sign-in');
  await enterPreviewCredentials(page, id);
  await page.waitForURL('**/labs');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Research projects', exact: true })
    .click();
}
async function openProject(page: Page, name: string) {
  await page.getByRole('link', { name, exact: false }).first().click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
async function tab(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Project navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
async function audit(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(r.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
test('public directory filters and private route denial', async ({ page }) => {
  await page.goto('/labs/research');
  await expect(page.getByRole('link', { name: 'Multilingual intelligence' })).toHaveCount(0);
  await expect(page.getByText('Atlas internal research')).toHaveCount(0);
  await page.getByLabel('Search projects').fill('code');
  await expect(page.getByRole('link', { name: 'Efficient inference' })).toHaveCount(0);
  await openProject(page, 'Code quality evaluation');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Log in', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Project navigation' })).toHaveCount(0);
  await page.goto('/labs/research/atlas-private');
  await expect(page.getByRole('heading', { name: 'Research project unavailable' })).toBeVisible();
  await page.goto('/labs/research/efficient-inference/tasks');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
});
test('data contributor collaborates through task board, discussion and document revisions', async ({
  page,
}) => {
  await signIn(page, 'jordan');
  await openProject(page, 'Alignment evaluation');
  await page.getByRole('button', { name: 'Request to join' }).click();
  await expect(page.getByText('Join request pending')).toBeVisible();
  await page.getByRole('link', { name: 'Research projects', exact: true }).first().click();
  await openProject(page, 'Efficient inference');
  await tab(page, 'Tasks');
  await page.getByRole('button', { name: 'Move to Done' }).click();
  await expect(page.getByRole('status')).toContainText('Updated task');
  await tab(page, 'Discussions');
  await page.getByLabel('Reply to Evaluation protocol').fill('Fictional data review completed.');
  await page.getByRole('button', { name: 'Post reply' }).click();
  await expect(page.getByText('Fictional data review completed.')).toBeVisible();
  await tab(page, 'Documents');
  await page.getByLabel('Revise Research notes').fill('New synthetic research notes.');
  await page.getByRole('button', { name: 'Save revision' }).click();
  await expect(page.getByText('Revision 3', { exact: true })).toBeVisible();
  await page.getByText('Revision history (3)').click();
  await expect(page.getByText('Revision 2 · Jordan Lee')).toBeVisible();
  await tab(page, 'Activity');
  await expect(page.getByText('Revised document: Research notes')).toBeVisible();
  await tab(page, 'Settings');
  await expect(page.getByRole('button', { name: 'Save settings' })).toHaveCount(0);
});
test('lead creates scoped project and an experiment draft', async ({ page }) => {
  await signIn(page, 'casey');
  await page.getByRole('link', { name: 'Create project', exact: true }).first().click();
  await page.getByLabel('Project name').fill('Synthetic new project');
  await page.getByLabel('Discovery summary (public-safe)').fill('Fictional comparative research.');
  await page.getByLabel('Objectives').fill('Evaluate hypothetical comparison.');
  await page.getByLabel('Hypothesis', { exact: false }).fill('A fictional hypothesis.');
  await page.getByLabel('Evaluation criteria').fill('Record synthetic evidence.');
  await page.getByRole('button', { name: 'Create preview project' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic new project' })).toBeVisible();
  await tab(page, 'Experiments');
  await page.getByLabel('Experiment title').fill('New comparison');
  await page.getByLabel('Experiment hypothesis').fill('Fictional comparison hypothesis.');
  await page.getByLabel('Methodology / configuration').fill('Fictional paired data');
  await page.getByLabel('Dataset reference & version (metadata only)').fill('Example v0.1');
  await page.getByLabel('Metric and unit').fill('Accuracy (%)');
  await page.getByLabel('Success criteria').fill('At least baseline');
  await page.getByRole('button', { name: 'Create experiment record' }).click();
  await expect(page.getByRole('heading', { name: 'New comparison' })).toBeVisible();
  await page.getByLabel('Transition rationale').fill('Methodology is fictional and complete');
  await page.getByRole('button', { name: 'Record preview transition' }).click();
  await expect(page.getByText('Methodology defined', { exact: true }).first()).toBeVisible();
});
test('seeded team invitation and independent validation by assigned reviewer', async ({ page }) => {
  await signIn(page, 'riley');
  await openProject(page, 'Code quality evaluation');
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(page.getByRole('navigation', { name: 'Project navigation' })).toBeVisible();
  await page.getByRole('link', { name: 'Research projects', exact: true }).first().click();
  await openProject(page, 'Efficient inference');
  await tab(page, 'Experiments');
  await page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'Baseline comparison', exact: true }) })
    .getByRole('link', { name: 'Open experiment' })
    .click();
  await expect(page.getByText('Independent validation', { exact: true }).first()).toBeVisible();
  await page.getByLabel('Next stage').selectOption('Negative results');
  await page.getByLabel('Transition rationale').fill('Illustrative evidence requires a new study.');
  await page.getByRole('button', { name: 'Record preview transition' }).click();
  await expect(page.getByText('Negative results', { exact: true }).first()).toBeVisible();
});
test('research directory and project overview support both themes and mobile', async ({ page }) => {
  await signIn(page, 'jordan');
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await audit(page);
  await openProject(page, 'Efficient inference');
  await audit(page);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Efficient inference' })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await audit(page);
});
