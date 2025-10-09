import { Client, GatewayIntentBits, REST, Routes, ActivityType } from 'discord.js';
import { BOT_CONFIG, validateConfig } from './config/settings.js';
import { TTSQueueManager, commands, handleCommand, sanitizeText } from './tts/index.js';
import { initDatabase, upsertServer, deleteServer, logEvent, logTTSUsage, logMessage, markMessageDeleted, logHealthCheck, logUptimeCheck, closeDatabase } from './utils/database.js';
import { initHealthServer, closeHealthServer, triggerUptimeCheck } from './health/index.js';

// Validate configuration
try {
    validateConfig();
} catch (error) {
    console.error(error.message);
    process.exit(1);
}

// Initialize bot client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ]
});

// Initialize TTS queue manager
const queueManager = new TTSQueueManager();

/**
 * Register slash commands with Discord
 */
async function registerCommands() {
    const rest = new REST({ version: '10' }).setToken(BOT_CONFIG.token);

    try {
        console.log('Registering slash commands globally...');

        await rest.put(
            Routes.applicationCommands(BOT_CONFIG.clientId),
            { body: commands.map(cmd => cmd.toJSON()) }
        );

        console.log('Successfully registered global slash commands');

        // Also register for each guild (instant, no waiting)
        console.log('Registering slash commands per-guild for instant availability...');
        for (const guild of client.guilds.cache.values()) {
            try {
                await rest.put(
                    Routes.applicationGuildCommands(BOT_CONFIG.clientId, guild.id),
                    { body: commands.map(cmd => cmd.toJSON()) }
                );
                console.log(`Registered commands for guild: ${guild.name}`);
            } catch (guildError) {
                console.error(`Failed to register commands for guild ${guild.name}:`, guildError);
            }
        }

        console.log('Command registration complete');
    } catch (error) {
        console.error('Error registering slash commands:', error);
    }
}

/**
 * Bot ready event
 */
client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    console.log(`Bot is ready in ${client.guilds.cache.size} guilds`);

    // Initialize database
    await initDatabase();

    // Initialize health check server (cron job will hit /ping endpoint)
    initHealthServer(client);

    // Register slash commands
    await registerCommands();

    // Track all current guilds in database
    for (const guild of client.guilds.cache.values()) {
        await upsertServer(guild);
    }

    // Set bot status
    client.user.setActivity('/help for commands', { type: ActivityType.Listening });

    // Log bot start
    await logEvent('INFO', 'BOT_START', {
        message: `Bot started in ${client.guilds.cache.size} guilds`
    });
});

/**
 * Handle slash command interactions
 */
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    console.log(`Command received: ${interaction.commandName} from ${interaction.user.tag}`);

    await handleCommand(
        interaction,
        queueManager,
        BOT_CONFIG.tts.defaultLanguage,
        logEvent,
        logTTSUsage
    );
});

/**
 * Log all messages to database
 */
client.on('messageCreate', async message => {
    // Log message to database
    await logMessage(message);

    // Ignore bot messages for TTS
    if (message.author.bot) return;

    // Check if author is in voice channel (TTS works on ALL channels when in voice)
    const member = message.member;
    if (!member || !member.voice.channel) {
        return;
    }

    // Check rate limit
    if (queueManager.isRateLimited(message.author.id, BOT_CONFIG.tts.rateLimitPerMinute)) {
        const reply = await message.reply('Rate limit exceeded. Please slow down.');
        setTimeout(() => reply.delete().catch(() => {}), 5000);
        return;
    }

    // Sanitize and validate message
    const text = sanitizeText(message.content, BOT_CONFIG.tts.maxMessageLength);
    if (!text || text.length === 0) {
        return;
    }

    try {
        // Add to TTS queue
        await queueManager.addToQueue(
            message.guildId,
            message.author.id,
            text,
            BOT_CONFIG.tts.defaultLanguage,
            member.voice.channel
        );

        // Log TTS usage
        await logTTSUsage(message.guildId, message.author.id, BOT_CONFIG.tts.defaultLanguage, text.length);

        // React to indicate processing
        await message.react('🔊').catch(() => {});
    } catch (error) {
        console.error('Error processing TTS message:', error);
        await logEvent('ERROR', 'TTS_ERROR', {
            guildId: message.guildId,
            userId: message.author.id,
            message: error.message
        });
        const reply = await message.reply(`Error: ${error.message}`);
        setTimeout(() => reply.delete().catch(() => {}), 5000);
    }
});

