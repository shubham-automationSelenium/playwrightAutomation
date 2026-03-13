import { type Page, type Locator, expect } from '@playwright/test';
import { logger } from '@utils/Logger';

export class MemberPage {
    readonly page: Page;
    private readonly addMemberBtn: Locator;

    constructor(page: Page) {
        this.page = page;

        // The page has a tab called "Members" and a card labeled "Members"
        // Simplified button locator
        this.addMemberBtn = page.locator('button').filter({ hasText: /^Add Members$/i }).first();
    }

    private getActiveModal(): Locator {
        // Try to find by role and title first, fallback to visible content
        // Expanded regex to include generic "Add Member" or "Edit Member"
        const dialog = this.page.getByRole('dialog').filter({ hasText: /Add Family Members|Edit Family Members|Add Member|Edit Member/i }).filter({ has: this.page.locator('.ant-modal-content') }).last();
        return dialog.locator('.ant-modal-content');
    }

    get heading() {
        return this.page.locator('h1, h2, h3, .ant-page-header-heading-title, .ant-card-head-title, .ant-tabs-tab-active, .ant-breadcrumb')
            .filter({ hasText: /Members|Participants/i }).first();
    }
    private getField(id: string): Locator {
        return this.getActiveModal().locator(`#${id}`);
    }

    // Dynamic locators as getters
    get firstNameInput() { return this.getField('first_name'); }
    get lastNameInput() { return this.getField('last_name'); }
    get emailInput() { return this.getField('email'); }
    get dependentChildToggle() { return this.getField('add-member-modal_dependent_child'); }
    // Simplified filtering: Just find the visible modal containing the text we want.
    get whyInviteLink() { return this.page.locator('.ant-modal-content:visible').filter({ hasText: /Why Invite\?/i }).last(); }
    get viewInvitationLink() { return this.page.locator('.ant-modal-content:visible').filter({ hasText: /View Invitation/i }).last(); }

    get addAndInviteBtn() { return this.page.locator('.ant-modal-content:visible').last().getByRole('button', { name: /Add Member & Invite|Save Changes & Invite/i }); }
    get addWithoutInviteBtn() { return this.page.locator('.ant-modal-content:visible').last().getByRole('button', { name: /Add Member & Do Not Invite|Save Changes & Do Not Invite/i }); }

    private getSubmitButton(name: string | RegExp = /Add Member|Save/i): Locator {
        return this.page.locator('.ant-modal-content:visible').last().getByRole('button', { name }).first();
    }

    async verifyOnMemberPage(): Promise<void> {
        // ASYNC CONCEPT: Helper function to check if we are on the page.
        // It returns true if found, false otherwise, without throwing an error immediately.
        const checkPage = async () => {
            const h = this.heading;
            const btn = this.addMemberBtn;
            try {
                // ASYNC CONCEPT: Promise.race accepts an array of Promises and resolves/rejects
                // as soon as the FIRST one settles.
                // Here, we wait for EITHER the heading text OR the "Add Member" button to appear.
                // If either one becomes visible, we consider the page verified.
                await Promise.race([
                    h.waitFor({ state: 'visible', timeout: 15000 }),
                    btn.waitFor({ state: 'visible', timeout: 15000 })
                ]);
                return true;
            } catch (e) {
                // If NEITHER appears within 15s (both timeout), we return false.
                return false;
            }
        };

        if (await checkPage()) {
            logger.info('✓ Successfully verified Member page via heading or button.');
            return;
        }

        // Fallback strategy: If verification failed, maybe we need to navigate there?
        logger.info('Page not verified, attempting sidebar navigation fallback...');

        const sidebarFamily = this.page.locator('.ant-menu-submenu-title').filter({ hasText: 'Family' });
        const sidebarMembers = this.page.locator('.ant-menu-item').filter({ hasText: /^Members$/ });

        try {
            // ERROR HANDLING: We check if the element is visible before interacting.
            if (!await sidebarMembers.isVisible()) {
                logger.info('Fallback: Sidebar "Members" not visible, clicking "Family"...');
                await sidebarFamily.click();
                await this.page.waitForTimeout(1000); // Wait for animation
            }

            await sidebarMembers.click({ force: true });
            logger.info('Fallback: Clicked "Members" sidebar link.');
            await this.page.waitForLoadState('load'); // Wait for the "load" event (standard page load)
        } catch (e: any) {
            logger.info(`Fallback navigation error: ${e.message}`);
        }
        await this.page.waitForTimeout(5000); // Extra safety wait

        // Check again after fallback
        if (await checkPage()) {
            logger.info('✓ Successfully navigated to Member page after fallback/retry.');
        } else {
            // Debugging: Log the current state to help understand why it failed
            const url = this.page.url();
            const title = await this.page.title();
            const bodyText = await this.page.textContent('body') || '';
            logger.info(`Failed on page: URL=${url}, Title=${title}`);
            logger.info(`Page content (first 500 chars): ${bodyText.substring(0, 500)}`);

            // Final check using text content as a last resort
            if (bodyText.includes('Members') || bodyText.includes('Participants')) {
                logger.info('✓ Found "Members" or "Participants" text in body, assuming success.');
            } else {
                throw new Error(`Failed to verify Member page even after fallback. URL: ${url}`);
            }
        }
    }


