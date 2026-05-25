// routes/queryRoutes.js - Query Endpoints
import express from "express";
import { queryService } from "../services/queryService.js";
import { validateQuery } from "../utils/validators.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// Query endpoint
router.post("/", async (req, res, next) => {
    try {
        const { query } = req.body;

        // Validate query
        const validatedQuery = validateQuery(query);

        logger.info(`Query from user: ${req.userId}`);

        // Process query
        const result = await queryService.query(validatedQuery, req.userId);

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
});

// Get conversation history
router.get("/history", (req, res) => {
    try {
        const history = queryService.getHistory(req.userId);
        res.json({
            success: true,
            data: {
                exchangeCount: Math.floor(history.length / 2),
                history: history.slice(-10), // Last 5 exchanges
            },
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clear conversation history
router.delete("/history", (req, res) => {
    try {
        queryService.clearHistory(req.userId);
        res.json({
            success: true,
            message: "Conversation history cleared",
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get conversation summary
router.get("/summary", (req, res) => {
    try {
        const summary = queryService.getSummary(req.userId);
        res.json({
            success: true,
            data: summary,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
