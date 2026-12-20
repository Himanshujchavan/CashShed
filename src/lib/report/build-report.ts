import { MODEL_TIER_PLACEMENTS } from "@/data/model-tiers";
import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import { ENGINE_VERSION, PRICE_BOOK_VERSION } from "@/data/version";
import { calculateReport, type CostEngineConfig } from "@/lib/cost-engine";
import {
  METERLINE_DISCOUNT,
  ROUTING_EASY_SHARE,
} from "@/lib/cost-engine/constants";
import type { ReportResult } from "@/lib/schemas/report";
import type { WorkloadInput } from "@/lib/schemas/workload";

/** Engine settings shared by the API route and any server-side recompute. */
export const ENGINE_CONFIG: CostEngineConfig = {
  meterlineDiscount: METERLINE_DISCOUNT,
  routingEasyShare: ROUTING_EASY_SHARE,
  priceBookVersion: PRICE_BOOK_VERSION,
  engineVersion: ENGINE_VERSION,
};

/**
 * Runs the deterministic cost engine against the verified production catalog.
 * Unverified (`todo`) models never reach the engine, so they cannot be priced
 * or recommended.
 */
export function buildReport(workload: WorkloadInput): ReportResult {
  return calculateReport(
    workload,
    getProductionModels(MODEL_CATALOG),
    MODEL_TIER_PLACEMENTS,
    ENGINE_CONFIG,
  );
}
