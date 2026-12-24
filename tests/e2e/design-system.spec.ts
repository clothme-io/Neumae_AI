import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('form controls, validation, and local-only interactive examples', async ({ page }) => {
  await page.goto('/components');
  await page.getByRole('tab', { name: 'Inputs & actions' }).click();
  await expect(page.getByRole('button', { name: 'Validate example' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'I understand this is a local demo.' }).check();
  await page.getByRole('button', { name: 'Validate example' }).click();
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByText('Enter a project name.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Project name' }).fill('Synthetic project');
  await page.getByRole('combobox', { name: 'Environment' }).selectOption('staging');
  await page.getByRole('switch', { name: /Notifications/ }).uncheck();
  await page.getByRole('button', { name: 'Validate example' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Synthetic project · staging · notifications off',
  );
  await page.getByRole('button', { name: 'Run example' }).click();
  await expect(page.getByText('Example action completed.')).toBeVisible();
  await page.getByRole('button', { name: 'Reset form' }).click();
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue('');
});
test('tab keyboard navigation and dialog focus behavior', async ({ page }) => {
  await page.goto('/components');
  await page.getByRole('tab', { name: 'Foundations' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Inputs & actions' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', { name: 'Data & overlays' }).click();
  const trigger = page.getByRole('button', { name: 'New example' });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Add example resource' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole('button', { name: 'Add resource' }).click();
  await expect(page.getByText('Enter a resource name.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Resource name' }).fill('Mock evaluation');
  await page.getByRole('button', { name: 'Add resource' }).click();
  await expect(page.getByRole('cell', { name: 'Mock evaluation' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search examples' }).fill('unmatched');
  await expect(page.getByText('No matching example resources')).toBeVisible();
  await page.getByRole('button', { name: 'Reset examples' }).click();
  await expect(page.getByRole('cell', { name: 'Research dataset' })).toBeVisible();
});
test('feedback states and mobile overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/components');
  await page.getByRole('tab', { name: 'Feedback & states' }).click();
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page.getByRole('progressbar', { name: 'Illustrative progress' })).toHaveAttribute(
    'value',
    '100',
  );
  await page.getByRole('button', { name: 'Show loading' }).click();
  await expect(page.getByRole('status', { name: 'Example loading' })).toBeVisible();
  await page.getByRole('tab', { name: 'Data & overlays' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
for (const theme of ['light', 'dark'] as const) {
  test(`${theme} accessibility smoke: foundation, controls, feedback, table and modal`, async ({
    page,
  }) => {
    await page.goto('/components');
    await page
      .getByRole('button', { name: theme === 'light' ? 'Light theme' : 'Dark theme' })
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const tab of ['Foundations', 'Inputs & actions', 'Feedback & states', 'Data & overlays']) {
      await page.getByRole('tab', { name: tab }).click();
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        `${theme}: ${tab}`,
      ).toEqual([]);
    }
    await page.getByRole('button', { name: 'New example' }).click();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      `${theme}: dialog`,
    ).toEqual([]);
  });
}
