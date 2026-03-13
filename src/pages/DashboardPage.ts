import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class DashboardPage {
    readonly page: Page;

    // Dashboard header elements
    readonly welcomeHeading: Locator;
    readonly addExpenseButton: Locator;
    readonly meetWithUsButton: Locator;
    readonly upgradeSubscriptionHeaderButton: Locator;

    // User profile / dropdown in top-right
    readonly userAvatar: Locator;
    readonly profileDropdownTrigger: Locator;

    // Sidebar navigation
    readonly sidebarHome: Locator;
    readonly sidebarTransactions: Locator;
    readonly sidebarMessages: Locator;
    readonly sidebarDocuments: Locator;
    readonly sidebarFamily: Locator;
    readonly sidebarMerchants: Locator;
    readonly sidebarMembers: Locator;
    readonly sidebarTotals: Locator;

    // Bottom-left sidebar widget
    readonly freeAccountText: Locator;
    readonly sidebarUpgradeLink: Locator;

    // Profile dropdown menu items (visible after clicking dropdown trigger)
    readonly menuPersonalInfo: Locator;
    readonly menuSubscription: Locator;
    readonly menuFinancialInstitutions: Locator;
    readonly menuEmailNotifications: Locator;
    readonly menuMobileNotifications: Locator;
    readonly menuTakeATour: Locator;
    readonly menuNeedHelp: Locator;
    readonly menuNewFeatures: Locator;
    readonly menuLogOut: Locator;

    // Modal / popup elements (for closing random popups)
    readonly modalOverlay: Locator;
    readonly modalCloseButton: Locator;
    readonly modalContent: Locator;

    // "Choose Your Plan" upgrade modal
    readonly upgradePlanModal: Locator;
    readonly upgradePlanModalClose: Locator;

    constructor(page: Page) {
        this.page = page;

        // Dashboard content
        this.welcomeHeading = page.getByText(/Welcome To SupportPay/i).or(page.locator('.family-identity-name')).first();
        this.addExpenseButton = page.locator('#add-expense-btn');
        this.meetWithUsButton = page.getByRole('button', { name: /Meet with Us/i });
        this.upgradeSubscriptionHeaderButton = page.getByRole('button', { name: /Upgrade Subscription/i });

        // Top-right user profile area
        this.userAvatar = page.locator('.ant-avatar');
        // Specifically target the dropdown trigger that contains the user avatar/initials
        this.profileDropdownTrigger = page.locator('.ant-dropdown-trigger').filter({ has: this.userAvatar });

        // Sidebar navigation
        this.sidebarHome = page.getByText('Home', { exact: true });
        this.sidebarTransactions = page.getByText('Transactions', { exact: true });
        this.sidebarMessages = page.getByText('Messages', { exact: true });
        this.sidebarDocuments = page.getByText('Documents', { exact: true });
        this.sidebarFamily = page.locator('.ant-menu-submenu-title').filter({ hasText: 'Family' });
        this.sidebarMerchants = page.locator('.ant-menu-item').filter({ hasText: /^Merchants$/ });
        this.sidebarMembers = page.locator('.ant-menu-item').filter({ hasText: /^Members$/ });
        this.sidebarTotals = page.getByText('Totals', { exact: true });

        // Bottom-left widget
        this.freeAccountText = page.getByText('This is a Free Account');
        this.sidebarUpgradeLink = page.getByText('Upgrade Subscription').first();

        // Profile dropdown menu items
        this.menuPersonalInfo = page.getByText('Personal Information');
        // Use a more specific locator for the subscription menu item
        this.menuSubscription = page.locator('.ant-dropdown-menu-item, .ant-menu-item').filter({ hasText: /^Subscription$/ });
        this.menuFinancialInstitutions = page.getByText('Financial Institutions');
        this.menuEmailNotifications = page.getByText('Email Notifications');
        this.menuMobileNotifications = page.getByText('Mobile Notifications');
        this.menuTakeATour = page.getByText('Take a Tour');
        this.menuNeedHelp = page.getByText('Need Help?');
        this.menuNewFeatures = page.getByText('New Features and Fixes');
        this.menuLogOut = page.getByText('Log Out');

        // Generic modal/popup handlers (Ant Design modal)
        this.modalOverlay = page.locator('.ant-modal-wrap');
        this.modalCloseButton = page.locator('.ant-modal-close').first();
        this.modalContent = page.locator('.ant-modal-content').first();

        // "Choose Your Plan" upgrade modal
        this.upgradePlanModal = page.locator('.ant-modal-content').filter({
            hasText: 'Choose Your Plan',
        });
        this.upgradePlanModalClose = this.upgradePlanModal.locator('.ant-modal-close');
    }

    async waitForPageLoad(): Promise<void> {
        logger.step('Waiting for Dashboard page load');
        // First wait for the URL to be the actual dashboard (bypasses the "Please wait..." redirect screen)
        await this.page.waitForURL('**/dashboard', { timeout: 60000 });
        // Use domcontentloaded instead of networkidle — the dev server has continuous background requests
        // that prevent networkidle from ever resolving
        await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
        // Then confirm the Add Expense button is visible as the final check
        await this.addExpenseButton.waitFor({ state: 'visible', timeout: 30000 });
        logger.info('✓ Dashboard loaded. Main navigation elements are visible.');
        // Close any feature list popup or announcement popup that may block further actions
        await this.closeFeaturePopup();
    }

    /**
     * Closes any announcement/feature popup (e.g. 'What's New in SupportPay!')
     * that appears randomly after dashboard load.
     * Tries the header X button first, then the 'Lets Get Started' button as fallback.
     */
    async closeFeaturePopup(): Promise<void> {
        try {
            // Give the popup up to 3 seconds to appear
            await this.page.waitForTimeout(3000);

            // Look for the Feature Announcement modal specifically
            const featureModal = this.page.locator('.ant-modal-wrap').first();

            const isVisible = await featureModal.isVisible();
            if (!isVisible) {
                logger.info('No feature/announcement popup detected.');
                return;
            }

            logger.info('⚠ Feature/announcement popup detected. Closing via header X button...');

            // Strategy 1: Click the X (close) button in the modal header
            const closeBtn = featureModal.locator('.ant-modal-close').first();
            if (await closeBtn.isVisible()) {
                await closeBtn.click();
                await featureModal.waitFor({ state: 'hidden', timeout: 5000 });
                logger.info('✓ Feature popup closed via X button.');
                return;
            }

            // Strategy 2: Click 'Lets Get Started' button if X is not visible
            const letsGoBtn = featureModal.getByRole('button', { name: /lets get started/i }).first();
            if (await letsGoBtn.isVisible()) {
                await letsGoBtn.click();
                await featureModal.waitFor({ state: 'hidden', timeout: 5000 });
                logger.info('✓ Feature popup dismissed via "Lets Get Started" button.');
                return;
            }

            // Strategy 3: Press Escape as last resort
            await this.page.keyboard.press('Escape');
            logger.info('✓ Feature popup dismissed via Escape key.');
        } catch {
            logger.info('No popup to close or already dismissed.');
        }
    }

    /**
     * Verify the user is on the dashboard
     */
    async verifyOnDashboard(): Promise<void> {
        await expect(this.page).toHaveURL(/.*dashboard/);
        await this.welcomeHeading.waitFor({ state: 'visible', timeout: 15000 });
        logger.info('✓ Confirmed user is on the dashboard.');
    }

    /**
     * Close any visible Ant Design modal/popup (reusable)
     * Returns true if a modal was found and closed, false otherwise
     */
    async closeAnyPopup(): Promise<boolean> {
        try {
            // Wait briefly to see if a modal appears
            await this.modalContent.waitFor({ state: 'visible', timeout: 5000 });
            logger.info('⚠ Popup/modal detected, closing it...');
            await this.modalCloseButton.click();
            // Wait for modal to disappear
            await this.modalContent.waitFor({ state: 'hidden', timeout: 5000 });
            logger.info('✓ Popup/modal closed successfully.');
            return true;
        } catch {
            logger.info('No popup/modal detected.');
            return false;
        }
    }

    /**
     * Close all visible popups (handles multiple popups appearing one after another)
     */
    async closeAllPopups(): Promise<number> {
        let closedCount = 0;
        let hasMore = true;

        while (hasMore) {
            hasMore = await this.closeAnyPopup();
            if (hasMore) closedCount++;
        }

        if (closedCount > 0) {
            logger.info(`✓ Closed ${closedCount} popup(s) total.`);
        }
        return closedCount;
    }

    /**
     * Close the "Choose Your Plan" upgrade modal specifically
     */
    async closeUpgradePlanModal(): Promise<boolean> {
        try {
            await this.upgradePlanModal.waitFor({ state: 'visible', timeout: 5000 });
            logger.info('⚠ "Choose Your Plan" modal detected, closing it...');
            await this.upgradePlanModalClose.click();
            await this.upgradePlanModal.waitFor({ state: 'hidden', timeout: 5000 });
            logger.info('✓ "Choose Your Plan" modal closed.');
            return true;
        } catch {
            logger.info('No "Choose Your Plan" modal detected.');
            return false;
        }
    }

    /**
     * Open the profile dropdown menu in the top-right corner
     */
    async openProfileDropdown(): Promise<void> {
        await this.profileDropdownTrigger.waitFor({ state: 'visible' });
        await this.profileDropdownTrigger.click();
        // Wait for dropdown menu to appear
        await this.page.locator('.ant-dropdown-menu').waitFor({ state: 'visible', timeout: 5000 });
        logger.info('✓ Profile dropdown menu opened.');
    }

    /**
     * Navigate to Subscription page via the profile dropdown menu
     */
    async navigateToSubscriptionViaDropdown(): Promise<void> {
        logger.step('Navigating to Subscription page via profile dropdown');
        await this.openProfileDropdown();

        // Wait for the menu item and click
        await this.menuSubscription.waitFor({ state: 'visible' });
        await this.menuSubscription.click();
        logger.info('✓ Clicked "Subscription" in profile dropdown menu.');

        // Wait for navigation
        await this.page.waitForLoadState('load');
    }

    /**
     * Navigate to Transactions page via the sidebar
     */
    async navigateToTransactions(): Promise<void> {
        logger.step('Navigating to Transactions page via sidebar');

        // Dismiss any modal that may still be open after form submission
        try {
            const openModal = this.page.locator('.ant-modal-wrap').first();
            if (await openModal.isVisible({ timeout: 1000 })) {
                logger.info('Lingering modal detected — dismissing via Escape...');
                await this.page.keyboard.press('Escape');
                await openModal.waitFor({ state: 'hidden', timeout: 5000 });
            }
        } catch { /* no modal */ }

        // Dismiss OneSignal push notification banner if it appears ("Get notified... Allow / Later")
        try {
            const onesignalLater = this.page.locator('#onesignal-slidedown-container, .onesignal-slidedown-container')
                .getByRole('button', { name: /Later|No thanks|Dismiss/i }).first();
            if (await onesignalLater.isVisible({ timeout: 2000 })) {
                logger.info('OneSignal notification banner detected — clicking Later...');
                await onesignalLater.click();
                await this.page.waitForTimeout(500);
            }
        } catch { /* no banner */ }

        await this.sidebarTransactions.waitFor({ state: 'visible' });
        await this.sidebarTransactions.click();
        logger.info('✓ Clicked "Transactions" in sidebar.');
        await this.page.waitForLoadState('domcontentloaded');
    }

    /**
     * Navigate to Merchants page via the sidebar Family -> Merchants
     */
    async navigateToMerchants(): Promise<void> {
        logger.step('Navigating to Merchants page via sidebar');
        await this.sidebarFamily.waitFor({ state: 'visible', timeout: 30000 });

        // If 'Merchants' is not visible, click 'Family' to expand
        if (!await this.sidebarMerchants.isVisible()) {
            logger.info('Sidebar "Merchants" not visible, clicking "Family" to expand...');
            await this.sidebarFamily.click();
            await this.page.waitForTimeout(1000);
        }

        try {
            await this.sidebarMerchants.waitFor({ state: 'visible', timeout: 10000 });
        } catch (e) {
            logger.info('Sidebar "Merchants" still not visible, clicking "Family" again...');
            await this.sidebarFamily.click();
            await this.sidebarMerchants.waitFor({ state: 'visible', timeout: 10000 });
        }

        await this.sidebarMerchants.scrollIntoViewIfNeeded();
        await this.sidebarMerchants.click({ force: true });
        logger.info('✓ Clicked "Merchants" in sidebar.');

        await this.page.waitForLoadState('load');
    }

    /**
     * Navigate to Members page via the sidebar Family -> Members
     */
    async navigateToMembers(): Promise<void> {
        logger.step('Navigating to Members page via sidebar');

        // NESTED HELPER: We define a small function inside this method to handle repetitive logic.
        // This function checks if the "Members" link is hidden (collapsed sidebar) and clicks "Family" to show it.
        const ensureExpanded = async () => {
            if (!await this.sidebarMembers.isVisible()) {
                logger.info('Sidebar "Members" not visible, clicking "Family" to expand...');
                await this.sidebarFamily.click({ force: true });
                await this.page.waitForTimeout(1000);
            }
        };

        await this.sidebarFamily.waitFor({ state: 'visible', timeout: 30000 });
        await ensureExpanded();

        try {
            await this.sidebarMembers.click({ force: true, timeout: 5000 });
        } catch (e) {
            logger.info('Failed to click sidebar Members, retrying after checking expansion...');
            await ensureExpanded();
            await this.sidebarMembers.click({ force: true });
        }

        logger.info('✓ Clicked "Members" in sidebar.');
        await this.page.waitForLoadState('load');
    }

    /**
     * Navigate to Subscription via the sidebar "Upgrade Subscription" link
     */
    async navigateToSubscriptionViaSidebar(): Promise<void> {
        logger.step('Navigating to Subscription via sidebar "Upgrade Subscription" link');
        await this.sidebarUpgradeLink.waitFor({ state: 'visible' });
        await this.sidebarUpgradeLink.click();
        logger.info('✓ Clicked "Upgrade Subscription" in sidebar.');

        await this.page.waitForLoadState('load');
    }

    /**
     * Verify key dashboard elements are visible
     */
    async verifyDashboardElements(): Promise<void> {
        await this.welcomeHeading.waitFor({ state: 'visible' });
        await this.addExpenseButton.waitFor({ state: 'visible' });
        await this.sidebarHome.waitFor({ state: 'visible' });
        await this.sidebarTransactions.waitFor({ state: 'visible' });
        logger.info('✓ Key dashboard elements (heading, Add Expense, sidebar) are visible.');
    }
}
