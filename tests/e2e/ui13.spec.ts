import { enterPreviewCredentials } from './support/account';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function enter(page: Page, identity: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page, identity);
  await expect(page).toHaveURL(/\/labs$/);
}
async function nav(page: Page, label: string) {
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
for (const theme of ['Light', 'Dark']) {
  test(`proposal directory and detail in ${theme.toLowerCase()} theme`, async ({ page }) => {
    await page.setViewportSize({ width: theme === 'Light' ? 1440 : 390, height: 900 });
    await enter(page, 'casey');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    if (theme === 'Dark') await page.getByRole('button', { name: 'Open menu' }).click();
    await nav(page, 'Improvement proposals');
    await expect(
      page.getByRole('heading', { name: 'Improvement proposals', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Search proposals').fill('baseline');
    await expect(
      page.getByRole('heading', { name: 'Standardized baseline comparison' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Confidential evaluation isolation review' }),
    ).toHaveCount(0);
    await audit(page);
    await page.getByRole('link', { name: /Standardized baseline comparison/ }).click();
    await expect(
      page.getByRole('heading', { name: 'Standardized baseline comparison' }),
    ).toBeVisible();
    await expect(page.getByText('Publication / release', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Independent scientific review' })).toHaveCount(
      0,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await audit(page);
  });
}
test('Casey creates a proposal from an experiment, revises it and requests triage', async ({
  page,
}) => {
  await enter(page, 'casey');
  await nav(page, 'Research projects');
  await page.getByRole('link', { name: 'Efficient inference', exact: false }).first().click();
  await page
    .getByRole('navigation', { name: 'Project navigation' })
    .getByRole('link', { name: 'Experiments' })
    .click();
  await page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'Baseline comparison', exact: true }) })
    .getByRole('link', { name: 'Open experiment', exact: true })
    .click();
  await page.getByRole('link', { name: 'Create proposal from experiment' }).click();
  await expect(page.getByLabel('Evidence reference')).toHaveValue('experiment:baseline-comparison');
  await page.getByLabel('Proposal title').fill('Fictional paired evaluation improvement');
  await page.getByLabel('Independent reviewer (preview)').selectOption('riley');
  for (const label of [
    'Problem statement',
    'Proposed solution',
    'Technical rationale',
    'Expected measurable benefits',
    'Related research and alternatives',
    'Compatibility and migration',
    'Security, privacy and safety',
    'Compute and resource requirements',
    'Experimentation and evaluation methodology',
    'Intellectual property and data rights',
    'Limitations and failure conditions',
  ])
    await page
      .getByRole('textbox', { name: label, exact: true })
      .fill('Fictional proposal content for review.');
  await page.getByRole('button', { name: 'Save proposal draft' }).click();
  await expect(
    page.getByRole('heading', { name: 'Fictional paired evaluation improvement' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Revise proposal' }).click();
  await page.getByLabel('Proposal title').fill('Revised fictional evaluation');
  await page.getByRole('button', { name: 'Save revision' }).click();
  await expect(page.getByRole('heading', { name: 'Revised fictional evaluation' })).toBeVisible();
  await page.getByRole('button', { name: 'Close revision editor' }).click();
  await page.getByLabel('Next proposal stage').selectOption('Technical triage');
  await page.getByLabel('Decision rationale').fill('Request independent fictional triage.');
  await page.getByRole('button', { name: 'Record proposal transition' }).click();
  await expect(page.getByText('Recorded preview transition: Technical triage.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Independent scientific review' })).toHaveCount(0);
});
test('Riley validates linked experiment first, then records independent recommendation', async ({
  page,
}) => {
  await enter(page, 'riley');
  await page.getByRole('link', { name: /Scientific review queue/ }).click();
  await page.getByRole('link', { name: /Standardized baseline comparison/ }).click();
  await expect(page.getByText('Evidence gate not met', { exact: true })).toBeVisible();
  await expect(
    page
      .getByLabel('Next proposal stage')
      .locator('option', { hasText: 'Technical recommendation' }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'Inspect linked evidence' }).click();
  await page.getByLabel('Next stage').selectOption('Validated');
  await page.getByLabel('Transition rationale').fill('Reviewed fictional experiment evidence.');
  await page.getByRole('button', { name: 'Record preview transition' }).click();
  await nav(page, 'Improvement proposals');
  await page.getByRole('link', { name: /Standardized baseline comparison/ }).click();
  await expect(page.getByText('Preview evidence eligible')).toBeVisible();
  await page.getByLabel('Next proposal stage').selectOption('Technical recommendation');
  await page.getByLabel('Decision rationale').fill('Reviewed all fictional scientific criteria.');
  await page.getByRole('button', { name: 'Record proposal transition' }).click();
  await expect(
    page.getByText('Complete all independent scientific review criteria.'),
  ).toBeVisible();
  for (const check of [
    'Methodology and comparison',
    'Reproducibility and limitations',
    'Compatibility and regression risks',
    'Rights, privacy and safety',
  ])
    await page.getByRole('checkbox', { name: check }).check();
  await page.getByRole('button', { name: 'Record proposal transition' }).click();
  await expect(
    page.getByText(
      'Recommendation recorded. Formal technical decision, integrated testing and release authorization remain pending.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record proposal transition' })).toHaveCount(0);
});
test('Jordan cannot see confidential proposal and may participate in community discussion', async ({
  page,
}) => {
  await enter(page, 'jordan');
  await nav(page, 'Improvement proposals');
  await expect(
    page.getByRole('link', { name: /Confidential evaluation isolation review/ }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: /Document evaluation dataset provenance/ }).click();
  await expect(page.getByText('Mathematical reasoning · v1', { exact: true })).toBeVisible();
  await page.getByLabel('Discussion note').fill('Fictional data provenance discussion.');
  await page.getByRole('button', { name: 'Post discussion note' }).click();
  await expect(
    page.getByText('Fictional data provenance discussion.', { exact: true }),
  ).toBeVisible();
  await page.goto('/labs/proposals/NIP-0003');
  await expect(page).toHaveURL('/sign-in?next=%2Flabs%2Fproposals');
  await enterPreviewCredentials(page, 'jordan');
  await expect(page).toHaveURL('/labs/proposals');
  await expect(
    page.getByRole('link', { name: /Confidential evaluation isolation review/ }),
  ).toHaveCount(0);
});
test('guest cannot inspect direct proposal URL', async ({ page }) => {
  await page.goto('/labs/proposals/NIP-0001');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
});
