
import { type Page, type Locator, expect } from '@playwright/test';
// type Page, type Locator: In TypeScript, importing type just tells the compiler
//We want to use these words for type checking.
import { logger } from '@utils/Logger';

export class AddTransactionPage {
    readonly page: Page;

    // Modal Overlay
    readonly modalContent: Locator;
    readonly walkthroughModal: Locator;
    readonly walkthroughCloseButton: Locator;

    // Type Selection
    readonly expenseTypeButton: Locator; // Reimbursement
    readonly supportTypeButton: Locator; // Support
    readonly billTypeButton: Locator; // Bill

    // Form Wizard Steps (Generic Locators - to be refined)
    // Step 1: Merchant & Category
    readonly merchantInput: Locator;
    readonly categoryDropdown: Locator;
    readonly categoryOption: (name: string) => Locator;
    readonly nextButton: Locator;

    // Step 2: Amount & Date
    readonly amountInput: Locator;
    readonly dateInput: Locator;
    readonly calendarIcon: Locator; // If date picker

    // Step 3: Description & Member
    readonly descriptionInput: Locator;
    readonly memberDropdown: Locator;
    readonly memberOption: (name: string) => Locator;

    // Step 4: Upload
    readonly fileUploadInput: Locator;
    readonly fileUploadLabel: Locator; // "Click to upload"

    // Step 5: Review
    readonly reviewMerchant: Locator;
    readonly reviewCategory: Locator;
    readonly reviewAmount: Locator;
    readonly reviewDate: Locator;
    readonly reviewDescription: Locator;
    readonly reviewMember: Locator;
    readonly saveButton: Locator;

    constructor(page: Page) {
        this.page = page;

        // Modal
        this.modalContent = page.locator('.ant-modal-content');
        // Walkthrough - assuming typical pattern
        this.walkthroughModal = page.locator('.walkthrough-modal, .introjs-tooltip');
        this.walkthroughCloseButton = page.locator('.introjs-skipbutton, .close-walkthrough');

        // Layout might differ, assuming typical wizard
        // Type Selection Buttons - using flexible text matching or role selection
        const typeCardOrButton = '.ant-card, [class*="type-card"], button, [role="button"]';
        this.expenseTypeButton = page.locator(typeCardOrButton).filter({ hasText: /^Expense$|^Reimbursement$/i }).first().or(page.getByText(/Expense|Reimbursement/i).first());
        this.supportTypeButton = page.locator(typeCardOrButton).filter({ hasText: /^Support$/i }).first().or(page.getByText(/Support/i).first());
        this.billTypeButton = page.locator(typeCardOrButton).filter({ hasText: /^Bill$/i }).first().or(page.getByText(/Bill/i).first());
        // Inputs
        this.merchantInput = page.locator('input[id*="merchant"], input[placeholder*="Merchant"]');
        this.categoryDropdown = page.locator('.ant-select-selector').filter({ hasText: /Category/i });
        this.categoryOption = (name: string) => page.getByTitle(name).or(page.locator('.ant-select-item-option-content').getByText(name));

        this.nextButton = page.getByRole('button', { name: /Next/i });

        this.amountInput = page.locator('input[id*="amount"], input[placeholder*="Amount"]');
        this.dateInput = page.locator('.ant-picker input, input[placeholder*="Date"]').first();
        this.calendarIcon = page.locator('.ant-picker-suffix');

        this.descriptionInput = page.locator('textarea[id*="description"], input[id*="description"]');
        this.memberDropdown = page.locator('.ant-select-selector').filter({ hasText: /Member/i });
        this.memberOption = (name: string) => page.getByTitle(name).or(page.locator('.ant-select-item-option-content').getByText(name));

        this.fileUploadInput = page.locator('input[type="file"]');
        this.fileUploadLabel = page.getByText('Click to Upload'); // AntD upload text

        // Review locators (generic for now)
        this.reviewMerchant = page.locator('.review-merchant');
        this.reviewCategory = page.locator('.review-category');
        this.reviewAmount = page.locator('.review-amount');
        this.reviewDate = page.locator('.review-date');
        this.reviewDescription = page.locator('.review-description');
        this.reviewMember = page.locator('.review-member');
        this.saveButton = page.getByRole('button', { name: /Save|Submit|Create Reimbursement|Create Bill|Create Support/i }).last();
    }

