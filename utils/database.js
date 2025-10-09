import mysql from 'mysql2/promise';
import { BOT_CONFIG } from '../config/settings.js';

let pool = null;

/**
 * Initialize database connection pool
 */
export async function initDatabase() {
    try {
        pool = mysql.createPool({
            host: BOT_CONFIG.database.host,
            port: BOT_CONFIG.database.port,
            user: BOT_CONFIG.database.user,
            password: BOT_CONFIG.database.password,
            database: BOT_CONFIG.database.name,
            waitForConnections: true,
            connectionLimit: 5, // Low limit for 512MB RAM server
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 0
        });

        // Test connection
        const connection = await pool.getConnection();
        console.log('Database connected successfully');
        connection.release();

        // Create tables if they don't exist
        await createTables();

        return pool;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        console.log('Bot will continue without database logging');
        return null;
    }
}

/**
 * Create necessary database tables
 */
async function createTables() {
    if (!pool) return;

    const createLogsTable = `
        CREATE TABLE IF NOT EXISTS bot_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            level VARCHAR(20),
            event_type VARCHAR(50),
            guild_id VARCHAR(50),
            user_id VARCHAR(50),
            message TEXT,
            metadata JSON,
            INDEX idx_timestamp (timestamp),
            INDEX idx_guild (guild_id),
            INDEX idx_event (event_type)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    const createUsageTable = `
        CREATE TABLE IF NOT EXISTS tts_usage (
            id INT AUTO_INCREMENT PRIMARY KEY,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            guild_id VARCHAR(50),
            user_id VARCHAR(50),
            language VARCHAR(10),
            message_length INT,
            duration_seconds INT,
            INDEX idx_timestamp (timestamp),
            INDEX idx_guild (guild_id),
            INDEX idx_user (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    try {
        await pool.query(createLogsTable);
        await pool.query(createUsageTable);
        console.log('Database tables initialized');
    } catch (error) {
        console.error('Error creating tables:', error.message);
    }
}

/**
 * Log an event to database
 */
export async function logEvent(level, eventType, data = {}) {
    if (!pool) return;

    try {
        await pool.query(
            'INSERT INTO bot_logs (level, event_type, guild_id, user_id, message, metadata) VALUES (?, ?, ?, ?, ?, ?)',
            [
                level,
                eventType,
                data.guildId || null,
                data.userId || null,
                data.message || null,
                data.metadata ? JSON.stringify(data.metadata) : null
            ]
        );
    } catch (error) {
        console.error('Error logging to database:', error.message);
    }
}

/**
 * Log TTS usage
 */
export async function logTTSUsage(guildId, userId, language, messageLength, durationSeconds = 0) {
    if (!pool) return;

    try {
        await pool.query(
            'INSERT INTO tts_usage (guild_id, user_id, language, message_length, duration_seconds) VALUES (?, ?, ?, ?, ?)',
            [guildId, userId, language, messageLength, durationSeconds]
        );
    } catch (error) {
        console.error('Error logging TTS usage:', error.message);
    }
}

/**
 * Get usage statistics
 */
export async function getUsageStats(guildId = null, days = 7) {
    if (!pool) return null;

    try {
        const dateLimit = new Date();
        dateLimit.setDate(dateLimit.getDate() - days);

        let query = `
            SELECT
                COUNT(*) as total_requests,
                SUM(message_length) as total_characters,
                AVG(message_length) as avg_message_length,
                COUNT(DISTINCT user_id) as unique_users,
                language,
                DATE(timestamp) as date
            FROM tts_usage
            WHERE timestamp >= ?
        `;

        const params = [dateLimit];

        if (guildId) {
            query += ' AND guild_id = ?';
            params.push(guildId);
        }

        query += ' GROUP BY DATE(timestamp), language ORDER BY timestamp DESC';

        const [rows] = await pool.query(query, params);
        return rows;
    } catch (error) {
        console.error('Error getting usage stats:', error.message);
        return null;
    }
}

/**
 * Close database connection
 */
export async function closeDatabase() {
    if (pool) {
        await pool.end();
        console.log('Database connection closed');
    }
}

export default { initDatabase, logEvent, logTTSUsage, getUsageStats, closeDatabase };
