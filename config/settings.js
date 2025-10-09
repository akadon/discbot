import { config } from 'dotenv';

// Load environment variables
config();

export const BOT_CONFIG = {
    token: process.env.DISCORD_TOKEN,
    clientId: process.env.CLIENT_ID,

    tts: {
        defaultLanguage: process.env.DEFAULT_LANGUAGE || 'en',
        maxMessageLength: parseInt(process.env.MAX_MESSAGE_LENGTH) || 150,
        rateLimitPerMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE) || 5,
        autoDisconnectTimeout: parseInt(process.env.AUTO_DISCONNECT_TIMEOUT) || 3
    },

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

// Validate required config
export function validateConfig() {
    if (!BOT_CONFIG.token || !BOT_CONFIG.clientId) {
        throw new Error('Missing required environment variables: DISCORD_TOKEN and CLIENT_ID');
    }

    return true;
}

export default BOT_CONFIG;
