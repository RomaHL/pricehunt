import { Locator, Page, expect } from '@playwright/test';

const SEARCH_END_TIMEOUT_MS = 15_000;
const SHIPPING_START_DATE = '12/10/2026';
const SHIPPING_END_DATE = '12/20/2026';

export async function choosePort(page: Page, field: 'From' | 'To', name: string): Promise<void> {
  await page.getByRole('combobox', { name: field }).fill(name);
  await page.getByRole('option', { name: new RegExp(`^${name} \\(`) }).click();
}

export async function fillSearch(page: Page, from: string, to: string): Promise<void> {
  await choosePort(page, 'From', from);
  await choosePort(page, 'To', to);
  await page.getByPlaceholder('From date').fill(SHIPPING_START_DATE);
  await page.getByPlaceholder('To date').fill(SHIPPING_END_DATE);
}

export function searchButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Search', exact: true });
}

export function progress(page: Page): Locator {
  return page.getByRole('status');
}

export function finalStatusChip(page: Page): Locator {
  return page.getByRole('region', { name: 'Search progress' }).locator('ph-status-chip');
}

export async function waitForFinalStatus(page: Page, status: string | RegExp): Promise<void> {
  await expect(progress(page)).toContainText(status, { timeout: SEARCH_END_TIMEOUT_MS });
}

export function parsePrice(text: string): number {
  return Number(text.replace(/[^0-9.]/g, ''));
}

export function isAscending(values: readonly number[]): boolean {
  return values.every((value, index) => index === 0 || values[index - 1] <= value);
}
