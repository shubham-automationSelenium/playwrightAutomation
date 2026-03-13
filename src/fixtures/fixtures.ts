import { test as base, Page } from '@playwright/test';
import { APIManager } from '@api/APIManager';

import { LoginPage } from '@pages/LoginPage';
import { LoginModule } from '@modules/LoginModule';
import { FamilySelectionPage } from '@pages/FamilySelectionPage';
import { DashboardPage } from '@pages/DashboardPage';
import { SubscriptionPage } from '@pages/SubscriptionPage';
import { MerchantPage } from '@pages/MerchantPage';
import { MemberPage } from '@pages/MemberPage';
import { AddTransactionPage } from '@pages/AddTransactionPage';
import { TransactionsPage } from '@pages/TransactionsPage';

type CustomFixtures = {
    loginPage: LoginPage;
    loginModule: LoginModule;
    familySelectionPage: FamilySelectionPage;
    dashboardPage: DashboardPage;
    subscriptionPage: SubscriptionPage;
    merchantPage: MerchantPage;
    memberPage: MemberPage;
    addTransactionPage: AddTransactionPage;
    transactionsPage: TransactionsPage;
    apiManager: APIManager;
};
// Setup --> await use() --> Run test --> After test finishes --> Continue here (teardown)
// CUSTOM FIXTURES: This file extends the base `test` function from Playwright.
// Instead of creating `new LoginPage(page)` in every test, we define it once here.
// Playwright automatically creates the page object and passes it to your test.
// extend() is a function  --> We are passing an object to it -->That object contains fixture definitions
// extend(obj) returns a new test. --> We store it in test
// use() is a callback function that Playwright will execute and asynchronously return a promise.
// const loginTest: LoginTest = new LoginTest(page); typescript type object creation. 
export const test = base.extend<CustomFixtures>({

    loginPage: async function ({ page }, use) {
        // Setup: Create the page object
        const loginPage = new LoginPage(page);

        // INTERJECT: Pass the object to the test function.
        // The test pauses here, uses the object, and then resumes (for teardown if needed).
        await use(loginPage);
    },

    loginModule: async function ({ page }, use) {
        const loginModule = new LoginModule(page);
        await use(loginModule);
    },

    familySelectionPage: async function ({ page }, use) {
        const familySelectionPage = new FamilySelectionPage(page);
        await use(familySelectionPage);
    },

    dashboardPage: async function ({ page }, use) {
        const dashboardPage = new DashboardPage(page);
        await use(dashboardPage);
    },

    subscriptionPage: async function ({ page }, use) {
        const subscriptionPage = new SubscriptionPage(page);
        await use(subscriptionPage);
    },

    merchantPage: async function ({ page }, use) {
        const merchantPage = new MerchantPage(page);
        await use(merchantPage);
    },

    memberPage: async function ({ page }, use) {
        const memberPage = new MemberPage(page);
        await use(memberPage);
    },

    addTransactionPage: async function ({ page }, use) {
        const addTransactionPage = new AddTransactionPage(page);
        await use(addTransactionPage);
    },

    transactionsPage: async function ({ page }, use) {
        const transactionsPage = new TransactionsPage(page);
        await use(transactionsPage);
    },

    apiManager: async function ({ request }, use) {
        const apiManager = new APIManager(request);
        await use(apiManager);
    },

});

export { expect } from '@playwright/test';
