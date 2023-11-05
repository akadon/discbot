# discbot

Discord bot that logs all messages to MySQL. Tracks edits, deletes, server joins/leaves, and monitors its own uptime.

## Setup

Node.js 18+, MySQL, Discord bot token with `Guilds`, `GuildMessages`, `MessageContent` intents.

```bash
npm install
```

Create `.env`:

```
DISCORD_TOKEN=
CLIENT_ID=
DB_HOST=localhost
DB_PORT=3306
DB_USER=
DB_PASSWORD=
DB_NAME=discord_bot
HEALTH_PORT=3000
UPTIME_PING_URL=
UPTIME_PING_INTERVAL=600000
```

```bash
node index.js
```

Tables get created automatically on first start.

## What it logs

- Every message: content, author, channel, attachments (as JSON array with id/name/url/size/contentType), embeds
- Edits: sets `is_edited = TRUE` on the original row
- Deletes: sets `is_deleted = TRUE` (soft delete, content preserved)
- Server joins/leaves/updates in `bot_logs`
- Health checks and uptime pings with response times and bot stats (guild count, user count, memory usage)

## Database

5 tables, all auto-created on startup:

| Table | What it stores |
|-------|---------------|
| `messages` | Full message archive: message_id, timestamp, guild, channel, user, content, attachments JSON, embeds JSON, is_bot, is_edited, is_deleted |
| `servers` | Guilds the bot is in: guild_id, name, owner_id, member_count, joined_at, last_seen |
| `bot_logs` | Internal events with level (INFO/ERROR), event_type, guild/user context, metadata JSON |
| `health_checks` | HTTP ping logs: ip_address, endpoint, user_agent |
| `uptime_checks` | Periodic connectivity tests: response_time_ms, target_url, success, bot_guilds, bot_users, memory_mb |

Connection pool: 5 connections max, keep-alive. Bot continues without DB if connection fails.

## Health endpoint

Express server on port 3000. `GET /ping` does a HEAD request to `1.1.1.1` (or custom URL), logs response time and bot stats. Auto-pings every 10 minutes. Also accepts `ping` and `uptime-check` via stdin (for Pterodactyl panels).

## Structure

```
index.js              bot entry point, event handlers, graceful shutdown
config/settings.js    env var loading with defaults
utils/database.js     MySQL pool, table creation, all DB operations
health/index.js       express server setup
health/health-server.js  uptime check logic, auto-ping interval
logger/               logging utilities
```
