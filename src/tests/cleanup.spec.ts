import { test, expect } from '@playwright/test';
import testData from '../testdata/users.json';

test('Cleanup Transactions', async ({ page }) => {
    test.setTimeout(180000);

    // 1. Go to Login
    await page.goto('https://development.supportpay.com/login');
    const user = testData.users.find((u: any) => u.role === 'merchant_test_user');

    // 2. Login
    if (user) {
        await page.fill('input[type="email"], input[name="email"], #email', user.email);
        await page.fill('input[type="password"], input[name="password"], #password', user.password);
    }
    await page.click('button[type="submit"], button:has-text("Log In"), button:has-text("Sign In")');

    // 3. Family Selection
    try {
        await page.waitForURL(/.*(dashboard|choose-family)/, { timeout: 30000 });
        if (page.url().includes('choose-family')) {
            await page.getByText('Automation Family', { exact: true }).click();
            await page.getByRole('button', { name: /Next|Continue/i }).click();
            await page.waitForURL(/.*dashboard/, { timeout: 30000 });
        }
    } catch (e) {
        console.log("Error or timeout during login/redirect:", e);
    }

    // 4. Navigate to Transactions
    await page.goto('https://development.supportpay.com/dashboard/transactions');
    await page.waitForLoadState('networkidle');

    // Close any popups
    const openModal = page.locator('.ant-modal-wrap').filter({ hasText: /Get notified|announcement/i }).first();
    try {
        if (await openModal.isVisible({ timeout: 2000 })) await page.keyboard.press('Escape');
    } catch (e) { }

    // 5. Delete all transactions
    console.log("Looking for transactions to delete...");

    await page.waitForTimeout(5000);

    let rows = await page.locator('.ant-table-row, div.ant-row[class*="transaction"], div:not([class=""]).ant-row').all();
    console.log(`Found ${rows.length} rows initially.`);

    let deleteCount = 0;
    while (deleteCount < 10) {
        // Find visible transactions
        const items = page.locator('div.ant-row[class*="transaction"], div:not([class=""]).ant-row').filter({ hasNotText: 'No Data' });
        const count = await items.count();
        if (count === 0) break;

        console.log(`Transactions found: ${count}`);

        // Try clicking the first one
        await items.first().click();
        await page.waitForTimeout(2000);

        // Look for Delete inside modal
        const deleteBtn = page.getByRole('button', { name: /Delete|Remove/i }).first();
        if (await deleteBtn.isVisible()) {
            await deleteBtn.click();
            await page.waitForTimeout(1000);

            // Confirm delete
            const confirmBtn = page.getByRole('button', { name: /Yes|Confirm|Delete/i }).last();
            if (await confirmBtn.isVisible()) {
                await confirmBtn.click();
            }
            await page.waitForTimeout(2000);
            deleteCount++;
        } else {
            console.log("No delete button found in modal, closing.");
            await page.keyboard.press('Escape');
            await page.waitForTimeout(1000);
            // also look into checkboxes on the table itself
            break;
        }
    }

    console.log(`Deleted ${deleteCount} transactions.`);
});
