"use client";

import React, { useState } from "react";
import { Palette, Check, ChevronDown } from "lucide-react";
import { useStudioTheme } from "@/components/layout/StudioThemeContext";

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, themes } = useStudioTheme();
  const [open, setOpen] = useState(false);

  const active = themes.find((t) => t.id === theme) || themes[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--s-border)] bg-[var(--s-surface-2)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-text)] transition-all duration-200"
        title="Switch Studio Theme"
      >
        <span
          className="w-2.5 h-2.5 rounded-full ring-2 ring-white/20 flex-shrink-0"
          style={{ backgroundColor: active.swatch }}
        />
        {!compact && (
          <>
            <span className="hidden sm:inline">{active.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--s-muted)]" />
          </>
        )}
        {compact && <Palette className="w-3.5 h-3.5 text-[var(--s-muted)]" />}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--s-border)] bg-[var(--s-surface)] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--s-muted)]">
              Studio Theme
            </div>
            <div className="space-y-1 mt-1">
              {themes.map((t) => {
                const isSelected = t.id === theme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTheme(t.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all ${
                      isSelected
                        ? "bg-[var(--s-accent-soft)] text-[var(--s-text)] ring-1 ring-[var(--s-accent-border)]"
                        : "hover:bg-[var(--s-surface-2)] text-[var(--s-text)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full flex-shrink-0 ring-1 ring-black/20"
                        style={{ backgroundColor: t.swatch }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {t.name}
                        </div>
                        <div className="text-[10px] text-[var(--s-muted)] truncate">
                          {t.description}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5 flex-shrink-0"
                        style={{ color: "var(--s-accent)" }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