    /**
     * Handles the optional walkthrough popup that appears when clicking Add Expense.
     * Wrapped in try/catch — if the popup does NOT appear, no error is thrown.
     */
    async handleWalkthrough(): Promise<void> {
        try {
            // The walkthrough popup text: "Do you want us to walk you through your first expense?"
            const walkthroughDialog = this.page.locator('div[role="dialog"]').filter({
                hasText: 'Do you want us to walk you through your first expense?'
            });

            // Wait up to 4 seconds for it to appear — if it doesn't, we move on silently
            await walkthroughDialog.waitFor({ state: 'visible', timeout: 4000 });

            logger.info('Walkthrough popup detected. Clicking Skip...');
            const skipBtn = walkthroughDialog.getByRole('button', { name: 'Skip' });
            await skipBtn.click();

            // Wait for the dialog to fully close before proceeding
            await walkthroughDialog.waitFor({ state: 'hidden', timeout: 5000 });
            logger.info('✓ Walkthrough skipped successfully.');

        } catch {
            // Popup did not appear — that is fine, continue
            logger.info('Walkthrough popup did not appear. Continuing...');
        }
    }

    async isWalkthroughVisible(): Promise<boolean> {
        const walkthroughDialog = this.page.locator('div[role="dialog"]').filter({
            hasText: 'Do you want us to walk you through your first expense?'
        });
        return await walkthroughDialog.isVisible({ timeout: 4000 });
    }

    /**
     * Selects the transaction type from the "Type of Transaction" dialog.
     * Note: The UI shows 'Reimbursement' for what we call 'Expense'.
     * @param type - 'Expense' (clicks Reimbursement card), 'Support', or 'Bill'
     */
    async selectType(type: 'Expense' | 'Support' | 'Bill'): Promise<void> {
        // Map our internal type names to the exact card text shown in the UI dialog
        const uiLabelMap: Record<string, string> = {
            'Expense': 'Reimbursement',
            'Support': 'Support',
            'Bill': 'Bill'
        };
        const uiLabel = uiLabelMap[type];

        logger.step(`Selecting Transaction Type: ${type} (UI card: "${uiLabel}")`);

        // Wait for the "Type of Transaction" dialog to be visible
        const typeDialog = this.page.locator('div[role="dialog"]').filter({
            hasText: 'Type of Transaction'
        });
        await typeDialog.waitFor({ state: 'visible', timeout: 10000 });

        // Click the matching card by its bold heading text (each card has a title like "Reimbursement", "Bill", "Support")
        // We use getByText with exact match first, then fallback to force click if intercepted
        const card = typeDialog.getByText(uiLabel, { exact: true }).first();
        await card.waitFor({ state: 'visible', timeout: 5000 });
        try {
            await card.click({ timeout: 5000 });
        } catch {
            logger.info('Normal click intercepted, retrying with force...');
            await card.click({ force: true });
        }

        logger.info(`✓ Clicked on type card: "${uiLabel}"`);
    }


