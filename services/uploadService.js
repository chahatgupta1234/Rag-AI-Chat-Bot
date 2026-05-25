// services/uploadService.js - Production-Ready File Upload
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { PineconeStore } from "@langchain/pinecone";
import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";
import { logger } from "../utils/logger.js";

// Configuration
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;
const MAX_CONCURRENCY = 2; // Rate limiting for API calls

export class UploadService {
    constructor() {
        this.embeddings = null;
        this.pinecone = null;
        this.initializeServices();
    }

    async initializeServices() {
        try {
            // Initialize embeddings
            this.embeddings = new GoogleGenerativeAIEmbeddings({
                model: "embedding-001",
                apiKey: process.env.GEMINI_API_KEY,
                taskType: TaskType.RETRIEVAL_DOCUMENT,
            });

            // Initialize Pinecone
            this.pinecone = new PineconeClient();
            logger.info("Services initialized successfully");
        } catch (error) {
            logger.error("Failed to initialize services", { error: error.message });
            throw error;
        }
    }

    async uploadFile(filePath, userId, fileName) {
        const uploadId = `${userId}_${Date.now()}`;
        logger.info(`Starting upload: ${uploadId}`, { userId, fileName });

        try {
            // Step 1: Load PDF
            logger.info(`Loading PDF: ${fileName}`);
            const loader = new PDFLoader(filePath);
            const docs = await loader.load();
            logger.info(`✅ Loaded ${docs.length} page(s)`, { uploadId });

            if (docs.length === 0) {
                throw new Error("PDF file is empty or couldn't be loaded");
            }

            // Step 2: Split documents
            logger.info("Splitting documents...", { uploadId });
            const splitter = new RecursiveCharacterTextSplitter({
                chunkSize: CHUNK_SIZE,
                chunkOverlap: CHUNK_OVERLAP,
            });
            const texts = await splitter.splitDocuments(docs);
            logger.info(`✅ Split into ${texts.length} chunks`, { uploadId });

            // Step 3: Add metadata to each chunk
            texts.forEach((doc) => {
                doc.metadata = {
                    ...doc.metadata,
                    userId, // CRITICAL: User isolation
                    fileName,
                    uploadId,
                    uploadDate: new Date().toISOString(),
                };
            });

            // Step 4: Verify embeddings work
            logger.info("Testing embeddings...", { uploadId });
            const testVector = await this.embeddings.embedQuery("test");
            logger.info(`✅ Embeddings working (dimension: ${testVector.length})`, { uploadId });

            // Step 5: Upload to Pinecone with user namespace
            logger.info("Uploading to Pinecone...", { uploadId });
            const userNamespace = `user_${userId}`;
            const pineconeIndex = this.pinecone.Index(process.env.PINECONE_INDEX_NAME);

            await PineconeStore.fromDocuments(texts, this.embeddings, {
                pineconeIndex,
                namespace: userNamespace, // User isolation
                maxConcurrency: MAX_CONCURRENCY,
            });

            logger.info(`🎉 Upload successful: ${uploadId}`, {
                userId,
                fileName,
                chunks: texts.length,
            });

            return {
                success: true,
                uploadId,
                fileName,
                chunks: texts.length,
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            logger.error(`Upload failed: ${uploadId}`, {
                userId,
                fileName,
                error: error.message,
            });
            throw error;
        }
    }

    async deleteUserFiles(userId) {
        try {
            logger.info(`Deleting all files for user: ${userId}`);
            const userNamespace = `user_${userId}`;
            const pineconeIndex = this.pinecone.Index(process.env.PINECONE_INDEX_NAME);

            // Delete namespace or use filter - depends on Pinecone API
            // Pinecone doesn't support namespace deletion, so we'll use delete_if
            await pineconeIndex.deleteMany({
                namespace: userNamespace,
            });

            logger.info(`✅ Deleted all files for user: ${userId}`);
            return { success: true };
        } catch (error) {
            logger.error(`Failed to delete user files: ${userId}`, { error: error.message });
            throw error;
        }
    }
}

// Export singleton instance
export const uploadService = new UploadService();
