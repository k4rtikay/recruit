import { randomUUID } from "node:crypto";
import { db } from "./index.js";
import { resumeChunks, resumes } from "./schema.js";
import type { EmbeddedResumeChunk } from "../services/ingestion/embed.service.js";

export type SaveResumeInput = {
    fileHash: string;
    fileName: string;
    candidateName: string;
    chunks: readonly EmbeddedResumeChunk[];
};

export async function saveResume({
    fileHash,
    fileName,
    candidateName,
    chunks,
}: SaveResumeInput) {
    return db.transaction(async (transaction) => {
        const [savedResume] = await transaction
            .insert(resumes)
            .values({
                fileHash,
                fileName,
                candidateName,
                status: "complete",
            })
            .returning({ id: resumes.id });

        if (!savedResume) {
            throw new Error("Failed to insert resume");
        }

        if (chunks.length > 0) {
            await transaction.insert(resumeChunks).values(
                chunks.map((chunk) => ({
                    id: randomUUID(),
                    resumeId: savedResume.id,
                    chunkText: chunk.originalText,
                    chunkIndex: chunk.chunkIndex,
                    section: chunk.section,
                    start_index: chunk.start_index,
                    end_index: chunk.end_index,
                    page: chunk.page,
                    redactedText: chunk.redactedText,
                    embedding: chunk.embedding,
                    entryLabel: chunk.entryLabel,
                })),
            );
        }

        return {
            resumeId: savedResume.id,
            status: "complete" as const,
            chunkCount: chunks.length,
        };
    });
}
