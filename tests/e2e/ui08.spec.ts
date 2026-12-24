import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function nav(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
async function signIn(page: Page, id: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Demo identity').selectOption(id);
  await page.getByRole('button', { name: 'Enter demo workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Workspaces', exact: true })).toBeVisible();
  await nav(page, 'Datasets');
}
async function openDataset(page: Page, name: string) {
  await page.getByRole('link', { name, exact: false }).first().click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
async function section(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Dataset sections' })
    .getByRole('link', { name, exact: true })
    .click();
}
async function projectTab(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Project navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
async function audit(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}
async function mathOwner(page: Page) {
  await signIn(page, 'casey');
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Research Collective/ })
    .click();
  await nav(page, 'Datasets');
  await openDataset(page, 'Mathematical reasoning');
}
test('public dataset registry exposes published examples only and denies private or drafts', async ({
  page,
}) => {
  await page.goto('/labs/datasets');
  await expect(page.getByRole('link', { name: 'Mathematical reasoning' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Atlas internal reference' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Scientific explanations' })).toHaveCount(0);
  await page.getByLabel('Search datasets').fill('no matching dataset');
  await expect(page.getByText('No matching datasets')).toBeVisible();
  await page.getByLabel('Search datasets').fill('mathematical');
  await openDataset(page, 'Mathematical reasoning');
  await section(page, 'Records');
  await expect(page.getByText('What is 2 + 3?', { exact: true })).toBeVisible();
  await expect(page.getByText('What is 9 minus 4?', { exact: true })).toHaveCount(0);
  await page.goto('/labs/datasets/atlas-private-data');
  await expect(page.getByRole('heading', { name: 'Dataset unavailable' })).toBeVisible();
  await page.goto('/labs/datasets/math-reasoning/studio');
  await expect(page.getByRole('heading', { name: 'Dataset section unavailable' })).toBeVisible();
});
test('Jordan creates no-code knowledge, submits for independent review and tracks attribution', async ({
  page,
}) => {
  await signIn(page, 'jordan');
  await openDataset(page, 'Mathematical reasoning');
  await section(page, 'Knowledge Studio');
  const form = page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'Create knowledge example', exact: true }) });
  await form.getByLabel('Question or instruction').fill('Explain fictional concept Gamma');
  await form.getByLabel('Expected response').fill('Fictional explanation response');
  await form.getByLabel('Supporting explanation').fill('A fictional subject expert example.');
  await form.getByLabel('Fictional source / provenance').fill('Synthetic source only.');
  await form.getByLabel('Rights declaration (preview only)').selectOption('original');
  await form.getByRole('button', { name: 'Save draft example' }).click();
  const created = page.locator('.research-form-card').filter({
    has: page.getByRole('heading', { name: 'Explain fictional concept Gamma', exact: true }),
  });
  await expect(created.getByText('Draft', { exact: true })).toBeVisible();
  await created.getByRole('button', { name: 'Submit for review' }).click();
  await created.getByRole('button', { name: 'Run structural validation' }).click();
  await expect(created.getByText('Independent review', { exact: true }).first()).toBeVisible();
  await expect(created.getByRole('button', { name: 'Record decision' })).toHaveCount(0);
  await nav(page, 'Datasets');
  await page.getByRole('link', { name: 'My contributions', exact: true }).click();
  await expect(page.getByText('Explain fictional concept Gamma')).toBeVisible();
  await expect(page.getByText('Efficient inference · v1.0 (referenced)')).toBeVisible();
});
test('create community dataset, preview bounded import and save local draft examples', async ({
  page,
}) => {
  await signIn(page, 'jordan');
  await page.getByRole('link', { name: 'Create dataset', exact: true }).first().click();
  await page.getByLabel('Dataset name').fill('Fictional science examples');
  await page
    .getByLabel('Discovery summary (public-safe)')
    .fill('Fictional educational examples for review.');
  await page.getByLabel('Visibility', { exact: true }).selectOption('community');
  await page.getByRole('radio', { name: /Import sample data/ }).check();
  await page.getByRole('checkbox', { name: 'I will use fictional information only.' }).check();
  await page.getByRole('button', { name: 'Create preview dataset' }).click();
  await expect(page.getByRole('heading', { name: 'Fictional science examples' })).toBeVisible();
  await page.getByRole('checkbox', { name: /I confirm this file/ }).check();
  await page
    .getByLabel('Fictional sample file')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await expect(page.getByText('Malformed JSON or JSONL.')).toBeVisible();
  await page.getByRole('button', { name: 'Use built-in CSV example' }).click();
  await expect(page.getByText('2 valid structured rows')).toBeVisible();
  await page
    .getByLabel('Fictional source / provenance')
    .fill('Synthetic CSV created for demonstration.');
  await page.getByLabel('Rights declaration (preview only)').selectOption('original');
  await page.getByRole('button', { name: 'Create draft examples' }).click();
  await expect(page.getByText(/Created 2 local draft examples/)).toBeVisible();
  await section(page, 'Knowledge Studio');
  await expect(page.getByRole('heading', { name: 'Explain a fictional concept A' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Explain a fictional concept B' })).toBeVisible();
});
test('assigned reviewer independently approves seeded example', async ({ page }) => {
  await signIn(page, 'riley');
  await page.getByRole('link', { name: 'Review queue', exact: true }).click();
  await page.getByRole('link', { name: 'Open assigned review' }).click();
  const card = page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'What is 9 minus 4?', exact: true }) });
  await card.getByLabel('Review outcome').selectOption('Approved');
  await card.getByLabel('Decision rationale').fill('Fictional provenance and quality reviewed.');
  await card.getByRole('checkbox', { name: /I have reviewed/ }).check();
  await card.getByRole('button', { name: 'Record decision' }).click();
  await expect(card.getByText('Approved', { exact: true }).first()).toBeVisible();
});
test('publish immutable snapshot, pin exact version to draft, withdraw version and retain blocked reference', async ({
  page,
}) => {
  await mathOwner(page);
  await section(page, 'Versions');
  await page
    .getByLabel('Version change summary')
    .fill('Publish independently approved fictional example.');
  await page.getByRole('checkbox', { name: /Publish this fictional immutable/ }).check();
  await page.getByRole('button', { name: 'Publish preview version' }).click();
  await expect(page.getByRole('heading', { name: 'v2.0', exact: true })).toBeVisible();
  await expect(page.getByText('1 added', { exact: true })).toBeVisible();
  await section(page, 'Records');
  await expect(page.getByText('3 matching records')).toBeVisible();
  await page.getByLabel('Dataset version').selectOption({ label: 'v1.0 · Published' });
  await expect(page.getByText('2 matching records')).toBeVisible();
  await nav(page, 'Research projects');
  await page.getByRole('link', { name: 'Efficient inference', exact: false }).first().click();
  await projectTab(page, 'Experiments');
  await page.getByLabel('Experiment title').fill('Dataset-linked fictional test');
  await page.getByLabel('Experiment hypothesis').fill('Test a fictional comparison.');
  await page.getByRole('button', { name: 'Create experiment record' }).click();
  await expect(page.getByRole('heading', { name: 'Dataset-linked fictional test' })).toBeVisible();
  await page
    .getByLabel('Eligible dataset version and purpose')
    .selectOption({ label: 'Mathematical reasoning · v2.0 · evaluation' });
  await page.getByRole('button', { name: 'Pin dataset version' }).click();
  await expect(page.getByText('Mathematical reasoning · v2.0', { exact: true })).toBeVisible();
  await nav(page, 'Datasets');
  await openDataset(page, 'Mathematical reasoning');
  await section(page, 'Versions');
  const version = page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'v2.0', exact: true }) });
  await version.getByText('Withdraw this version').click();
  await version.getByLabel('Withdrawal reason').fill('Fictional rights dispute.');
  await version.getByRole('checkbox', { name: 'Block this version from future use.' }).check();
  await version.getByRole('button', { name: 'Withdraw version' }).click();
  await expect(version.getByText('Withdrawn', { exact: true })).toBeVisible();
  await nav(page, 'Research projects');
  await page.getByRole('link', { name: 'Efficient inference', exact: false }).first().click();
  await projectTab(page, 'Experiments');
  await page
    .locator('.research-form-card')
    .filter({
      has: page.getByRole('heading', { name: 'Dataset-linked fictional test', exact: true }),
    })
    .getByRole('link', { name: 'Open experiment' })
    .click();
  await expect(page.getByText('Use blocked', { exact: true })).toBeVisible();
  await expect(
    page
      .getByLabel('Eligible dataset version and purpose')
      .getByRole('option', { name: 'Mathematical reasoning · v2.0 · evaluation' }),
  ).toHaveCount(0);
});
test('dataset directory and Knowledge Studio accessible in light, dark and mobile', async ({
  page,
}) => {
  await signIn(page, 'jordan');
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await audit(page);
  await openDataset(page, 'Mathematical reasoning');
  await section(page, 'Knowledge Studio');
  await audit(page);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Knowledge Studio' })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await audit(page);
});
