# Discord TTS Bot

A Discord bot that provides text-to-speech functionality with queue management, multi-language support, and comprehensive database logging.

## Features

- **Automatic TTS**: Messages are read aloud when you're in a voice channel (works on all channels)
- **Queue System**: All TTS messages are queued and played in order
- **Multi-Language Support**: Supports multiple languages via Google TTS API
- **Rate Limiting**: Prevents spam (10 messages per minute per user)
- **Auto-Disconnect**: Bot disconnects after 3 minutes of inactivity
- **Database Logging**: Tracks servers, messages, TTS usage, and health checks
- **Health Monitoring**: Built-in health check endpoint for uptime monitoring

## Commands

- `/say <text> [language]` - Send a TTS message in your voice channel
- `/join` - Make the bot join your voice channel
- `/stop` - Stop TTS and leave voice channel
- `/skip` - Skip the current TTS message
- `/queue` - Show current TTS queue size
- `/languages` - List all supported languages
- `/help` - Show help message

## How to Use

1. Join a voice channel
2. Type in any text channel and it will be read aloud
3. Or use `/say` for specific TTS messages

## Technical Details

### Stack
- Discord.js v14.23.2
- Google TTS API v0.0.6
- MySQL2 with promise support
- Express.js (health check server on port 3000)
- Node.js with ES modules

### Hosting
- SparkedHost (512MB RAM, 50% CPU, 5GB SSD)
- Pterodactyl/Apollo Panel integration
- Uptime monitoring via stdin commands

### Database Schema

**servers** - Tracks Discord servers (guilds)
- `guild_id` (PRIMARY KEY) - Discord guild ID
- `guild_name` - Server name
- `owner_id` - Server owner ID
- `member_count` - Number of members
- `joined_at` - When bot joined
- `last_seen` - Last activity timestamp

**bot_logs** - Event logging
- `timestamp`, `level`, `event_type`, `guild_id`, `user_id`, `message`, `metadata`

**tts_usage** - TTS usage tracking
- `timestamp`, `guild_id`, `user_id`, `language`, `message_length`, `duration_seconds`

**messages** - Message logging
- `message_id`, `timestamp`, `guild_id`, `channel_id`, `user_id`, `content`, `attachments`, `embeds`
- `is_bot`, `is_edited`, `is_deleted`

**health_checks** - Health endpoint pings
- `timestamp`, `ip_address`, `endpoint`, `user_agent`

**uptime_checks** - Uptime monitoring
- `timestamp`, `response_time_ms`, `target_url`, `success`, `error_message`
- `bot_guilds`, `bot_users`, `memory_mb`

### Configuration

Create `.env` file with:
```
BOT_TOKEN=your_bot_token
CLIENT_ID=your_client_id
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=discord_bot
HEALTH_PORT=3000
DEFAULT_LANGUAGE=en
MAX_MESSAGE_LENGTH=200
RATE_LIMIT_PER_MINUTE=10
```

### Project Structure

```
F:/dis/
├── index.js                 # Main entry point
├── config/
│   └── settings.js          # Configuration management
├── tts/
│   ├── index.js            # TTS module exports
│   ├── commands.js         # Slash command definitions
│   ├── tts-queue.js        # Queue manager
│   └── tts-provider.js     # Google TTS integration
├── utils/
│   └── database.js         # Database operations
└── health/
    └── index.js            # Health check server
```

## Recent Changes

### v1.2.0 - Channel Simplification
- **Removed /setchannel requirement**: TTS now works on ALL channels when user is in voice
- **Removed commands**: `/setchannel` and `/removechannel` are no longer needed
- **Updated auto-disconnect**: Reduced timeout from 5 minutes to 3 minutes
- **Added servers table**: Database now tracks all guilds the bot is in
- **Guild event tracking**: Automatically logs when bot joins/leaves servers

### Benefits
- Simpler user experience - no channel configuration needed
- Better resource management - faster auto-disconnect
- Improved monitoring - comprehensive server tracking

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file with credentials

3. Start the bot:
```bash
node index.js
```

## Pterodactyl Integration

The bot supports stdin commands from Pterodactyl panel:
- `ping` or `uptime-check` - Trigger manual uptime check

## Health Check Endpoint

Health check server runs on port 3000:
- `GET /ping` - Returns bot status and logs to database
- Used by external uptime monitors (cron jobs)

## Error Handling

- Database failures are logged but don't crash the bot
- Connection errors are logged to `bot_logs` table
- Unhandled promise rejections are caught and logged
- Graceful shutdown on SIGINT with cleanup

## Rate Limiting

Default: 10 TTS messages per minute per user
- Configurable via `RATE_LIMIT_PER_MINUTE` in .env
- Rate limit exceeded messages auto-delete after 5 seconds

## Auto-Disconnect

Bot automatically disconnects from voice after 3 minutes of inactivity:
- Clears queue
- Stops audio player
- Destroys voice connection
- Timer is reset when new messages are added

## Database Management

The bot automatically:
- Creates all required tables on startup
- Updates server records when guilds change
- Deletes server records when bot is removed
- Logs all events, messages, and TTS usage
- Tracks health checks and uptime statistics
