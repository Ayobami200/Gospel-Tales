import React from "react";
import { GospelTalesLogoMark, SlateReelIcon } from "@/components/ui/StudioIcons";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-zinc-100 p-4 relative overflow-hidden">
      {/* Cinematic Backdrop */}
      <img
        src="/images/studio-hero-banner.jpg"
        alt="GospelTales Studio Backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-20 scale-105 blur-[2px] pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-[#09090b]/70 pointer-events-none" />

      <div className="relative w-full max-w-[420px] animate-in fade-in zoom-in-95 duration-300">
        <div className="bg-[#121215]/90 border border-white/[0.09] rounded-2xl p-8 shadow-2xl shadow-black/70 backdrop-blur-xl">
          {/* Brand Header */}
          <div className="flex flex-col items-center mb-7 text-center">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center mb-3.5 text-zinc-950 shadow-lg shadow-amber-950/50 ring-1 ring-white/20">
              <GospelTalesLogoMark className="w-6 h-6" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-white">
                GospelTales
              </span>
              <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
                Studio
              </span>
            </div>

            <h1 className="text-xl font-semibold mt-5 tracking-tight text-white">
              {title}
            </h1>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
              {subtitle}
            </p>
          </div>

          {children}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
          <SlateReelIcon className="w-3.5 h-3.5 text-amber-500/80" />
          <span>AI-Assisted Film &amp; Animation Production</span>
        </div>
      </div>
    </div>
  );
}
