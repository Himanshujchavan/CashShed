import { envServer } from "@/lib/env.server";
import { getGuardStore } from "@/lib/guards";
import { intakeConfigFromEnv } from "@/lib/intake/config";
import { handleIntakeRequest } from "@/lib/intake/handle-intake-request";

export async function POST(request: Request): Promise<Response> {
  return handleIntakeRequest(request, {
    config: intakeConfigFromEnv(envServer),
    store: getGuardStore(),
    dailyBudgetUsd: envServer.DAILY_LLM_BUDGET_USD,
  });
}
