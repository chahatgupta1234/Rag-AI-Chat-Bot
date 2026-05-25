// utils/logger.js - Structured Logging
import fs from "fs";
import path from "path";

const LOG_DIR = "./logs";
const LOG_FILE = path.join(LOG_DIR, "app.log");

// Create logs directory if it doesn't exist
if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

const LOG_LEVELS = {
    ERROR: "ERROR",
    WARN: "WARN",
    INFO: "INFO",
    DEBUG: "DEBUG",
};

function formatTimestamp() {
    return new Date().toISOString();
}

function formatLog(level, message, data = {}) {
    return JSON.stringify({
        timestamp: formatTimestamp(),
        level,
        message,
        ...data,
        env: process.env.NODE_ENV || "development",
    });
}

function writeLog(level, message, data = {}) {
    const logEntry = formatLog(level, message, data);
    
    // Write to console in development
    if (process.env.NODE_ENV !== "production") {
        console[level.toLowerCase()] ? console[level.toLowerCase()](logEntry) : console.log(logEntry);
    }
    
    // Write to file
    fs.appendFileSync(LOG_FILE, logEntry + "\n");
}

export const logger = {
    error: (message, data) => writeLog(LOG_LEVELS.ERROR, message, data),
    warn: (message, data) => writeLog(LOG_LEVELS.WARN, message, data),
    info: (message, data) => writeLog(LOG_LEVELS.INFO, message, data),
    debug: (message, data) => process.env.DEBUG && writeLog(LOG_LEVELS.DEBUG, message, data),
};
