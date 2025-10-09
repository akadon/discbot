import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { SUPPORTED_LANGUAGES } from './tts-provider.js';

/**
 * Define all slash commands
 */
export const commands = [
    // Say command - Send a TTS message
    new SlashCommandBuilder()
        .setName('say')
        .setDescription('Send a text-to-speech message')
        .addStringOption(option =>
            option
                .setName('text')
                .setDescription('The text to speak')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('language')
                .setDescription('Language for TTS (default: en)')
                .setRequired(false)
                .addChoices(
                    { name: 'English', value: 'en' },
                    { name: 'Spanish', value: 'es' },
                    { name: 'French', value: 'fr' },
                    { name: 'German', value: 'de' },
                    { name: 'Italian', value: 'it' },
                    { name: 'Portuguese', value: 'pt' },
                    { name: 'Russian', value: 'ru' },
                    { name: 'Japanese', value: 'ja' },
                    { name: 'Korean', value: 'ko' },
                    { name: 'Chinese', value: 'zh' },
                    { name: 'Arabic', value: 'ar' },
                    { name: 'Hindi', value: 'hi' },
                    { name: 'Dutch', value: 'nl' },
                    { name: 'Polish', value: 'pl' },
                    { name: 'Swedish', value: 'sv' },
                    { name: 'Turkish', value: 'tr' },
                    { name: 'Vietnamese', value: 'vi' }
                )
        ),

    // Stop command - Stop TTS and leave voice channel
    new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stop TTS and leave the voice channel'),

    // Skip command - Skip current TTS message
    new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skip the current TTS message'),

    // Queue command - Show current queue
    new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the current TTS queue'),

    // Languages command - List supported languages
    new SlashCommandBuilder()
        .setName('languages')
        .setDescription('List all supported TTS languages'),

    // Join command - Make bot join your voice channel
    new SlashCommandBuilder()
        .setName('join')
        .setDescription('Join your current voice channel'),

    // Set channel command - Set TTS auto-read channel (admin only)
    new SlashCommandBuilder()
        .setName('setchannel')
        .setDescription('Set this channel for auto-reading messages (admin only)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    // Remove channel command - Remove TTS auto-read channel (admin only)
    new SlashCommandBuilder()
        .setName('removechannel')
        .setDescription('Remove auto-reading from this channel (admin only)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    // Help command
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('Show bot help and available commands')
];

/**
 * Handle slash command interactions
 */
export async function handleCommand(interaction, queueManager, ttsChannels, defaultLanguage, logEvent, logTTSUsage) {
    const { commandName } = interaction;

    try {
        switch (commandName) {
            case 'say':
                await handleSay(interaction, queueManager, defaultLanguage);
                break;
            case 'stop':
                await handleStop(interaction, queueManager);
                break;
            case 'skip':
                await handleSkip(interaction, queueManager);
                break;
            case 'queue':
                await handleQueue(interaction, queueManager);
                break;
            case 'languages':
                await handleLanguages(interaction);
                break;
            case 'join':
                await handleJoin(interaction, queueManager);
                break;
            case 'setchannel':
                await handleSetChannel(interaction, ttsChannels);
                break;
            case 'removechannel':
                await handleRemoveChannel(interaction, ttsChannels);
                break;
            case 'help':
                await handleHelp(interaction);
                break;
            default:
                await interaction.reply({ content: 'Unknown command', ephemeral: true });
        }

        // Log command usage
        if (logEvent) {
            await logEvent('INFO', 'COMMAND_USED', {
                guildId: interaction.guildId,
                userId: interaction.user.id,
                message: `Command: ${commandName}`
            });
        }
    } catch (error) {
        console.error(`Error handling command ${commandName}:`, error);
        const message = error.message || 'An error occurred';

        // Log error
        if (logEvent) {
            await logEvent('ERROR', 'COMMAND_ERROR', {
                guildId: interaction.guildId,
                userId: interaction.user.id,
                message: `Command ${commandName} failed: ${error.message}`
            });
        }

        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content: message, ephemeral: true });
        } else {
            await interaction.reply({ content: message, ephemeral: true });
        }
    }
}

