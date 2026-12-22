import { z } from "zod";

export const SPEND_BANDS = [
  "under_500",
  "500_2500",
  "2500_10000",
  "10000_plus",
] as const;

export const SpendBandSchema = z.enum(SPEND_BANDS);
export type SpendBand = z.infer<typeof SpendBandSchema>;

export const CreateLeadRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: SpendBandSchema.optional(),
  reportSlug: z.string().regex(/^[A-Za-z0-9_-]{16}$/, "Invalid report link"),
  requestCall: z.boolean().default(false),
  priceAlertOptIn: z.boolean().default(false),
  // Honeypot field: bots filling this will be rejected cleanly.
  website: z.string().max(0).optional(),
});

export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;
