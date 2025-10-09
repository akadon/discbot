import express from 'express';
import { BOT_CONFIG } from '../config/settings.js';
import { logHealthCheck, getHealthCheckStats, logUptimeCheck, getUptimeStats } from './database.js';

let server = null;
let botClient = null;
let startTime = Date.now();

/**
 * Initialize health check server
 */
export function initHealthServer(client) {
    botClient = client;
    startTime = Date.now();

    const app = express();
    app.use(express.json());

    // Basic health check endpoint (PUBLIC - with DB logging)
    app.get('/health', async (req, res) => {
        const uptime = Math.floor((Date.now() - startTime) / 1000);
        const status = getBotStatus();

        // Log to database
        const ip = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress;
        const userAgent = req.headers['user-agent'];
        await logHealthCheck(ip, '/health', userAgent);

        res.json({
            status: 'ok',
            uptime: uptime,
            uptimeFormatted: formatUptime(uptime),
            bot: status,
            timestamp: new Date().toISOString()
        });
    });

    // Uptime check endpoint (PUBLIC - for cron jobs)
    // Bot pings external URL and records response time
    app.get('/ping', async (req, res) => {
        // Log the cron hit
        const ip = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress;
        const userAgent = req.headers['user-agent'];
        await logHealthCheck(ip, '/ping', userAgent);

        // Perform uptime test (ping 1.1.1.1 or configured URL)
        const startTime = performance.now();
        let success = false;
        let errorMessage = null;

        try {
            const response = await fetch(BOT_CONFIG.uptime.testUrl, {
                method: 'HEAD',
                signal: AbortSignal.timeout(BOT_CONFIG.uptime.timeout)
            });
            success = response.ok || response.status === 403; // Cloudflare returns 403 but it's reachable
        } catch (error) {
            errorMessage = error.message;
        }

        const endTime = performance.now();
        const responseTimeMs = (endTime - startTime).toFixed(3);

        // Get bot stats
        const botStats = {
            guilds: botClient?.guilds?.cache?.size || 0,
            users: botClient?.users?.cache?.size || 0,
            memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
        };

        // Log to uptime_checks table
        await logUptimeCheck(
            parseFloat(responseTimeMs),
            BOT_CONFIG.uptime.testUrl,
            success,
            errorMessage,
            botStats
        );

        res.json({
            status: success ? 'alive' : 'degraded',
            uptime: Math.floor((Date.now() - startTime) / 1000),
            bot: botClient?.user?.tag || 'Unknown',
            connectivity: {
                success: success,
                responseTime: `${responseTimeMs}ms`,
                target: BOT_CONFIG.uptime.testUrl,
                error: errorMessage
            },
            timestamp: new Date().toISOString()
        });
    });

    // Detailed status endpoint (PUBLIC - shows uptime stats)
    app.get('/status', async (req, res) => {
        const uptime = Math.floor((Date.now() - startTime) / 1000);
        const status = getDetailedStatus();
        const healthStats = await getHealthCheckStats(24);
        const uptimeStats = await getUptimeStats(24);

        res.json({
            status: 'ok',
            uptime: uptime,
            uptimeFormatted: formatUptime(uptime),
            ...status,
            healthChecks: healthStats,
            uptimeStats: uptimeStats,
            timestamp: new Date().toISOString()
        });
    });

    // Start server
    server = app.listen(BOT_CONFIG.healthCheck.port, () => {
        console.log(`Health check server running on port ${BOT_CONFIG.healthCheck.port}`);
    });

    return server;
}

/**
 * Get basic bot status
 */
function getBotStatus() {
    if (!botClient) {
        return { online: false, status: 'Not initialized' };
    }

    return {
        online: botClient.isReady(),
        username: botClient.user?.tag || 'Unknown',
        guilds: botClient.guilds?.cache?.size || 0,
        users: botClient.users?.cache?.size || 0,
        ping: botClient.ws?.ping || 0
    };
}

/**
 * Get detailed status
 */
function getDetailedStatus() {
    if (!botClient) {
        return { online: false };
    }

    const memUsage = process.memoryUsage();

    return {
        bot: {
            online: botClient.isReady(),
            username: botClient.user?.tag || 'Unknown',
            id: botClient.user?.id || 'Unknown',
            guilds: botClient.guilds?.cache?.size || 0,
            users: botClient.users?.cache?.size || 0,
            channels: botClient.channels?.cache?.size || 0,
            ping: botClient.ws?.ping || 0,
            shard: botClient.ws?.shards?.size || 1
        },
        system: {
            memory: {
                heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + ' MB',
                heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + ' MB',
                rss: Math.round(memUsage.rss / 1024 / 1024) + ' MB',
                external: Math.round(memUsage.external / 1024 / 1024) + ' MB'
            },
            cpu: process.cpuUsage(),
            platform: process.platform,
            nodeVersion: process.version,
            pid: process.pid
        }
    };
}

/**
 * Format uptime in human-readable format
 */
function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

    return parts.join(' ');
}

/**
 * Close health check server
 */
export function closeHealthServer() {
    if (server) {
        server.close();
        console.log('Health check server closed');
    }
}

export default { initHealthServer, closeHealthServer };
