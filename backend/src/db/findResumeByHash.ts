import { and, eq } from "drizzle-orm";
import { db } from "./index.js";
import { resumes } from "./schema.js";

export async function hasCompleteResume(fileHash: string): Promise<boolean> {
    const [match] = await db
        .select({ id: resumes.id })
        .from(resumes)
        .where(and(eq(resumes.fileHash, fileHash), eq(resumes.status, "complete")))
        .limit(1);

    return match !== undefined;
}
