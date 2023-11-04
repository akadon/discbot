import { config } from 'dotenv';

config();

export const BOT_CONFIG = {
    token: process.env.DISCORD_TOKEN,
    clientId: process.env.CLIENT_ID,

    database: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        name: process.env.DB_NAME
    },

    healthCheck: {
        port: parseInt(process.env.HEALTH_PORT) || 3000
    },

    uptime: {
        testUrl: process.env.UPTIME_TEST_URL || 'https://1.1.1.1',
        timeout: parseInt(process.env.UPTIME_TIMEOUT) || 5000
    }
};

export function validateConfig() {
    if (!BOT_CONFIG.token || !BOT_CONFIG.clientId) {
        throw new Error('Missing required environment variables: DISCORD_TOKEN and CLIENT_ID');
    }
    return true;
}

export default BOT_CONFIG;
