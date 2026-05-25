// utils/validators.js - Input Validation
import { ValidationError } from "../middleware/errorHandler.js";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_MIME_TYPES = ["application/pdf"];
const MAX_QUERY_LENGTH = 5000;
const MIN_QUERY_LENGTH = 1;

export function validateFileUpload(file) {
    if (!file) {
        throw new ValidationError("No file provided");
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
        throw new ValidationError(`File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit`);
    }

    // Check file type
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        throw new ValidationError("Only PDF files are allowed");
    }

    // Check filename for injection attacks
    if (!/^[a-zA-Z0-9._-]+$/.test(file.originalname)) {
        throw new ValidationError("Invalid filename. Only alphanumeric, dots, hyphens, underscores allowed");
    }

    return true;
}

export function validateQuery(query) {
    if (!query || typeof query !== "string") {
        throw new ValidationError("Query must be a non-empty string");
    }

    const trimmed = query.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) {
        throw new ValidationError(`Query must be at least ${MIN_QUERY_LENGTH} character(s)`);
    }

    if (trimmed.length > MAX_QUERY_LENGTH) {
        throw new ValidationError(`Query exceeds ${MAX_QUERY_LENGTH} character limit`);
    }

    // Check for SQL injection patterns
    const sqlInjectionPattern = /('|(--)|;)|(\*\*|\/\*|\*\/|xp_|sp_)/i;
    if (sqlInjectionPattern.test(trimmed)) {
        throw new ValidationError("Invalid characters detected in query");
    }

    return trimmed;
}

export function validateUserId(userId) {
    if (!userId || typeof userId !== "string") {
        throw new ValidationError("Invalid user ID");
    }
    return userId;
}

export function sanitizeString(str) {
    if (typeof str !== "string") return "";
    
    return str
        .replace(/[<>\"']/g, (char) => {
            const escapeMap = {
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#x27;",
            };
            return escapeMap[char] || char;
        })
        .trim();
}
