import { Client, GatewayIntentBits, REST, Routes, ActivityType } from 'discord.js';
import { config } from 'dotenv';
import { TTSQueueManager } from './tts-queue.js';
import { commands, handleCommand } from './commands.js';
import { sanitizeText } from './tts-provider.js';

// Load environment variables
config();

const {
    DISCORD_TOKEN,
    CLIENT_ID,
    DEFAULT_LANGUAGE = 'en',
    MAX_MESSAGE_LENGTH = '200',
    RATE_LIMIT_PER_MINUTE = '10',
    AUTO_DISCONNECT_TIMEOUT = '5'
} = process.env;

// Validate required environment variables
if (!DISCORD_TOKEN || !CLIENT_ID) {
    console.error('Missing required environment variables. Please check your .env file.');
    process.exit(1);
}

// Parse config values
const maxMessageLength = parseInt(MAX_MESSAGE_LENGTH);
const rateLimitPerMinute = parseInt(RATE_LIMIT_PER_MINUTE);
const autoDisconnectTimeout = parseInt(AUTO_DISCONNECT_TIMEOUT);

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

// Store TTS-enabled channels (channelId -> guildId)
const ttsChannels = new Map();

/**
 * Register slash commands with Discord
 */
async function registerCommands() {
    const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

    try {
        console.log('Registering slash commands...');

        await rest.put(
            Routes.applicationCommands(CLIENT_ID),
            { body: commands.map(cmd => cmd.toJSON()) }
        );

        console.log('Successfully registered slash commands');
    } catch (error) {
        console.error('Error registering slash commands:', error);
    }
}

/**
 * Bot ready event
 */
client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    console.log(`Bot is ready in ${client.guilds.cache.size} guilds`);

    // Register slash commands
    await registerCommands();

    // Set bot status
    client.user.setActivity('/help for commands', { type: ActivityType.Listening });
});

/**
 * Handle slash command interactions
 */
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    await handleCommand(
        interaction,
        queueManager,
        ttsChannels,
        DEFAULT_LANGUAGE
    );
});

/**
 * Handle messages in TTS-enabled channels
 */
client.on('messageCreate', async message => {
    // Ignore bot messages
    if (message.author.bot) return;

    // Check if this is a TTS channel
    if (!ttsChannels.has(message.channelId)) return;

    // Check if author is in voice channel
    const member = message.member;
    if (!member || !member.voice.channel) {
        return;
    }

    // Check rate limit
    if (queueManager.isRateLimited(message.author.id, rateLimitPerMinute)) {
        const reply = await message.reply('Rate limit exceeded. Please slow down.');
        setTimeout(() => reply.delete().catch(() => {}), 5000);
        return;
    }

    // Sanitize and validate message
    const text = sanitizeText(message.content, maxMessageLength);
    if (!text || text.length === 0) {
        return;
    }

    try {
        // Add to TTS queue
        await queueManager.addToQueue(
            message.guildId,
            message.author.id,
            text,
            DEFAULT_LANGUAGE,
            member.voice.channel
        );

        // React to indicate processing
        await message.react('🔊').catch(() => {});
    } catch (error) {
        console.error('Error processing TTS message:', error);
        const reply = await message.reply(`Error: ${error.message}`);
        setTimeout(() => reply.delete().catch(() => {}), 5000);
    }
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
 * Handle errors
 */
client.on('error', error => {
    console.error('Discord client error:', error);
});

process.on('unhandledRejection', error => {
    console.error('Unhandled promise rejection:', error);
});

/**
 * Graceful shutdown
 */
process.on('SIGINT', () => {
    console.log('Shutting down...');

    // Disconnect all voice connections
    for (const guildId of queueManager.connections.keys()) {
        queueManager.disconnect(guildId);
    }

    client.destroy();
    process.exit(0);
});

// Login to Discord
client.login(DISCORD_TOKEN).catch(error => {
    console.error('Failed to login:', error);
    process.exit(1);
});
