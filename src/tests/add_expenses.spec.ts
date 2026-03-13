
import { test, expect } from '@fixtures/fixtures';
import { logger } from '@utils/Logger';
import * as path from 'path';
import * as testData from '../testdata/users.json';


// Helper function
async function verifyWalkthroughNotVisible(dashboard: any, addPage: any, type: 'Expense' | 'Support' | 'Bill') {
    logger.step(`Verifying Walkthrough for type: ${type}`);
    await dashboard.addExpenseButton.click();

    // Check Generic Walkthrough appearing immediately
    if (await addPage.isWalkthroughVisible()) {
        throw new Error('Generic Walkthrough appeared immediately but should NOT be visible!');
    }

    // Select Type
    await addPage.selectType(type);

    // Check Specific Walkthrough appearing after selection
    if (await addPage.isWalkthroughVisible()) {
        throw new Error(`Walkthrough for ${type} appeared but should NOT be visible!`);
    }

    logger.info(`✓ Walkthrough correctly NOT verified for ${type}`);

    // Close modal to reset
    await addPage.page.keyboard.press('Escape');
    await addPage.page.waitForTimeout(1000); // Give it a second to close

    // Check if another layer is open
    const modalVisible = await addPage.page.locator('.ant-modal-content').first().isVisible();
    if (modalVisible) {
        await addPage.page.keyboard.press('Escape');
        await addPage.page.waitForTimeout(1000);
    }
}

// Data Logic Helper
function generateTransactionData(type: string) {
    const timestamp = Date.now();
    const merchant = `${type} Merchant - ${timestamp}`;
    const amount = (Math.random() * 1000 + 50).toFixed(2);
    const description = `${type} Expense - Generated via Automation`;

    // Date Logic
    const d = new Date();
    const date = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    return { merchant, amount, description, date };
}

