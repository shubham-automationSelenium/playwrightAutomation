import { test, expect } from '@fixtures/fixtures';
import { logger } from '@utils/Logger';
import testData from '@testdata/users.json';

// Using .serial to ensure tests run in order and share the merchant created in TC-M02
test.describe.serial('Merchant Management E2E', () => {
    test.setTimeout(180000);

    const merchantUser = testData.users.find(u => u.role === 'merchant_test_user')!;
    // Generate a fixed name for this suite's run
    const timestamp = Date.now();
    const merchantName = `Merchant_${timestamp}`;
    const updatedMerchantName = `Merchant_${timestamp}_Edited`;
    const category = 'Arrears & Past due';
    const updatedCategory = 'Child Related';

    test.beforeEach(async ({ loginPage, dashboardPage, familySelectionPage, page }) => {
        logger.step('Logging in for Merchant Test');
        await loginPage.goto();
        await loginPage.login(merchantUser.email, merchantUser.password);

        const familyHeading = page.getByText('Choose family');
        const dashboardHeading = page.getByText('Welcome To SupportPay!');

        await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });

        if (await familyHeading.isVisible()) {
            await familySelectionPage.waitForPageLoad();
            await familySelectionPage.selectFamilyByName('Automation Family');
            await familySelectionPage.clickNext();
            // Increased timeout for slow environments
            await dashboardHeading.waitFor({ state: 'visible', timeout: 60000 });
        }

        await dashboardPage.waitForPageLoad();
        await dashboardPage.closeAllPopups();
        await page.waitForTimeout(1000);
        await dashboardPage.navigateToMerchants();
    });

    test('TC-M01: Verify Mandatory Fields (Name & Category)', async ({ merchantPage, page }) => {
        logger.step('Verifying mandatory fields on Merchant Modal');
        await merchantPage.clickAddMerchant();

        // Verify button is disabled initially
        expect(await merchantPage.isSubmitButtonDisabled(), 'Submit button should be disabled when form is empty').toBeTruthy();

        // Trigger validation for Name
        await merchantPage.nameInput.fill('Temp');
        await merchantPage.nameInput.clear();
        await merchantPage.nameInput.blur();

        const nameError = await merchantPage.getErrorMessage();
        expect(nameError).toBe('This field cannot be blank!');
        logger.info('✓ Verified mandatory error message for Name.');

        // Fill Name but keep Category empty
        await merchantPage.nameInput.fill(merchantName);
        expect(await merchantPage.isSubmitButtonDisabled(), 'Submit button should be disabled when Category is empty').toBeTruthy();
        logger.info('✓ Verified button remains disabled when Category is empty.');
    });

    test('TC-M02: Add New Merchant and Verify Visibility', async ({ merchantPage }) => {
        logger.step('Adding new merchant and verifying visibility');
        await merchantPage.clickAddMerchant();
        await merchantPage.fillMerchantDetails({
            name: merchantName,
            category: category
        });

        expect(await merchantPage.isSubmitButtonDisabled(), 'Submit button should be enabled').toBeFalsy();
        await merchantPage.submitMerchant();

        expect(await merchantPage.verifyMerchantInList(merchantName)).toBeTruthy();
        logger.info(`✓ Merchant "${merchantName}" added and verified on UI.`);
    });

    test('TC-M03: Edit Merchant and Verify Updates', async ({ merchantPage }) => {
        logger.step('Editing merchant and verifying updates');
        await merchantPage.openEditMerchant(merchantName, category);
        await merchantPage.fillMerchantDetails({
            name: updatedMerchantName,
            category: updatedCategory
        });
        await merchantPage.saveChanges();

        expect(await merchantPage.verifyMerchantInList(updatedMerchantName)).toBeTruthy();
        logger.info(`✓ Merchant updated to "${updatedMerchantName}" and verified on UI.`);
    });

    test('TC-M04: Delete Merchant and Confirm Removal', async ({ merchantPage }) => {
        logger.step('Deleting merchant and confirming removal');
        await merchantPage.deleteMerchant(updatedMerchantName);

        expect(await merchantPage.verifyMerchantInList(updatedMerchantName)).toBeFalsy();
        logger.info(`✓ Merchant "${updatedMerchantName}" deleted and absence verified on UI.`);
    });
});
