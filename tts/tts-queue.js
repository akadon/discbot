import {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    entersState
} from '@discordjs/voice';
import { generateTTS, cleanupTTSFile } from './tts-provider.js';

/**
 * Manages TTS queues for all guilds
 */
export class TTSQueueManager {
    constructor() {
        this.queues = new Map(); // guildId -> Queue
        this.connections = new Map(); // guildId -> VoiceConnection
        this.players = new Map(); // guildId -> AudioPlayer
        this.rateLimits = new Map(); // userId -> timestamps[]
        this.disconnectTimers = new Map(); // guildId -> timeout
    }

    /**
     * Check if user is rate limited
     */
    isRateLimited(userId, maxPerMinute = 10) {
        const now = Date.now();
        const userTimestamps = this.rateLimits.get(userId) || [];

        // Remove timestamps older than 1 minute
        const recentTimestamps = userTimestamps.filter(ts => now - ts < 60000);

        if (recentTimestamps.length >= maxPerMinute) {
            return true;
        }

        // Update rate limit
        recentTimestamps.push(now);
        this.rateLimits.set(userId, recentTimestamps);
        return false;
    }

    /**
     * Join a voice channel
     */
    async joinChannel(voiceChannel) {
        const guildId = voiceChannel.guild.id;

        // If already connected, return existing connection
        if (this.connections.has(guildId)) {
            return this.connections.get(guildId);
        }

        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId: guildId,
            adapterCreator: voiceChannel.guild.voiceAdapterCreator,
        });

        // Wait for connection to be ready
        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 30000);
        } catch (error) {
            connection.destroy();
            throw new Error('Failed to join voice channel');
        }

        // Create audio player for this guild
        const player = createAudioPlayer();
        connection.subscribe(player);

        // Handle player state changes
        player.on(AudioPlayerStatus.Idle, () => {
            this.processNext(guildId);
        });

        player.on('error', error => {
            console.error(`Audio player error in guild ${guildId}:`, error);
            this.processNext(guildId);
        });

        this.connections.set(guildId, connection);
        this.players.set(guildId, player);
        this.queues.set(guildId, []);

        return connection;
    }

    /**
     * Add TTS message to queue
     */
    async addToQueue(guildId, userId, text, language = 'en', voiceChannel) {
        // Check rate limit
        if (this.isRateLimited(userId)) {
            throw new Error('Rate limit exceeded. Please slow down.');
        }

        // Ensure connected to voice
        if (!this.connections.has(guildId)) {
            await this.joinChannel(voiceChannel);
        }

        // Clear disconnect timer
        if (this.disconnectTimers.has(guildId)) {
            clearTimeout(this.disconnectTimers.get(guildId));
            this.disconnectTimers.delete(guildId);
        }

        // Add to queue
        const queue = this.queues.get(guildId) || [];
        queue.push({ text, language, userId });
        this.queues.set(guildId, queue);

        // Process if player is idle
        const player = this.players.get(guildId);
        if (player && player.state.status === AudioPlayerStatus.Idle) {
            this.processNext(guildId);
        }
    }

    /**
     * Process next item in queue
     */
    async processNext(guildId) {
        const queue = this.queues.get(guildId);
        const player = this.players.get(guildId);

        if (!queue || queue.length === 0) {
            // Start disconnect timer
            this.startDisconnectTimer(guildId);
            return;
        }

        const item = queue.shift();
        this.queues.set(guildId, queue);

        try {
            // Generate TTS
            const audioPath = await generateTTS(item.text, item.language);

            // Create audio resource
            const resource = createAudioResource(audioPath);

            // Play audio
            player.play(resource);

            // Cleanup after playing
            player.once(AudioPlayerStatus.Idle, () => {
                cleanupTTSFile(audioPath);
            });

        } catch (error) {
            console.error(`TTS error in guild ${guildId}:`, error);
            // Continue to next item
            this.processNext(guildId);
        }
    }

    /**
     * Start disconnect timer
     */
    startDisconnectTimer(guildId, timeoutMinutes = 3) {
        // Clear existing timer
        if (this.disconnectTimers.has(guildId)) {
            clearTimeout(this.disconnectTimers.get(guildId));
        }

        const timer = setTimeout(() => {
            console.log(`Auto-disconnecting from guild ${guildId} after ${timeoutMinutes} min idle`);
            this.disconnect(guildId);
        }, timeoutMinutes * 60 * 1000);

        this.disconnectTimers.set(guildId, timer);
    }

    /**
     * Stop TTS and leave voice channel
     */
    disconnect(guildId) {
        // Clear disconnect timer
        if (this.disconnectTimers.has(guildId)) {
            clearTimeout(this.disconnectTimers.get(guildId));
            this.disconnectTimers.delete(guildId);
        }

        // Stop player
        if (this.players.has(guildId)) {
            const player = this.players.get(guildId);
            player.stop();
            this.players.delete(guildId);
        }

        // Disconnect from voice
        if (this.connections.has(guildId)) {
            const connection = this.connections.get(guildId);
            connection.destroy();
            this.connections.delete(guildId);
        }

        // Clear queue
        if (this.queues.has(guildId)) {
            this.queues.delete(guildId);
        }
    }

    /**
     * Get queue size for a guild
     */
    getQueueSize(guildId) {
        const queue = this.queues.get(guildId);
        return queue ? queue.length : 0;
    }

    /**
     * Check if bot is connected in a guild
     */
    isConnected(guildId) {
        return this.connections.has(guildId);
    }
}
