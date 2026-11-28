import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Space_Grotesk } from "next/font/google";
import { StartupDialog } from "@/components/shared/startup-dialog";
import { LanguageProvider } from "@/lib/i18n";
import "@/styles/globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--vt-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--vt-ui",
  display: "swap",
});

const code = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--vt-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VeriTally — Verified inspection and settlement",
  description:
    "Assisted vehicle inspection platform with verifiable evidence and settlement on Solana Devnet.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`h-full antialiased ${display.variable} ${sans.variable} ${code.variable}`}
    >
      <body className="min-h-full flex flex-col">
        <LanguageProvider>
          {children}
          <StartupDialog />
        </LanguageProvider>
      </body>
    </html>
  );
}
