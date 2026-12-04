import { expect, test } from '@playwright/test';
import {
  fillSearch,
  finalStatusChip,
  isAscending,
  parsePrice,
  progress,
  searchButton,
  waitForFinalStatus,
} from './support/search-form';

const MIN_PRICED_SUPPLIERS = 5;

test.beforeEach(async ({ page }) => {
  await page.goto('/search');
});

test('shows live prices sorted from cheapest and ends with a final status chip', async ({
  page,
}) => {
  await fillSearch(page, 'Rotterdam', 'Shanghai');
  await searchButton(page).click();

  await waitForFinalStatus(page, 'Search timed out');

  await expect(finalStatusChip(page)).toContainText('Timed out');
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  const prices = (await page.locator('ph-result-card .price').allTextContents()).map(parsePrice);
  expect(prices.length).toBeGreaterThanOrEqual(MIN_PRICED_SUPPLIERS);
  expect(isAscending(prices)).toBe(true);
});

test('a second search started mid-way shows only its own results', async ({ page }) => {
  await fillSearch(page, 'Rotterdam', 'Shanghai');
  await searchButton(page).click();
  await expect(page.locator('ph-result-card').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Suppliers' }).click();
  await page.getByRole('option', { name: 'Select all' }).click();
  await page.getByRole('option', { name: 'Bluewake Freight' }).click();
  await page.getByRole('option', { name: 'Coralbay Lines' }).click();
  await page.keyboard.press('Escape');
  await searchButton(page).click();

  await waitForFinalStatus(page, 'Search completed');
  await expect(progress(page)).toContainText('2 of 2 suppliers responded');
  await expect(finalStatusChip(page)).toContainText('Completed');
  await expect(page.getByRole('list', { name: 'Suppliers' }).getByRole('listitem')).toHaveCount(2);
  const names = await page.locator('ph-result-card .supplier-name').allTextContents();
  expect(names.map((name) => name.trim()).sort()).toEqual(['Bluewake Freight', 'Coralbay Lines']);
});

test('keeps the form and the results after visiting History', async ({ page }) => {
  await fillSearch(page, 'Rotterdam', 'Shanghai');
  await page.getByRole('combobox', { name: 'Suppliers' }).click();
  await page.getByRole('option', { name: 'Driftwood Cargo' }).click();
  await page.keyboard.press('Escape');
  await searchButton(page).click();
  await waitForFinalStatus(page, /Search (completed|timed out)/);
  const resultCount = await page.locator('ph-result-card').count();

  const navigation = page.getByRole('navigation', { name: 'Main' });
  await navigation.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await navigation.getByRole('link', { name: 'Search' }).click();

  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue('Rotterdam (NLRTM)');
  await expect(page.getByRole('combobox', { name: 'To' })).toHaveValue('Shanghai (CNSHA)');
  await expect(page.getByPlaceholder('From date')).toHaveValue('12/10/2026');
  await expect(page.getByPlaceholder('To date')).toHaveValue('12/20/2026');
  await expect(page.getByRole('combobox', { name: 'Suppliers' })).not.toContainText(
    'Driftwood Cargo',
  );
  await expect(page.getByRole('combobox', { name: 'Suppliers' })).toContainText('Bluewake Freight');
  await expect(page.locator('ph-result-card')).toHaveCount(resultCount);
});
