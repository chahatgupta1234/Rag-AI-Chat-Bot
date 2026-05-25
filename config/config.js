// config/config.js - Centralized Configuration
import dotenv from "dotenv";

dotenv.config();

export const config = {
    // Server
    server: {
        port: process.env.PORT || 3000,
        nodeEnv: process.env.NODE_ENV || "development",
        allowedOrigins: (process.env.ALLOWED_ORIGINS || "http://localhost:3000").split(","),
    },

    // Security
    security: {
        jwtSecret: process.env.JWT_SECRET || "dev-secret-key",
        tokenExpiry: "24h",
        refreshTokenExpiry: "7d",
        bcryptRounds: 10,
    },

    // API Keys
    apiKeys: {
        gemini: process.env.GEMINI_API_KEY,
        pinecone: process.env.PINECONE_API_KEY,
    },

    // Pinecone
    pinecone: {
        indexName: process.env.PINECONE_INDEX_NAME || "rag-index",
    },

    // File Upload
    upload: {
        maxSize: 50 * 1024 * 1024, // 50MB
        uploadDir: process.env.UPLOAD_DIR || "./uploads",
        tempDir: process.env.TEMP_DIR || "./temp",
        allowedMimeTypes: ["application/pdf"],
    },

    // Rate Limiting
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000"), // 15 minutes
        max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100"),
    },

    // Logging
    logging: {
        level: process.env.LOG_LEVEL || "info",
        dir: "./logs",
        file: "./logs/app.log",
    },

    // Database (for future implementation)
    database: {
        url: process.env.DATABASE_URL,
        pool: {
            min: 2,
            max: 20,
        },
    },

    // Embeddings
    embedding: {
        model: "embedding-001",
        chunkSize: 800,
        chunkOverlap: 100,
        maxConcurrency: 2,
    },

    // LLM
    llm: {
        model: "gemini-2.5-flash",
        maxRetries: 3,
        timeout: 30000,
    },

    // Features
    features: {
        corsEnabled: true,
        helmetEnabled: true,
        rateLimitEnabled: true,
        authRequired: true,
    },
};

// Validate critical configurations
export function validateConfig() {
    const required = ["GEMINI_API_KEY", "PINECONE_API_KEY", "PINECONE_INDEX_NAME"];

    const missing = required.filter((key) => !process.env[key]);

    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }

    return true;
}
