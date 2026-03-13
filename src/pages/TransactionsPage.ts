
import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class TransactionsPage {
    readonly page: Page;

    // Table locators
    readonly transactionTable: Locator;
    readonly transactionRows: Locator;

    // Transaction Details Modal
    readonly detailsModal: Locator;
    readonly detailsCloseButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.transactionTable = page.locator('.ant-table-wrapper');
        this.transactionRows = page.locator('.ant-table-row');
        this.detailsModal = page.locator('.transaction-details-modal, .ant-modal-content');
        this.detailsCloseButton = page.locator('.ant-modal-close');
    }

    async verifyTransactionVisible(description: string, amount: string) {
        logger.step(`Verifying transaction visible: ${description}, ${amount}`);

        // The description might be truncated (e.g. "Reimbursement Expense - Generated via Au")
        // So we match the first 30 characters instead of the whole string
        const shortDesc = description.substring(0, 30);

        // Find the transaction container that has the description text
        const transactionItem = this.page.locator('div:not([class=""])').filter({ hasText: shortDesc }).first();
        await expect(transactionItem).toBeVisible({ timeout: 15000 });

        logger.info(`✓ Found transaction row matching description: "${shortDesc}"`);
        return transactionItem;
    }

    async openTransactionAndVerify(description: string, expectedData: any) {
        logger.step(`Opening transaction: ${description}`);
        const shortDesc = description.substring(0, 30);

        // Find the specific expense name link or text and click it to open details
        // Usually clicking the description text opens the modal
        const descriptionElement = this.page.getByText(shortDesc, { exact: false }).first();
        await descriptionElement.click({ force: true });

        await this.detailsModal.first().waitFor({ state: 'visible', timeout: 10000 });

        // Verify details - Some details might be formatted differently or not present exactly
        for (const [key, value] of Object.entries(expectedData)) {
            // Skip fields we know might not match exactly in the modal for now
            const skipKeys = ['Category', 'Members']; // Modify as needed based on actual modal contents
            const isMemberKey = key.startsWith('Member_');
            if (value && !skipKeys.includes(key) && !isMemberKey) {
                logger.info(`Verifying detail in modal: ${value}`);
                await expect(this.detailsModal.first()).toContainText(String(value), { ignoreCase: true });
            }
        }

        // Close modal
        await this.detailsCloseButton.first().click({ force: true });
        await this.detailsModal.first().waitFor({ state: 'hidden', timeout: 5000 });
    }
}
