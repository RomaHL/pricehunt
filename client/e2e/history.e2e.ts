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
const DESKTOP_VIEWPORT = { width: 1280, height: 720 };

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

test('from 960px the history rows scroll inside the table and the paginator stays in view', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP_VIEWPORT);
  await page.goto('/search');
  await fillSearch(page, 'Hamburg', 'Singapore');
  await searchButton(page).click();
  await waitForFinalStatus(page, /Search (completed|timed out)/);

  await page.goto(HISTORY_ROUTE_URL);
  const scrollContainer = page.locator('ph-history-table .scroll-container');
  await expect(async () => {
    await page.reload();
    const overflow = await scrollContainer.evaluate((element) => ({
      rows: element.scrollHeight - element.clientHeight,
      page: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    }));
    expect(overflow.rows).toBeGreaterThan(0);
    expect(overflow.page).toBe(0);
  }).toPass();

  const paginator = page.getByRole('group', { name: 'History pages' });
  await expect(paginator).toBeInViewport({ ratio: 1 });
  await scrollContainer.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  await expect(page.locator('tr.row').last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('columnheader', { name: 'Date' })).toBeInViewport({ ratio: 1 });
  await expect(paginator).toBeInViewport({ ratio: 1 });
});

test('shows active filters as chips next to a filters sidebar and resets one on remove', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP_VIEWPORT);
  await page.goto(`${HISTORY_ROUTE_URL}&statuses=Succeeded`);

  const removeButtons = page.getByRole('button', { name: /^Remove filter / });
  await expect(removeButtons).toHaveCount(3);
  for (const label of ['From: Hamburg (DEHAM)', 'To: Singapore (SGSIN)', 'Status: Succeeded']) {
    await expect(page.getByRole('button', { name: `Remove filter ${label}` })).toBeVisible();
  }

  const filtersBox = await page.getByRole('form', { name: 'History filters' }).boundingBox();
  const tableBox = await page.locator('ph-history-table').boundingBox();
  if (!filtersBox || !tableBox) {
    throw new Error('The filters or the table are not rendered');
  }
  expect(filtersBox.x + filtersBox.width).toBeLessThan(tableBox.x);

  await page.getByRole('button', { name: 'Remove filter From: Hamburg (DEHAM)' }).click();

  await expect(page).not.toHaveURL(/fromLocation=/);
  await expect(page).toHaveURL(/toLocation=SGSIN/);
  await expect(page.getByRole('button', { name: /^Remove filter From:/ })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'From' })).toContainText('Any port');
});

test('the results do not move when the first filter chip appears', async ({ page }) => {
  await page.setViewportSize(DESKTOP_VIEWPORT);
  const resultsTop = async () => {
    const box = await page.locator('ph-history-page mat-progress-bar').boundingBox();
    if (!box) {
      throw new Error('The results progress bar is not rendered');
    }
    return box.y;
  };

  await page.goto('/history');
  await expect(page.locator('tr.row').first()).toBeVisible();
  const withoutChips = await resultsTop();

  await page.goto('/history?statuses=Succeeded');
  await expect(page.getByRole('button', { name: 'Remove filter Status: Succeeded' })).toBeVisible();

  expect(await resultsTop()).toBe(withoutChips);
});
