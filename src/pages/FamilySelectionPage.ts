import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class FamilySelectionPage {
    readonly page: Page;

    // Page elements
    readonly heading: Locator;
    readonly newFamilyOption: Locator;
    readonly nextButton: Locator;
    readonly familyInvitationsSection: Locator;

    constructor(page: Page) {
        this.page = page;

        // "Choose family" heading
        this.heading = page.getByText('Choose family', { exact: false });

        // "New Family" option — use exact match to avoid matching "New Family Invitations"
        this.newFamilyOption = page.getByText('New Family', { exact: true });

        // "Next" button (Ant Design primary button)
        this.nextButton = page.getByRole('button', { name: 'Next' });

        // Family invitations section
        this.familyInvitationsSection = page.getByText('New Family Invitations');
    }

    /**
     * Wait for the family selection page to be fully loaded
     */
    async waitForPageLoad(): Promise<void> {
        await this.page.waitForLoadState('load');
        await this.heading.waitFor({ state: 'visible', timeout: 30000 });
        await this.newFamilyOption.waitFor({ state: 'visible', timeout: 15000 });
        await this.nextButton.waitFor({ state: 'visible', timeout: 15000 });
        logger.info('✓ Family selection page loaded. "Choose family" heading and options visible.');
    }

    /**
     * Select a family by its name text — reusable across tests
     * @param familyName - The exact or partial name of the family to select
     */
    async selectFamilyByName(familyName: string): Promise<void> {
        logger.step(`Selecting family: "${familyName}"`);

        // Find the family option container by text and click it
        const familyOption = this.page.locator(`text="${familyName}"`).first();

        await familyOption.waitFor({ state: 'visible', timeout: 15000 });
        // Click the checkbox or its label container directly
        await familyOption.locator('xpath=ancestor::*[contains(@class,"family") or @role="checkbox"] | .').last().click();
        logger.info(`✓ Clicked on family: "${familyName}"`);

        try {
            // Wait for any loading spinner to disappear after selection
            await this.page.locator('.ant-spin:visible, .ant-spin-spinning:visible').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => { });
        } catch (e) { }

        // Verify the Next button is now enabled (should no longer be disabled)
        await expect(this.nextButton).toBeEnabled({ timeout: 15000 });
        logger.info('✓ Family selected, "Next" button is now available');
    }

    /**
     * Click the Next button to proceed after family selection
     */
    async clickNext(): Promise<void> {
        // Wait for any spinner to disappear which might intercept click
        await this.page.locator('.ant-spin:visible, .ant-spin-spinning:visible').waitFor({ state: 'hidden', timeout: 10000 }).catch(() => { });

        await expect(this.nextButton).toBeEnabled({ timeout: 15000 });

        // Click without force to ensure it's truly actionable
        try {
            await this.nextButton.click({ timeout: 5000 });
        } catch (e) {
            logger.info('Next button click failed/intercepted, waiting for overlay to disappear...');
            await this.page.locator('.ant-spin:visible, .ant-spin-spinning:visible').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => { });
            await this.nextButton.click();
        }
        logger.info('✓ Clicked "Next" button');
    }

    /**
     * Full flow: select family by name and click Next
     * @param familyName - The name of the family to select
     */
    async selectFamilyAndProceed(familyName: string): Promise<void> {
        await this.selectFamilyByName(familyName);
        await this.clickNext();
        logger.info(`✓ Family "${familyName}" selected and proceeding to dashboard`);
    }

    /**
     * Check if the page is the family selection page
     */
    async isOnFamilySelectionPage(): Promise<boolean> {
        try {
            await this.heading.waitFor({ state: 'visible', timeout: 5000 });
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get all available family names on the page
     */
    async getAvailableFamilyNames(): Promise<string[]> {
        // Each family card has a title/name — collect them
        const cards = this.page.locator('.ant-card-body, [class*="family-card"]');
        const count = await cards.count();
        const names: string[] = [];
        for (let i = 0; i < count; i++) {
            const text = await cards.nth(i).textContent();
            if (text) names.push(text.trim());
        }
        return names;
    }
}