/**
 * Handle message updates (edits)
 */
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

/**
 * Handle message deletions
 */
client.on('messageDelete', async message => {
    if (message.partial) return;
    await markMessageDeleted(message.id);
});

/**
 * Handle voice state updates
 */
client.on('voiceStateUpdate', (oldState, newState) => {
    // If bot was disconnected manually, clean up
    if (oldState.member.id === client.user.id && !newState.channelId) {
        queueManager.disconnect(oldState.guild.id);
    }

    // If channel is empty (except bot), disconnect
    if (oldState.channelId && oldState.member.id !== client.user.id) {
        const channel = oldState.channel;
        if (channel && channel.members.size === 1 && channel.members.has(client.user.id)) {
            queueManager.disconnect(oldState.guild.id);
        }
    }
});

/**
 * Handle bot joining a guild
 */
client.on('guildCreate', async guild => {
    console.log(`Joined new guild: ${guild.name} (${guild.id})`);
    await upsertServer(guild);
    await logEvent('INFO', 'GUILD_JOIN', {
        guildId: guild.id,
        message: `Bot joined guild: ${guild.name}`
    });
});

/**
 * Handle guild updates
 */
client.on('guildUpdate', async (oldGuild, newGuild) => {
    await upsertServer(newGuild);
});

/**
 * Handle bot leaving a guild
 */
client.on('guildDelete', async guild => {
    console.log(`Left guild: ${guild.name} (${guild.id})`);
    await deleteServer(guild.id);
    await logEvent('INFO', 'GUILD_LEAVE', {
        guildId: guild.id,
        message: `Bot left guild: ${guild.name}`
    });
});

/**
 * Handle errors
 */
client.on('error', error => {
    console.error('Discord client error:', error);
    logEvent('ERROR', 'CLIENT_ERROR', { message: error.message }).catch(() => {});
});

process.on('unhandledRejection', error => {
    console.error('Unhandled promise rejection:', error);
    logEvent('ERROR', 'UNHANDLED_REJECTION', { message: error.message }).catch(() => {});
});

/**
 * Handle stdin commands from Pterodactyl panel
 */
process.stdin.setEncoding('utf8');
console.log(`Stdin listener initialized (isTTY: ${process.stdin.isTTY})`);

process.stdin.on('data', async (data) => {
    const command = data.toString().trim().toLowerCase();
    console.log(`Received stdin command: "${command}"`);

    if (command === 'ping' || command === 'uptime-check') {
        console.log('Triggering uptime check from stdin command...');
        try {
            await triggerUptimeCheck();
            console.log('Uptime check completed');
        } catch (error) {
            console.error('Error during uptime check:', error);
        }
    }
});

/**
 * Graceful shutdown
 */
process.on('SIGINT', async () => {
    console.log('Shutting down...');

    // Log shutdown
    await logEvent('INFO', 'BOT_SHUTDOWN', { message: 'Bot shutting down' });

    // Close health check server
    closeHealthServer();

    // Disconnect all voice connections
    for (const guildId of queueManager.connections.keys()) {
        queueManager.disconnect(guildId);
    }

    // Close database connection
    await closeDatabase();

    client.destroy();
    process.exit(0);
});

// Login to Discord
client.login(BOT_CONFIG.token).catch(error => {
    console.error('Failed to login:', error);
    process.exit(1);
});
