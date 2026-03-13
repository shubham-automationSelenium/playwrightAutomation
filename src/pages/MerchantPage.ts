import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class MerchantPage {
    readonly page: Page;

    // Static locators
    readonly heading: Locator;
    // Header and Buttons
    readonly addMerchantBtn: Locator;
    readonly searchInput: Locator;

    constructor(page: Page) {
        this.page = page;

        this.heading = page.getByText('Merchants', { exact: true });
        // Target trigger button outside modal
        this.addMerchantBtn = page.locator('.ant-collapse-header, .ant-table, .ant-empty').getByRole('button', { name: /Add Merchant/i }).first();
        this.searchInput = page.locator('.ant-select-selection-search-input, input[role="combobox"]').first();
    }

    // Dynamic locators as getters to ensure they are always scoped to the active modal
    get nameInput() { return this.getField('name'); }
    get categorySelect() { return this.getField('category_id'); }
    get accountNumberInput() { return this.getField('account_number'); }
    get emailInput() { return this.getField('email'); }
    get phoneInput() { return this.getField('phone_number'); }
    get addressInput() { return this.getField('street_address'); }
    get cityInput() { return this.getField('city'); }
    get stateSelect() { return this.getField('state'); }
    get zipInput() { return this.getField('zip'); }

    /**
     * Gets the currently visible modal. AntDesign often stacks modals.
     */
    private getActiveModal(): Locator {
        // AntD modals are usually children of body. 
        // We target visible modals specifically and use first/last depending on the context.
        return this.page.locator('.ant-modal-content:visible').last();
    }

    /**
     * Gets a form field by its ID within the active modal.
     */
    private getField(id: string): Locator {
        return this.getActiveModal().locator(`#${id}`);
    }

    /**
     * Gets the submit/save button within the active modal.
     */
    private getSubmitButton(): Locator {
        const modal = this.getActiveModal();
        // Target specifically by ID #add-merchant-button as found in subagent research, 
        // with text fallbacks for Save, Add, or Update.
        return modal.locator('#add-merchant-button')
            .or(modal.getByRole('button', { name: /Save|Add|Update/i }))
            .first();
    }
    async verifyOnMerchantPage(): Promise<void> {
        await this.heading.waitFor({ state: 'visible', timeout: 30000 });
        logger.info('✓ Successfully navigated to Merchant page.');
    }

    async clickAddMerchant(): Promise<void> {
        logger.info('Attempting to click "Add Merchant" button.');
        // Ensure we are on the right URL
        if (!this.page.url().includes('/management')) {
            await this.page.goto('https://development.supportpay.com/case/management');
        }
        await this.page.waitForLoadState('domcontentloaded');

        await this.addMerchantBtn.waitFor({ state: 'visible', timeout: 30000 });
        await this.addMerchantBtn.click();

        logger.info('✓ Clicked Add Merchant button.');
        // Wait for modal to appear and settle
        const modal = this.getActiveModal();
        await modal.waitFor({ state: 'visible', timeout: 15000 });
        await this.page.waitForTimeout(1000); // Small wait for modal animations
    }

    async fillMerchantDetails(details: {
        name: string,
        category?: string,
        accountNumber?: string,
        email?: string,
        phone?: string,
        address?: string,
        city?: string,
        state?: string,
        zip?: string
    }): Promise<void> {
        logger.info(`Filling merchant details for: ${details.name}`);

        await this.getField('name').fill(details.name);

        if (details.category) {
            await this.selectAntdOption(this.getField('category_id'), details.category);
        }
        if (details.accountNumber) await this.getField('account_number').fill(details.accountNumber);
        if (details.email) await this.getField('email').fill(details.email);
        if (details.phone) await this.getField('phone_number').fill(details.phone);
        if (details.address) await this.getField('street_address').fill(details.address);
        if (details.city) await this.getField('city').fill(details.city);
        if (details.state) {
            await this.selectAntdOption(this.getField('state'), details.state);
        }
        if (details.zip) await this.getField('zip').fill(details.zip);

        // Wait for field updates to settle
        await this.page.waitForTimeout(500);
    }

    async submitMerchant(): Promise<void> {
        const btn = this.getSubmitButton();
        await btn.waitFor({ state: 'visible', timeout: 10000 });
        await btn.click();
        logger.info('✓ Clicked submit/add button in modal.');
        // Wait for modal to disappear
        await this.getActiveModal().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => { });
    }

    async saveChanges(): Promise<void> {
        const btn = this.getSubmitButton();
        await btn.waitFor({ state: 'visible', timeout: 10000 });
        await btn.click({ force: true });
        logger.info('✓ Clicked save/update button in modal.');
        // Wait for modal to disappear
        await this.getActiveModal().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => { });
    }

    async searchMerchant(name: string): Promise<void> {
        logger.info(`Searching for merchant: ${name}`);
        // AntD Select/Search input might be readonly until focused
        await this.searchInput.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { });
        if (await this.searchInput.isVisible()) {
            await this.searchInput.click();
            // Clear any existing text
            await this.page.keyboard.press('Meta+A');
            await this.page.keyboard.press('Backspace');
            await this.page.keyboard.type(name);
            await this.page.keyboard.press('Enter');
            // Wait for table to filter and settle
            await this.page.waitForTimeout(3000);
        }
    }

    async verifyMerchantInList(name: string): Promise<boolean> {
        logger.info(`Checking if merchant "${name}" is visible in list...`);
        // Maybe try search first if not found
        const row = this.page.locator('.ant-table-row').filter({ hasText: name });
        if (!(await row.isVisible())) {
            await this.searchMerchant(name);
        }

        try {
            await row.waitFor({ state: 'visible', timeout: 10000 });
            return true;
        } catch {
            return false;
        }
    }

    async openEditMerchant(name: string, category?: string): Promise<void> {
        logger.info(`Opening edit modal for merchant: ${name}`);

        await this.searchMerchant(name);

        const merchantRow = this.page.locator('.ant-table-row').filter({ hasText: name }).first();
        await merchantRow.waitFor({ state: 'visible', timeout: 20000 });

        // User feedback: Click on Category cell specifically to open the correct edit form.
        // If category text is known, we use it; otherwise we target the 2nd cell (standard for Category column)
        let targetCell: Locator;
        if (category) {
            targetCell = merchantRow.locator('.ant-table-cell').filter({ hasText: category }).first();
        } else {
            targetCell = merchantRow.locator('.ant-table-cell').nth(1);
        }

        await targetCell.scrollIntoViewIfNeeded();
        await targetCell.click();

        // Wait for modal specifically titled "Edit New Merchant" or generic content
        const modal = this.page.locator('.ant-modal-content:visible');
        await modal.waitFor({ state: 'visible', timeout: 20000 });
        await this.page.waitForTimeout(1000);
    }

    async deleteMerchant(name: string): Promise<void> {
        logger.info(`Deleting merchant: ${name}`);

        await this.searchMerchant(name);

        const row = this.page.locator('.ant-table-row').filter({ hasText: name }).first();
        await row.waitFor({ state: 'visible', timeout: 10000 });

        const deleteBtn = row.locator('button.ant-btn-link.ant-btn-icon-only').first();
        await deleteBtn.click();

        // Confirm deletion in Ant Design popconfirm
        const popover = this.page.locator('.ant-popover:visible, .ant-popconfirm:visible');
        const confirmBtn = popover.getByRole('button', { name: /Yes|OK/i });
        await confirmBtn.click();

        // Wait for it to disappear
        await row.waitFor({ state: 'hidden', timeout: 10000 });
        logger.info('✓ Merchant deleted.');
    }

    private async selectAntdOption(trigger: Locator, optionText: string): Promise<void> {
        // Use force: true because AntD Select inputs are often obscured by the selection span
        await trigger.click({ force: true });
        await this.page.waitForTimeout(500);

        // Typing matches sometimes trigger the "Add custom" option.
        // We'll try to find the actual list item first.
        const dropdown = this.page.locator('.ant-select-dropdown:visible');
        await dropdown.waitFor({ state: 'visible', timeout: 5000 });

        // Find the option in the dropdown list. 
        // We exclude any item that mentions "Add" or "Custom" to satisfy the user request.
        const option = dropdown.locator('.ant-select-item-option-content')
            .filter({ hasText: new RegExp(`^${optionText}$`, 'i') })
            .filter({ hasNotText: /add|custom/i })
            .first();

        if (await option.isVisible()) {
            await option.click();
        } else {
            // Fallback: Type and press enter, but only if we can't find the exact option
            await this.page.keyboard.type(optionText);
            await this.page.waitForTimeout(800);
            await this.page.keyboard.press('Enter');
        }

        // Wait for dropdown to close
        await dropdown.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => { });
    }

    async getErrorMessage(): Promise<string> {
        const modal = this.getActiveModal();
        // Filter for elements that contain actual letters
        const error = modal.locator('.ant-form-item-explain-error').filter({ hasText: /[A-Za-z]/ }).first();
        // Wait for the text to appear (not just the element)
        await expect(error).toHaveText(/[A-Za-z]/, { timeout: 5000 }).catch(() => { });
        const text = await error.textContent();
        return text?.trim() || '';
    }

    async isSubmitButtonDisabled(): Promise<boolean> {
        const btn = this.getSubmitButton();
        // Wait up to 5s for the button to even exist/be visible before checking isDisabled
        await btn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => { });
        return await btn.isDisabled();
    }
}
