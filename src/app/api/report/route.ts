import { getGuardStore } from "@/lib/guards";
import { handleReportRequest } from "@/lib/report/handle-report-request";
import { saveReport } from "@/lib/report/store";

export async function POST(request: Request): Promise<Response> {
  return handleReportRequest(request, {
    store: getGuardStore(),
    persistReport: saveReport,
  });
}
