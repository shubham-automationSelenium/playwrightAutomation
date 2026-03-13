import { Page } from '@playwright/test';

export class WaitHelper {
    constructor(private page: Page) { }

    /**
     * Wait for element to be visible
     */
    async waitForElementVisible(selector: string, timeout: number = 30000): Promise<void> {
        await this.page.waitForSelector(selector, { state: 'visible', timeout });
    }

    /**
     * Wait for element to be hidden
     */
    async waitForElementHidden(selector: string, timeout: number = 30000): Promise<void> {
        await this.page.waitForSelector(selector, { state: 'hidden', timeout });
    }

    /**
     * Wait for URL to contain specific text
     */
    async waitForUrlContains(urlPart: string, timeout: number = 30000): Promise<void> {
        await this.page.waitForURL(`**/*${urlPart}*`, { timeout });
    }

    /**
     * Wait for network to be idle
     */
    async waitForNetworkIdle(timeout: number = 30000): Promise<void> {
        await this.page.waitForLoadState('networkidle', { timeout });
    }

    /**
     * Wait for page to be fully loaded
     */
    async waitForPageLoad(timeout: number = 60000): Promise<void> {
        await this.page.waitForLoadState('load', { timeout });
    }

    /**
     * Wait for specific text to appear on page
     */
    async waitForText(text: string, timeout: number = 30000): Promise<void> {
        await this.page.waitForSelector(`text=${text}`, { timeout });
    }

    /**
     * Custom wait with condition
     */
    async waitForCondition(
        condition: () => Promise<boolean>,
        timeout: number = 30000,
        interval: number = 500
    ): Promise<void> {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            if (await condition()) {
                return;
            }
            await this.page.waitForTimeout(interval);
        }
        throw new Error(`Condition not met within ${timeout}ms`);
    }
}
