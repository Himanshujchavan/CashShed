import { z } from "zod";
import {
  ModelTierSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
  WorkloadInputSchema,
} from "./workload";

export const LeverBreakdownSchema = z.object({
  baselineUsd: z.number().nonnegative(),
  afterModelChangeUsd: z.number().nonnegative(),
  afterCachingUsd: z.number().nonnegative(),
  afterBatchUsd: z.number().nonnegative(),
  finalMonthlyUsd: z.number().nonnegative(),
  modelChangeSavingsUsd: z.number().nonnegative(),
  routingSavingsUsd: z.number().nonnegative(),
  cachingSavingsUsd: z.number().nonnegative(),
  batchSavingsUsd: z.number().nonnegative(),
  selfServeSavingsUsd: z.number().nonnegative(),
  meterlineSavingsUsd: z.number().nonnegative(),
  totalSavingsUsd: z.number().nonnegative(),
});

export type LeverBreakdown = z.infer<typeof LeverBreakdownSchema>;

export const StreamAllocationSchema = z.object({
  modelId: z.string().min(1),
  modelDisplayName: z.string().min(1),
  share: z.number().min(0).max(1),
});

export type StreamAllocation = z.infer<typeof StreamAllocationSchema>;

export const CandidateOptionSchema = z.object({
  modelId: z.string().min(1),
  displayName: z.string().min(1),
  provider: z.string().min(1),
  qualityTier: ModelTierSchema,
  inputPer1M: z.number().nonnegative().nullable(),
  outputPer1M: z.number().nonnegative().nullable(),
  selfServeMonthlyUsd: z.number().nonnegative(),
  savingsVsBaselineUsd: z.number(),
  tradeOffNote: z.string().min(1),
  isCurrent: z.boolean(),
});

export type CandidateOption = z.infer<typeof CandidateOptionSchema>;

export const LineResultSchema = z.object({
  lineId: z.string().min(1),
  lineName: z.string().min(1),
  currentModelId: z.string().min(1),
  currentModelDisplayName: z.string().min(1),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  modelChangeType: z.enum(["downgrade", "routing", "none"]),
  streams: z.array(StreamAllocationSchema).min(1),
  levers: LeverBreakdownSchema,
  notes: z.array(z.string()),
  topOptions: z.array(CandidateOptionSchema).max(3),
});

export type LineResult = z.infer<typeof LineResultSchema>;

export const ReportStatusSchema = z.enum([
  "already_efficient",
  "balanced",
  "high_savings",
]);

export type ReportStatus = z.infer<typeof ReportStatusSchema>;

export const ReportResultSchema = z.object({
  status: ReportStatusSchema,
  baselineMonthlyUsd: z.number().nonnegative(),
  selfServeMonthlyUsd: z.number().nonnegative(),
  finalMonthlyUsd: z.number().nonnegative(),
  selfServeSavingsUsd: z.number().nonnegative(),
  meterlineSavingsUsd: z.number().nonnegative(),
  totalSavingsUsd: z.number().nonnegative(),
  annualSavingsUsd: z.number().nonnegative(),
  savingsPct: z.number().min(0).max(100),
  lines: z.array(LineResultSchema).min(1),
  priceBookVersion: z.string().min(1),
  engineVersion: z.string().min(1),
});

export type ReportResult = z.infer<typeof ReportResultSchema>;

export const CreateReportResponseSchema = z.object({
  report: ReportResultSchema,
  slug: z.string().regex(/^[A-Za-z0-9_-]{16}$/),
});

export type CreateReportResponse = z.infer<typeof CreateReportResponseSchema>;

export const CreateReportRequestSchema = WorkloadInputSchema;
export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;
