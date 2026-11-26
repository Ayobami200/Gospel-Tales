"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Users,
  Film,
  LogOut,
  Plus,
  Clapperboard,
  Layers,
  ChevronRight,
  Clock,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { authApi, productionApi } from "@/lib/api";
import type { User } from "@/types/auth";
import type { Production, ProductionType } from "@/types/production";

export default function DashboardOverviewPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [productions, setProductions] = useState<Production[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prodType, setProdType] = useState<ProductionType>("film");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.push("/login");
          return;
        }

        // Ensure user is synced to backend database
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
        setUser(currentUser);

        // Fetch productions
        const prods = await productionApi.listProductions(session.access_token);
        setProductions(prods);

        // If admin or manager, load team roster
        if (
          currentUser.role.key === "super_admin" ||
          currentUser.role.key === "production_manager"
        ) {
          const teamList = await authApi.listTeamMembers(session.access_token);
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
  }, [router]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handleCreateProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setCreating(true);
    try {
      const newProd = await productionApi.createProduction({
        title,
        description: description || undefined,
        production_type: prodType,
      });
      setProductions([newProd, ...productions]);
      setTitle("");
      setDescription("");
      setIsModalOpen(false);
    } catch (err: unknown) {
      if (err instanceof Error) {
        alert(`Failed to create production: ${err.message}`);
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0914] flex items-center justify-center text-zinc-400">
        <Sparkles className="w-6 h-6 animate-spin text-purple-500 mr-2" />
        Loading workspace...
      </div>
    );
  }

  const canManage =
    user?.role.key === "super_admin" ||
    user?.role.key === "production_manager";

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
        <header className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Studio Overview</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Welcome to your creative production workspace.
            </p>
          </div>

          {canManage && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-sm transition-all shadow-lg shadow-purple-900/30"
            >
              <Plus className="w-4 h-4" />
              New Production
            </button>
          )}
        </header>

        {error && (
          <div className="mb-6 p-4 text-sm text-yellow-300 bg-yellow-950/30 border border-yellow-800/60 rounded-xl">
            {error} (Make sure your backend is running on http://localhost:8000)
          </div>
        )}

        {/* Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-[#181126] border border-purple-950/60 p-6 rounded-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-400">
              Active Productions
            </div>
            <div className="text-3xl font-bold mt-2">{productions.length}</div>
            <p className="text-xs text-zinc-500 mt-1">
              {productions.length === 0
                ? "Ready to create your first production"
                : "Projects in planning or pipeline"}
            </p>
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
            <div className="text-xl font-bold mt-2 text-purple-300">
              {user?.role.name || "Reviewer"}
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              {user?.role.description || "Studio permissions"}
            </p>
          </div>
        </div>

        {/* Productions Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clapperboard className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-semibold">Productions</h2>
            </div>
          </div>

          {productions.length === 0 ? (
            <div className="border border-dashed border-purple-950/80 rounded-2xl p-12 text-center bg-[#140d21]/40">
              <Film className="w-10 h-10 text-purple-400/60 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">No productions yet</h3>
              <p className="text-sm text-zinc-400 max-w-sm mx-auto mt-1 mb-4">
                Get started by creating your first animated film, video series, or episodic story.
              </p>
              {canManage && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-sm transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Create Production
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {productions.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-[#181126] border border-purple-950/60 hover:border-purple-800/80 transition-all rounded-2xl p-5 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-purple-950 border border-purple-800/60 text-purple-300">
                        {prod.production_type}
                      </span>
                      <span className="text-xs text-zinc-500 capitalize">
                        {prod.status.replace("_", " ")}
                      </span>
                    </div>

                    <h3 className="font-bold text-lg text-white group-hover:text-purple-300 transition-colors">
                      {prod.title}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {prod.description || "No synopsis provided."}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-purple-950/40 flex items-center justify-between text-xs text-zinc-500">
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-purple-400" />
                      <span>{prod.episodes?.length || 0} episodes</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(prod.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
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

      {/* Create Production Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#181126] border border-purple-900/60 rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">New Production</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1.5">
                  Production Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. David & Goliath: The Animated Tale"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#120a1f] border border-purple-900/60 rounded-xl px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1.5">
                  Format / Type
                </label>
                <select
                  value={prodType}
                  onChange={(e) => setProdType(e.target.value as ProductionType)}
                  className="w-full bg-[#120a1f] border border-purple-900/60 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="film">Feature Film</option>
                  <option value="series">Episodic Series</option>
                  <option value="short">Short Film</option>
                  <option value="trailer">Trailer / Teaser</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1.5">
                  Description / Synopsis
                </label>
                <textarea
                  rows={3}
                  placeholder="Brief synopsis of this production..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#120a1f] border border-purple-900/60 rounded-xl px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-sm transition-all shadow-lg shadow-purple-900/30 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
