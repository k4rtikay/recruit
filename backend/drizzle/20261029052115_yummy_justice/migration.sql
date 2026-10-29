CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "resume_chunks" (
	"resume_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY,
	"chunk_text" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"chunk_index" integer NOT NULL,
	"section" text NOT NULL,
	"start_index" integer NOT NULL,
	"end_index" integer NOT NULL,
	"page" integer NOT NULL,
	"redacted_text" text NOT NULL,
	"embedding" vector(768) NOT NULL,
	"entry_label" text
);
--> statement-breakpoint
CREATE TABLE "resume" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"file_name" text NOT NULL,
	"file_hash" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"candidate_name" text NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "resume_chunks" ADD CONSTRAINT "resume_chunks_resume_id_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "resume"("id") ON DELETE CASCADE;