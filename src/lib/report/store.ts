import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { CreateLeadRequest } from "@/lib/schemas/lead";
import type { ReportResult } from "@/lib/schemas/report";
import { ReportResultSchema } from "@/lib/schemas/report";
import type { WorkloadInput } from "@/lib/schemas/workload";

export type SavedReport = { id: string; slug: string };

export async function saveReport(
  input: WorkloadInput,
  result: ReportResult,
): Promise<SavedReport> {
  const slug = randomBytes(12).toString("base64url");
  const [saved] = await getDb()
    .insert(schema.reports)
    .values({
      slug,
      inputs: input,
      result,
      priceBookVersion: result.priceBookVersion,
      engineVersion: result.engineVersion,
    })
    .returning({ id: schema.reports.id, slug: schema.reports.slug });

  if (!saved) throw new Error("Report insert returned no row");
  return saved;
}

export const getPublicReport = cache(async (slug: string) => {
  const [row] = await getDb()
    .select({
      id: schema.reports.id,
      slug: schema.reports.slug,
      result: schema.reports.result,
    })
    .from(schema.reports)
    .where(eq(schema.reports.slug, slug))
    .limit(1);

  if (!row) return null;
  return { id: row.id, slug: row.slug, result: ReportResultSchema.parse(row.result) };
});

export async function getReportIdBySlug(slug: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(eq(schema.reports.slug, slug))
    .limit(1);
  return row?.id ?? null;
}

export async function saveLead(
  reportId: string,
  lead: Omit<CreateLeadRequest, "reportSlug" | "website">,
): Promise<void> {
  await getDb()
    .insert(schema.leads)
    .values({
      reportId,
      email: lead.email,
      companyName: lead.companyName || null,
      role: lead.role || null,
      spendBand: lead.spendBand ?? null,
      contactRequested: lead.requestCall,
      priceAlertOptIn: lead.priceAlertOptIn,
    })
    .onConflictDoNothing();
}
