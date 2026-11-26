import React from "react";
import { Sparkles } from "lucide-react";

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
    <div className="min-h-screen flex items-center justify-center bg-[#0d0914] text-white p-4">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-purple-900/20 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative w-full max-w-md bg-[#181126] border border-purple-950/60 rounded-2xl p-8 shadow-2xl backdrop-blur-sm">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center mb-3 text-purple-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">
            GospelTales
          </span>
          <p className="text-xs uppercase tracking-widest text-purple-400/80 font-medium mt-0.5">
            Production Workspace
          </p>

          <h1 className="text-2xl font-semibold mt-6 tracking-tight text-white">
            {title}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">{subtitle}</p>
        </div>

        {children}
      </div>
    </div>
  );
}