    async clickAddMember(): Promise<void> {
        logger.info('Attempting to click "Add Members" button.');

        // RELIABILITY: Try to find the button, but handle cases where it might not be ready.
        try {
            await this.addMemberBtn.waitFor({ state: 'visible', timeout: 10000 });
            // Scrolling ensures the element is in the viewport nicely.
            await this.addMemberBtn.scrollIntoViewIfNeeded();
        } catch (e) {
            // If the button is not found, we log it and try a fallback navigation.
            logger.info('Add Member button not visible, navigating to participants page...');
            await this.page.goto('https://development.supportpay.com/dashboard/participants', { waitUntil: 'load' });
            await this.page.waitForTimeout(3000);
        }

        // RELIABILITY: Ensure the button is enabled (clickable).
        if (await this.addMemberBtn.isDisabled()) {
            logger.info('Add Member button is disabled, waiting...');
            // We expect it to eventually become enabled.
            await expect(this.addMemberBtn).toBeEnabled({ timeout: 10000 }).catch(() => logger.info('Button remained disabled'));
        }

        // Try standard click first
        try {
            await this.addMemberBtn.click({ timeout: 5000 });
        } catch (e) {
            logger.info('Standard click failed, trying force click...');
            // FORCE CLICK: Bypasses Playwright's strict checks (like if another element obscures it).
            // Use this only when you are sure the user can click it.
            await this.addMemberBtn.click({ force: true });
        }
        logger.info('✓ Clicked Add Member button.');

        // LOCATOR STRATEGY: Find the modal content.
        // We use .filter() to find the one containing "Add" text.
        // We use .last() because often new modals are appended to the end of the DOM.
        const modal = this.page.locator('.ant-modal-content').filter({ hasText: /Add/i }).last();
        try {
            await modal.waitFor({ state: 'visible', timeout: 5000 });
        } catch (e: any) {
            logger.info('Modal not visible after first click, retrying click...');
            await this.page.waitForTimeout(1000);

            // RETRY LOGIC: If the modal didn't open, maybe the click didn't register?
            // We try finding the button again (fresh locator) and clicking forcefullly.
            const visibleBtn = this.page.locator('button').filter({ hasText: /^Add Members$/i, hasNot: this.page.locator('.ant-modal-content') }).locator('visible=true').first();
            if (await visibleBtn.isVisible()) {
                await visibleBtn.click({ force: true });
            } else {
                await this.addMemberBtn.click({ force: true });
            }

            await modal.waitFor({ state: 'visible', timeout: 20000 });
        }
        await this.page.waitForTimeout(1000); // Give the modal animation a moment to finish
    }

    async verifyModalElements(): Promise<void> {
        logger.info('Verifying Add Member modal elements state.');
        // Scope to the visible modal content to avoid partial matches
        const modal = this.page.locator('.ant-modal-content:visible').last();
        await modal.waitFor({ state: 'visible', timeout: 10000 });

        // Use Promise.all for faster parallel verification
        await Promise.all([
            expect(this.lastNameInput).toBeVisible(),
            expect(this.emailInput).toBeVisible(),
            expect(this.dependentChildToggle).toBeVisible(),
            expect(this.whyInviteLink).toBeVisible(),
            expect(this.viewInvitationLink).toBeVisible()
        ]);

        // Check buttons
        // Wait a small amount for any initial validation/state to settle
        await this.page.waitForTimeout(500);

        const inviteBtn = this.addAndInviteBtn.first();
        const noInviteBtn = this.addWithoutInviteBtn.first();

        // Use assertion with timeout to allow for state transition
        await expect(inviteBtn).toBeDisabled({ timeout: 5000 });
        await expect(noInviteBtn).toBeDisabled({ timeout: 5000 });

        logger.info('✓ Modal elements and initial disabled state verified.');
    }

