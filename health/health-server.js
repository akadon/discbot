import express from 'express';
import { BOT_CONFIG } from '../config/settings.js';
import { logUptimeCheck } from '../utils/database.js';

let server = null;
let botClient = null;

export function initHealthServer(client) {
    botClient = client;

    const app = express();

    app.get('/ping', async (req, res) => {
        const startTime = performance.now();
        let success = false;
        let errorMessage = null;

        try {
            const response = await fetch(BOT_CONFIG.uptime.testUrl, {
                method: 'HEAD',
                signal: AbortSignal.timeout(BOT_CONFIG.uptime.timeout)
            });
            success = response.ok || response.status === 403;
        } catch (error) {
            errorMessage = error.message;
        }

        const endTime = performance.now();
        const responseTimeMs = (endTime - startTime).toFixed(3);

        const botStats = {
            guilds: botClient?.guilds?.cache?.size || 0,
            users: botClient?.users?.cache?.size || 0,
            memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
        };

        await logUptimeCheck(
            parseFloat(responseTimeMs),
            BOT_CONFIG.uptime.testUrl,
            success,
            errorMessage,
            botStats
        );

        res.json({
            success: success,
            responseTime: `${responseTimeMs}ms`,
            target: BOT_CONFIG.uptime.testUrl
        });
    });

    server = app.listen(BOT_CONFIG.healthCheck.port, () => {
        console.log(`Uptime server running on port ${BOT_CONFIG.healthCheck.port}`);
    });

    return server;
}

export function closeHealthServer() {
    if (server) {
        server.close();
        console.log('Uptime server closed');
    }
}

export default { initHealthServer, closeHealthServer };
