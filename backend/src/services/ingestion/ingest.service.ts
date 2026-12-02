import type { ResumeExtraction } from "../../schemas/ai.schema.js";
import { extractResumeStructure } from "../ai.service.js";
import { buildChunks, type ChunkedResume } from "./chunks.service.js";
import { parseResume } from "./parse.service.js";
import { validateExtraction } from "./validate.service.js";

const MAX_STRUCTURE_ATTEMPTS = 2;

// Groq rejects the response with a 400 when the model emits invalid JSON.
function isGroqInvalidJsonError(error: unknown) {
    return (
        error instanceof Error &&
        (error as { status?: number }).status === 400 &&
        error.message.includes("json_validate_failed")
    );
}

type StructureAttempt =
    | { ok: true; extraction: ResumeExtraction }
    | { ok: false; reason: string };

async function attemptStructure(
    numberedResume: string,
    lines: Parameters<typeof validateExtraction>[0],
): Promise<StructureAttempt> {
    let extraction: ResumeExtraction | null;

    try {
        extraction = await extractResumeStructure(numberedResume);
    } catch (error) {
        // Malformed JSON from the model is retryable; other API/network errors are not.
        if (error instanceof SyntaxError || isGroqInvalidJsonError(error)) {
            return { ok: false, reason: "model returned malformed JSON" };
        }
        throw error;
    }

    if (!extraction) {
        return { ok: false, reason: "model output failed schema validation" };
    }

    const validation = validateExtraction(lines, extraction);

    if (!validation.valid) {
        return {
            ok: false,
            reason: `invalid line ranges: ${validation.errors.join("; ")}`,
        };
    }

    return { ok: true, extraction };
}

export async function ingestResume(
    bytes: Uint8Array,
    fileName: string,
): Promise<ChunkedResume> {
    const lines = await parseResume(bytes);

    if (lines.length === 0) {
        throw new Error(`${fileName}: no extractable text found`);
    }

    const numberedResume = lines
        .map((line) => `${line.lineNumber}. ${line.text}`)
        .join("\n");

    let lastReason = "unknown";

    for (let attempt = 1; attempt <= MAX_STRUCTURE_ATTEMPTS; attempt += 1) {
        const result = await attemptStructure(numberedResume, lines);

        if (result.ok) {
            return buildChunks(lines, result.extraction);
        }

        lastReason = result.reason;
    }

    throw new Error(
        `${fileName}: structure extraction failed after ${MAX_STRUCTURE_ATTEMPTS} attempts (${lastReason})`,
    );
}