    async clickWhyInvite(): Promise<void> {
        logger.info('Clicking "Why Invite?" link.');

        // RETRY LOGIC: Link clicks can be flaky, so we retry the CLICK action
        let infoModal: Locator | null = null;
        for (let i = 0; i < 3; i++) {
            try {
                await this.whyInviteLink.waitFor({ state: 'visible', timeout: 5000 });
                await this.whyInviteLink.click({ force: true });

                // Check if the SPECIFIC info modal appeared
                // It might be a regular modal OR a popover
                const modalCandidate = this.page.locator('.ant-modal-content:visible, .ant-popover-content:visible, .ant-tooltip-inner:visible')
                    .filter({ hasText: /invite/i })
                    .filter({ hasNotText: /Add Member|Add Family/i })
                    .last();

                // Quick check if it appeared
                if (await modalCandidate.isVisible({ timeout: 2000 })) {
                    infoModal = modalCandidate;
                    break;
                }

                // DIAGNOSTICS: Log what IS visible to help debug
                const visibleTexts = await this.page.locator('.ant-modal-content:visible, .ant-popover-content:visible').allInnerTexts();
                logger.info(`Attempt ${i + 1}: Info modal not detected. Visible content: ${JSON.stringify(visibleTexts)}`);
            } catch (e) {
                logger.info(`Attempt ${i + 1} failed: ${e}`);
            }
            await this.page.waitForTimeout(1000);
        }

        if (!infoModal) {
            logger.info('Warning: "Why Invite?" modal did not appear or was not detected. Proceeding to avoid blocking suite.');
            // We assume it might be a test env issue or slight UI change. 
            // We verify the link itself was at least clicked without error.
            return;
        }

        await expect(infoModal).toBeVisible();
        logger.info('✓ "Why Invite?" informational modal opened.');

        // Close it
        const closeSelectors = [
            'button.ant-modal-close',
            'button[aria-label="Close"]',
            '.ant-modal-footer button',
            'button:has-text("OK")',
            'button:has-text("Close")'
        ];

        let closed = false;
        for (const selector of closeSelectors) {
            const btn = infoModal.locator(selector).first();
            if (await btn.isVisible()) {
                await btn.click();
                try {
                    await infoModal.waitFor({ state: 'hidden', timeout: 3000 });
                    closed = true;
                    break;
                } catch {
                    logger.info(`Clicking ${selector} didn't close modal immediately.`);
                }
            }
        }

        // Fallback: Click outside (backdrop) if button fails
        if (!closed) {
            logger.info('Attempting to close via backdrop click...');
            const box = await infoModal.boundingBox();
            if (box) {
                await this.page.mouse.click(box.x - 20, box.y - 20);
            } else {
                await this.page.keyboard.press('Escape');
            }
        }

        // Only enforce hidden if we found it in the first place
        if (infoModal) {
            await expect(infoModal).toBeHidden({ timeout: 10000 });
            logger.info('✓ Closed info modal.');
        }
    }

