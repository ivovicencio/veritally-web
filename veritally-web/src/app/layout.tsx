import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Space_Grotesk } from "next/font/google";
import { StartupDialog } from "@/components/shared/startup-dialog";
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
  title: "VeriTally — Inspección y liquidación verificada",
  description:
    "Plataforma de inspección vehicular asistida, evidencia verificable y liquidación en Solana Devnet.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`h-full antialiased ${display.variable} ${sans.variable} ${code.variable}`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <StartupDialog />
      </body>
    </html>
  );
}
