import { expect, test } from '@playwright/test';

const PHONE_VIEWPORT = { width: 360, height: 740 };
const TOUCH_TARGET_MIN_PX = 44;
const CENTER_TOLERANCE_PX = 1;

test('on phones the navigation links are icon buttons with the icon centered', async ({ page }) => {
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto('/search');

  for (const name of ['Search', 'History']) {
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
    const linkBox = await link.boundingBox();
    const iconBox = await link.locator('mat-icon').boundingBox();
    if (!linkBox || !iconBox) {
      throw new Error(`The ${name} link or its icon is not rendered`);
    }

    expect(linkBox.width).toBe(TOUCH_TARGET_MIN_PX);
    expect(linkBox.height).toBeGreaterThanOrEqual(TOUCH_TARGET_MIN_PX);
    const leftGap = iconBox.x - linkBox.x;
    const rightGap = linkBox.x + linkBox.width - (iconBox.x + iconBox.width);
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(CENTER_TOLERANCE_PX);
  }
});
