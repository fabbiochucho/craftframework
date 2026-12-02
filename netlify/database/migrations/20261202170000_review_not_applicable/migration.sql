ALTER TABLE "validation_scores" ADD COLUMN "na_approved_by" text;
--> statement-breakpoint
ALTER TABLE "validation_scores" ADD COLUMN "na_approved_at" timestamp with time zone;
