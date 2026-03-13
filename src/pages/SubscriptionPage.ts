import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class SubscriptionPage {
    readonly page: Page;

    // Page heading
    readonly heading: Locator;
    readonly freeVersionText: Locator;
    readonly whyGoPremiumLink: Locator;

    // Plan selection
    readonly planDropdown: Locator;

    // Payment fields
    readonly cardNumberInput: Locator;
    readonly monthSelect: Locator;
    readonly yearSelect: Locator;
    readonly cvvInput: Locator;

    // Billing address fields
    readonly countrySelect: Locator;
    readonly addressInput: Locator;
    readonly cityInput: Locator;
    readonly stateSelect: Locator;
    readonly zipInput: Locator;

    // Subscribe button
    readonly subscribeButton: Locator;

    // reCAPTCHA
    readonly recaptchaFrame: Locator;

    // Plan renewal message
    readonly renewalMessage: Locator;

    constructor(page: Page) {
        this.page = page;

        // Page heading
        this.heading = page.getByRole('heading', { name: 'Subscription', exact: true }).or(page.getByText('Subscription', { exact: true })).first();
        this.freeVersionText = page.getByText('You are using the free version');
        this.whyGoPremiumLink = page.getByText('Why go Premium?');

        // Plan dropdown
        this.planDropdown = page.locator('.ant-select-selector').first();

        // Payment fields
        this.cardNumberInput = page.locator('#cardNumber');
        this.monthSelect = page.locator('.ant-form-item').filter({ has: page.getByText(/^Month$/i, { exact: true }) }).locator('.ant-select-selector');
        this.yearSelect = page.locator('.ant-form-item').filter({ has: page.getByText(/^Year$/i, { exact: true }) }).locator('.ant-select-selector');
        this.cvvInput = page.locator('#cvv');

        // Billing address
        this.countrySelect = page.locator('.ant-form-item').filter({ has: page.getByText(/^Country$/i, { exact: true }) }).locator('.ant-select-selector');
        this.addressInput = page.locator('#address');
        this.cityInput = page.locator('#city');
        this.stateSelect = page.locator('.ant-form-item').filter({ has: page.getByText(/^State$/i, { exact: true }) }).locator('.ant-select-selector');
        this.zipInput = page.locator('#zip');

        // Subscribe button
        this.subscribeButton = page.getByRole('button', { name: /Subscribe/i });

        // reCAPTCHA
        this.recaptchaFrame = page.locator('iframe[title*="reCAPTCHA"]');

        // Renewal message
        this.renewalMessage = page.locator('div, p').filter({ hasText: /Your subscription will automatically renew/i }).first();
    }

    /**
     * Wait for page load
     */
    async waitForPageLoad(): Promise<void> {
        await this.page.waitForLoadState('load');
        await this.heading.waitFor({ state: 'visible', timeout: 30000 });
        logger.info('✓ Subscription page loaded.');
    }

    /**
     * Verify on subscription page
     */
    async verifyOnSubscriptionPage(): Promise<void> {
        await this.page.waitForLoadState('load');
        await expect(this.page).toHaveURL(/.*settings\/subscription/, { timeout: 30000 });
        await this.heading.waitFor({ state: 'visible', timeout: 30000 });
        logger.info('✓ Confirmed user is on the Subscription page.');
    }

    /**
     * Select a plan
     */
    async selectPlan(planName: string): Promise<void> {
        logger.info(`Selecting plan: ${planName}`);
        await this.planDropdown.click();
        const dropdown = this.page.locator('.ant-select-dropdown:visible');
        const option = dropdown.locator('.ant-select-item-option-content').filter({ hasText: new RegExp(planName, 'i') }).first();
        await option.waitFor({ state: 'visible' });
        await option.click();
        await this.page.waitForTimeout(2000);
    }

    /**
     * Get pricing details
     */
    async getPricingDetails(): Promise<{ standard: string, discount: string, total: string }> {
        const getPriceForLabel = async (labelText: string) => {
            // Find the text node exactly
            const labelNode = this.page.getByText(labelText, { exact: true });
            // Find its closest Ant Design row
            const row = labelNode.locator('xpath=./ancestor::div[contains(@class, "ant-row")][1]');

            if (await row.isVisible()) {
                // The price value is in the last column/element of this specific row
                const valueCol = row.locator('.ant-col').last();
                const text = await valueCol.textContent();
                // If it contains the label itself, strip it
                return text?.replace(labelText, '').trim() || '';
            }
            return '';
        };

        const standard = await getPriceForLabel('Standard Price');
        const discount = await getPriceForLabel('Discount');
        const total = await getPriceForLabel('Total');

        const result = { standard, discount, total };
        logger.info(`Extracted Prices: Standard: ${result.standard}, Discount: ${result.discount}, Total: ${result.total}`);
        return result;
    }

    /**
     * Get renewal message
     */
    async getRenewalMessage(): Promise<string> {
        const text = await this.renewalMessage.textContent();
        // Return cleaned up text
        return text?.replace(/\s+/g, ' ').trim() || '';
    }

    /**
     * Helper to select from Ant Design dropdown
     */
    private async selectAntdOption(trigger: Locator, optionText: string | RegExp): Promise<void> {
        await trigger.click();
        const dropdown = this.page.locator('.ant-select-dropdown:visible');
        const option = dropdown.locator('.ant-select-item-option-content').filter({ hasText: optionText }).first();
        await option.waitFor({ state: 'visible' });
        await option.click();
    }

    /**
     * Fill payment details
     */
    async fillPaymentDetails(cardNumber: string, month: string, year: string, cvv: string): Promise<void> {
        logger.info('Filling payment details...');
        await this.cardNumberInput.fill(cardNumber);
        await this.selectAntdOption(this.monthSelect, new RegExp(`^${month}$`));
        await this.selectAntdOption(this.yearSelect, year);
        await this.cvvInput.fill(cvv);
    }

    /**
     * Fill billing address
     */
    async fillBillingAddress(address: string, city: string, state: string, zip: string): Promise<void> {
        logger.info('Filling billing address...');
        await this.addressInput.fill(address);
        await this.cityInput.fill(city);
        await this.stateSelect.click();
        await this.page.keyboard.type(state);
        await this.page.waitForTimeout(500);
        await this.page.keyboard.press('Enter');
        await this.zipInput.fill(zip);
    }

    /**
     * Click Subscribe
     */
    async clickSubscribe(): Promise<void> {
        await this.subscribeButton.click();
    }

    /**
     * Verify reCAPTCHA
     */
    async verifyRecaptchaPresent(): Promise<void> {
        await this.recaptchaFrame.waitFor({ state: 'visible', timeout: 15000 });
    }
}
