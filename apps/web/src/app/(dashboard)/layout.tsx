"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StudioSidebar } from "@/components/layout/StudioSidebar";
import { StudioProvider } from "@/components/layout/StudioContext";
import { createClient } from "@/lib/supabase/client";
import { authApi } from "@/lib/api";
import type { User } from "@/types/auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSessionAndUser() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.push("/login");
          return;
        }

        const currentUser = await authApi.syncUser(
          {
            email: session.user.email || "",
            full_name:
              session.user.user_metadata?.full_name ||
              session.user.email?.split("@")[0] ||
              "Studio Member",
          },
          session.access_token
        );

        if (!active) return;
        setUser(currentUser);

        if (
          currentUser.role.key === "super_admin" ||
          currentUser.role.key === "production_manager"
        ) {
          const teamList = await authApi.listTeamMembers(session.access_token);
          if (active) setTeam(teamList);
        }
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to connect to studio backend");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSessionAndUser();
    return () => {
      active = false;
    };
  }, [router]);

  const canManage =
    user?.role.key === "super_admin" ||
    user?.role.key === "production_manager";

  return (
    <StudioProvider value={{ user, team, loading, error, canManage }}>
      <div className="min-h-screen h-screen bg-[var(--s-bg)] text-[var(--s-text)] flex overflow-hidden transition-colors duration-300">
        <StudioSidebar user={user} />
        <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
          {children}
        </div>
      </div>
    </StudioProvider>
  );
}
