import { Page, expect, test } from '@playwright/test';
import { fillSearch, searchButton, waitForFinalStatus } from './support/search-form';

const PHONE_VIEWPORT = { width: 360, height: 740 };
const TABLET_VIEWPORT = { width: 768, height: 1024 };

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function searchAndOpenHistory(page: Page): Promise<void> {
  await page.goto('/search');
  await fillSearch(page, 'Rotterdam', 'Shanghai');
  await searchButton(page).click();
  await waitForFinalStatus(page, /Search (completed|timed out)/);
  expect(await horizontalOverflow(page)).toBe(0);

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'History' })
    .click();
  await expect(page.locator('ph-history-card-list .card-button').first()).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
}

async function openFirstSearchDetails(page: Page): Promise<void> {
  await page.locator('ph-history-card-list .card-button').first().click();
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Supplier responses' }),
  ).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
}

test('at 360px no screen scrolls sideways: search results, history, filters and details', async ({
  page,
}) => {
  await page.setViewportSize(PHONE_VIEWPORT);
  await searchAndOpenHistory(page);

  await page.getByRole('button', { name: /^Filters/ }).click();
  await expect(page.getByRole('form', { name: 'History filters' })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  await openFirstSearchDetails(page);
});

test('at 768px no screen scrolls sideways: search results, history and details', async ({
  page,
}) => {
  await page.setViewportSize(TABLET_VIEWPORT);
  await searchAndOpenHistory(page);
  await openFirstSearchDetails(page);
});
