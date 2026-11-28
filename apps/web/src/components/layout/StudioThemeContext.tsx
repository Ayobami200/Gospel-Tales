"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type StudioThemeId = "gold" | "crimson" | "emerald" | "daylight";

export interface StudioThemeOption {
  id: StudioThemeId;
  name: string;
  description: string;
  swatch: string;
  isLight?: boolean;
}

export const STUDIO_THEMES: StudioThemeOption[] = [
  {
    id: "gold",
    name: "Cinematic Gold",
    description: "Obsidian charcoal & burnished amber",
    swatch: "#f59e0b",
  },
  {
    id: "crimson",
    name: "Crimson Cinema",
    description: "Carbon black & theater scarlet",
    swatch: "#ef4444",
  },
  {
    id: "emerald",
    name: "Emerald Slate",
    description: "Deep slate & director emerald",
    swatch: "#10b981",
  },
  {
    id: "daylight",
    name: "Daylight Studio",
    description: "Warm alabaster & bronze ink",
    swatch: "#b45309",
    isLight: true,
  },
];

interface StudioThemeContextValue {
  theme: StudioThemeId;
  setTheme: (theme: StudioThemeId) => void;
  themes: StudioThemeOption[];
}

const StudioThemeContext = createContext<StudioThemeContextValue>({
  theme: "gold",
  setTheme: () => {},
  themes: STUDIO_THEMES,
});

const STORAGE_KEY = "gospeltales_studio_theme";

export function StudioThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<StudioThemeId>(() => {
    if (typeof window === "undefined") return "gold";
    const saved = window.localStorage.getItem(STORAGE_KEY) as StudioThemeId | null;
    if (saved && STUDIO_THEMES.some((t) => t.id === saved)) {
      return saved;
    }
    return "gold";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-studio-theme", theme);
  }, [theme]);

  const setTheme = (next: StudioThemeId) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
    document.documentElement.setAttribute("data-studio-theme", next);
  };

  return (
    <StudioThemeContext.Provider
      value={{ theme, setTheme, themes: STUDIO_THEMES }}
    >
      {children}
    </StudioThemeContext.Provider>
  );
}

export function useStudioTheme() {
  return useContext(StudioThemeContext);
}
