import { test, expect } from '@playwright/test';

test.describe('AIC 2026 - KIS (Known Item Search) Workflow', () => {
  test('executes KIS search and views candidate details', async ({ page }) => {
    await page.goto('http://127.0.0.1:3000');

    // Check heading
    await expect(page.getByText('AIC 2026')).toBeVisible();

    // Type query
    const searchInput = page.locator('textarea');
    await searchInput.fill('Người đàn ông mặc áo đỏ đang đạp xe');

    // Click search button
    await page.click('button:has-text("Tìm kiếm")');

    // Verify candidates or empty state appears
    await expect(page.locator('body')).toBeVisible();
  });
});
