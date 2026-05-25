import readLineSync from "readline-sync";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import * as dotenv from "dotenv";
dotenv.config();
import { TaskType } from "@google/generative-ai";
import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";
import {GoogleGenAI} from '@google/genai';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genai = new GoogleGenAI(GEMINI_API_KEY);


const History = [];

async function query() {
    const query = readLineSync.question("Enter your query: ");
    
     const embeddings = new GoogleGenerativeAIEmbeddings({
        model: "gemini-embedding-001", // Back to the correct parameter!
        apiKey: process.env.GEMINI_API_KEY,
        taskType: TaskType.RETRIEVAL_DOCUMENT,
    });

    const embeddingVector = await embeddings.embedQuery(query);


    const pinecone = new PineconeClient();
    const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

    const search = await pineconeIndex.query({
        topK: 5,
        vector: embeddingVector,
        includeMetadata: true,
    });

    // console.log("Search results:", search.matches[0].metadata);
    
    // If you want to print the results in a more readable format:
    // console.log("whole search result object with readable format:", JSON.stringify(search, null, 2));   

    // search.matches.forEach((match, index) => {
    //     console.log(`Result ${index + 1}:`);
    //     console.log("Score:", match.score);
    //     // console.log("Metadata:", match.metadata);
    //     console.log("-------------------------");
    // });

    const metadata = search.matches.map((match) => match.metadata);

    //push in history with metadata and query
    const queryWithMetadata = `${query}\n\nContext: ${JSON.stringify(metadata)}`;
    History.push({ role: "user", content: queryWithMetadata });
    // console.log("Metadata of matches:", metadata);

    //send the metadata with query to the genai model and get the answer
    // const response = await genai.generateContent({
    //     contents: [{ role: "user", parts: [{ text: `${query}\n\nContext: ${JSON.stringify(metadata)}` }] }]
    // });
// console.log("jistory", History);
    const response = await genai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents:  History.map((entry) => ({
            role: entry.role,
            parts: [{ text: entry.content }]
        }))     
    });

    // console.log("Generated response:", response.text);

    History.push({ role: "model", content: response.text });
    // console.log("Generated response in stringify format:", JSON.stringify(response, null, 2));
    
 //answer
 console.log("Answer:", response.text);

} 
// query();

//now run loop with async
async function main() {
    while (true) {
        await query();
    }
}
main();