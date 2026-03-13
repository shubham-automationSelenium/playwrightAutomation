import { APIRequestContext, Page } from '@playwright/test';
import { logger } from '@utils/Logger';

export class APIManager {
    private request: APIRequestContext;
    private baseUrl: string = 'https://common.api.dev.supportpay.com/api/v1';
    private token: string | null = null;

    constructor(request: APIRequestContext) {
        this.request = request;
    }

    /**
     * Initializes the API Manager by extracting the session token from the browser context.
     * Use this after a successful UI login.
     */
    async setTokenFromPage(page: Page) {
        const cookies = await page.context().cookies();
        const sessionCookie = cookies.find(c => c.name === 'next-auth.session-token' || c.name === '__Secure-next-auth.session-token');
        if (sessionCookie) {
            this.token = sessionCookie.value;
            logger.info('APIManager: Token extracted successfully.');
        } else {
            logger.warn('APIManager: Failed to extract token from cookies.');
        }
    }

    /**
     * Helper to get headers with the extracted token.
     */
    private getHeaders() {
        if (!this.token) {
            throw new Error('APIManager: No token available. Call setTokenFromPage() first.');
        }
        return {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json',
            'Cookie': `next-auth.session-token=${this.token}`
        };
    }

    /**
     * Fetch all expense transactions.
     */
    async getExpenses() {
        const response = await this.request.get(`${this.baseUrl}/expenses`, {
            headers: this.getHeaders()
        });
        if (!response.ok()) {
            logger.error(`Failed to fetch expenses: ${response.status()} - ${response.statusText()}`);
            return null;
        }
        return await response.json();
    }

    /**
     * Get total expense count and sum amount
     */
    async getTotalExpensesStats() {
        const expenses = await this.getExpenses();
        if (!expenses) return { count: 0, totalAmount: 0 };

        let count = 0;
        let totalAmount = 0;

        if (Array.isArray(expenses)) {
            count = expenses.length;
            totalAmount = expenses.reduce((sum: number, expense: any) => sum + (parseFloat(expense.amount) || 0), 0);
        } else if (expenses.data && Array.isArray(expenses.data)) {
            // Handle paginated response structure if applicable
            count = expenses.total || expenses.data.length;
            totalAmount = expenses.data.reduce((sum: number, expense: any) => sum + (parseFloat(expense.amount) || 0), 0);
        }

        return { count, totalAmount };
    }


    /**
     * Fetch all members/users associated with the account.
     * Note: Endpoint guessed based on standard conventions, may need adjustment.
     */
    async getMembers() {
        // Assuming /users or /members endpoint exists
        const response = await this.request.get(`${this.baseUrl}/users`, {
            headers: this.getHeaders()
        });
        // Fallback to /members if /users fails or returns empty unexpectedly could be added here
        if (!response.ok()) {
            logger.error(`Failed to fetch members: ${response.status()} - ${response.statusText()}`);
            return null;
        }
        return await response.json();
    }

    /**
     * Fetch all merchants.
     */
    async getMerchants() {
        const response = await this.request.get(`${this.baseUrl}/merchants`, {
            headers: this.getHeaders()
        });
        if (!response.ok()) {
            logger.error(`Failed to fetch merchants: ${response.status()} - ${response.statusText()}`);
            return null;
        }
        return await response.json();
    }

    /**
     * Fetch all categories.
     */
    async getCategories() {
        const response = await this.request.get(`${this.baseUrl}/categories`, {
            headers: this.getHeaders()
        });
        if (!response.ok()) {
            logger.error(`Failed to fetch categories: ${response.status()} - ${response.statusText()}`);
            return null;
        }
        return await response.json();
    }
}
