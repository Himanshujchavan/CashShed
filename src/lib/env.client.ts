import { z } from "zod";

const clientEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url("NEXT_PUBLIC_SITE_URL must be a valid URL")
    .default("http://localhost:3000"),
});

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

const parsed = clientEnvSchema.safeParse({
  NEXT_PUBLIC_SITE_URL:
    rawSiteUrl && rawSiteUrl.trim().length > 0
      ? rawSiteUrl.trim()
      : "http://localhost:3000",
});

if (!parsed.success) {
  throw new Error(
    `Invalid client environment variables: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
  );
}

export const envClient = parsed.data;
