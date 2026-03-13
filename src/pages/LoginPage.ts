import { type Page, type Locator, expect } from '@playwright/test';

export class LoginPage {
    readonly page: Page;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly loginButton: Locator;
    readonly forgotPasswordLink: Locator;
    readonly signUpLink: Locator;
    readonly header: Locator;
    readonly logo: Locator;
    readonly emailError: Locator;
    readonly passwordError: Locator;
    readonly errorMessage: Locator; // Generic error message
    readonly passwordToggle: Locator;
    readonly toastMessage: Locator;

    constructor(page: Page) {
        this.page = page;
        // robust locators
        this.emailInput = page.locator('#email');
        this.passwordInput = page.locator('#password');
        this.loginButton = page.getByRole('button', { name: 'Login' });
        // Using IDs for higher reliability as text might vary or have whitespace
        this.forgotPasswordLink = page.locator('#login-page-forgot-password-link');
        this.signUpLink = page.locator('#login-page-create-an-account-btn');
        this.header = page.locator('h1');
        this.logo = page.locator('.login-layout-logo');

        // Error messages
        // These might need specific selectors if they don't have unique roles, 
        // usually they appear as text under the input.
        this.emailError = page.locator('text=Email Address is required');
        this.passwordError = page.locator('text=Password is required');
        // Generic error message component in Ant Design (used for field and global errors)
        this.errorMessage = page.locator('.ant-form-item-explain-error');
        // Toast / notification message for API errors (e.g., "No user was found...")
        this.toastMessage = page.locator('.ant-message-custom-content span:last-child, .ant-notification-notice-message, .ant-alert-message');
        this.passwordToggle = page.locator('span > span.anticon.anticon-eye-invisible');
    }

    async goto() {
        // await page.goto(url, options);
        await this.page.goto('https://development.supportpay.com/auth/login', {
            waitUntil: 'load',
            timeout: 60000,
        });
        // Wait until all key elements are visible — page is fully rendered
        await this.header.waitFor({ state: 'visible', timeout: 30000 });
        await this.emailInput.waitFor({ state: 'visible', timeout: 30000 });
        await this.passwordInput.waitFor({ state: 'visible', timeout: 30000 });
        await this.loginButton.waitFor({ state: 'visible', timeout: 30000 });
    }

    async login(email: string, password: string) {
        await this.emailInput.waitFor({ state: 'visible' });
        await this.emailInput.fill(email);
        await this.passwordInput.waitFor({ state: 'visible' });
        await this.clearAndTypePassword(password);
        await this.loginButton.waitFor({ state: 'visible' });
        await this.loginButton.click();

        // NAVIGATION WAIT: After clicking login, we expect the URL to change.
        // We use try/catch because if login FAILS (e.g. wrong password test), the URL won't change,
        // and we don't want this helper to throw an error. The TEST should assert failure.
        try {
            await this.page.waitForURL(/.*(dashboard|case).*/, { timeout: 15000 });
        } catch (e) {
            // Logic: Intentionally ignored. If we are testing invalid login, this timeout is expected.
        }
    }

    async clearAndTypePassword(password: string) {
        await this.passwordInput.clear();
        // SIMULATION: pressSequentially types 1 char at a time.
        // This triggers standard keyboard events that some JS frameworks (Angular/React) need to detect change.
        await this.passwordInput.pressSequentially(password, { delay: 50 });
    }

    async enterEmail(email: string) {
        await this.emailInput.waitFor({ state: 'visible' });
        await this.emailInput.fill(email);
    }

    async enterPassword(password: string) {
        await this.passwordInput.waitFor({ state: 'visible' });
        await this.passwordInput.clear();
        await this.passwordInput.pressSequentially(password, { delay: 50 });
    }

    async clickLogin() {
        await this.loginButton.waitFor({ state: 'visible' });
        await this.loginButton.click();
    }

    async verifyElementsVisible() {
        await expect(this.header).toBeVisible();
        await expect(this.emailInput).toBeVisible();
        await expect(this.passwordInput).toBeVisible();
        await expect(this.loginButton).toBeVisible();
        await expect(this.forgotPasswordLink).toBeVisible();
        await expect(this.signUpLink).toBeVisible();

        // Logo might be hidden on smaller screens or take time to load, omitting for stability
        // await expect(this.logo).toBeVisible();
    }

    async verifyEmptySubmitErrors() {
        await expect(this.emailError).toBeVisible();
        await expect(this.passwordError).toBeVisible();
    }

    async getEmailValidationMessage(): Promise<string> {
        return await this.emailInput.evaluate((el: any) => el.validationMessage);
    }

    async getErrorMessage(): Promise<string> {
        // Return text of the first visible error message
        // If there are multiple, this gets the first one which is usually sufficient for "Invalid credentials"
        return await this.errorMessage.first().textContent() || '';
    }

    async isErrorMessageVisible(): Promise<boolean> {
        return await this.errorMessage.first().isVisible();
    }

    async waitForErrorMessage() {
        await this.errorMessage.first().waitFor({ state: 'visible' });
    }

    async clickPasswordToggle() {
        // Click the first toggle found (usually only one password field active)
        await this.passwordToggle.first().click();
    }

    async getToastMessage(): Promise<string> {
        return await this.toastMessage.first().textContent() || '';
    }

    async waitForToastMessage(timeout: number = 10000) {
        await this.toastMessage.first().waitFor({ state: 'visible', timeout });
    }
}