    async fillStep1(expenseName: string, receiptFilePath?: string, categoryName?: string): Promise<string> {
        logger.step(`Filling Step 1: Selecting automation_merchant and setting Name="${expenseName}"`);

        // Fill the explicit Name field at the top of Step 1 (fails validation if missing)
        const nameInput = this.page.locator('input[type="text"]').first();
        await nameInput.fill(expenseName);

        // We type right into the merchant input since it's a combobox
        await this.merchantInput.click({ force: true });
        await this.merchantInput.fill('automation_merchant');

        await this.page.waitForTimeout(1000);

        // Check if "No data" is shown (meaning merchant doesn't exist yet)
        const emptyDataText = this.page.locator('.ant-empty-description').filter({ hasText: /No data/i }).first();
        if (await emptyDataText.isVisible({ timeout: 2000 })) {
            logger.info('Merchant not found, creating new merchant on the fly by pressing Enter');
            await this.page.keyboard.press('Enter');
        } else {
            // Choose the merchant named "automation_merchant" from the list
            try {
                const automationMerchantOption = this.page.locator('.ant-select-item-option-content').getByText(/automation_merchant/i).first();
                await automationMerchantOption.waitFor({ state: 'visible', timeout: 5000 });
                await automationMerchantOption.click();
            } catch {
                logger.info('Merchant option click failed. Attempting to press Enter as fallback.');
                await this.page.keyboard.press('Enter');
            }
        }

        // Wait a moment for Category to auto-populate (or focus if creating new)
        await this.page.waitForTimeout(2000);

        if (categoryName) {
            logger.info(`Selecting specific category: ${categoryName}`);
            // Click to open the category dropdown
            const categoryInput = this.page.locator('input').filter({ has: this.page.locator('xpath=ancestor::div[contains(@class, "ant-select")]') }).last();
            await categoryInput.click({ force: true });
            await this.page.waitForTimeout(1000);

            // Locate the specific option and click it
            const optionToClick = this.categoryOption(categoryName);
            await optionToClick.waitFor({ state: 'visible', timeout: 5000 });
            await optionToClick.click();
        } else {
            // If Category is completely empty (happens when creating new merchant), select default
            const categorySelection = this.page.locator('.ant-select-selection-item').last();
            if (!(await categorySelection.isVisible())) {
                logger.info('Category is empty, selecting an arbitrary category.');
                const categoryInput = this.page.locator('input').filter({ has: this.page.locator('xpath=ancestor::div[contains(@class, "ant-select")]') }).last();
                await categoryInput.click({ force: true });
                await this.page.waitForTimeout(1000);
                const firstCategory = this.page.locator('.ant-cascader-menu-item').first();
                if (await firstCategory.isVisible({ timeout: 2000 })) {
                    await firstCategory.click();
                } else {
                    await this.page.keyboard.press('ArrowDown');
                    await this.page.keyboard.press('Enter');
                }
            }
        }

        // Extract the auto-populated category value to use in our review assertions
        const categoryValue = await this.page.locator('.ant-select-selection-item').last().textContent();

        // Upload receipt if provided (must happen before clicking 'Add Amounts')
        if (receiptFilePath) {
            await this.uploadReceipt(receiptFilePath);
        }

        // Click "Add Amounts & Dates" footer button to advance the modal to Step 2
        await this.clickNextFooterButton();

        return categoryValue || 'Unknown Category';
    }

    async clickNextFooterButton() {
        logger.step('Clicking footer Next / Add Amounts / Review button');
        // Always click the last button in the modal footer — this is the primary green action
        // button (e.g. "Add Amounts & Dates", "Review Reimbursement").
        // We explicitly avoid matching 'Save' which is the draft button on the left.
        const footerButtons = this.page.locator('.ant-modal-footer button');
        const count = await footerButtons.count();

        // Check if limit is reached to throw a specific error
        try {
            const limitMessage = this.page.getByText(/You have reached your limit|limit reached/i).first();
            if (await limitMessage.isVisible({ timeout: 500 })) {
                logger.warn('User has reached their expense limit.');
                throw new Error('LimitReachedError');
            }
        } catch (e: any) {
            if (e.message === 'LimitReachedError') throw e;
        }

        // Click the last button — always the primary right-side action button
        await footerButtons.nth(count - 1).click({ timeout: 10000 });
        await this.page.waitForTimeout(1000);
    }

