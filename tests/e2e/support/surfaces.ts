import type { Page } from '@playwright/test';
export const foundationUrl = 'http://127.0.0.1:3000';
export const cloudUrl = 'http://127.0.0.1:3001';
export function cloudPage(page: Page, path = '/') {
  return page.goto(cloudUrl + path);
}
