// TEST FRAMEWORK: We import `test` and `expect`.
// `test` is used to define test cases. `expect` is used for assertions (checks).
import { test, expect } from '@fixtures/fixtures';
import { logger } from '@utils/Logger';
import testData from '@testdata/users.json';

// SERIAL EXECUTION: We use `test.describe.serial` because these 3 tests depend on each other.
// 1. Create -> 2. Edit (needs created item) -> 3. Delete (needs edited item).
// If we ran them in parallel, Step 2 might fail because Step 1 hasn't finished yet.
test.describe.serial('Member Management E2E', () => {
    // TIMEOUT: We give this entire suite 4 minutes to run because E2E flows are slow.
    test.setTimeout(240000);

    // TEST DATA: We generate dynamic data (timestamp) so we don't conflict with previous runs.
    const merchantUser = testData.users.find(u => u.role === 'merchant_test_user')!;
    // Constraint: Name must be < 6 chars including number
    const childFirstName = `C${Math.floor(Math.random() * 999)}`;
    const childLastName = `Auto`;
    const editedFirstName = `E${Math.floor(Math.random() * 999)}`; // Also < 6 chars

    // SETUP HOOK: This runs BEFORE EACH test in this group.
    // It ensures every test starts from a clean slate (Logged in, on the Member page).
    test.beforeEach(async ({ loginPage, dashboardPage, familySelectionPage, memberPage, page }) => {
        logger.info('Logging in for Member Test');
        await loginPage.goto();
        await loginPage.login(merchantUser.email, merchantUser.password);

        // HANDLING FLAKY NAVIGATION: We wait for EITHER the family page OR the dashboard.
        const familyHeading = page.getByText('Choose family');
        const dashboardHeading = page.getByText('Welcome To SupportPay!');

        try {
            // OR LOGIC: wait for X or Y.
            await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });
        } catch (e) {
            // RETRY: If loading stuck, reload the page.
            logger.info('Dashboard/Family heading not visible, attempting refresh...');
            await page.reload();
            await expect(familyHeading.or(dashboardHeading)).toBeVisible({ timeout: 60000 });
        }

        // CONDITIONAL LOGIC: If we are on the family selection page, select one.
        if (await familyHeading.isVisible()) {
            await familySelectionPage.waitForPageLoad();
            await familySelectionPage.selectFamilyByName('Automation Family');
            await familySelectionPage.clickNext();

            try {
                await dashboardHeading.waitFor({ state: 'visible', timeout: 45000 });
            } catch (e) {
                // If dashboard doesn't appear, maybe we need to click "Next" again?
                logger.info('Dashboard not appearing after family selection, checking if stuck...');
                if (await page.getByText('Please wait...').isVisible()) {
                    await familySelectionPage.clickNext();
                }
                await dashboardHeading.waitFor({ state: 'visible', timeout: 30000 });
            }
        }

        // Navigate to the area under test
        await dashboardPage.waitForPageLoad();
        await dashboardPage.closeAllPopups();
        await dashboardPage.navigateToMembers();
        await memberPage.verifyOnMemberPage();
    });

    test('TC-MB01: Create New Child and Verify Visibility', async ({ memberPage }) => {
        logger.step('📍 STEP 1: Creating a new child member');
        await memberPage.clickAddMember();
        await memberPage.enableDependentChild();

        await memberPage.fillName(childFirstName, childLastName);

        // ASSERTION: Check that the button is enabled before clicking.
        expect(await memberPage.isSubmitButtonEnabled()).toBeTruthy();

        // Pass `false` to indicate we want "Do Not Invite" (since it's a child).
        await memberPage.submitMember(false);

        // VERIFICATION: Check if the new member appears in the list.
        const isVisible = await memberPage.verifyMemberInList(childFirstName, childLastName);
        expect(isVisible).toBeTruthy(); // The test fails if this is false.
        logger.info(`✓ Child "${childFirstName}" created and verified.`);
    });

    test('TC-MB02: Edit Child and Verify Updates', async ({ memberPage }) => {
        logger.step('📍 STEP 2: Editing the child member');

        // We search for the child created in Step 1.
        await memberPage.openEditMember(childFirstName, childLastName);

        // Change the name
        await memberPage.fillName(editedFirstName, childLastName);

        await memberPage.saveChanges();

        // Verify the NEW name is present.
        const isVisible = await memberPage.verifyMemberInList(editedFirstName, childLastName);
        expect(isVisible).toBeTruthy();
        logger.info(`✓ Child name updated to "${editedFirstName}" and verified.`);
    });

    test('TC-MB03: Delete Child and Verify Removal', async ({ memberPage, page }) => {
        logger.step('📍 STEP 3: Deleting the child member');

        // We delete the EDITED child from Step 2.
        await memberPage.deleteMember(editedFirstName, childLastName);

        // EXPLICIT WAIT: Wait for the element to disappear completely to handle animation delays.
        // We use a locator that targets the distinct text of the member name.
        const memberCard = page.locator('.ant-card, .ant-col').filter({ hasText: editedFirstName });
        await expect(memberCard).toBeHidden({ timeout: 15000 });

        // NEGATIVE ASSERTION: We expect the member to NOT be visible.
        const isVisible = await memberPage.verifyMemberInList(editedFirstName, childLastName, false);
        expect(isVisible).toBeFalsy(); // Pass if false (not found).
        logger.info(`✓ Child "${editedFirstName}" removal verified.`);
    });
});
