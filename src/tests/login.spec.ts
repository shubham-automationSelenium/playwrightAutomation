import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { logger } from '../utils/Logger';
import * as testData from '../testdata/users.json';

test.describe('Login Page Tests', () => {
    let loginPage: LoginPage;

    test.beforeEach(async ({ page }, testInfo) => {
        logger.info(`\n========================================`);
        logger.info(`Running Test: ${testInfo.title}`);
        logger.info(`========================================`);
        loginPage = new LoginPage(page);
        await loginPage.goto();
    });

    // ──────────────────────────────────────────────────────────
    // TC-01: Verify all elements visible on the login screen
    // ──────────────────────────────────────────────────────────
    test('TC-01: Verify all elements are visible on the login screen @regression', async () => {
        logger.step('Verifying all login page elements are visible');

        // Page title
        await expect(loginPage.page).toHaveTitle(/SupportPay/);
        logger.info('✓ Page title contains "SupportPay"');

        // Header text
        await expect(loginPage.header).toBeVisible();
        await expect(loginPage.header).toHaveText(/Welcome Back/);
        logger.info('✓ Header "Welcome Back" is visible');

        // Email input field
        await expect(loginPage.emailInput).toBeVisible();
        await expect(loginPage.emailInput).toBeEnabled();
        logger.info('✓ Email input field is visible and enabled');

        // Password input field
        await expect(loginPage.passwordInput).toBeVisible();
        await expect(loginPage.passwordInput).toBeEnabled();
        logger.info('✓ Password input field is visible and enabled');

        // Login button
        await expect(loginPage.loginButton).toBeVisible();
        await expect(loginPage.loginButton).toBeEnabled();
        logger.info('✓ Login button is visible and enabled');

        // Forgot Password link
        await expect(loginPage.forgotPasswordLink).toBeVisible();
        logger.info('✓ Forgot Password link is visible');

        // Create an Account / Sign Up link
        await expect(loginPage.signUpLink).toBeVisible();
        logger.info('✓ Create an Account link is visible');

        // Password visibility toggle icon
        // used first() because there are two password toggle icons on the page
        // first(),last(),locator.nth(2) are all valid
        await expect(loginPage.passwordToggle.first()).toBeVisible();
        logger.info('✓ Password toggle icon is visible');

        logger.info('All login page elements verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-02: Verify the Create Account link navigation
    // ──────────────────────────────────────────────────────────
    test('TC-02: Verify the Create Account link navigates to registration and back @regression', async ({ page }) => {
        logger.step('Verifying Create an Account link');

        // Wait for link to be visible, then click
        await loginPage.signUpLink.waitFor({ state: 'visible' });
        await expect(loginPage.signUpLink).toBeVisible();
        logger.info('✓ Create an Account link is visible on login page');

        // Click the Create Account link
        await loginPage.signUpLink.click();
        logger.info('Clicked "Create an Account" link');

        // Wait for the registration page to fully load
        await page.waitForLoadState('load');
        await expect(page).toHaveURL(/.*register/);
        logger.info('✓ URL navigated to registration page');

        // Wait for registration page heading to be visible before any assertions
        const registrationHeading = page.getByText('Family Finances, Simplified!');
        await registrationHeading.waitFor({ state: 'visible', timeout: 15000 });
        logger.info('✓ Registration page heading "Family Finances, Simplified!" is visible');

        // Wait for each form field to be visible before asserting
        const firstNameField = page.locator('#first_name');
        const lastNameField = page.locator('#last_name');
        const emailField = page.locator('#email');
        await firstNameField.waitFor({ state: 'visible' });
        await lastNameField.waitFor({ state: 'visible' });
        await emailField.waitFor({ state: 'visible' });
        logger.info('✓ Registration form fields (First Name, Last Name, Email Address) are visible');

        // Wait for Create Account button to be visible
        const createAccountButton = page.getByRole('button', { name: /Create Account/i });
        await createAccountButton.waitFor({ state: 'visible' });
        logger.info('✓ "Create Account" button is visible');

        // Navigate back to the login page
        await page.goBack();
        await page.waitForLoadState('load');
        // Wait for login page elements to be visible before asserting
        await loginPage.header.waitFor({ state: 'visible', timeout: 15000 });
        await loginPage.emailInput.waitFor({ state: 'visible' });
        await loginPage.loginButton.waitFor({ state: 'visible' });
        await expect(page).toHaveURL(/.*auth\/login/);
        logger.info('✓ Navigated back to login page');
        logger.info('✓ Login page elements confirmed after navigating back');

        logger.info('Create Account link navigation verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-03: Verify the Forgot Password link navigation
    // ──────────────────────────────────────────────────────────
    test('TC-03: Verify the Forgot Password link navigates correctly and back @regression', async ({ page }) => {
        logger.step('Verifying Forgot Password link');

        // Wait for link to be visible, then click
        await loginPage.forgotPasswordLink.waitFor({ state: 'visible' });
        await expect(loginPage.forgotPasswordLink).toBeVisible();
        logger.info('✓ Forgot Password link is visible on login page');

        // Click the Forgot Password link
        await loginPage.forgotPasswordLink.click();
        logger.info('Clicked "Forgot Password?" link');

        // Wait for the forgot password page to fully load
        await page.waitForLoadState('load');
        await expect(page).toHaveURL(/.*auth\/forgot-password/);
        logger.info('✓ URL navigated to /auth/forgot-password');

        // Wait for the forgot-password page heading to be visible
        const forgotPasswordHeading = page.locator('h1');
        await forgotPasswordHeading.waitFor({ state: 'visible', timeout: 15000 });
        await expect(forgotPasswordHeading).toHaveText(/Forgot Password/);
        logger.info('✓ Forgot Password page heading is visible and correct');

        // Wait for email input field to be visible
        const emailField = page.locator('#forgot-password-form_email');
        await emailField.waitFor({ state: 'visible' });
        logger.info('✓ Email Address field is visible on Forgot Password page');

        // Wait for Send Reset Instructions button to be visible
        const resetButton = page.getByRole('button', { name: /Send Reset Instructions/i });
        await resetButton.waitFor({ state: 'visible' });
        logger.info('✓ "Send Reset Instructions" button is visible');

        // Navigate back to the login page
        await page.goBack();
        await page.waitForLoadState('load');
        // Wait for login page elements to be visible before asserting
        await loginPage.header.waitFor({ state: 'visible', timeout: 15000 });
        await loginPage.emailInput.waitFor({ state: 'visible' });
        await loginPage.loginButton.waitFor({ state: 'visible' });
        await expect(page).toHaveURL(/.*auth\/login/);
        logger.info('✓ Navigated back to login page');
        logger.info('✓ Login page elements confirmed after navigating back');

        logger.info('Forgot Password link navigation verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-04: Login page validations with fake credentials
    // ──────────────────────────────────────────────────────────
    test('TC-04: Verify login validation with fake/invalid credentials @regression', async ({ page }) => {
        logger.step('Testing login with fake credentials');

        const fakeEmail = 'fakeuser@test.com';
        const fakePassword = 'WrongPass123';

        // Enter fake email
        await loginPage.enterEmail(fakeEmail);
        await expect(loginPage.emailInput).toHaveValue(fakeEmail);
        logger.info(`✓ Entered fake email: ${fakeEmail}`);

        // Enter fake password
        await loginPage.enterPassword(fakePassword);
        logger.info('✓ Entered fake password');

        // Click Login button
        await loginPage.clickLogin();
        logger.info('Clicked Login button');

        // Wait for and assert the error message
        // The app should show "No user was found with that email address."
        const expectedError = testData.expectedErrors.userNotFound;
        const errorLocator = page.getByText(expectedError);
        await expect(errorLocator).toBeVisible({ timeout: 15000 });
        logger.info(`✓ Error message displayed: "${expectedError}"`);

        // Verify we remain on the login page (not redirected)
        await expect(page).toHaveURL(/.*auth\/login/);
        logger.info('✓ User remains on login page after failed login attempt');

        logger.info('Fake credentials validation verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-05: Login validation with unregistered email
    // ──────────────────────────────────────────────────────────
    test('TC-05: Verify login validation with unregistered email (emailnotregistrations@supportpay.com) @regression', async ({ page }) => {
        logger.step('Testing login with unregistered email');

        const unregisteredEmail = 'emailnotregistrations@supportpay.com';
        const password = 'Test@123';

        // Enter the unregistered email
        await loginPage.enterEmail(unregisteredEmail);
        await expect(loginPage.emailInput).toHaveValue(unregisteredEmail);
        logger.info(`✓ Entered unregistered email: ${unregisteredEmail}`);

        // Enter password
        await loginPage.enterPassword(password);
        logger.info('✓ Entered password');

        // Click Login button
        await loginPage.clickLogin();
        logger.info('Clicked Login button');

        // Wait for and assert the specific error message for this email
        // The app should show: "Your email address has been linked to a family. Click Create an account above to register."
        const expectedError = testData.expectedErrors.emailLinkedToFamily;
        const errorLocator = page.getByText(expectedError);
        await expect(errorLocator).toBeVisible({ timeout: 15000 });
        logger.info(`✓ Error message displayed: "${expectedError}"`);

        // Verify we remain on the login page (not redirected)
        await expect(page).toHaveURL(/.*auth\/login/);
        logger.info('✓ User remains on login page after failed login attempt');

        logger.info('Unregistered email validation verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-06: Login validation with correct email and wrong password
    // ──────────────────────────────────────────────────────────
    test('TC-06: Verify login validation with correct email and wrong password (dad20@supportpay.com) @regression', async ({ page }) => {
        logger.step('Testing login with correct email and wrong password');

        const validEmail = 'dad20@supportpay.com';
        const wrongPassword = 'WrongPassword123';

        // Enter the correct/valid email
        await loginPage.enterEmail(validEmail);
        await expect(loginPage.emailInput).toHaveValue(validEmail);
        logger.info(`✓ Entered valid email: ${validEmail}`);

        // Enter a wrong password
        await loginPage.enterPassword(wrongPassword);
        logger.info('✓ Entered wrong password');

        // Click Login button
        await loginPage.clickLogin();
        logger.info('Clicked Login button');

        // Wait for and assert the incorrect password error message
        const expectedError = testData.expectedErrors.incorrectPassword;
        const errorLocator = page.getByText(expectedError);
        await expect(errorLocator).toBeVisible({ timeout: 15000 });
        logger.info(`✓ Error message displayed: "${expectedError}"`);

        // Verify we remain on the login page (not redirected)
        await expect(page).toHaveURL(/.*auth\/login/);
        logger.info('✓ User remains on login page after failed login attempt');

        logger.info('Correct email with wrong password validation verified successfully ✅');
    });

    // ──────────────────────────────────────────────────────────
    // TC-07: Verify successful login with valid credentials
    // ──────────────────────────────────────────────────────────
    test('TC-07: Verify successful login with valid credentials @smoke', async ({ page }) => {
        logger.step('Testing successful login with valid credentials');

        const validUser = testData.users.find(u => u.role === 'merchant_test_user');
        if (!validUser) throw new Error('Merchant test user not found in test data');

        await loginPage.enterEmail(validUser.email);
        await loginPage.enterPassword(validUser.password);
        await loginPage.clickLogin();

        // Assert navigation to dashboard
        // We look for 'dashboard' in the URL
        await expect(page).toHaveURL(/.*dashboard/, { timeout: 30000 });
        logger.info('✓ Successfully navigated to dashboard URL');

        // Allow page to settle and verify a dashboard element
        await expect(page.getByText(/Welcome/i).first()).toBeVisible({ timeout: 20000 });
        logger.info('✓ "Welcome" text visible on dashboard');

        logger.info('Successful login verification passed ✅');
    });
});
