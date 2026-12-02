CREATE TABLE "validator_rule_acks" (
	"email" text NOT NULL,
	"change_id" text NOT NULL,
	"told_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "validator_rule_acks_email_change_id_pk" PRIMARY KEY("email","change_id")
);
