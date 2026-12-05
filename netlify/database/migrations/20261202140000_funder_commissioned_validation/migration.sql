ALTER TABLE "validation_engagements" DROP CONSTRAINT "validation_engagements_shape";
--> statement-breakpoint
ALTER TABLE "validation_engagements" ADD CONSTRAINT "validation_engagements_shape" CHECK (
	("type" = 'independent_validation'
		AND "validator_status" <> 'not_required' AND ("validator_firm_id" IS NOT NULL OR "validator_email" IS NOT NULL)
		AND (("funder_status" = 'not_required' AND "funder_firm_id" IS NULL)
			OR ("created_by_side" = 'funder' AND "funder_status" <> 'not_required' AND "funder_firm_id" IS NOT NULL)))
	OR ("type" = 'funder_review' AND "validator_status" = 'not_required' AND "funder_status" <> 'not_required')
);
