import { embedBatch } from "../services/ai.service.js";
import type { BuiltResumeChunk } from "./buildChunks.js";

export type EmbeddableChunkDraft = BuiltResumeChunk & {
    redactedText: string;
};

export type EmbeddedResumeChunk = EmbeddableChunkDraft & {
    embedding: number[];
};

export async function embedChunks(
    chunks: readonly EmbeddableChunkDraft[],
): Promise<EmbeddedResumeChunk[]> {
    const vectors = await embedBatch(
        chunks.map((chunk) => chunk.redactedText),
    );

    return chunks.map((chunk, index) => {
        const embedding = vectors[index];

        if (!embedding) {
            throw new Error(`Missing embedding for chunk ${chunk.chunkIndex}`);
        }

        return { ...chunk, embedding };
    });
}

export async function logEmbeddingBatchTest(
    chunks: readonly EmbeddableChunkDraft[],
): Promise<EmbeddedResumeChunk[]> {
    const embeddedChunks = await embedChunks(chunks);

    console.dir(
        {
            inputCount: chunks.length,
            vectorCount: embeddedChunks.length,
            vectors: embeddedChunks.map((chunk) => ({
                chunkIndex: chunk.chunkIndex,
                dimensions: chunk.embedding.length,
                preview: chunk.embedding.slice(0, 5),
            })),
        },
        { depth: null },
    );

    return embeddedChunks;
}
