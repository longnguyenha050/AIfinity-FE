import { test, expect } from '@playwright/test';
import { mockWorkflowApi } from './mockApi';

test.describe('AIC 2026 - KIS (Known Item Search) Workflow', () => {
  test('executes KIS search and views candidate details', async ({ page }) => {
    await mockWorkflowApi(page, 'KIS');
    await page.goto('/');

    // Check heading
    await expect(page.getByText('AIC 2026', { exact: true })).toBeVisible();

    // Type query
    const searchInput = page.locator('textarea');
    await searchInput.fill('Người đàn ông mặc áo đỏ đang đạp xe');

    // Click search button
    await page.click('button:has-text("Tìm kiếm")');

    await expect(page.getByText('L01_V001').first()).toBeVisible();
    await page.getByRole('button', { name: /L01_V001.*1 matching frame/ }).click();
    await expect(page.getByText(/Frame 505/).first()).toBeVisible();
  });

  test('restores a completed result after reload from query URL', async ({ page }) => {
    await mockWorkflowApi(page, 'KIS');
    await page.goto('/?query_id=query-e2e');

    await expect(page.getByText('L01_V001').first()).toBeVisible();
    await page.getByRole('button', { name: /L01_V001.*1 matching frame/ }).click();
    await expect(page.getByText(/Frame 505/).first()).toBeVisible();
    await expect(page.locator('textarea')).toHaveValue('test query');
  });
});
