import { test, expect } from '@fixtures/fixtures';
import { LoginPage } from '@pages/LoginPage';
import { FamilySelectionPage } from '@pages/FamilySelectionPage';
import { DashboardPage } from '@pages/DashboardPage';
import { SubscriptionPage } from '@pages/SubscriptionPage';
import { logger } from '@utils/Logger';
import testData from '@testdata/users.json';

// ---------------------------------------------------------------------------
// Subscription Page Comprehensive Tests
// ---------------------------------------------------------------------------

test.describe('Subscription Page Refactored Tests', () => {
    // Increase timeout for this suite due to multiple redirects and navigations
    test.setTimeout(240000);

    // Get subscription user from test data
    const subscriptionUser = testData.users.find(
        (u) => u.role === 'subscription_test_user'
    )!;

    let loginPage: LoginPage;
    let familySelectionPage: FamilySelectionPage;
    let dashboardPage: DashboardPage;
    let subscriptionPage: SubscriptionPage;

    test.beforeEach(async ({ page }) => {
        loginPage = new LoginPage(page);
        familySelectionPage = new FamilySelectionPage(page);
        dashboardPage = new DashboardPage(page);
        subscriptionPage = new SubscriptionPage(page);
    });

    /**
     * Reusable helper: Login and reach the dashboard.
     */
    async function loginAndReachDashboard(page: import('@playwright/test').Page): Promise<void> {
        await loginPage.goto();
        await loginPage.login(subscriptionUser.email, subscriptionUser.password);

        const familyHeading = page.getByText('Choose family');
        const dashboardHeading = page.getByText('Welcome To SupportPay!');

        await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });

        if (await familyHeading.isVisible()) {
            await familySelectionPage.waitForPageLoad();
            await familySelectionPage.selectFamilyByName(subscriptionUser.familyName!);
            await familySelectionPage.clickNext();
            await dashboardHeading.waitFor({ state: 'visible', timeout: 30000 });
        }

        await dashboardPage.waitForPageLoad();
        await dashboardPage.closeAllPopups();
    }

    // -------------------------------------------------------------------
    // TEST 1: Comprehensive Plan Verification (All Plan Types)
    // -------------------------------------------------------------------
    test('TC-01: Verify Pricing and Renewal Message for ALL Available Plans', async ({ page }) => {
        logger.step('Starting Comprehensive Plan Verification Test');
        await loginAndReachDashboard(page);
        await dashboardPage.navigateToSubscriptionViaDropdown();
        await subscriptionPage.verifyOnSubscriptionPage();

        const allPlans = [
            { name: '2 Year Family Plan', renewalKeyword: 'every 2 year' },
            { name: 'Family Annual Plan', renewalKeyword: 'every year' },
            { name: 'Family Monthly Plan', renewalKeyword: 'every month' },
            { name: '2 Year Plan', renewalKeyword: 'every 2 year' },
            { name: 'Annual Plan', renewalKeyword: 'every year' },
            { name: 'Monthly Plan', renewalKeyword: 'every month' }
        ];

        for (const plan of allPlans) {
            logger.step(`Verifying Plan: ${plan.name}`);

            // Select the plan
            await subscriptionPage.selectPlan(plan.name);

            // Verify Pricing
            const prices = await subscriptionPage.getPricingDetails();

            // 1. Standard Price should be visible and contain a dollar value
            expect(prices.standard, `Standard price for ${plan.name} should be visible`).toContain('$');

            // 2. Total should be visible and contain a dollar value
            expect(prices.total, `Total price for ${plan.name} should be visible`).toContain('$');

            // 3. Discount (Optional but logged)
            if (prices.discount) {
                expect(prices.discount).toContain('$');
                logger.info(`✓ Discount verified: ${prices.discount}`);
            }

            // Verify Renewal Message Paragraph
            const renewalMsg = await subscriptionPage.getRenewalMessage();
            expect(renewalMsg.toLowerCase()).toContain(plan.renewalKeyword.toLowerCase());
            logger.info(`✓ Renewal message verified: "${renewalMsg}"`);

            logger.info(`✓ Successfully verified all elements for: ${plan.name}`);
        }

        logger.info('Comprehensive Plan Verification Test Complete ✅');
    });

    // -------------------------------------------------------------------
    // TEST 2: E2E Subscription Checkout (Unchanged as per requirement)
    // -------------------------------------------------------------------
    test('TC-02: E2E Subscription Checkout Flow', async ({ page }) => {
        logger.step('Starting E2E Subscription Checkout Test');
        await loginAndReachDashboard(page);
        await dashboardPage.navigateToSubscriptionViaDropdown();
        await subscriptionPage.verifyOnSubscriptionPage();

        // Fill Payment Details
        await subscriptionPage.fillPaymentDetails(
            '4111111111111111',
            '01',
            '2027',
            '234'
        );

        // Fill Billing Address
        await subscriptionPage.fillBillingAddress(
            'testingAddress',
            'CityTest',
            'Virginia',
            '75001'
        );

        // Verify reCAPTCHA is visible
        await subscriptionPage.verifyRecaptchaPresent();

        // Click Subscribe
        await subscriptionPage.clickSubscribe();

        logger.info('E2E Subscription Checkout Flow Complete ✅');
    });
});
