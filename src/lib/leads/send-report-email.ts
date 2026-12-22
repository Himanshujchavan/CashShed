export type ReportEmailConfig = {
  mode: "dev_noop" | "test" | "verified";
  apiKey: string;
  fromEmail: string;
  testRecipient: string;
};

export class ReportEmailError extends Error {
  constructor() {
    super("Report email delivery failed");
    this.name = "ReportEmailError";
  }
}

export async function sendReportEmail(
  to: string,
  reportUrl: string,
  config: ReportEmailConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (config.mode === "dev_noop") return false;
  if (!config.apiKey || !config.fromEmail) throw new ReportEmailError();

  const recipient =
    config.mode === "test" ? config.testRecipient : to;
  if (!recipient) throw new ReportEmailError();

  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.fromEmail,
      to: [recipient],
      subject: "Your TokenTrim cost report",
      text: `Your LLM cost report is ready: ${reportUrl}`,
      html: `<p>Your LLM cost report is ready.</p><p><a href="${reportUrl}">View your TokenTrim report</a></p>`,
    }),
  });

  if (!response.ok) throw new ReportEmailError();
  return true;
}
