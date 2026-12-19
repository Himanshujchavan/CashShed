CREATE TABLE "api_usage_daily" (
	"usage_date" date PRIMARY KEY NOT NULL,
	"reserved_usd" numeric(10, 6) DEFAULT '0' NOT NULL,
	"actual_usd" numeric(10, 6) DEFAULT '0' NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"company_name" varchar(120),
	"role" varchar(80),
	"spend_band" varchar(32),
	"report_id" uuid NOT NULL,
	"price_alert_opt_in" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(16) NOT NULL,
	"inputs" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"price_book_version" varchar(32) NOT NULL,
	"engine_version" varchar(32) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_report_id_idx" ON "leads" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "leads_email_created_at_idx" ON "leads" USING btree ("email","created_at");