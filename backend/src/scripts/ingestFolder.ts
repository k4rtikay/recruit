import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { db } from "../db/index.js";
import { hasCompleteResume } from "../db/findResumeByHash.js";
import { saveResume } from "../db/saveResume.js";
import { embedChunks } from "../services/ingestion/embed.service.js";
import { ingestResume } from "../services/ingestion/ingest.service.js";

const MAX_REASON_LENGTH = 200;

function shortReason(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const singleLine = message.replace(/\s+/g, " ").trim();

    return singleLine.length > MAX_REASON_LENGTH
        ? `${singleLine.slice(0, MAX_REASON_LENGTH - 1)}…`
        : singleLine;
}

async function main() {
    const args = process.argv.slice(2);
    const dryRun = args.includes("--dry-run");
    const folderArg = args.find((arg) => !arg.startsWith("--"));

    if (!folderArg) {
        console.error("Usage: ingestFolder <folder> [--dry-run]");
        process.exitCode = 1;
        return;
    }

    const folder = path.resolve(folderArg);
    const entries = await fs.readdir(folder, { withFileTypes: true });
    const pdfNames = entries
        .filter(
            (entry) =>
                entry.isFile() && entry.name.toLowerCase().endsWith(".pdf"),
        )
        .map((entry) => entry.name)
        .sort();

    if (pdfNames.length === 0) {
        console.log(`No PDF files found in ${folder}`);
        return;
    }

    let ok = 0;
    let skipped = 0;
    let failed = 0;

    for (const [index, fileName] of pdfNames.entries()) {
        const label = `[${index + 1}/${pdfNames.length}] ${fileName}`;

        try {
            const bytes = new Uint8Array(
                await fs.readFile(path.join(folder, fileName)),
            );
            const fileHash = createHash("sha256").update(bytes).digest("hex");

            if (!dryRun && (await hasCompleteResume(fileHash))) {
                skipped += 1;
                console.log(
                    `${label}  skipped  already ingested  ${fileHash.slice(0, 12)}`,
                );
                continue;
            }

            const resume = await ingestResume(bytes, fileName);

            if (dryRun) {
                ok += 1;
                console.log(
                    `${label}  ok  ${resume.chunks.length} chunks  ${fileHash.slice(0, 12)}`,
                );
                console.dir(resume, { depth: null });
                continue;
            }

            if (!resume.candidateName) {
                throw new Error("no candidate name found in resume");
            }

            // TODO(redaction): redactedText is the original text for now.
            const embeddedChunks = await embedChunks(
                resume.chunks.map((chunk) => ({
                    ...chunk,
                    redactedText: chunk.originalText,
                })),
            );

            const saved = await saveResume({
                fileHash,
                fileName,
                candidateName: resume.candidateName,
                chunks: embeddedChunks,
            });

            ok += 1;
            console.log(
                `${label}  saved  ${saved.chunkCount} chunks embedded  ${fileHash.slice(0, 12)}`,
            );
        } catch (error) {
            // TODO(failure-tracking): record a "failed" row with a short reason.
            failed += 1;
            console.log(`${label}  FAILED  ${shortReason(error)}`);
        }
    }

    console.log(
        `\nDone: ${pdfNames.length} file(s) - ${ok} ${dryRun ? "ok (dry run)" : "saved"}, ${skipped} skipped, ${failed} failed`,
    );

    if (failed > 0) {
        process.exitCode = 1;
    }
}

main()
    .catch((error) => {
        console.error("Ingestion run aborted:", shortReason(error));
        process.exitCode = 1;
    })
    .finally(() => db.$client.end());
