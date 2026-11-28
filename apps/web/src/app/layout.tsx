import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { StudioThemeProvider } from "@/components/layout/StudioThemeContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--s-bg)] text-[var(--s-text)] selection:bg-amber-500/25">
        <StudioThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </StudioThemeProvider>
      </body>
    </html>
  );
}
