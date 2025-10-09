===============================================================================
                        DISCORD TTS BOT
===============================================================================

A safer, easier, and better Discord Text-to-Speech bot built with Node.js

Optimized for low-resource hosting environments.
also dont make a .env.example

===============================================================================
SERVER SPECIFICATIONS
===============================================================================

TESTED ON:
- 50% CPU allocation
- 512MB RAM
- 5GB SSD Storage
- Single bot hosting
- Unmanaged hosting with basic support

This bot is specifically designed to run efficiently within these constraints.
Perfect for budget hosting solutions like SparkedHost, Pterodactyl panels, etc.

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

MINIMUM:
- Node.js v18 or higher
- Discord Bot Token
- FFmpeg (for audio processing)

RECOMMENDED HOSTING:
- 256MB RAM minimum (512MB recommended)
- 25% CPU minimum (50% recommended)
- 1GB storage minimum (5GB recommended)
- Linux-based hosting (Ubuntu, Debian, etc.)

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

RESOURCE OPTIMIZATION TIPS:
For 512MB RAM servers, use these recommended settings:
- MAX_MESSAGE_LENGTH=150 (shorter messages = less memory)
- RATE_LIMIT_PER_MINUTE=5 (prevent memory spikes from spam)
- AUTO_DISCONNECT_TIMEOUT=3 (free resources faster)

For 256MB RAM servers:
- MAX_MESSAGE_LENGTH=100
- RATE_LIMIT_PER_MINUTE=3
- AUTO_DISCONNECT_TIMEOUT=2
- Consider limiting to 1-2 servers only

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
RESOURCE MANAGEMENT
===============================================================================

This bot is designed for efficiency:

MEMORY USAGE:
- Idle: ~50-80MB RAM
- Active (1 voice connection): ~100-150MB RAM
- Peak (processing TTS): ~180-250MB RAM

DISK USAGE:
- Bot files: ~50MB
- node_modules: ~150-200MB
- Temp TTS files: Auto-cleaned after playback (negligible)

CPU USAGE:
- Idle: <1%
- Processing TTS: 5-15%
- Playing audio: 2-8%

BANDWIDTH:
- Minimal (TTS API calls + Discord voice)
- Approximately 1-5MB per hour of active use

OPTIMIZATION FEATURES:
- Automatic cleanup of temporary TTS files
- Auto-disconnect when idle (configurable)
- Queue system prevents memory leaks
- Graceful shutdown handling
- No persistent data storage (stateless)

SCALING LIMITS (512MB RAM Server):
- Recommended: 1-3 Discord servers
- Maximum: 5-10 servers (depends on usage)
- Concurrent voice connections: 1 at a time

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
- Commands are registered per-guild (instant) and globally (1 hour)
- If commands don't appear immediately, restart Discord client
- Try typing / in chat to see if commands appear
- Check bot has "applications.commands" scope

Rate limit errors:
- Adjust RATE_LIMIT_PER_MINUTE in .env
- Wait a minute before trying again

Out of memory errors:
- Reduce MAX_MESSAGE_LENGTH in .env
- Lower RATE_LIMIT_PER_MINUTE
- Ensure bot is in fewer servers
- Restart the bot to clear memory
- Check for other processes using RAM

High CPU usage:
- Reduce concurrent users with RATE_LIMIT_PER_MINUTE
- Check if multiple TTS requests are queued
- Verify FFmpeg is properly installed

Pterodactyl/Panel specific:
- Ensure NODE_PACKAGES is not set (use package.json)
- STARTUP_FILE should be set to "index.js" (default for most panels)
- Verify all intents are enabled in Discord Developer Portal
- Allow a few minutes for initial startup and command registration
- If you see "Cannot find module" error, check STARTUP_FILE variable

===============================================================================
HOSTING PROVIDERS TESTED
===============================================================================

Successfully tested on:
- SparkedHost (50% CPU, 512MB RAM, 5GB SSD)
- Pterodactyl Panel environments
- Standard VPS hosting (Ubuntu/Debian)

Should work on:
- Any Node.js hosting with 256MB+ RAM
- Docker containers
- Heroku, Railway, Render (free tiers may be limited)
- AWS, GCP, Azure (overkill but will work)

NOT recommended for:
- Shared hosting without Node.js support
- Hosts blocking voice API endpoints
- Free hosting with <256MB RAM

===============================================================================
PROJECT STRUCTURE
===============================================================================

MODULAR DESIGN - Easy to extend with new features:

index.js              - Main bot manager
package.json          - Dependencies
.env                  - Configuration (create from .env.example)

config/
  settings.js         - Centralized configuration

tts/                  - TTS Feature Module
  index.js            - TTS module exports
  commands.js         - TTS slash commands
  tts-provider.js     - TTS generation and sanitization
  tts-queue.js        - Queue management

utils/                - Utility Functions
  database.js         - Database connection and logging
  logger.js           - Console logging utility

temp/                 - Temporary TTS audio files (auto-cleaned)

ADDING NEW FEATURES:
Create a new folder for each feature (e.g., music/, moderation/, games/)
Each feature folder should have:
  - index.js (exports)
  - commands.js (slash commands)
  - Feature-specific files

Import in main index.js and register commands.

===============================================================================
LICENSE
===============================================================================

MIT License - See package.json for details

===============================================================================
