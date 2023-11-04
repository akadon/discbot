import mysql from 'mysql2/promise';
import { BOT_CONFIG } from '../config/settings.js';

let pool = null;

export async function initDatabase() {
    try {
        pool = mysql.createPool({
            host: BOT_CONFIG.database.host,
            port: BOT_CONFIG.database.port,
            user: BOT_CONFIG.database.user,
            password: BOT_CONFIG.database.password,
            database: BOT_CONFIG.database.name,
            waitForConnections: true,
            connectionLimit: 5,
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 0
        });

        const connection = await pool.getConnection();
        console.log('Database connected successfully');
        connection.release();

        await createTables();
        return pool;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        console.log('Bot will continue without database logging');
        return null;
    }
}

async function createTables() {
    if (!pool) return;

    const tables = [
        `CREATE TABLE IF NOT EXISTS servers (
            guild_id VARCHAR(50) PRIMARY KEY,
            guild_name VARCHAR(255),
            owner_id VARCHAR(50),
            member_count INT DEFAULT 0,
            joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_seen DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_guild_name (guild_name),
            INDEX idx_last_seen (last_seen)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS bot_logs (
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
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS messages (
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
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS health_checks (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            ip_address VARCHAR(45),
            endpoint VARCHAR(100),
            user_agent TEXT,
            INDEX idx_timestamp (timestamp),
            INDEX idx_ip (ip_address)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

        `CREATE TABLE IF NOT EXISTS uptime_checks (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            timestamp DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
            response_time_ms DECIMAL(10,3),
            target_url VARCHAR(255),
            success BOOLEAN,
            error_message TEXT,
            bot_guilds INT,
            bot_users INT,
            memory_mb INT,
            INDEX idx_timestamp (timestamp),
            INDEX idx_success (success)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    ];

    try {
        for (const sql of tables) {
            await pool.query(sql);
        }
        console.log('Database tables initialized');
    } catch (error) {
        console.error('Error creating tables:', error.message);
    }
}

export async function upsertServer(guild) {
    if (!pool) return;
    try {
        await pool.query(
            `INSERT INTO servers (guild_id, guild_name, owner_id, member_count, joined_at, last_seen)
            VALUES (?, ?, ?, ?, NOW(), NOW())
            ON DUPLICATE KEY UPDATE
            guild_name = VALUES(guild_name),
            owner_id = VALUES(owner_id),
            member_count = VALUES(member_count),
            last_seen = NOW()`,
            [guild.id, guild.name, guild.ownerId, guild.memberCount]
        );
    } catch (error) {
        console.error('Error upserting server:', error.message);
    }
}

export async function deleteServer(guildId) {
    if (!pool) return;
    try {
        await pool.query('DELETE FROM servers WHERE guild_id = ?', [guildId]);
    } catch (error) {
        console.error('Error deleting server:', error.message);
    }
}

export async function logEvent(level, eventType, data = {}) {
    if (!pool) return;
    try {
        await pool.query(
            'INSERT INTO bot_logs (level, event_type, guild_id, user_id, message, metadata) VALUES (?, ?, ?, ?, ?, ?)',
            [level, eventType, data.guildId || null, data.userId || null, data.message || null, data.metadata ? JSON.stringify(data.metadata) : null]
        );
    } catch (error) {
        console.error('Error logging to database:', error.message);
    }
}

export async function logMessage(message) {
    if (!pool) return;
    try {
        const attachments = message.attachments.size > 0
            ? JSON.stringify(Array.from(message.attachments.values()).map(a => ({
                id: a.id, name: a.name, url: a.url, size: a.size, contentType: a.contentType
            })))
            : null;

        const embeds = message.embeds.length > 0
            ? JSON.stringify(message.embeds.map(e => ({
                title: e.title, description: e.description, url: e.url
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
                message.id, new Date(message.createdTimestamp),
                message.guildId, message.guild?.name || null,
                message.channelId, message.channel?.name || null,
                message.author.id, message.author.username,
                message.member?.displayName || message.author.username,
                message.content, attachments, embeds, message.author.bot
            ]
        );
    } catch (error) {
        console.error('Error logging message:', error.message);
    }
}

export async function markMessageDeleted(messageId) {
    if (!pool) return;
    try {
        await pool.query('UPDATE messages SET is_deleted = TRUE WHERE message_id = ?', [messageId]);
    } catch (error) {
        console.error('Error marking message as deleted:', error.message);
    }
}

export async function logHealthCheck(ip, endpoint, userAgent = null) {
    if (!pool) return;
    try {
        await pool.query('INSERT INTO health_checks (ip_address, endpoint, user_agent) VALUES (?, ?, ?)', [ip, endpoint, userAgent]);
    } catch (error) {
        console.error('Error logging health check:', error.message);
    }
}

export async function logUptimeCheck(responseTimeMs, targetUrl, success, errorMessage, botStats) {
    if (!pool) return;
    try {
        await pool.query(
            `INSERT INTO uptime_checks (response_time_ms, target_url, success, error_message, bot_guilds, bot_users, memory_mb) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [responseTimeMs, targetUrl, success, errorMessage, botStats.guilds || 0, botStats.users || 0, botStats.memoryMB || 0]
        );
    } catch (error) {
        console.error('Error logging uptime check:', error.message);
    }
}

export async function closeDatabase() {
    if (pool) {
        await pool.end();
        console.log('Database connection closed');
    }
}
