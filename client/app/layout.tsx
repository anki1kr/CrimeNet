import type { Metadata } from "next";
import "./globals.css";
import "@/styles/print.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from '@/features/providers/theme-provider';
import { QueryProvider } from "@/features/providers/query-provider";
import { Toaster } from "sonner";
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { OfflineBanner } from "@/components/ui/offline-banner";
import { SandboxRibbon } from "@/features/core/components/sandbox-ribbon";
import { SentinelShell } from "@/components/sentinel/shell/shell";
import { WebVitalsReporter } from "@/features/core/components/web-vitals-reporter";

export const metadata: Metadata = {
  title: "CrimeNet",
  description: "Investigative Intelligence Platform",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={cn(
        "h-full antialiased",
        
        "font-sans"
      )}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <NextIntlClientProvider messages={messages} locale={locale}>
          <QueryProvider>
            <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange themes={["light", "dark", "theme-high-contrast"]}>
              <WebVitalsReporter />
              <SandboxRibbon />
              <OfflineBanner />
              <SentinelShell>
                {children}
              </SentinelShell>
            </ThemeProvider>
          </QueryProvider>
        </NextIntlClientProvider>
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
