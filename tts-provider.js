import googleTTS from 'google-tts-api';
import { createWriteStream, unlinkSync, existsSync } from 'fs';
import path from 'path';

/**
 * Sanitizes text for TTS to prevent abuse
 */
export function sanitizeText(text, maxLength = 200) {
    // Remove URLs
    text = text.replace(/https?:\/\/\S+/gi, '');

    // Remove multiple @mentions to prevent spam
    const mentionCount = (text.match(/@/g) || []).length;
    if (mentionCount > 3) {
        text = text.replace(/@/g, '');
    }

    // Remove excessive whitespace
    text = text.replace(/\s+/g, ' ').trim();

    // Truncate to max length
    if (text.length > maxLength) {
        text = text.substring(0, maxLength) + '...';
    }

    return text;
}

/**
 * Generates TTS audio file from text
 */
export async function generateTTS(text, language = 'en') {
    const sanitized = sanitizeText(text);

    if (!sanitized || sanitized.length === 0) {
        throw new Error('Text is empty after sanitization');
    }

    const tempDir = path.join(process.cwd(), 'temp');
    const filename = `tts-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
    const filepath = path.join(tempDir, filename);

    // Create temp directory if it doesn't exist
    if (!existsSync(tempDir)) {
        await import('fs/promises').then(fs => fs.mkdir(tempDir, { recursive: true }));
    }

    try {
        // Get audio URL from Google TTS
        const audioUrl = googleTTS.getAudioUrl(sanitized, {
            lang: language,
            slow: false,
            host: 'https://translate.google.com'
        });

        // Fetch audio data
        const response = await fetch(audioUrl);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        // Get audio buffer
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Save to file
        const writeStream = createWriteStream(filepath);
        writeStream.write(buffer);
        writeStream.end();

        // Wait for write to complete
        await new Promise((resolve, reject) => {
            writeStream.on('finish', resolve);
            writeStream.on('error', reject);
        });

        return filepath;
    } catch (error) {
        // Clean up file if it exists
        if (existsSync(filepath)) {
            unlinkSync(filepath);
        }
        throw new Error(`TTS generation failed: ${error.message}`);
    }
}

/**
 * Cleanup temporary TTS files
 */
export function cleanupTTSFile(filepath) {
    try {
        if (existsSync(filepath)) {
            unlinkSync(filepath);
        }
    } catch (error) {
        console.error(`Failed to cleanup TTS file: ${error.message}`);
    }
}

/**
 * Supported languages for Google TTS
 */
export const SUPPORTED_LANGUAGES = {
    'en': 'English',
    'es': 'Spanish',
    'fr': 'French',
    'de': 'German',
    'it': 'Italian',
    'pt': 'Portuguese',
    'ru': 'Russian',
    'ja': 'Japanese',
    'ko': 'Korean',
    'zh': 'Chinese',
    'ar': 'Arabic',
    'hi': 'Hindi',
    'nl': 'Dutch',
    'pl': 'Polish',
    'sv': 'Swedish',
    'tr': 'Turkish',
    'vi': 'Vietnamese'
};
