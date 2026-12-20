import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { envClient } from "@/lib/env.client";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(envClient.NEXT_PUBLIC_SITE_URL),
  title: {
    default: "TokenTrim by Meterline — Free LLM Cost Optimizer",
    template: "%s | TokenTrim by Meterline",
  },
  description:
    "Analyze your LLM API workloads with deterministic FinOps math. Model right-sizing, prompt caching, batch deferral, and Meterline committed-use savings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground flex flex-col">
        {children}
      </body>
    </html>
  );
}
