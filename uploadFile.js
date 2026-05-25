// import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf"
// import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
// import dotenv from "dotenv";
// dotenv.config();
// import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
// import { TaskType } from "@google/generative-ai";
// import { PineconeStore } from "@langchain/pinecone";
// import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";
// import { OpenAIEmbeddings } from "@langchain/openai";

// async function rag(){
//     const pdfPath = "./Chahat_Gupta_AI_Engineer Resume.pdf";

//     const loader = new PDFLoader(pdfPath);
//     const docs = await loader.load();
//     // console.log(docs[0].metadata)
//     console.log(docs.length);


//     //document load
//     const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 100, chunkOverlap: 10 });
//     const texts = await splitter.splitDocuments(docs)
//     console.log(texts.length);
//     console.log("document loaaded and splitted");

    

//     const embeddings = new GoogleGenerativeAIEmbeddings({
//         model: "embedding-001", // 768 dimensions
//         apiKey: process.env.GEMINI_API_KEY,
//         taskType: TaskType.RETRIEVAL_DOCUMENT,
//     });

//     console.log("embedding model loaded");

//     //vecttor store
//     const pinecone = new PineconeClient();
//     // Will automatically read the PINECONE_API_KEY and PINECONE_ENVIRONMENT env vars
//     const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

//     await PineconeStore.fromDocuments(texts, embeddings, {
//         pineconeIndex,
//         maxConcurrency: 4, // Optional, defaults to 4
//     });

//     console.log("vector store created and documents indexed");
// }

// rag();



import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import dotenv from "dotenv";
dotenv.config();
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { PineconeStore } from "@langchain/pinecone";
import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";

async function rag() {
    try
        {
            console.log("🚀 Starting Document Processing...");
            const pdfPath = "./Chahat_Gupta_AI_Engineer Resume.pdf";

            // 1. Load Document
            const loader = new PDFLoader(pdfPath);
            const docs = await loader.load();
            console.log(`✅ Loaded ${docs.length} page(s)`);

            // 2. Split Text
            const splitter = new RecursiveCharacterTextSplitter({ 
                chunkSize: 800, 
                chunkOverlap: 100 
            });
            const texts = await splitter.splitDocuments(docs);
            console.log(`✅ Document split into ${texts.length} chunks`);

            // 3. Initialize Embeddings (Using the updated package format)
            const embeddings = new GoogleGenerativeAIEmbeddings({
                model: "gemini-embedding-001", // Back to the correct parameter!
                apiKey: process.env.GEMINI_API_KEY,
                taskType: TaskType.RETRIEVAL_DOCUMENT,
            });
            console.log("✅ Embedding model loaded");

            const testVector = await embeddings.embedQuery("hello world");

            console.log("Vector dimension:", testVector.length);
            console.log(testVector.slice(0, 5));

            // 4. Initialize Pinecone
            const pinecone = new PineconeClient();
            const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

            // 5. Send to Pinecone
            console.log("⏳ Uploading vectors to Pinecone...");
            await PineconeStore.fromDocuments(texts, embeddings, {
                pineconeIndex,
                maxConcurrency: 1, 
            });

            console.log("🎉 SUCCESS! Vector store created and documents indexed!");
    }catch (error) {
    console.error("❌ An error occurred:", error);
}
}


rag();