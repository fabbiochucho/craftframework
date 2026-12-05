ALTER TABLE "audit_logs" ADD COLUMN "before" jsonb;
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "after" jsonb;
--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" ("actor");
--> statement-breakpoint
CREATE INDEX "audit_logs_created_idx" ON "audit_logs" ("created_at");
