import type { Metadata } from "next";
import {
  Plus_Jakarta_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { StudioThemeProvider } from "@/components/layout/StudioThemeContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-editorial",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "GospelTales Studio — AI Film & Animation Production",
  description:
    "Professional screenplay breakdown, character bible, and AI-assisted animation production management platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-studio-theme="gold"
      className={`${plusJakarta.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--s-bg)] text-[var(--s-text)] font-sans selection:bg-amber-500/25">
        <StudioThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </StudioThemeProvider>
      </body>
    </html>
  );
}