async function handleSay(interaction, queueManager, defaultLanguage, logTTSUsage) {
    const text = interaction.options.getString('text');
    const language = interaction.options.getString('language') || defaultLanguage;

    // Check if user is in voice channel
    const member = interaction.member;
    if (!member.voice.channel) {
        await interaction.reply({ content: 'You need to be in a voice channel', ephemeral: true });
        return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
        await queueManager.addToQueue(
            interaction.guildId,
            interaction.user.id,
            text,
            language,
            member.voice.channel
        );

        // Log usage
        if (logTTSUsage) {
            await logTTSUsage(interaction.guildId, interaction.user.id, language, text.length);
        }

        await interaction.editReply({ content: `Added to queue: "${text}"` });
    } catch (error) {
        throw error;
    }
}

async function handleStop(interaction, queueManager) {
    queueManager.disconnect(interaction.guildId);
    await interaction.reply({ content: 'Stopped TTS and left voice channel', ephemeral: true });
}

async function handleSkip(interaction, queueManager) {
    const player = queueManager.players.get(interaction.guildId);

    if (!player) {
        await interaction.reply({ content: 'Not playing anything', ephemeral: true });
        return;
    }

    player.stop();
    await interaction.reply({ content: 'Skipped current message', ephemeral: true });
}

async function handleQueue(interaction, queueManager) {
    const queueSize = queueManager.getQueueSize(interaction.guildId);
    const isPlaying = queueManager.players.get(interaction.guildId)?.state.status === 'playing';

    let message = `Queue size: ${queueSize}`;
    if (isPlaying) {
        message += '\nCurrently playing a message';
    }

    await interaction.reply({ content: message, ephemeral: true });
}

async function handleLanguages(interaction) {
    const langList = Object.entries(SUPPORTED_LANGUAGES)
        .map(([code, name]) => `\`${code}\` - ${name}`)
        .join('\n');

    await interaction.reply({
        content: `**Supported Languages:**\n${langList}`,
        ephemeral: true
    });
}

async function handleJoin(interaction, queueManager) {
    const member = interaction.member;

    if (!member.voice.channel) {
        await interaction.reply({ content: 'You need to be in a voice channel', ephemeral: true });
        return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
        await queueManager.joinChannel(member.voice.channel);
        await interaction.editReply({ content: 'Joined voice channel' });
    } catch (error) {
        throw error;
    }
}

async function handleSetChannel(interaction, ttsChannels) {
    ttsChannels.set(interaction.channelId, interaction.guildId);
    await interaction.reply({
        content: 'This channel is now set for auto-reading TTS messages',
        ephemeral: true
    });
}

async function handleRemoveChannel(interaction, ttsChannels) {
    if (ttsChannels.has(interaction.channelId)) {
        ttsChannels.delete(interaction.channelId);
        await interaction.reply({
            content: 'Removed auto-reading from this channel',
            ephemeral: true
        });
    } else {
        await interaction.reply({
            content: 'This channel is not set for auto-reading',
            ephemeral: true
        });
    }
}

async function handleHelp(interaction) {
    const helpText = `
**Discord TTS Bot - Help**

**Commands:**
\`/say <text> [language]\` - Send a TTS message in your voice channel
\`/join\` - Make the bot join your voice channel
\`/stop\` - Stop TTS and leave voice channel
\`/skip\` - Skip the current TTS message
\`/queue\` - Show current TTS queue size
\`/languages\` - List all supported languages

**Admin Commands:**
\`/setchannel\` - Set this channel for auto-reading messages
\`/removechannel\` - Remove auto-reading from this channel

**Features:**
- Queue system ensures all messages are played in order
- Rate limiting prevents spam
- Message sanitization for safety
- Multi-language support
- Auto-disconnect when idle

**How to use:**
1. Join a voice channel
2. Use \`/say\` to send a TTS message
3. Or set a channel with \`/setchannel\` and type messages normally
`;

    await interaction.reply({ content: helpText, ephemeral: true });
}
