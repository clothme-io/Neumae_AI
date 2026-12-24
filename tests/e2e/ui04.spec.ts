import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function signIn(page: Page, identity = 'alex') {
  await page.goto('/sign-in');
  await page.getByLabel('Demo identity').selectOption(identity);
  await page.getByRole('button', { name: 'Enter demo workspace' }).click();
  await page.waitForURL(/\/(personal|labs)$/);
  const mobileMenu = page.getByRole('button', { name: 'Open menu' });
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'All workspaces' })
    .click();
  await expect(page.getByRole('heading', { name: 'Workspaces', exact: true })).toBeVisible();
}
async function switchWorkspace(page: Page, name: string) {
  await page.getByRole('button', { name: /^Switch workspace/ }).click();
  await page
    .getByRole('dialog', { name: 'Switch workspace' })
    .getByRole('button', { name: new RegExp(name) })
    .click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Current workspace' })
    .click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
test('sign-up verification and sidebar-free data contributor onboarding', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Fictional full name').fill('Jamie Example');
  await page.getByLabel('Fictional email address').fill('jamie@example.test');
  await page.getByRole('button', { name: 'Continue to verification' }).click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await page.getByLabel('Verification code').fill('111111');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Enter the sample code 123456.')).toBeVisible();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'How will you use Neumae?' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(9);
  await page.getByRole('radio', { name: /Data contributor/ }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Contribution area')).toBeVisible();
  await page.getByLabel('Contribution area').selectOption('Validation and quality assurance');
  await page.getByLabel('Workspace name').fill('');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(
    page.getByText('Enter a fictional workspace name with 2–64 characters.'),
  ).toBeVisible();
  await page.getByLabel('Workspace name').fill('Dataset team demo');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Validation and quality assurance')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Workspace name')).toHaveValue('Dataset team demo');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create demo workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Data contribution', exact: true })).toBeVisible();
  await expect(page.getByText('Dataset team demo', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start contributor application' })).toBeVisible();
});
test('organization creation, membership roles, invitations and tenant switching', async ({
  page,
}) => {
  await signIn(page);
  await switchWorkspace(page, 'Northstar Studio');
  await page.getByRole('link', { name: 'Members', exact: true }).click();
  await expect(page.getByText('Casey Chen')).toBeVisible();
  await page.getByLabel('Role for Casey Chen').selectOption('viewer');
  await expect(page.getByText('Role updated locally.')).toBeVisible();
  await page.getByRole('link', { name: 'Invitations', exact: true }).click();
  await page.getByRole('button', { name: 'Invite member' }).click();
  await page.getByLabel('Demo email').fill('someone@example.com');
  await page.getByRole('button', { name: 'Create draft invitation' }).click();
  await expect(page.getByRole('dialog').getByText(/Use a synthetic/)).toBeVisible();
  await page.getByLabel('Demo email').fill('new@example.test');
  await page.getByRole('button', { name: 'Create draft invitation' }).click();
  await expect(page.getByText('new@example.test')).toBeVisible();
  await page
    .getByRole('row')
    .filter({ hasText: 'new@example.test' })
    .getByRole('button', { name: 'Revoke' })
    .click();
  await expect(
    page.getByRole('row').filter({ hasText: 'new@example.test' }).getByText('Revoked'),
  ).toBeVisible();
  await switchWorkspace(page, 'Research Collective');
  await page.getByRole('link', { name: 'Invitations', exact: true }).click();
  await expect(page.getByText('new@example.test')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Invite member' })).toBeDisabled();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Workspace name')).toBeDisabled();
  await page.getByRole('link', { name: 'All workspaces' }).click();
  await page.getByRole('button', { name: 'New organization' }).click();
  await page.getByLabel('Organization name').fill('New demo company');
  await page.getByRole('button', { name: 'Create organization' }).click();
  await expect(page.getByRole('heading', { name: 'New demo company' })).toBeVisible();
});
test('identity switch and sign-out clear former workspace data', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Northstar Studio' })).toBeVisible();
  await signIn(page, 'jordan');
  await expect(page.getByRole('heading', { name: 'Northstar Studio' })).toHaveCount(0);
  await switchWorkspace(page, 'Atlas Institute');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await page.goto('/workspaces/studio-cloud');
  await expect(page.getByText('Workspace unavailable')).toBeVisible();
  await signIn(page, 'jordan');
  await page.getByRole('link', { name: 'Account settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.goto('/workspaces');
  await expect(page.getByRole('heading', { name: 'Start a demo session' })).toBeVisible();
});
test('join, recovery and passkey preview screens', async ({ page }) => {
  await signIn(page, 'jordan');
  await page.getByRole('link', { name: 'Join workspace' }).click();
  await page.getByRole('button', { name: 'Accept demo invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Research Collective' })).toBeVisible();
  await page.getByRole('link', { name: 'Account settings' }).click();
  await page.getByRole('link', { name: 'Security', exact: true }).click();
  await page
    .getByText('Passkeys', { exact: true })
    .locator('..')
    .getByRole('link', { name: 'Preview' })
    .click();
  await expect(page.getByText('Not connected')).toBeVisible();
  await page.goto('/forgot-password');
  await page.getByLabel('Demo email').fill('jordan@example.test');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Sample new password').fill('demo-password');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
for (const theme of ['light', 'dark'] as const) {
  test(`${theme} onboarding, sign-in and tenant directory accessibility smoke`, async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page
      .getByRole('button', { name: theme === 'light' ? 'Light theme' : 'Dark theme' })
      .click();
    async function audit(name: string) {
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        name,
      ).toEqual([]);
    }
    await audit('sign in');
    await page.getByRole('button', { name: 'Enter demo workspace' }).click();
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'All workspaces' })
      .click();
    await expect(page.getByRole('heading', { name: 'Workspaces', exact: true })).toBeVisible();
    await audit('directory');
    await page.getByRole('main').getByRole('link', { name: 'Add experience' }).click();
    await expect(page.getByRole('radio')).toHaveCount(9);
    await audit('onboarding chooser');
    await page.getByRole('radio', { name: /Enterprise/ }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await audit('configure');
  });
}
test('mobile onboarding and workspace drawer operate without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.getByRole('main').getByRole('link', { name: 'Add experience' }).click();
  await page.getByRole('radio', { name: /Personal/ }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create demo workspace' }).click();
  await expect(page.getByRole('heading', { name: 'How can I help you, Alex?' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: /^Switch workspace/ }).click();
  await expect(page.getByRole('dialog', { name: 'Switch workspace' })).toBeVisible();
  await page.keyboard.press('Escape');
});
