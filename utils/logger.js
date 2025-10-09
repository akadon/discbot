/**
 * Simple console logger utility
 * Can be extended to log to files or other services
 */

const LOG_LEVELS = {
    ERROR: 'ERROR',
    WARN: 'WARN',
    INFO: 'INFO',
    DEBUG: 'DEBUG'
};

function formatMessage(level, message, data = {}) {
    const timestamp = new Date().toISOString();
    const dataStr = Object.keys(data).length > 0 ? ` | ${JSON.stringify(data)}` : '';
    return `[${timestamp}] [${level}] ${message}${dataStr}`;
}

export function logError(message, data = {}) {
    console.error(formatMessage(LOG_LEVELS.ERROR, message, data));
}

export function logWarn(message, data = {}) {
    console.warn(formatMessage(LOG_LEVELS.WARN, message, data));
}

export function logInfo(message, data = {}) {
    console.log(formatMessage(LOG_LEVELS.INFO, message, data));
}

export function logDebug(message, data = {}) {
    if (process.env.DEBUG === 'true') {
        console.log(formatMessage(LOG_LEVELS.DEBUG, message, data));
    }
}

export default {
    error: logError,
    warn: logWarn,
    info: logInfo,
    debug: logDebug
};
