ALTER TABLE "validation_scores" ADD COLUMN "na_approved_by" text;
--> statement-breakpoint
ALTER TABLE "validation_scores" ADD COLUMN "na_approved_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "validation_scores" DROP CONSTRAINT "validation_scores_result_check";
--> statement-breakpoint
ALTER TABLE "validation_scores" ADD CONSTRAINT "validation_scores_result_check" CHECK ("result" IN ('scored', 'not_evidenced', 'not_applicable'));
