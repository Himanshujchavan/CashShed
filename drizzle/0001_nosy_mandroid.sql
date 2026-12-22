ALTER TABLE "leads" ADD COLUMN "contact_requested" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "leads_report_email_unique" ON "leads" USING btree ("report_id","email");