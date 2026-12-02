import { Locator, Page, expect, test } from '@playwright/test';
import { expectReadableContrast } from './support/contrast';
import { fillSearch, searchButton, waitForFinalStatus } from './support/search-form';

const HISTORY_ROUTE_URL = '/history?fromLocation=NLRTM&toLocation=CNSHA';

function themeToggle(page: Page): Locator {
  return page.getByRole('button', { name: 'Dark theme' });
}

test.describe('theme choice', () => {
  test.use({ colorScheme: 'dark' });

  test('starts from the system theme and keeps a saved choice after reload', async ({ page }) => {
    await page.goto('/search');
    const root = page.locator('html');

    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(themeToggle(page)).toHaveAttribute('aria-pressed', 'true');

    await themeToggle(page).click();

    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(themeToggle(page)).toHaveAttribute('aria-pressed', 'false');

    await page.reload();

    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(themeToggle(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('applies a saved choice before the app starts', async ({ page }) => {
    await page.goto('/search');
    await themeToggle(page).click();
    await page.route('**/main.js', (route) => route.abort());

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('ph-shell')).toHaveCount(0);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`contrast in the ${colorScheme} theme`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' });

    test('search and history text is readable', async ({ page }) => {
      await page.goto('/search');
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);

      await searchButton(page).click();
      await expect(page.getByText('Choose the port of origin.')).toBeVisible();
      await expectReadableContrast(page, 'search form with errors');

      await fillSearch(page, 'Rotterdam', 'Shanghai');
      await searchButton(page).click();
      await waitForFinalStatus(page, /Search (completed|timed out)/);
      await expectReadableContrast(page, 'search results');

      await page.goto(HISTORY_ROUTE_URL);
      const firstRow = page.locator('tr.row').first();
      await expect(firstRow).toBeVisible();
      await expectReadableContrast(page, 'history');

      await firstRow.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('dialog').getByText('Shipping dates')).toBeVisible();
      await expectReadableContrast(page, 'search details dialog');
    });
  });
}
