// middleware/auth.js - JWT Authentication
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-key";

export function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ error: "Missing or invalid authorization header" });
        }

        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Attach user info to request
        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        
        logger.info(`Auth successful for user: ${decoded.userId}`);
        next();
    } catch (error) {
        logger.warn(`Auth failed: ${error.message}`);
        res.status(401).json({ error: "Invalid or expired token" });
    }
}

// Helper function to generate tokens (use in login endpoint)
export function generateToken(userId, email) {
    return jwt.sign(
        { userId, email, iat: Date.now() },
        JWT_SECRET,
        { expiresIn: "24h" }
    );
}