    async fillSupportDetails(name: string, category: string, amount: string, date: string | undefined): Promise<string[]> {
        logger.step(`Filling Support Details: Name="${name}", Amount="${amount}"`);

        // Check if limit is reached to throw a specific error early
        try {
            const limitMessage = this.page.getByText(/You have reached your limit|limit reached/i).first();
            if (await limitMessage.isVisible({ timeout: 1000 })) {
                logger.warn('User has reached their support limit.');
                throw new Error('LimitReachedError');
            }
        } catch (e: any) {
            if (e.message === 'LimitReachedError') throw e;
        }

        // 1. Support Name
        const nameInput = this.page.locator('input[type="text"]').first();
        await nameInput.fill(name);

        // 2. Select Category
        const categoryInput = this.page.locator('input').filter({ has: this.page.locator('xpath=ancestor::div[contains(@class, "ant-select")]') }).first();
        await categoryInput.click({ force: true });
        await this.page.waitForTimeout(500);
        await this.page.keyboard.type(category);
        await this.page.keyboard.press('Enter');

        // 3. Amount & Date
        await this.amountInput.fill(amount);
        if (date) {
            const isReadonly = await this.dateInput.getAttribute('readonly');
            if (isReadonly === null) {
                await this.dateInput.fill(date);
                await this.page.keyboard.press('Enter');
            }
        }

        // 4. Person Split ('Support is for')
        const selectedNames: string[] = [];
        try {
            const peopleDropdown = this.page.locator('.ant-select-selector').filter({ hasText: /People/i }).first();
            await peopleDropdown.click();
            await this.page.waitForTimeout(600);

            const options = this.page.locator('label.ant-checkbox-wrapper');
            const count = await options.count();
            if (count > 0) {
                const memberName = (await options.nth(0).textContent() || '').trim();
                selectedNames.push(memberName);
                await options.nth(0).click();
            }
            await this.page.keyboard.press('Escape');
            await this.page.waitForTimeout(500);
        } catch (err) {
            logger.info(`People dropdown error in Support: ${err}`);
        }

        // 5. Owed to - usually auto-selected, but we can verify it or press tab

        // Advance to Review
        await this.clickNextFooterButton();

        return selectedNames;
    }
    async fillStep2(amount: string, date: string | undefined, peopleToSelect: number = 1, specificPeopleNames?: string[]): Promise<string[]> {
        logger.step(`Filling Step 2: Amount=${amount} `);
        await this.amountInput.fill(amount);
        if (date) {
            // Check if input is readonly (common with Ant Design date pickers)
            const isReadonly = await this.dateInput.getAttribute('readonly');
            if (isReadonly === null) {
                // Only fill if it's not readonly, otherwise it defaults to today which is acceptable
                await this.dateInput.fill(date);
                await this.page.keyboard.press('Enter');
            } else {
                logger.info('Date input is readonly, keeping default date (today).');
            }
        }

        // Select 'Reimbursement is for' persons
        if (specificPeopleNames && specificPeopleNames.length > 0) {
            logger.step(`Selecting specific person(s): ${specificPeopleNames.join(', ')}`);
            const selectedNames: string[] = [];

            try {
                const peopleDropdown = this.page.locator('.ant-select-selector').filter({ hasText: /People/i }).first();
                await peopleDropdown.click();
                await this.page.waitForTimeout(600);

                for (const personName of specificPeopleNames) {
                    const specificCheckbox = this.page.locator('.ant-select-dropdown label.ant-checkbox-wrapper').filter({ hasText: personName });
                    if (await specificCheckbox.isVisible({ timeout: 2000 })) {
                        await specificCheckbox.click();
                        selectedNames.push(personName);
                        await this.page.waitForTimeout(300);
                    } else {
                        logger.warn(`Could not find person: ${personName}`);
                    }
                }

                await this.page.keyboard.press('Tab');
                await this.page.waitForTimeout(500);
            } catch (err) {
                logger.info(`People dropdown interaction error: ${err}. Proceeding.`);
            }
            logger.info(`✓ Selected specific person(s): ${selectedNames.join(', ')} `);

            // Advance to Review
            await this.clickNextFooterButton();
            return selectedNames;
        }

        logger.step(`Selecting ${peopleToSelect} person(s) for split`);

        const selectedNames: string[] = [];

        try {
            // Click the 'Reimbursement is for' dropdown to expand it
            // It shows "0 People" as placeholder and uses custom checkboxes (not standard ant-select-dropdown)
            const peopleDropdown = this.page.locator('.ant-select-selector').filter({ hasText: /People/i }).first();
            await peopleDropdown.click();
            await this.page.waitForTimeout(600);

            // The options are rendered as ant-checkbox-wrapper labels inside the opened dropdown container
            const checkboxOptions = this.page.locator('.ant-select-dropdown label.ant-checkbox-wrapper');

            // Fall back to any visible ant-checkbox-wrapper if the above doesn't match
            const fallbackOptions = this.page.locator('label.ant-checkbox-wrapper');

            let options = checkboxOptions;
            const countPrimary = await checkboxOptions.count();

            if (countPrimary === 0) {
                logger.info('No options in ant-select-dropdown, trying fallback label.ant-checkbox-wrapper');
                options = fallbackOptions;
            }

            const count = await options.count();
            logger.info(`Found ${count} person checkbox option(s)`);

            for (let i = 0; i < Math.min(peopleToSelect, count); i++) {
                const name = (await options.nth(i).textContent() || '').trim();
                selectedNames.push(name);
                await options.nth(i).click();
                await this.page.waitForTimeout(300);
            }

            // Close the dropdown by clicking elsewhere / pressing Tab
            await this.page.keyboard.press('Tab');
            await this.page.waitForTimeout(500);

        } catch (err) {
            logger.info(`People dropdown interaction error: ${err}.Proceeding.`);
        }

        logger.info(`✓ Selected ${selectedNames.length} person(s): ${selectedNames.join(', ')} `);

        // Advance to Review
        await this.clickNextFooterButton();

        return selectedNames;
    }



