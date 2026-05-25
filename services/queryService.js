// services/queryService.js - Production-Ready Query Service
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";
import { GoogleGenAI } from "@google/generative-ai";
import { logger } from "../utils/logger.js";

export class QueryService {
    constructor() {
        this.embeddings = null;
        this.pinecone = null;
        this.genai = null;
        this.conversationHistory = new Map(); // Store per user
        this.initializeServices();
    }

    async initializeServices() {
        try {
            this.embeddings = new GoogleGenerativeAIEmbeddings({
                model: "embedding-001",
                apiKey: process.env.GEMINI_API_KEY,
                taskType: TaskType.RETRIEVAL_DOCUMENT,
            });

            this.pinecone = new PineconeClient();
            this.genai = new GoogleGenAI(process.env.GEMINI_API_KEY);
            
            logger.info("QueryService initialized successfully");
        } catch (error) {
            logger.error("Failed to initialize QueryService", { error: error.message });
            throw error;
        }
    }

    // Initialize conversation for user
    initializeConversation(userId) {
        if (!this.conversationHistory.has(userId)) {
            this.conversationHistory.set(userId, []);
        }
    }

    // Get conversation history for user
    getHistory(userId) {
        return this.conversationHistory.get(userId) || [];
    }

    // Clear conversation history for user
    clearHistory(userId) {
        this.conversationHistory.delete(userId);
    }

    async query(userQuery, userId) {
        const queryId = `${userId}_${Date.now()}`;
        logger.info(`Processing query: ${queryId}`, { userId });

        try {
            // Step 1: Initialize/get conversation
            this.initializeConversation(userId);
            const history = this.getHistory(userId);

            // Step 2: Embed the query
            logger.info("Embedding query...", { queryId });
            const embeddingVector = await this.embeddings.embedQuery(userQuery);

            // Step 3: Search Pinecone (user-isolated namespace)
            logger.info("Searching vector store...", { queryId });
            const pineconeIndex = this.pinecone.Index(process.env.PINECONE_INDEX_NAME);
            const userNamespace = `user_${userId}`;

            const searchResults = await pineconeIndex.query({
                topK: 5,
                vector: embeddingVector,
                includeMetadata: true,
                namespace: userNamespace, // User isolation
            });

            if (searchResults.matches.length === 0) {
                logger.warn(`No relevant documents found for query: ${queryId}`, { userId });
                return {
                    queryId,
                    answer: "I couldn't find relevant information in your documents. Please try a different query.",
                    sources: [],
                };
            }

            logger.info(`Found ${searchResults.matches.length} relevant chunks`, { queryId });

            // Step 4: Extract metadata from search results
            const metadata = searchResults.matches.map((match) => ({
                fileName: match.metadata?.fileName,
                score: match.score,
                content: match.metadata?.pageContent,
            }));

            // Step 5: Build context for LLM
            const context = metadata
                .map((m) => `[${m.fileName}]\n${m.content}`)
                .join("\n\n---\n\n");

            const queryWithContext = {
                role: "user",
                content: `${userQuery}\n\nContext from your documents:\n${context}`,
            };

            // Step 6: Add to history
            history.push(queryWithContext);

            // Step 7: Generate response using Gemini
            logger.info("Generating response...", { queryId });
            const response = await this.genai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: history.map((entry) => ({
                    role: entry.role,
                    parts: [{ text: entry.content }],
                })),
            });

            // Step 8: Add response to history
            const assistantMessage = {
                role: "model",
                content: response.text,
            };
            history.push(assistantMessage);

            // Limit history to last 10 exchanges (to save memory & costs)
            if (history.length > 20) {
                history.splice(0, 2);
            }

            logger.info(`Query processed successfully: ${queryId}`, {
                userId,
                tokensUsed: response.usageMetadata?.totalTokenCount,
            });

            return {
                queryId,
                answer: response.text,
                sources: metadata.slice(0, 3).map((m) => ({ fileName: m.fileName, score: m.score })),
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            logger.error(`Query failed: ${queryId}`, {
                userId,
                error: error.message,
            });
            throw error;
        }
    }

    // Get summary of conversation
    getSummary(userId) {
        const history = this.getHistory(userId);
        return {
            userId,
            exchangeCount: Math.floor(history.length / 2),
            lastTimestamp: history.length > 0 ? "Recent" : "No history",
        };
    }
}

// Export singleton instance
export const queryService = new QueryService();
