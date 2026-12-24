import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('filters by release stage and navigates versioned evidence, licensing and history', async ({
  page,
}) => {
  await page.goto('/labs/models');
  await page.getByLabel('Release stage').selectOption('Candidate');
  await page.getByRole('button', { name: 'Filter' }).click();
  await expect(page.getByRole('heading', { name: 'Code reference' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Text reference' })).toHaveCount(0);
  await page.getByRole('link', { name: /Code reference/ }).click();
  await expect(page.getByText('Not released', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Release readiness' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Model release information' });
  await nav.getByRole('link', { name: 'Model card' }).click();
  await expect(page.getByRole('heading', { name: 'Architecture & training' })).toBeVisible();
  await nav.getByRole('link', { name: 'Evaluations' }).click();
  await expect(page.getByText('No measured benchmark results')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Evaluation evidence' })).toBeVisible();
  await nav.getByRole('link', { name: 'Licensing' }).click();
  await expect(page.getByText('Not assigned')).toBeVisible();
  await nav.getByRole('link', { name: 'Versions' }).click();
  await page.getByRole('link', { name: 'View v0.0.1' }).click();
  await expect(page.getByText('v0.0.1', { exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Evaluations' }).click();
  await expect(page.getByRole('heading', { name: 'No evaluation records' })).toBeVisible();
  await page.getByRole('link', { name: 'Preview playground' }).click();
  await expect(page.getByText('Preview unavailable', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run preview' })).toBeDisabled();
});
test('scripted playground supports run, cancel, retry, unavailable modalities and reset', async ({
  page,
}) => {
  await page.goto('/labs/playground?model=text-reference&version=0.1');
  await expect(page.getByText('No live inference')).toBeVisible();
  await page.getByRole('button', { name: 'Explain a concept' }).click();
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText('Stopped', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Scripted output')).toContainText('A neural network');
  await page.getByLabel('Test scenario').selectOption('failure');
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Simulated response failure.', { exact: false })).toBeVisible();
  await page.getByLabel('Test scenario').selectOption('limit');
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Simulated preview limit reached.', { exact: false })).toBeVisible();
  await page.getByLabel('Test scenario').selectOption('success');
  await page.getByLabel('Model and version').selectOption('vision-reference:0.1');
  await expect(page.getByRole('button', { name: 'Run preview' })).toBeDisabled();
  await expect(page.getByText('Preview unavailable', { exact: true })).toBeVisible();
  await page.getByLabel('Model and version').selectOption('code-reference:0.1');
  await page.getByLabel('Your prompt').fill('A fictional custom prompt');
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Scripted output')).toContainText('not processed by a model');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByLabel('Your prompt')).toHaveValue('');
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
});
test('model changes discard pending response and unknown versions are not found', async ({
  page,
}) => {
  await page.goto('/labs/playground');
  await page.getByRole('button', { name: 'Explain a concept' }).click();
  await page.getByRole('button', { name: 'Run preview' }).click();
  await page.getByLabel('Model and version').selectOption('code-reference:0.1');
  await expect(page.getByLabel('Your prompt')).toHaveValue('');
  await expect(page.getByLabel('Scripted output')).toContainText('will appear here');
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Write a function' }).click();
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Scripted output')).toContainText('function add');
  const response = await page.goto('/labs/models/text-reference?version=missing');
  expect(response?.status()).toBe(404);
});
async function audit(page: Page, name: string) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    name,
  ).toEqual([]);
}
for (const theme of ['light', 'dark'] as const) {
  test(`${theme} model release and playground accessibility smoke`, async ({ page }) => {
    await page.goto('/labs/models/text-reference');
    await page
      .getByRole('button', { name: theme === 'light' ? 'Light theme' : 'Dark theme' })
      .click();
    await audit(page, 'release overview');
    await page
      .getByRole('navigation', { name: 'Model release information' })
      .getByRole('link', { name: 'Evaluations' })
      .click();
    await audit(page, 'evaluations');
    await page.getByRole('link', { name: 'Preview playground' }).click();
    await audit(page, 'playground');
  });
}
test('mobile registry, release and playground avoid page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labs/models');
  const check = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  await check();
  await page.getByRole('link', { name: /Text reference/ }).click();
  await check();
  await page.getByRole('link', { name: 'Preview playground' }).click();
  await check();
  await page.getByRole('button', { name: 'Summarize text' }).click();
  await page.getByRole('button', { name: 'Run preview' }).click();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await check();
});
