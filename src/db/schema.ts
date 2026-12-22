import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { ReportResult, WorkloadInput } from "@/lib/schemas";

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 16 }).notNull().unique(),
  inputs: jsonb("inputs").$type<WorkloadInput>().notNull(),
  result: jsonb("result").$type<ReportResult>().notNull(),
  priceBookVersion: varchar("price_book_version", { length: 32 }).notNull(),
  engineVersion: varchar("engine_version", { length: 32 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 254 }).notNull(),
    companyName: varchar("company_name", { length: 120 }),
    role: varchar("role", { length: 80 }),
    spendBand: varchar("spend_band", { length: 32 }),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    contactRequested: boolean("contact_requested").default(false).notNull(),
    priceAlertOptIn: boolean("price_alert_opt_in").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("leads_report_id_idx").on(table.reportId),
    index("leads_email_created_at_idx").on(table.email, table.createdAt),
    uniqueIndex("leads_report_email_unique").on(table.reportId, table.email),
  ],
);

export const apiUsageDaily = pgTable("api_usage_daily", {
  usageDate: date("usage_date", { mode: "string" }).primaryKey(),
  reservedUsd: numeric("reserved_usd", { precision: 10, scale: 6 })
    .notNull()
    .default("0"),
  actualUsd: numeric("actual_usd", { precision: 10, scale: 6 })
    .notNull()
    .default("0"),
  requestCount: integer("request_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type ReportRow = typeof reports.$inferSelect;
export type NewReportRow = typeof reports.$inferInsert;
export type LeadRow = typeof leads.$inferSelect;
export type NewLeadRow = typeof leads.$inferInsert;
export type ApiUsageDailyRow = typeof apiUsageDaily.$inferSelect;
