import { handleReportRequest } from "@/lib/report/handle-report-request";

export async function POST(request: Request): Promise<Response> {
  return handleReportRequest(request);
}
