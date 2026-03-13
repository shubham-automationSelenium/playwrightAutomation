export const config = {
    baseURL: process.env.BASE_URL || 'https://development.supportpay.com',
    timeout: {
        action: parseInt(process.env.API_TIMEOUT || '30000'),
        navigation: 60000,
        api: parseInt(process.env.API_TIMEOUT || '30000'),
    },
    credentials: {
        testUser: {
            email: process.env.TEST_USERNAME || 'testuser@supportpay.com',
            password: process.env.TEST_PASSWORD || 'Test@123',
        },
    },
    browser: {
        headless: process.env.HEADLESS !== 'false',
        slowMo: parseInt(process.env.SLOW_MO || '0'),
    },
};
