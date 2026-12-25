import { enterPreviewCredentials } from './support/account';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function enter(page: Page, identity: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page, identity);
  await page.waitForURL('**/labs');
}
async function audit(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(r.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
for (const theme of ['Light', 'Dark']) {
  test(`authorized browser experiment walkthrough in ${theme.toLowerCase()} theme`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: theme === 'Light' ? 1440 : 390, height: 900 });
    await enter(page, 'casey');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await page.getByRole('link', { name: 'Continue browser experiment' }).click();
    const workbench = page.getByRole('region', { name: 'Browser research workspace' });
    await expect(workbench).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Browser evaluation walkthrough' }),
    ).toBeVisible();
    await expect(workbench.getByText('Local simulation')).toBeVisible();
    await workbench.getByRole('button', { name: 'Parameters' }).click();
    await expect(workbench.getByText('Embedding example')).toBeVisible();
    await workbench.getByRole('button', { name: 'Notebook' }).click();
    await workbench.getByLabel('Session notes').fill('Fictional observations only.');
    await workbench.getByRole('button', { name: 'Run simulation' }).click();
    await expect(workbench.getByText('Run 1 · Completed')).toBeVisible({ timeout: 10000 });
    await workbench.getByRole('button', { name: 'Inspect example output' }).click();
    await expect(
      workbench.getByLabel('Local reproducibility summary (copy text if needed)'),
    ).toHaveValue(/Fictional observations only/);
    await expect(page.getByRole('heading', { name: 'Record synthetic results' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recorded evidence' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await audit(page);
  });
}
test('interrupt, cancel and retry without recording evidence', async ({ page }) => {
  await enter(page, 'casey');
  await page.getByRole('link', { name: 'Continue browser experiment' }).click();
  const w = page.getByRole('region', { name: 'Browser research workspace' });
  await w.getByRole('button', { name: 'Run simulation' }).click();
  await w.getByRole('button', { name: 'Cancel simulation' }).click();
  await expect(w.getByText('Run 1 · Cancelled')).toBeVisible();
  await w.getByLabel('Walkthrough scenario').selectOption('interrupted');
  await w.getByRole('button', { name: 'Run again' }).click();
  await expect(w.getByText('Run 2 · Interrupted')).toBeVisible({ timeout: 10000 });
  await w.getByRole('button', { name: 'Evaluation' }).click();
  await expect(w.getByText('Complete a successful simulation')).toBeVisible();
  await w.getByLabel('Walkthrough scenario').selectOption('complete');
  await w.getByRole('button', { name: 'Run again' }).click();
  await expect(w.getByText('Run 3 · Completed')).toBeVisible({ timeout: 10000 });
  await w.getByText('Previous local runs (2)').click();
  await expect(w.getByText('Run 1 · Cancelled')).toBeVisible();
  await expect(w.getByText('Run 2 · Interrupted')).toBeVisible();
});
for (const identity of ['jordan', 'riley']) {
  test(`${identity} can inspect the experiment but not execute a walkthrough`, async ({ page }) => {
    await enter(page, identity);
    await expect(page.getByRole('link', { name: 'Continue browser experiment' })).toHaveCount(0);
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Research projects', exact: true })
      .click();
    await page.getByRole('link', { name: 'Efficient inference', exact: false }).first().click();
    await page
      .getByRole('navigation', { name: 'Project navigation' })
      .getByRole('link', { name: 'Experiments' })
      .click();
    await page.getByRole('link', { name: 'Open research workspace' }).click();
    const w = page.getByRole('region', { name: 'Browser research workspace' });
    await expect(w.getByText('Read-only workspace')).toBeVisible();
    await expect(w.getByRole('button', { name: 'Run simulation' })).toHaveCount(0);
    await expect(w.getByRole('button', { name: 'Notebook' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Methodology' })).toBeVisible();
  });
}
test('anonymous direct experiment URL is denied', async ({ page }) => {
  await page.goto('/labs/research/efficient-inference/experiments/browser-evaluation');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Browser research workspace' })).toHaveCount(0);
});
