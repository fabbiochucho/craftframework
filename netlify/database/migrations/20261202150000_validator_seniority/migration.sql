ALTER TABLE "validator_profiles" ADD COLUMN "seniority" text CHECK ("seniority" IN ('senior', 'lead'));
--> statement-breakpoint
ALTER TABLE "firm_members" ADD COLUMN "seniority" text CHECK ("seniority" IN ('senior', 'lead'));
