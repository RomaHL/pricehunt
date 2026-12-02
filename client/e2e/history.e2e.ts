import { expect, test } from '@playwright/test';
import {
  fillSearch,
  isAscending,
  parsePrice,
  searchButton,
  waitForFinalStatus,
} from './support/search-form';

interface SupplierSummary {
  readonly id: string;
  readonly name: string;
}

const HISTORY_ROUTE_URL = '/history?fromLocation=DEHAM&toLocation=SGSIN';

test('the history page shows the search and sorts it by price', async ({ page, request }) => {
  const suppliers = (await (await request.get('/api/suppliers')).json()) as SupplierSummary[];
  const supplierNames = suppliers.map((supplier) => supplier.name).sort();

  await page.goto('/search');
  await fillSearch(page, 'Hamburg', 'Singapore');
  await searchButton(page).click();
  await waitForFinalStatus(page, /Search (completed|timed out)/);

  await page.goto(HISTORY_ROUTE_URL);
  const rows = page.locator('tr.row');
  // Responses are persisted after they are streamed, so the last ones may land after the search ends.
  await expect(async () => {
    await page.reload();
    const newest = await rows
      .locator('td.mat-column-supplier')
      .evaluateAll(
        (cells, count) => cells.slice(0, count).map((cell) => cell.textContent?.trim()),
        supplierNames.length,
      );
    expect(newest.sort()).toEqual(supplierNames);
  }).toPass();

  await page.getByRole('columnheader', { name: 'Price' }).click();

  await expect(page).toHaveURL(/sortBy=price/);
  await expect(page.getByRole('columnheader', { name: 'Price' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  const priceCells = rows.locator('td.mat-column-price');
  await expect(async () => {
    const hasPrice = await priceCells.evaluateAll((cells) =>
      cells.map((cell) => cell.querySelector('ph-status-chip') === null),
    );
    const firstWithoutPrice = hasPrice.indexOf(false);
    const pricedCount = firstWithoutPrice === -1 ? hasPrice.length : firstWithoutPrice;
    expect(hasPrice.slice(pricedCount)).not.toContain(true);
    const prices = (await priceCells.allTextContents()).slice(0, pricedCount).map(parsePrice);
    expect(prices.length).toBeGreaterThan(0);
    expect(isAscending(prices)).toBe(true);
  }).toPass();
});
