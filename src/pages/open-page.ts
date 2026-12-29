import { test, type Page } from '@playwright/test';

/** Opens a page as a named step, so bug reports say where to go. */
export function openPage(page: Page, path: string) {
  return test.step(`Open ${path}`, async () => {
    await page.goto(path);
  });
}
