===============================================================================
                        DISCORD TTS BOT
===============================================================================

A safer, easier, and better Discord Text-to-Speech bot built with Node.js

===============================================================================
FEATURES
===============================================================================

- Text-to-Speech using Google TTS API
- Queue system - all messages play in order without interruption
- Rate limiting to prevent spam
- Message sanitization for safety
- Multi-language support (17+ languages)
- Slash commands for easy usage
- Auto-read mode for designated channels
- Auto-disconnect when idle
- No message content logging (privacy)

===============================================================================
REQUIREMENTS
===============================================================================

- Node.js v18 or higher
- Discord Bot Token
- FFmpeg (for audio processing)

===============================================================================
INSTALLATION
===============================================================================

1. Install Node.js from https://nodejs.org/

2. Install dependencies:
   npm install

3. Copy .env.example to .env:
   cp .env.example .env
   (Windows: copy .env.example .env)

4. Configure your .env file with your Discord bot credentials

===============================================================================
DISCORD BOT SETUP
===============================================================================

1. Go to https://discord.com/developers/applications
2. Click "New Application" and give it a name
3. Go to the "Bot" section
4. Click "Add Bot"
5. Under "Privileged Gateway Intents", enable:
   - SERVER MEMBERS INTENT
   - MESSAGE CONTENT INTENT
6. Copy the bot token and paste it in your .env file
7. Go to "OAuth2" > "URL Generator"
8. Select scopes: "bot" and "applications.commands"
9. Select bot permissions:
   - Read Messages/View Channels
   - Send Messages
   - Connect
   - Speak
   - Use Voice Activity
10. Copy the generated URL and open it in your browser to invite the bot

===============================================================================
CONFIGURATION
===============================================================================

Edit the .env file with your settings:

DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
DEFAULT_LANGUAGE=en
MAX_MESSAGE_LENGTH=200
RATE_LIMIT_PER_MINUTE=10
AUTO_DISCONNECT_TIMEOUT=5

===============================================================================
RUNNING THE BOT
===============================================================================

Start the bot:
   npm start

The bot will log in and register slash commands automatically.

===============================================================================
COMMANDS
===============================================================================

/say <text> [language]  - Send a TTS message in your voice channel
/join                   - Make bot join your voice channel
/stop                   - Stop TTS and leave voice channel
/skip                   - Skip the current TTS message
/queue                  - Show current TTS queue size
/languages              - List all supported languages

Admin Commands:
/setchannel             - Set this channel for auto-reading messages
/removechannel          - Remove auto-reading from this channel

/help                   - Show bot help

===============================================================================
USAGE
===============================================================================

Basic Usage:
1. Join a voice channel
2. Use /say command with your text
3. Bot will join and speak the text

Auto-Read Mode:
1. Admin uses /setchannel in a text channel
2. Any message typed in that channel is automatically read in voice
3. Users must be in a voice channel for their messages to be read

===============================================================================
SUPPORTED LANGUAGES
===============================================================================

en - English          es - Spanish         fr - French
de - German           it - Italian         pt - Portuguese
ru - Russian          ja - Japanese        ko - Korean
zh - Chinese          ar - Arabic          hi - Hindi
nl - Dutch            pl - Polish          sv - Swedish
tr - Turkish          vi - Vietnamese

===============================================================================
SAFETY FEATURES
===============================================================================

- Rate limiting (configurable messages per minute)
- Message length limits
- URL removal from TTS text
- Mention spam prevention
- Input sanitization
- No logging of message content
- Permission-based admin commands

===============================================================================
TROUBLESHOOTING
===============================================================================

Bot won't start:
- Check that DISCORD_TOKEN and CLIENT_ID are set in .env
- Make sure all dependencies are installed (npm install)

No audio:
- Ensure FFmpeg is installed on your system
- Check bot has "Connect" and "Speak" permissions
- Verify you're in a voice channel

Commands not showing:
- Wait a few minutes for Discord to register commands
- Try kicking and re-inviting the bot

Rate limit errors:
- Adjust RATE_LIMIT_PER_MINUTE in .env
- Wait a minute before trying again

===============================================================================
PROJECT STRUCTURE
===============================================================================

bot.js           - Main bot file
tts-provider.js  - TTS generation and sanitization
tts-queue.js     - Queue management for TTS messages
commands.js      - Slash command definitions and handlers
package.json     - Dependencies
.env             - Configuration (create from .env.example)

===============================================================================
LICENSE
===============================================================================

MIT License - See package.json for details

===============================================================================