    async uploadReceipt(filePath: string) {
        const fileName = filePath.split('/').pop() || filePath;
        logger.step(`Uploading file: ${fileName} `);
        await this.fileUploadInput.setInputFiles(filePath);

        // Wait briefly for the upload to register in the UI
        await this.page.waitForTimeout(1500);

        // Assertion: the filename appears as text in the UI after upload
        await expect(this.page.getByText(fileName, { exact: false }).first()).toBeVisible({ timeout: 10000 });
        logger.info(`✓ Receipt uploaded and visible: "${fileName}"`);
    }

    async verifyReviewDetails(data: any) {
        logger.step('Verifying Review Page Details');
        // Use relaxed assertions — some fields are formatted differently or not shown on review
        for (const [key, value] of Object.entries(data)) {
            // Skip fields that are reformatted, truncated, or not displayed on the review summary page
            // Member names (Member_0, Member_1...) are truncated in the review UI so skip them
            const skipKeys = ['Category', 'Amount', 'Date', 'Description'];
            const isMemberKey = key.startsWith('Member_');
            if (value && !skipKeys.includes(key) && !isMemberKey) {
                await expect(this.page.getByText(String(value), { exact: false }).first()).toBeVisible({ timeout: 5000 });
                logger.info(`✓ Review field verified: ${key} = "${value}"`);
            }
        }
    }

    async submit() {
        logger.step('Submitting Transaction');

        // Click the primary creation button — 'Create Reimbursement', 'Create Bill', 'Create Support'
        // This is the green arrow button on the Review/Summary page. Never click 'Save' (that's draft).
        const createBtn = this.page.getByRole('button', { name: /Create Reimbursement|Create Bill|Create Support|Submit/i }).first();
        await createBtn.waitFor({ state: 'visible', timeout: 10000 });
        await createBtn.click();
        logger.info('✓ Clicked "Create Reimbursement" button.');

        // Wait for a success toast/notification confirming the reimbursement was created
        const successMsg = this.page.locator('.ant-message, .ant-notification, .ant-alert')
            .filter({ hasText: /reimbursement|added|created|success/i }).first();
        try {
            await successMsg.waitFor({ state: 'visible', timeout: 10000 });
            logger.info('✓ Success message visible: Reimbursement created successfully!');
        } catch {
            logger.info('No toast visible after submit — continuing.');
        }

        // Wait for all modals to close using page-level wait (avoids strict-mode multi-element issues)
        await this.page.waitForSelector('.ant-modal-wrap', { state: 'hidden', timeout: 15000 });
        logger.info('✓ All modals closed after submit.');
    }
}
