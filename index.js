import { Client, GatewayIntentBits, ActivityType } from 'discord.js';
import { BOT_CONFIG, validateConfig } from './config/settings.js';
import { initDatabase, upsertServer, deleteServer, logEvent, logMessage, markMessageDeleted, closeDatabase } from './utils/database.js';
import { initHealthServer, closeHealthServer, triggerUptimeCheck } from './health/index.js';

try {
    validateConfig();
} catch (error) {
    console.error(error.message);
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ]
});

client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    console.log(`Bot is ready in ${client.guilds.cache.size} guilds`);

    await initDatabase();
    initHealthServer(client);

    for (const guild of client.guilds.cache.values()) {
        await upsertServer(guild);
    }

    client.user.setActivity('logging messages', { type: ActivityType.Watching });

    await logEvent('INFO', 'BOT_START', {
        message: `Bot started in ${client.guilds.cache.size} guilds`
    });
});

client.on('messageCreate', async message => {
    await logMessage(message);
});

client.on('messageUpdate', async (oldMessage, newMessage) => {
    if (newMessage.partial) {
        try {
            await newMessage.fetch();
        } catch (error) {
            return;
        }
    }
    await logMessage(newMessage);
});

client.on('messageDelete', async message => {
    if (message.partial) return;
    await markMessageDeleted(message.id);
});

client.on('guildCreate', async guild => {
    console.log(`Joined new guild: ${guild.name} (${guild.id})`);
    await upsertServer(guild);
    await logEvent('INFO', 'GUILD_JOIN', {
        guildId: guild.id,
        message: `Bot joined guild: ${guild.name}`
    });
});

client.on('guildUpdate', async (oldGuild, newGuild) => {
    await upsertServer(newGuild);
});

client.on('guildDelete', async guild => {
    console.log(`Left guild: ${guild.name} (${guild.id})`);
    await deleteServer(guild.id);
    await logEvent('INFO', 'GUILD_LEAVE', {
        guildId: guild.id,
        message: `Bot left guild: ${guild.name}`
    });
});

client.on('error', error => {
    console.error('Discord client error:', error);
    logEvent('ERROR', 'CLIENT_ERROR', { message: error.message }).catch(() => {});
});

process.on('unhandledRejection', error => {
    console.error('Unhandled promise rejection:', error);
    logEvent('ERROR', 'UNHANDLED_REJECTION', { message: error.message }).catch(() => {});
});

process.stdin.setEncoding('utf8');

process.stdin.on('data', async (data) => {
    const command = data.toString().trim().toLowerCase();
    if (command === 'ping' || command === 'uptime-check') {
        try {
            await triggerUptimeCheck();
        } catch (error) {
            console.error('Error during uptime check:', error);
        }
    }
});

process.on('SIGINT', async () => {
    console.log('Shutting down...');
    await logEvent('INFO', 'BOT_SHUTDOWN', { message: 'Bot shutting down' });
    closeHealthServer();
    await closeDatabase();
    client.destroy();
    process.exit(0);
});

client.login(BOT_CONFIG.token).catch(error => {
    console.error('Failed to login:', error);
    process.exit(1);
});
