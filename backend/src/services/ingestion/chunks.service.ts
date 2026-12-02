import type { ResumeExtraction } from "../../schemas/ai.schema.js";

export type IndexedResumeLine = {
    lineNumber: number;
    page: number;
    text: string;
};

export type BuiltResumeChunk = {
    chunkIndex: number;
    section: ResumeExtraction["chunks"][number]["section"];
    entryLabel: string | null;
    page: number;
    start_index: number;
    end_index: number;
    originalText: string;
};

export type ChunkedResume = {
    candidateName: string | null;
    chunks: BuiltResumeChunk[];
};

export function buildChunks(
    lines: readonly IndexedResumeLine[],
    extraction: ResumeExtraction,
): ChunkedResume {

    const candidateName = extraction.header.nameLine
        ? (lines[extraction.header.nameLine - 1]?.text ?? null)
        : null;

    const chunks = extraction.chunks.map((chunk, chunkIndex) => {
        const startIndex = chunk.startLine - 1;
        const endIndex = chunk.endLine - 1;
        const chunkLines = lines.slice(startIndex, endIndex + 1);
        const firstLine = chunkLines[0];

        if (!firstLine) {
            throw new RangeError(
                `Chunk ${chunkIndex} starts at missing line ${chunk.startLine}`,
            );
        }

        return {
            chunkIndex,
            section: chunk.section,
            entryLabel: chunk.entryLabel,
            page: firstLine.page,
            start_index: chunk.startLine,
            end_index: chunk.endLine,
            originalText: chunkLines.map((line) => line.text).join("\n"),
        };
    });

    return { candidateName, chunks };
}
