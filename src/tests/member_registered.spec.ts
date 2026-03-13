// ADVANCED TEST SUITE: This suite handles "Registered" members (adults with emails, etc.)
// It follows similar patterns to member.spec.ts but tests different flows.
import { test, expect } from '@fixtures/fixtures';
import { logger } from '@utils/Logger';
import testData from '@testdata/users.json';

test.describe.serial('Registered Member Management E2E', () => {
    test.setTimeout(300000); // 5 minutes timeout

    // DYNAMIC DATA: We calculate unique names at the start of the suite run.
    const merchantUser = testData.users.find(u => u.role === 'merchant_test_user')!;
    const regFirstName = `User_${Math.floor(Date.now() / 1000)}`;
    const regLastName = `Automation`;
    const regEmail = `sp_test_${Math.floor(Date.now() / 1000)}@supportpay.com`;

    const regEmailFirstName = `EmailUser_${Math.floor(Date.now() / 1000)}`;
    const regEmailLastName = `Automation`;

    const editedNameNoEmail = `${regFirstName}_Edited`;
    const editedNameWithEmail = `${regEmailFirstName}_Edited`;

    // SHARED SETUP: Encapsulates login and navigation.
    test.beforeEach(async ({ loginPage, dashboardPage, familySelectionPage, memberPage, page }) => {
        logger.info('Logging in for Registered Member Test');
        await loginPage.goto();
        await loginPage.login(merchantUser.email, merchantUser.password);

        // ROBUST NAVIGATION: Handle both direct Dashboard access AND Family Selection screen.
        const familyHeading = page.getByText('Choose family');
        const dashboardHeading = page.getByText('Welcome To SupportPay!');

        try {
            await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });
        } catch (e) {
            logger.info('Dashboard/Family heading not visible, attempting refresh...');
            await page.reload();
            await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });
        }

        if (await familyHeading.isVisible()) {
            await familySelectionPage.waitForPageLoad();
            await familySelectionPage.selectFamilyByName('Automation Family');
            await familySelectionPage.clickNext();

            try {
                await dashboardHeading.waitFor({ state: 'visible', timeout: 45000 });
            } catch (e) {
                // FALLBACK: If "Next" didn't register or spinner got stuck.
                logger.info('Dashboard not appearing after family selection, checking if stuck...');
                if (await page.getByText('Please wait...').isVisible()) {
                    await familySelectionPage.clickNext();
                }
                await dashboardHeading.waitFor({ state: 'visible', timeout: 30000 });
            }
        }

        await dashboardPage.waitForPageLoad();
        await dashboardPage.closeAllPopups();
        await dashboardPage.navigateToMembers();
        await memberPage.verifyOnMemberPage();
    });

    // TEST CASE 1: verify UI elements
    test('TC-MB-REG-01: Verify Modal Elements and Links', async ({ memberPage }) => {
        logger.step('📍 STEP 1: Verifying Add Member modal elements and links');
        await memberPage.clickAddMember();
        // VERIFICATION METHOD: Checks multiple elements (inputs, links) inside.
        await memberPage.verifyModalElements();

        await memberPage.clickWhyInvite();
        await memberPage.clickViewInvitation();
    });

    test('TC-MB-REG-02: Add User Without Email', async ({ memberPage }) => {
        logger.step('📍 STEP 2: Adding user without email id');
        await memberPage.clickAddMember();
        await memberPage.fillName(regFirstName, regLastName);

        // Assert button enablement
        expect(await memberPage.isSubmitButtonEnabled()).toBeTruthy();

        // Submit button 'Add Member & Do Not Invite' should be used
        await memberPage.submitMember(false); // isInvite = false

        const isVisible = await memberPage.verifyMemberInList(regFirstName, regLastName);
        expect(isVisible).toBeTruthy();
        logger.info('✓ added user without email id');
    });

    test('TC-MB-REG-03: Edit User (No Email) and Verify Name Update', async ({ memberPage }) => {
        logger.step('📍 STEP 3: Editing user without email');
        await memberPage.openEditMember(regFirstName, regLastName);
        await memberPage.fillName(editedNameNoEmail, regLastName);
        await memberPage.saveChanges();

        const isVisible = await memberPage.verifyMemberInList(editedNameNoEmail, regLastName);
        expect(isVisible).toBeTruthy();
        logger.info('✓ Updated name visible on UI');

        // Clean up
        await memberPage.deleteMember(editedNameNoEmail, regLastName);
        expect(await memberPage.verifyMemberInList(editedNameNoEmail, regLastName, false)).toBeFalsy();
    });

    test('TC-MB-REG-04: Add User With Email', async ({ memberPage }) => {
        logger.step('📍 STEP 4: Adding user with email id');
        await memberPage.clickAddMember();
        await memberPage.fillName(regEmailFirstName, regEmailLastName);
        await memberPage.fillEmail(regEmail);

        expect(await memberPage.isSubmitButtonEnabled()).toBeTruthy();

        await memberPage.submitMember(false);

        const isVisible = await memberPage.verifyMemberInList(regEmailFirstName, regEmailLastName);
        expect(isVisible).toBeTruthy();
        logger.info('✓ user is visible over UI with email');
    });

    test('TC-MB-REG-05: Edit User (With Email) and Verify Email is Read-Only', async ({ memberPage }) => {
        logger.step('📍 STEP 5: Verifying email field is read-only and name can be updated');
        await memberPage.openEditMember(regEmailFirstName, regEmailLastName);

        await memberPage.verifyEmailReadOnly();

        await memberPage.fillName(editedNameWithEmail, regEmailLastName);
        await memberPage.saveChanges();

        const isVisible = await memberPage.verifyMemberInList(editedNameWithEmail, regEmailLastName);
        expect(isVisible).toBeTruthy();
        logger.info('✓ updated name on UI verified for user with email');

        // Clean up
        await memberPage.deleteMember(editedNameWithEmail, regEmailLastName);
        expect(await memberPage.verifyMemberInList(editedNameWithEmail, regEmailLastName, false)).toBeFalsy();
    });

    test('TC-MB-REG-06: Delete the Users', async ({ memberPage }) => {
        // This test is now redundant as cleanup is handled within the individual test flows
        // Keeping the placeholder if needed for reporting, otherwise it can be removed
        logger.info('Cleanup is now handled within individual tests.');
    });
});
