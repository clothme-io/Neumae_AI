import { enterPreviewCredentials } from './support/account';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function signIn(page: Page, identity: string) {
  await page.goto('/sign-in');
  await enterPreviewCredentials(page, identity);
  await page.waitForURL(identity === 'alex' ? '**/personal' : '**/labs');
  if (identity === 'alex') {
    await page.getByRole('button', { name: /^Switch workspace/ }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Explore Labs' }).click();
  }
}
async function enterApplication(page: Page) {
  await page.getByRole('main').getByRole('link', { name: 'Log in', exact: true }).click();
  await enterPreviewCredentials(page, 'alex');
  await expect(page.getByRole('heading', { name: 'Choose your contribution areas' })).toBeVisible();
}
async function continueStep(page: Page) {
  await page.getByRole('button', { name: 'Continue', exact: false }).click();
}
async function audit(page: Page, name: string) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    name,
  ).toEqual([]);
}
test('public landing and data-only application, optional evidence, validation, tracking, withdrawal', async ({
  page,
}) => {
  await page.goto('/contribute');
  await expect(
    page.getByRole('heading', { name: 'Intelligence built by the world, for the world.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /Explore data contributor application/i }).click();
  await enterApplication(page);
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await expect(page.getByLabel('Primary discipline')).toHaveValue('data-contributor');
  await page.getByLabel('Programme invitation code (optional)').fill('FOUNDING-DEMO');
  await continueStep(page);
  await expect(page.getByLabel('Subject expertise')).toBeVisible();
  await expect(page.getByLabel('Engineering expertise')).toHaveCount(0);
  await continueStep(page);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'describe your fictional background',
  );
  await page
    .getByLabel('Background and experience')
    .fill('Fictional mathematics educator and dataset reviewer');
  await continueStep(page);
  await expect(page.getByLabel('Supporting evidence (optional)')).toBeVisible();
  await continueStep(page);
  await page.getByLabel('Contribution interests').fill('Create and validate mathematics examples');
  await continueStep(page);
  await continueStep(page);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Confirm that you understand',
  );
  await page.getByRole('checkbox', { name: 'I understand these preview policies.' }).check();
  await continueStep(page);
  await expect(page.getByText('Open application', { exact: true })).toHaveCount(0);
  await expect(page.getByText('FOUNDING-DEMO', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Submit preview application' }).click();
  await expect(page.getByRole('heading', { name: 'My application' })).toBeVisible();
  await expect(page.getByText('Submitted', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Fictional mathematics educator and dataset reviewer', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Contributor access pending' })).toBeVisible();
  await page.getByRole('link', { name: 'Track application' }).click();
  await page.getByRole('button', { name: 'Withdraw application', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click();
  await expect(page.getByText('Withdrawn', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await signIn(page, 'alex');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'My application', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'No application yet' })).toBeVisible();
});
test('multi-disciplinary application keeps research and engineering fields and supports back', async ({
  page,
}) => {
  await page.goto('/contribute/apply?track=researcher');
  await enterApplication(page);
  await page.getByRole('checkbox', { name: /Engineer/ }).check();
  await page.getByLabel('Primary discipline').selectOption('engineer');
  await continueStep(page);
  await expect(page.getByLabel('Research expertise')).toBeVisible();
  await page.getByLabel('Engineering expertise').selectOption('Distributed systems');
  await page.getByLabel('Programming languages and tools (optional)').fill('Rust and Python');
  await page.getByLabel('Background and experience').fill('Fictional research and engineering');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Primary discipline')).toHaveValue('engineer');
  await continueStep(page);
  await expect(page.getByLabel('Engineering expertise')).toHaveValue('Distributed systems');
  await expect(page.getByLabel('Programming languages and tools (optional)')).toHaveValue(
    'Rust and Python',
  );
  await expect(page.getByLabel('Background and experience')).toHaveValue(
    'Fictional research and engineering',
  );
});
test('application information response and appeal seeded scenarios', async ({ page }) => {
  await signIn(page, 'taylor');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'My application', exact: true })
    .click();
  await page.getByLabel('Response to reviewer').fill('Fictional research example');
  await page.getByRole('button', { name: 'Send preview response' }).click();
  await expect(page.getByText('Under review', { exact: true })).toBeVisible();
  await signIn(page, 'drew');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'My application', exact: true })
    .click();
  await page.getByLabel('Appeal rationale').fill('Reconsider this fictional evidence');
  await page.getByRole('button', { name: 'Request preview appeal' }).click();
  await expect(page.getByText('Appeal requested', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Fictional research example')).toHaveCount(0);
});
test('review access, queue filters, private notes, recusal and independent admission decision', async ({
  page,
}) => {
  await page.goto('/labs/review/contributors');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await enterPreviewCredentials(page, 'jordan');
  await expect(
    page.getByRole('heading', { name: 'Programme review access required' }),
  ).toBeVisible();
  await signIn(page, 'casey');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor review', exact: true })
    .click();
  await page.getByLabel('Search applications').fill('Morgan Ellis');
  await expect(page.getByRole('button', { name: 'Review Sam Rivera' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Review Morgan Ellis' }).click();
  await page.getByLabel('Fictional review message').fill('Private fictional assessment');
  await page.getByRole('button', { name: 'Record private note' }).click();
  await expect(page.getByText('Private fictional assessment', { exact: true })).toBeVisible();
  await page.getByLabel('Fictional review message').fill('Fictional recommendation');
  await page.getByRole('button', { name: 'Submit recommendation' }).click();
  await expect(page.getByRole('button', { name: 'Record preview decision' })).toHaveCount(0);
  await expect(
    page.getByText('A different authorized reviewer must record the admission decision.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close review' }).click();
  await page.getByLabel('Search applications').fill('Sam Rivera');
  await page.getByRole('button', { name: 'Review Sam Rivera' }).click();
  await page
    .getByLabel('Applicant-facing decision rationale')
    .fill('Independent fictional admission decision');
  await page.getByRole('button', { name: 'Record preview decision' }).click();
  await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Close review' }).click();
  await page.getByLabel('Search applications').fill('Avery Singh');
  await page.getByRole('button', { name: 'Review Avery Singh' }).click();
  await page.getByRole('button', { name: 'Assign reviewer' }).click();
  await page.getByRole('button', { name: 'Disclose conflict and recuse' }).click();
  await page.getByRole('button', { name: 'Confirm recusal' }).click();
  await expect(page.getByText('Record no longer available')).toBeVisible();
});
test('invitation drafts and role-specific profile preferences', async ({ page }) => {
  await signIn(page, 'casey');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor review', exact: true })
    .click();
  await page.getByLabel('Fictional email').fill('early@example.test');
  await page.getByLabel('Invitation discipline').selectOption('engineer');
  await page.getByRole('button', { name: 'Create draft invitation' }).click();
  await expect(page.getByText('early@example.test', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Revoke early@example.test' }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'early@example.test' }).getByText('Revoked'),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Inference optimization' })).toBeVisible();
  await signIn(page, 'riley');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Model evaluation' })).toBeVisible();
  await signIn(page, 'jordan');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Dataset creation' })).toBeVisible();
  await page.getByRole('link', { name: 'My profile' }).click();
  await page.getByLabel('Biography').fill('Fictional contributor biography');
  await page.getByRole('checkbox', { name: /Show this profile publicly/ }).check();
  await page.getByRole('button', { name: 'Save profile preferences' }).click();
  await expect(page.getByText('Profile preferences saved locally.')).toBeVisible();
  await expect(page.getByText('Public preference', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('paragraph').filter({ hasText: 'Fictional contributor biography' }),
  ).toBeVisible();
});
for (const theme of ['light', 'dark'] as const) {
  test(`${theme} public programme, application and admitted dashboard accessibility smoke`, async ({
    page,
  }) => {
    await page.goto('/contribute');
    await page
      .getByRole('button', { name: theme === 'light' ? 'Light theme' : 'Dark theme' })
      .click();
    await audit(page, 'programme');
    await page.getByRole('link', { name: 'Apply to contribute' }).click();
    await enterApplication(page);
    await audit(page, 'application');
    await signIn(page, 'jordan');
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Contributor dashboard', exact: true })
      .click();
    await audit(page, 'dashboard');
    await signIn(page, 'casey');
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Contributor review', exact: true })
      .click();
    await audit(page, 'review queue');
  });
}
test('mobile programme and form stay within viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/contribute');
  const check = () =>
    expect(
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).resolves.toBe(true);
  await check();
  await page.getByRole('link', { name: 'Apply to contribute' }).click();
  await enterApplication(page);
  await check();
  await continueStep(page);
  await check();
});
