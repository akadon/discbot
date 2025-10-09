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

    const createMessagesTable = `
        CREATE TABLE IF NOT EXISTS messages (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            message_id VARCHAR(50) UNIQUE,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            guild_id VARCHAR(50),
            guild_name VARCHAR(255),
            channel_id VARCHAR(50),
            channel_name VARCHAR(255),
            user_id VARCHAR(50),
            username VARCHAR(255),
            user_display_name VARCHAR(255),
            content TEXT,
            attachments JSON,
            embeds JSON,
            is_bot BOOLEAN DEFAULT FALSE,
            is_edited BOOLEAN DEFAULT FALSE,
            is_deleted BOOLEAN DEFAULT FALSE,
            INDEX idx_timestamp (timestamp),
            INDEX idx_guild (guild_id),
            INDEX idx_channel (channel_id),
            INDEX idx_user (user_id),
            INDEX idx_message_id (message_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;

    try {
        await pool.query(createLogsTable);
        await pool.query(createUsageTable);
        await pool.query(createMessagesTable);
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
 * Log a message to database
 */
export async function logMessage(message) {
    if (!pool) return;

    try {
        const attachments = message.attachments.size > 0
            ? JSON.stringify(Array.from(message.attachments.values()).map(a => ({
                id: a.id,
                name: a.name,
                url: a.url,
                size: a.size,
                contentType: a.contentType
            })))
            : null;

        const embeds = message.embeds.length > 0
            ? JSON.stringify(message.embeds.map(e => ({
                title: e.title,
                description: e.description,
                url: e.url
            })))
            : null;

        await pool.query(
            `INSERT INTO messages
            (message_id, timestamp, guild_id, guild_name, channel_id, channel_name,
             user_id, username, user_display_name, content, attachments, embeds, is_bot)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            content = VALUES(content),
            is_edited = TRUE`,
            [
                message.id,
                new Date(message.createdTimestamp),
                message.guildId,
                message.guild?.name || null,
                message.channelId,
                message.channel?.name || null,
                message.author.id,
                message.author.username,
                message.member?.displayName || message.author.username,
                message.content,
                attachments,
                embeds,
                message.author.bot
            ]
        );
    } catch (error) {
        console.error('Error logging message:', error.message);
    }
}

/**
 * Mark message as deleted
 */
export async function markMessageDeleted(messageId) {
    if (!pool) return;

    try {
        await pool.query(
            'UPDATE messages SET is_deleted = TRUE WHERE message_id = ?',
            [messageId]
        );
    } catch (error) {
        console.error('Error marking message as deleted:', error.message);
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

export default { initDatabase, logEvent, logTTSUsage, getUsageStats, logMessage, markMessageDeleted, closeDatabase };
