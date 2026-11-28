"use client";

import React, { createContext, useContext } from "react";
import type { User } from "@/types/auth";

interface StudioContextValue {
  user: User | null;
  team: User[];
  loading: boolean;
  error: string | null;
  canManage: boolean;
}

const StudioContext = createContext<StudioContextValue>({
  user: null,
  team: [],
  loading: true,
  error: null,
  canManage: false,
});

export function StudioProvider({
  value,
  children,
}: {
  value: StudioContextValue;
  children: React.ReactNode;
}) {
  return (
    <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
  );
}

export function useStudio() {
  return useContext(StudioContext);
}
