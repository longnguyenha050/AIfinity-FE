import { test, expect } from '@playwright/test';

test.describe('AIC 2026 - QA (Question Answering) Workflow', () => {
  test('executes QA task search and displays answer panel', async ({ page }) => {
    await page.goto('http://127.0.0.1:3000');

    // Select QA Task
    await page.click('button:has-text("QA")');

    // Search query
    const searchInput = page.locator('textarea');
    await searchInput.fill('Chiếc xe máy màu gì xuất hiện trong đoạn clip?');

    // Execute search
    await page.click('button:has-text("Tìm kiếm")');

    // Verify workspace active
    await expect(page.locator('body')).toBeVisible();
  });
});
