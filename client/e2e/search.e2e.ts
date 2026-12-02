import { Locator, Page, expect, test } from '@playwright/test';

const SEARCH_END_TIMEOUT_MS = 15_000;

async function choosePort(page: Page, field: 'From' | 'To', name: string) {
  await page.getByRole('combobox', { name: field }).fill(name);
  await page.getByRole('option', { name: new RegExp(`^${name} \\(`) }).click();
}

async function fillSearch(page: Page) {
  await choosePort(page, 'From', 'Rotterdam');
  await choosePort(page, 'To', 'Shanghai');
  await page.getByPlaceholder('From date').fill('12/10/2026');
  await page.getByPlaceholder('To date').fill('12/20/2026');
}

function searchButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Search', exact: true });
}

function progress(page: Page): Locator {
  return page.getByRole('status');
}

function parsePrice(text: string): number {
  return Number(text.replace(/[^0-9.]/g, ''));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/search');
});

test('shows live prices sorted from cheapest and a final state', async ({ page }) => {
  await fillSearch(page);
  await searchButton(page).click();

  await expect(progress(page)).toContainText(/Search (completed|timed out)/, {
    timeout: SEARCH_END_TIMEOUT_MS,
  });

  const prices = (await page.locator('ph-result-card .price').allTextContents()).map(parsePrice);
  expect(prices.length).toBeGreaterThan(0);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test('a second search replaces the first one', async ({ page }) => {
  await fillSearch(page);
  await searchButton(page).click();
  await expect(progress(page)).toContainText('of 7 suppliers responded');

  await page.getByRole('button', { name: 'Select none' }).click();
  await page.getByRole('option', { name: 'Bluewake Freight' }).click();
  await page.getByRole('option', { name: 'Coralbay Lines' }).click();
  await searchButton(page).click();

  await expect(progress(page)).toContainText('Search completed', {
    timeout: SEARCH_END_TIMEOUT_MS,
  });
  await expect(progress(page)).toContainText('2 of 2 suppliers responded');
  await expect(page.getByRole('list', { name: 'Suppliers' }).getByRole('listitem')).toHaveCount(2);
  const names = await page.locator('ph-result-card .supplier-name').allTextContents();
  expect(names.map((name) => name.trim()).sort()).toEqual(['Bluewake Freight', 'Coralbay Lines']);
});
