import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./globals.css";

import { Providers } from "@/components/providers";
import { AppShell } from "@/features/shell";

export const metadata: Metadata = {
  title: "Dovetalk",
  description:
    "A messaging app demo built with Next.js, Tailwind CSS and Base UI, filled with dummy data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
