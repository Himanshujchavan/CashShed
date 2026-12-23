import { envClient } from "@/lib/env.client";
import { envServer } from "@/lib/env.server";
import { getGuardStore } from "@/lib/guards";
import { handleLeadRequest } from "@/lib/leads/handle-lead-request";
import { sendReportEmail } from "@/lib/leads/send-report-email";
import { getPublicReport, saveLead } from "@/lib/report/store";

export async function POST(request: Request): Promise<Response> {
  return handleLeadRequest(request, {
    store: getGuardStore(),
    siteUrl: envClient.NEXT_PUBLIC_SITE_URL,
    getReport: getPublicReport,
    saveLead,
    sendEmail: (to, reportUrl) =>
      sendReportEmail(
        to,
        reportUrl,
        {
          mode: envServer.EMAIL_MODE,
          apiKey: envServer.RESEND_API_KEY ?? "",
          fromEmail: envServer.RESEND_FROM_EMAIL ?? "",
          testRecipient: envServer.RESEND_TEST_RECIPIENT ?? "",
        },
      ),
  });
}
