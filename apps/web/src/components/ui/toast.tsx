"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; variant?: ToastVariant }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "info",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => {
        if (prev.some((t) => t.title === title && t.description === description)) {
          return prev;
        }
        return [...prev, { id, title, description, variant }];
      });
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const contextValue = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-xl transition-all animate-in fade-in slide-in-from-bottom-3 duration-200 ${
              item.variant === "success"
                ? "bg-[#111815]/95 border-emerald-500/30 text-emerald-100"
                : item.variant === "error"
                  ? "bg-[#1a1014]/95 border-rose-500/30 text-rose-100"
                  : "bg-[#14121d]/95 border-white/10 text-zinc-100"
            }`}
          >
            {item.variant === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            ) : item.variant === "error" ? (
              <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 flex-shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-violet-400 mt-0.5 flex-shrink-0" />
            )}

            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-snug">{item.title}</p>
              {item.description && (
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>

            <button
              onClick={() => dismiss(item.id)}
              className="text-zinc-500 hover:text-zinc-200 p-0.5 rounded transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