test.describe('Add Expense Tests', () => {

    test.beforeEach(async ({ loginPage, dashboardPage, familySelectionPage, apiManager }) => {
        // Authenticate using dynamic user fetch if possible, or static lookup from JSON as fallback
        await loginPage.goto();
        const user = testData.users.find(u => u.role === 'merchant_test_user');
        if (!user) throw new Error('User not found');

        await loginPage.login(user.email, user.password);

        // Wait for EITHER the dashboard OR the family selection page to load
        logger.step('Waiting for initial post-login redirect');
        await dashboardPage.page.waitForURL(/.*(dashboard|choose-family)/, { timeout: 60000 });

        // Check which page we landed on
        if (dashboardPage.page.url().includes('choose-family')) {
            logger.info('Family Selection Page detected via URL. Selecting family...');
            const familyName = (user as any).familyName || 'Merchant Test Family';
            await familySelectionPage.selectFamilyAndProceed(familyName);

            // Wait for dashboard redirect after selecting family
            await dashboardPage.waitForPageLoad();
        } else {
            // We are already on the dashboard
            await dashboardPage.waitForPageLoad();
        }

        // API Setup: Extract token and initialize
        await apiManager.setTokenFromPage(dashboardPage.page);

        // Fetch initial data to ensure API is working and ready for tests
        const expenses = await apiManager.getExpenses();
        const members = await apiManager.getMembers();
        const merchants = await apiManager.getMerchants();
        const categories = await apiManager.getCategories();
        console.log(`Total expenses fetched: ${expenses?.length || 0}`);
        logger.info(`Total expenses fetched from API: ${expenses?.length || 0}`);
    });





    test('TC-AE01: Add Expense (Reimbursement) @e2e @regression', async ({ dashboardPage, addTransactionPage, transactionsPage }) => {
        logger.step('Starting TC-AE01: Add Expense (Reimbursement) with dynamic data');

        // Generate Data using logic
        const data = generateTransactionData('Reimbursement');

        // We will select 'automation_merchant' so override the randomly generated merchant
        data.merchant = 'automation_merchant';

        // Store the expense name (description) to a file as requested
        const fs = require('fs');
        const expenseFilePath = path.join(process.cwd(), 'src/testdata/expense_name.txt');
        fs.writeFileSync(expenseFilePath, data.description, { encoding: 'utf-8' });
        logger.info(`Stored expense name to ${expenseFilePath}`);

        logger.info(`Generated Test Data: ${JSON.stringify(data)}`);

        // Close any feature popup that may have appeared after dashboard settled (it appears randomly)
        await dashboardPage.closeFeaturePopup();

        // Click Add Expense Button
        await dashboardPage.addExpenseButton.click();

        // Handle Walkthrough Modal
        await addTransactionPage.handleWalkthrough();

        // Select Type: Expense
        await addTransactionPage.selectType('Expense');

        // Step 1: Merchant, Category, Expense Name + Receipt upload (before 'Add Amounts')
        const receiptPath = path.join(process.cwd(), 'src/testdata/receipt.txt');
        let category: string;

        try {
            category = await addTransactionPage.fillStep1(data.description, receiptPath);
        } catch (e: any) {
            if (e.message === 'LimitReachedError') {
                test.skip(true, 'User hit free tier limit on backend');
                return;
            }
            throw e;
        }

        // Step 2: Amount, Date, and Person Split (Select 2 people for Reimbursement)
        let selectedMembers: string[] = [];
        try {
            selectedMembers = await addTransactionPage.fillStep2(data.amount, data.date, 2);
        } catch (e: any) {
            if (e.message === 'LimitReachedError') {
                test.skip(true, 'User hit free tier limit on backend');
                return;
            }
            throw e;
        }


        // Step 5: Verify Review Step
        const reviewData: any = {
            Merchant: data.merchant,
            Category: category,
            Amount: data.amount,
            Date: data.date,
            Description: data.description
        };
        // Add selected members to validation
        selectedMembers.forEach((member, i) => {
            reviewData[`Member_${i}`] = member;
        });
        await addTransactionPage.verifyReviewDetails(reviewData);

        // Submit
        await addTransactionPage.submit();

        // Post-Creation: Go to Transactions Page
        await dashboardPage.navigateToTransactions();

        // Verify entry in table
        await transactionsPage.verifyTransactionVisible(data.description, data.amount);

        // Open details and verify
        await transactionsPage.openTransactionAndVerify(data.description, reviewData);

        logger.info('TC-AE01 Completed Successfully ✅');
    });

    test('TC-AE02: Add Support @e2e @regression', async ({ dashboardPage, addTransactionPage, transactionsPage }) => {
        logger.step('Starting TC-AE02: Add Support with dynamic data');

        // Generate Data using logic
        const data = generateTransactionData('Support');
        const category = 'Child Support';

        logger.info(`Generated Test Data: ${JSON.stringify(data)}`);

        // Click Add Expense Button
        await dashboardPage.addExpenseButton.click();

        // Handle Walkthrough
        await addTransactionPage.handleWalkthrough();

        // Select Type: Support
        await addTransactionPage.selectType('Support');

        // Step 1: Support Details
        let selectedMembers: string[] = [];
        try {
            selectedMembers = await addTransactionPage.fillSupportDetails(data.description, category, data.amount, data.date);
        } catch (e: any) {
            if (e.message === 'LimitReachedError') {
                test.skip(true, 'User hit free tier limit on backend');
                return;
            }
            throw e;
        }

        // Step 5: Verify Review
        const reviewData: any = {
            Merchant: data.merchant,
            Category: category,
            Amount: data.amount,
            Date: data.date,
            Description: data.description
        };
        selectedMembers.forEach((member, i) => {
            reviewData[`Member_${i}`] = member;
        });
        await addTransactionPage.verifyReviewDetails(reviewData);

        // Submit
        await addTransactionPage.submit();

        // Go to Transactions Page
        await dashboardPage.navigateToTransactions();

        // Verify entry
        await transactionsPage.verifyTransactionVisible(data.description, data.amount);

        // Open details
        await transactionsPage.openTransactionAndVerify(data.description, reviewData);

        logger.info('TC-AE02 Completed Successfully ✅');
    });

    test('TC-AE03: Verify Walkthrough behavior based on expense count @regression', async ({ dashboardPage, addTransactionPage, apiManager }) => {
        logger.step('Starting TC-AE03: Checking Expense Count via API');

        let expenseCount = 1; // Default to assuming expenses exist if API fails

        try {
            const expenses = await apiManager.getExpenses();
            if (expenses) {
                expenseCount = Array.isArray(expenses) ? expenses.length : (expenses.count || 0);
                logger.info(`Verified API Expense Count: ${expenseCount}`);
            } else {
                logger.warn('Failed to fetch expenses count from API. Assuming > 0.');
            }
        } catch (e) {
            logger.warn(`Error fetching expenses via API Manager: ${e}`);
        }


        // Test Logic
        if (expenseCount >= 1) {
            logger.info('User has existing expenses. Verifying Walkthrough does NOT appear.');

            // Check Expense Type
            await verifyWalkthroughNotVisible(dashboardPage, addTransactionPage, 'Expense');

            // Reload to reset state
            await dashboardPage.page.reload();
            await dashboardPage.waitForPageLoad();

            // Check Support Type
            await verifyWalkthroughNotVisible(dashboardPage, addTransactionPage, 'Support');
            await dashboardPage.page.reload();
            await dashboardPage.waitForPageLoad();

            // Check Bill Type
            await verifyWalkthroughNotVisible(dashboardPage, addTransactionPage, 'Bill');

            logger.info('TC-AE03 Completed Successfully ✅');

        } else {
            logger.info('User has 0 expenses. Walkthrough should be visible.');
        }
    });
});