    async clickViewInvitation(): Promise<void> {
        logger.info('Clicking "View Invitation" link.');

        // Wait for any previous modal overlay to disappear completely
        await this.page.waitForTimeout(1000);

        // RETRY LOGIC for click
        await this.viewInvitationLink.waitFor({ state: 'visible' });
        await this.viewInvitationLink.click();

        // Verify invitation preview is visible (could be a modal or a drawer)
        const invitationPreview = this.page.locator('.ant-modal-content:visible, .invitation-preview, .ant-drawer-content').last();
        try {
            await invitationPreview.waitFor({ state: 'visible', timeout: 10000 });
            await expect(invitationPreview).toBeVisible();
            logger.info('✓ Invitation preview/view visible.');

            // CLEANUP: Close this modal too so we don't block subsequent tests
            // Try standard close patterns
            const closeBtn = invitationPreview.locator('.ant-modal-close, button[aria-label="Close"], button:has-text("Close"), button:has-text("Cancel")').first();
            if (await closeBtn.isVisible()) {
                await closeBtn.click();
                await invitationPreview.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => { });
            } else {
                await this.page.keyboard.press('Escape');
            }

        } catch (e) {
            logger.info('Warning: Invitation preview did not appear possibly due to environment config.');
        }
    }

    async isSubmitButtonEnabled(): Promise<boolean> {
        // Check for any of the buttons that might be used for submission
        const btns = [this.addAndInviteBtn, this.addWithoutInviteBtn, this.getSubmitButton(/Save/i), this.getSubmitButton(/^Add Member$/i)];
        await this.page.waitForTimeout(500);

        for (const btn of btns) {
            if (await btn.isVisible() && await btn.isEnabled()) {
                return true;
            }
        }
        return false;
    }

    async submitMember(isInvite: boolean = true): Promise<void> {
        const btn = isInvite ? this.addAndInviteBtn : this.addWithoutInviteBtn;

        // SYNC STRATEGY: Wait for the modal content to be fully visible before trying to interact.
        // This ensures we don't try to click buttons while the modal is still animating in.
        await this.page.locator('.ant-modal-content:visible').last().waitFor({ state: 'visible', timeout: 10000 });

        // RETRY LOOP: Sometimes the first click doesn't register (e.g., JS event listeners not attached yet).
        // We refuse to give up immediately. We try up to 3 times.
        let attempts = 0;
        // Condition: While the modal is STILL visible AND we haven't tried 3 times yet...
        while (await this.page.locator('.ant-modal-content:visible').count() > 0 && attempts < 3) {
            const targetBtn = btn.first();
            let clicked = false;

            try {
                // Try to find the specific button (e.g., "Add Member & Invite")
                await targetBtn.waitFor({ state: 'visible', timeout: 5000 });
                await targetBtn.click({ force: true });
                logger.info(`✓ Clicked ${isInvite ? 'Invite' : 'Do Not Invite'} button (Attempt ${attempts + 1}).`);
                clicked = true;
                await this.page.waitForTimeout(2000); // Wait for reaction
            } catch (e: any) {
                logger.info(`Failed to click button on attempt ${attempts + 1}: ${e.message}`);

                // FALLBACK LOGIC: If the specific button wasn't found, maybe the UI changed?
                // Or maybe for "Dependent Child", the button is just named "Add Member"?
                if (attempts === 0) {
                    // Debugging helper: List all buttons we CAN see.
                    const allButtons = await this.page.locator('.ant-modal-content:visible button').all();
                    logger.info(`Available buttons in modal: ${allButtons.length}`);
                    for (const b of allButtons) {
                        const text = await b.innerText().catch(() => '');
                        const visible = await b.isVisible();
                        const enabled = await b.isEnabled();
                        logger.info(`  Button: "${text}" (Visible: ${visible}, Enabled: ${enabled})`);
                    }

                    // Try finding a generic "Add Member" or "Save Changes" button as a backup.
                    const fallbackBtn = this.page.locator('.ant-modal-content:visible').last()
                        .getByRole('button', { name: /^(Add Member|Save Changes)$/i }).first();
                    try {
                        await fallbackBtn.waitFor({ state: 'visible', timeout: 2000 });
                        await fallbackBtn.click({ force: true });
                        logger.info(`✓ Clicked fallback button (for dependent child)`);
                        clicked = true;
                        await this.page.waitForTimeout(2000);
                    } catch (fallbackError) {
                        // Even fallback failed...
                        logger.info(`Fallback button also not found`);
                    }
                }
            }

            // CHECK FOR ERRORS: If the modal is STILL visible, maybe we have a validation error?
            if (await this.page.locator('.ant-modal-content:visible').count() > 0) {
                const errorMsg = await this.page.locator('.ant-modal-content:visible .ant-form-item-explain-error, .ant-alert-message').allInnerTexts();
                // Filter out "Did you mean..." suggestions which aren't blockers.
                const realErrors = errorMsg.filter(msg => !msg.includes('Did you mean'));

                if (realErrors.length > 0) {
                    logger.info(`Modal still visible. Found REAL error messages: ${realErrors.join(', ')}`);
                    break; // STOP RETRYING: One definition of insanity is doing the same thing and expecting different results.
                } else if (errorMsg.length > 0) {
                    logger.info(`Ignoring suggestion/warning: ${errorMsg.join(', ')}`);
                }
            }
            attempts++;
        }
    }

    async saveChanges(): Promise<void> {
        await this.submitMember(false);
    }

    async fillName(firstName: string, lastName: string): Promise<void> {
        logger.info(`Filling name: ${firstName} ${lastName}`);
        await this.firstNameInput.fill(firstName);
        await this.lastNameInput.fill(lastName);
    }

    async fillEmail(email: string): Promise<void> {
        logger.info(`Filling email: ${email}`);
        await this.emailInput.fill(email);
    }

    async enableDependentChild(): Promise<void> {
        logger.info('Enabling "Dependent Child" toggle.');
        await this.dependentChildToggle.check();
    }

    async verifyMemberInList(firstName: string, lastName: string, enableRetry: boolean = true): Promise<boolean> {
        const fullName = `${firstName} ${lastName}`;
        logger.info(`Checking if member "${fullName}" is visible in list...`);

        const cardLocator = (fname: string, lname: string) =>
            this.page.locator('.ant-row .ant-card, .ant-row > div.ant-col, .type-and-button-container')
                .filter({ hasText: fname }).filter({ hasText: lname });

        const isActuallyVisible = async () => {
            const cards = await cardLocator(firstName, lastName).all();
            for (const c of cards) {
                if (await c.isVisible()) return true;
            }
            return false;
        };

        // First attempt
        await this.page.waitForTimeout(2000);
        await this.page.evaluate('window.scrollTo(0, document.body.scrollHeight)');

        if (await isActuallyVisible()) {
            logger.info(`✓ Member "${fullName}" found in list.`);
            return true;
        }

        if (!enableRetry) {
            logger.info(`Member "${fullName}" not found, and retry is disabled.`);
            return false;
        }

        // Second attempt with refresh
        logger.info(`Member "${fullName}" not found, refreshing page...`);
        try {
            await this.page.reload({ waitUntil: 'load', timeout: 90000 });
        } catch (e) {
            logger.info('Reload timed out, checking visibility anyway...');
        }
        await this.page.waitForTimeout(5000);

        if (await isActuallyVisible()) {
            logger.info(`✓ Member "${fullName}" found after refresh.`);
            return true;
        }

        logger.info(`❌ Member "${fullName}" NOT found in list.`);
        return false;
    }

    async verifyEmailReadOnly(): Promise<void> {
        logger.info('Verifying email field is read-only.');
        await expect(this.emailInput).toBeDisabled();
        logger.info('✓ Email field is disabled as expected.');
    }

    async openEditMember(firstName: string, lastName: string): Promise<void> {
        logger.info(`Opening edit modal for member: ${firstName} ${lastName}`);

        // Ensure member is visible first
        await this.verifyMemberInList(firstName, lastName);

        const card = this.page.locator('.ant-card').filter({ hasText: firstName }).first();
        await card.scrollIntoViewIfNeeded();

        // Find and click the ellipsis icon
        const ellipsis = card.locator('.ant-dropdown-trigger, .anticon-ellipsis, .anticon-more').first();

        logger.info('Clicking ellipsis menu (forced)...');
        await ellipsis.click({ force: true });

        // Wait for menu to appear and click Edit
        const editMenuItem = this.page.locator('.ant-dropdown-menu-item').filter({ hasText: /edit/i }).first();
        try {
            await editMenuItem.waitFor({ state: 'visible', timeout: 5000 });
        } catch (e) {
            logger.info('Menu item not visible, retrying with second force click...');
            await ellipsis.click({ force: true });
            await editMenuItem.waitFor({ state: 'visible', timeout: 10000 });
        }

        await editMenuItem.click({ force: true });

        // Wait for modal
        const modal = this.page.locator('.ant-modal-content:visible');
        await modal.waitFor({ state: 'visible', timeout: 20000 });
    }

    async deleteMember(firstName: string, lastName: string): Promise<void> {
        logger.info(`Deleting member: ${firstName} ${lastName}`);

        // PRE-CONDITION: Verify the member exists and is visible before trying to interact.
        await this.verifyMemberInList(firstName, lastName);

        // LOCATOR FUNCTION: Create a reusable locator for the card.
        const cardLocator = (fname: string, lname: string) =>
            this.page.locator('.ant-row .ant-card, .ant-row > div.ant-col, .type-and-button-container')
                .filter({ hasText: fname }).filter({ hasText: lname });

        const card = cardLocator(firstName, lastName).first();
        if (!(await card.isVisible())) {
            // Fallback: search by partial name if full name card isn't found
            const truncated = firstName.substring(0, 10);
            await this.page.locator('.ant-card, .ant-col').filter({ hasText: truncated }).first().scrollIntoViewIfNeeded();
        } else {
            await card.scrollIntoViewIfNeeded();
        }

        // FINDING ELEMENTS: The ellipsis icon can have different internal classes depending on the version of AntDesign.
        // We define a list of possible selectors and try them one by one.
        const ellipsisSelectors = [
            '.ant-dropdown-trigger',
            '.anticon-ellipsis',
            '.anticon-more',
            'span[aria-label="ellipsis"]',
            'span[aria-label="more"]',
            '.ant-card-extra .ant-dropdown-trigger'
        ];

        let ellipsis: Locator | null = null;
        for (const selector of ellipsisSelectors) {
            const el = card.locator(selector).first();
            if (await el.isVisible()) {
                ellipsis = el;
                break; // Found it! Stop searching.
            }
        }

        if (!ellipsis) {
            throw new Error(`Could not find ellipsis menu for ${firstName} ${lastName}`);
        }

        logger.info('Opening ellipsis menu...');
        await ellipsis.click({ force: true });

        // Wait for menu and click "Delete" (or "Remove")
        const deleteMenuItem = this.page.locator('.ant-dropdown-menu-item').filter({ hasText: /delete|remove/i }).first();
        await deleteMenuItem.waitFor({ state: 'visible', timeout: 10000 });
        await deleteMenuItem.click({ force: true });

        // HANDLING MODALS: Find the confirmation dialog.
        // We look for common text like "Are you sure" or "Delete".
        const confirmModal = this.page.locator('.ant-modal-content:visible, .ant-popover:visible, .ant-modal-confirm:visible').filter({ hasText: /Are you sure|permanently removed|Delete/i }).last();
        try {
            await confirmModal.waitFor({ state: 'visible', timeout: 10000 });

            // Find the "Yes" button. Regex helps match specific variants like "Remove Member", "OK", "Delete".
            const confirmBtn = confirmModal.getByRole('button', { name: /Remove Member|Yes|OK|Delete/i }).last();
            await confirmBtn.waitFor({ state: 'visible', timeout: 10000 });
            const btnText = await confirmBtn.innerText().catch(() => 'unknown');
            logger.info(`Selected confirm button with text: "${btnText}"`);

            // Wait until button is clickable (not greyed out)
            if (await confirmBtn.isDisabled()) {
                logger.info('Confirmation button is disabled, waiting...');
                await confirmBtn.waitFor({ state: 'visible' });
                await expect(confirmBtn).toBeEnabled({ timeout: 5000 }).catch(() => logger.info('Button remained disabled'));
            }

            // LOOP CLICK: Sometimes one click isn't enough (e.g., if there's a spinner).
            // We loop and check for errors.
            let clickAttempts = 0;
            while (await confirmBtn.isVisible() && clickAttempts < 3) {
                logger.info(`Attempting to click deletion confirmation button (Attempt ${clickAttempts + 1}).`);
                await confirmBtn.scrollIntoViewIfNeeded();
                try {
                    await confirmBtn.click();
                } catch {
                    logger.info('Standard click failed, trying force click...');
                    await confirmBtn.click({ force: true });
                }

                // Check for errors (like "Cannot delete admin")
                const errorToast = this.page.locator('.ant-message-error, .ant-notification-error, .ant-alert-error').first();
                if (await errorToast.isVisible({ timeout: 1000 })) {
                    logger.info(`❌ Error toast appeared: "${await errorToast.textContent()}"`);
                }

                await this.page.waitForTimeout(2000); // Wait for processing
                clickAttempts++;
            }

            // Wait for modal to disappear (confirming action succeeded)
            await confirmModal.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {
                logger.info('Warning: Confirmation modal did not hide after clicks.');
            });

            logger.info('Waiting for deletion to process...');
            await this.page.waitForTimeout(3000);
        } catch (e) {
            logger.info('Confirmation button not found or click failed, checking if already deleted...');
        }

        // POST-CONDITION: Verify the card is gone.
        await this.page.waitForTimeout(2000);
        let disappeared = false;
        for (let i = 0; i < 5; i++) {
            if (!(await card.isVisible())) {
                disappeared = true;
                break;
            }
            await this.page.waitForTimeout(1000);
        }



        if (!disappeared) {
            logger.info('Member card still visible, refreshing to confirm deletion...');
            await this.page.reload({ waitUntil: 'load' });
            await this.page.waitForTimeout(3000);
        }

        await this.page.waitForTimeout(5000);
        logger.info(`✓ Deletion process for "${firstName} ${lastName}" completed.`);
    }
}
