// middleware/errorHandler.js - Global Error Handler
import { logger } from "../utils/logger.js";

export function errorHandler(err, req, res, next) {
    // Log error with full context
    logger.error(`Error: ${err.message}`, {
        stack: err.stack,
        path: req.path,
        method: req.method,
        userId: req.userId,
    });

    // Determine status code
    const statusCode = err.statusCode || 500;

    // Prepare error response (don't leak internal details)
    const response = {
        error: err.message || "Internal Server Error",
        timestamp: new Date().toISOString(),
    };

    // Add request ID for tracking
    if (req.id) response.requestId = req.id;

    res.status(statusCode).json(response);
}

// Custom Error Classes
export class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.statusCode = 400;
    }
}

export class AuthError extends Error {
    constructor(message) {
        super(message);
        this.statusCode = 401;
    }
}

export class NotFoundError extends Error {
    constructor(message) {
        super(message);
        this.statusCode = 404;
    }
}

export class RateLimitError extends Error {
    constructor(message) {
        super(message);
        this.statusCode = 429;
    }
}
