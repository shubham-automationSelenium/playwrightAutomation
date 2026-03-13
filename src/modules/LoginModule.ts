import { Page } from '@playwright/test';
import { LoginPage } from '@pages/LoginPage';
import { logger } from '@utils/Logger';
import { WaitHelper } from '@utils/WaitHelper';

export class LoginModule {
    private loginPage: LoginPage;
    private waitHelper: WaitHelper;

    constructor(private page: Page) {
        this.loginPage = new LoginPage(page);
        this.waitHelper = new WaitHelper(page);
    }

    /**
     * Navigate to login page
     */
    async navigateToLoginPage(): Promise<void> {
        logger.step('Navigating to Login Page');
        await this.loginPage.goto();
        await this.waitHelper.waitForPageLoad();
        logger.info('Login page loaded successfully');
    }

    /**
     * Perform login with credentials
     */
    async login(email: string, password: string): Promise<void> {
        logger.step(`Logging in with email: ${email}`);
        await this.loginPage.enterEmail(email);
        logger.info('Email entered');

        await this.loginPage.enterPassword(password);
        logger.info('Password entered');

        await this.loginPage.clickLogin();
        logger.info('Login button clicked');
    }

    /**
     * Login with password visibility toggle
     */
    async loginWithPasswordVisible(email: string, password: string): Promise<void> {
        logger.step(`Logging in with visible password for: ${email}`);
        await this.loginPage.enterEmail(email);
        await this.loginPage.enterPassword(password);

        logger.info('Toggling password visibility');
        await this.loginPage.clickPasswordToggle();

        await this.loginPage.clickLogin();
        logger.info('Login submitted');
    }

    /**
     * Verify error message is displayed
     */
    async verifyErrorMessage(expectedMessage: string): Promise<boolean> {
        logger.step('Verifying error message');
        await this.loginPage.waitForErrorMessage();

        const actualMessage = await this.loginPage.getErrorMessage();
        const isMatch = actualMessage.includes(expectedMessage);

        if (isMatch) {
            logger.info(`✓ Error message verified: "${actualMessage}"`);
        } else {
            logger.error(`✗ Error message mismatch. Expected: "${expectedMessage}", Got: "${actualMessage}"`);
        }

        return isMatch;
    }

    /**
     * Check if error message is visible
     */
    async isErrorDisplayed(): Promise<boolean> {
        logger.step('Checking if error is displayed');
        const isVisible = await this.loginPage.isErrorMessageVisible();
        logger.info(`Error message visible: ${isVisible}`);
        return isVisible;
    }

    /**
     * Get current error message text
     */
    async getDisplayedErrorMessage(): Promise<string> {
        logger.step('Getting displayed error message');
        const message = await this.loginPage.getErrorMessage();
        logger.info(`Error message: ${message}`);
        return message;
    }
}
