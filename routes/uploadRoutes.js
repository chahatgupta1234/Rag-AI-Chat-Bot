// routes/uploadRoutes.js - File Upload Endpoints
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { uploadService } from "../services/uploadService.js";
import { validateFileUpload } from "../utils/validators.js";
import { ValidationError } from "../middleware/errorHandler.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

// Configure multer for file uploads
const uploadDir = "./uploads";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Sanitize filename: userId_timestamp_originalname
        const sanitized = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filename = `${req.userId}_${Date.now()}_${sanitized}`;
        cb(null, filename);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(new ValidationError("Only PDF files are allowed"));
        }
    },
});

// Upload endpoint
router.post("/", upload.single("file"), async (req, res, next) => {
    try {
        if (!req.file) {
            throw new ValidationError("No file provided");
        }

        logger.info(`File upload request from user: ${req.userId}`);

        // Validate file
        validateFileUpload(req.file);

        // Process file
        const result = await uploadService.uploadFile(
            req.file.path,
            req.userId,
            req.file.originalname
        );

        // Clean up uploaded file after processing
        fs.unlink(req.file.path, (err) => {
            if (err) logger.warn(`Failed to delete temp file: ${req.file.path}`);
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        // Clean up on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        next(error);
    }
});

// List uploaded files
router.get("/files", async (req, res, next) => {
    try {
        // In production, query database for user's files
        res.json({
            success: true,
            data: {
                message: "Implement file listing from database",
            },
        });
    } catch (error) {
        next(error);
    }
});

// Delete user's files
router.delete("/files", async (req, res, next) => {
    try {
        const result = await uploadService.deleteUserFiles(req.userId);
        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
});

export default router;
