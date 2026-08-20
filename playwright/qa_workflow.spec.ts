import { test, expect } from '@playwright/test';
import { mockWorkflowApi } from './mockApi';

test.describe('AIC 2026 - QA (Question Answering) Workflow', () => {
  test('executes QA task search and displays answer panel', async ({ page }) => {
    await mockWorkflowApi(page, 'QA');
    await page.goto('/');

    // Select QA Task
    await page.click('button:has-text("QA")');

    // Search query
    const searchInput = page.locator('textarea');
    await searchInput.fill('Chiếc xe máy màu gì xuất hiện trong đoạn clip?');

    // Execute search
    await page.click('button:has-text("Tìm kiếm")');

    await expect(page.getByRole('textbox').nth(1)).toHaveValue('màu xanh');
    await expect(page.getByText('Visual QA')).toBeVisible();
  });
});
