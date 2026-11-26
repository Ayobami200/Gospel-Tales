"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Users, Film, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { authApi } from "@/lib/api";
import type { User } from "@/types/auth";

export default function DashboardOverviewPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await authApi.getCurrentUser();
        setUser(currentUser);

        // If admin or manager, load team roster
        if (
          currentUser.role.key === "super_admin" ||
          currentUser.role.key === "production_manager"
        ) {
          const teamList = await authApi.listTeamMembers();
          setTeam(teamList);
        }
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to load studio profile");
        }
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0914] flex items-center justify-center text-zinc-400">
        <Sparkles className="w-6 h-6 animate-spin text-purple-500 mr-2" />
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0d0914] text-white flex">
      {/* Dark Purple Sidebar */}
      <aside className="w-64 bg-[#140d21] border-r border-purple-950/60 p-6 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-600/30 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold tracking-tight text-sm">GospelTales</div>
              <div className="text-[10px] uppercase tracking-wider text-purple-400 font-medium">
                Studio Workspace
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Navigation
            </div>
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg bg-purple-900/40 text-purple-200 border border-purple-800/40"
            >
              <Film className="w-4 h-4 text-purple-400" />
              Overview
            </Link>
          </nav>
        </div>

        {/* Profile Card & Logout */}
        <div className="pt-4 border-t border-purple-950/60">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-sm font-medium text-white truncate max-w-[140px]">
                {user?.full_name || "Studio Member"}
              </div>
              <span className="inline-block text-[10px] px-2 py-0.5 mt-0.5 rounded-full bg-purple-950 border border-purple-800/60 text-purple-300 font-medium">
                {user?.role.name || "Member"}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              title="Sign Out"
              className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-purple-950/60 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Studio Overview</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Welcome to the creative production workspace.
          </p>
        </header>

        {error && (
          <div className="mb-6 p-4 text-sm text-yellow-300 bg-yellow-950/30 border border-yellow-800/60 rounded-xl">
            {error} (Make sure your backend is running on http://localhost:8000)
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-[#181126] border border-purple-950/60 p-6 rounded-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-400">
              Active Productions
            </div>
            <div className="text-3xl font-bold mt-2">0</div>
            <p className="text-xs text-zinc-500 mt-1">Ready to create your first production</p>
          </div>

          <div className="bg-[#181126] border border-purple-950/60 p-6 rounded-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-400">
              Team Members
            </div>
            <div className="text-3xl font-bold mt-2">{team.length || 1}</div>
            <p className="text-xs text-zinc-500 mt-1">Collaborators in studio</p>
          </div>

          <div className="bg-[#181126] border border-purple-950/60 p-6 rounded-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-400">
              Your Role
            </div>
            <div className="text-xl font-bold mt-2 text-purple-300">{user?.role.name || "Reviewer"}</div>
            <p className="text-xs text-zinc-500 mt-1">{user?.role.description || "Studio permissions"}</p>
          </div>
        </div>

        {/* Team List (if Admin/Manager) */}
        {team.length > 0 && (
          <div className="bg-[#181126] border border-purple-950/60 p-6 rounded-2xl">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-semibold">Studio Team Roster</h2>
            </div>
            <div className="divide-y divide-purple-950/60">
              {team.map((member) => (
                <div key={member.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-white">{member.full_name}</div>
                    <div className="text-xs text-zinc-500">{member.email}</div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-purple-950/80 border border-purple-800/60 text-purple-300">
                    {member.role.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
