"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Clock,
  X,
  Search,
  ShieldCheck,
  ArrowUpRight,
  Pencil,
  Trash2,
  Loader2,
  Sparkles,
  Play,
} from "lucide-react";
import { useStudio } from "@/components/layout/StudioContext";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { useToast } from "@/components/ui/toast";
import {
  SlateReelIcon,
  ScriptQuillIcon,
  GospelTalesLogoMark,
} from "@/components/ui/StudioIcons";
import { productionApi } from "@/lib/api";
import type {
  Production,
  ProductionStatus,
  ProductionType,
} from "@/types/production";

const STATUS_BADGES: Record<ProductionStatus, string> = {
  planning: "bg-zinc-500/20 text-zinc-200 border-zinc-400/30",
  pre_production: "bg-sky-500/20 text-sky-200 border-sky-400/30",
  production: "bg-amber-500/20 text-amber-200 border-amber-400/35",
  post_production: "bg-orange-500/20 text-orange-200 border-orange-400/30",
  review: "bg-cyan-500/20 text-cyan-200 border-cyan-400/30",
  completed: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
  archived: "bg-zinc-800/70 text-zinc-400 border-zinc-700/50",
};

function getCoverImage(type: ProductionType, index: number): string {
  if (type === "series") return "/images/cover-series.jpg";
  if (type === "film") return "/images/cover-film.jpg";
  if (type === "short") return "/images/studio-hero-banner.jpg";
  return index % 2 === 0 ? "/images/cover-film.jpg" : "/images/cover-series.jpg";
}

export default function DashboardOverviewPage() {
  const { user, team, loading: studioLoading, error: studioError, canManage } =
    useStudio();
  const { toast } = useToast();

  const [productions, setProductions] = useState<Production[]>([]);
  const [loadingProds, setLoadingProds] = useState(true);

  // Filter & Search
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Production | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prodType, setProdType] = useState<ProductionType>("film");
  const [status, setStatus] = useState<ProductionStatus>("planning");
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Modal
  const [deletingProd, setDeletingProd] = useState<Production | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProductions() {
      if (studioLoading) return;
      try {
        const prods = await productionApi.listProductions();
        if (active) setProductions(prods);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoadingProds(false);
      }
    }
    loadProductions();
    return () => {
      active = false;
    };
  }, [studioLoading]);

  const openCreateModal = () => {
    setEditingProd(null);
    setTitle("");
    setDescription("");
    setProdType("film");
    setStatus("planning");
    setIsModalOpen(true);
  };

  const openEditModal = (e: React.MouseEvent, prod: Production) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingProd(prod);
    setTitle(prod.title);
    setDescription(prod.description || "");
    setProdType(prod.production_type);
    setStatus(prod.status);
    setIsModalOpen(true);
  };

  const handleSaveProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      if (editingProd) {
        const updated = await productionApi.updateProduction(editingProd.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          production_type: prodType,
          status,
        });
        setProductions((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        toast({
          title: "Production updated",
          description: `"${updated.title}" changes saved.`,
          variant: "success",
        });
      } else {
        const created = await productionApi.createProduction({
          title: title.trim(),
          description: description.trim() || undefined,
          production_type: prodType,
          status,
        });
        setProductions((prev) => [created, ...prev]);
        toast({
          title: "Production created",
          description: `"${created.title}" is ready in your slate.`,
          variant: "success",
        });
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      toast({
        title: editingProd ? "Update failed" : "Creation failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduction = async () => {
    if (!deletingProd) return;
    setDeleting(true);
    try {
      await productionApi.deleteProduction(deletingProd.id);
      setProductions((prev) => prev.filter((p) => p.id !== deletingProd.id));
      toast({
        title: "Production deleted",
        description: `"${deletingProd.title}" was removed from the studio.`,
        variant: "info",
      });
      setDeletingProd(null);
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const filteredProductions = productions.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    const matchesType =
      typeFilter === "all" || p.production_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const totalEpisodes = productions.reduce(
    (acc, p) => acc + (p.episodes?.length || 0),
    0
  );

  return (
    <>
      {/* Top App Bar */}
      <header className="relative z-30 h-16 bg-[var(--s-surface)] border-b border-[var(--s-border)] px-6 md:px-8 flex items-center justify-between flex-shrink-0 transition-colors duration-300">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold tracking-tight text-[var(--s-text)]">
            Studio Slate
          </h1>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
            {productions.length}{" "}
            {productions.length === 1 ? "Project" : "Projects"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher />
          {canManage && (
            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs tracking-wide shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              style={{
                background:
                  "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                color: "var(--s-accent-fg)",
              }}
            >
              <Plus className="w-4 h-4" />
              New Production
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Content */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8">
        {studioError && (
          <div className="p-4 text-xs font-medium text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl">
            {studioError} (Make sure your backend is running on http://localhost:8000)
          </div>
        )}

        {/* Cinematic Hero Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-[var(--s-border)] min-h-[210px] flex items-end group shadow-2xl">
          <img
            src="/images/studio-hero-banner.jpg"
            alt="GospelTales Animation Studio"
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />

          <div className="relative z-10 w-full p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-medium text-amber-200">
                <Sparkles className="w-3 h-3 text-amber-400" />
                <span>GospelTales Production Workspace</span>
              </div>
              <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-white">
                Welcome back,{" "}
                <span className="font-editorial italic font-normal text-amber-400">
                  {user?.full_name?.split(" ")[0] || "Director"}
                </span>
              </h2>
              <p className="text-xs md:text-sm text-zinc-300 leading-relaxed">
                Orchestrate your biblical films and animated series — from Fountain screenplay breakdowns to cast visual bibles.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-shrink-0">
              <Link
                href="/characters"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-xs font-semibold text-white transition-all duration-200"
              >
                Open Character Bible
              </Link>
              {canManage && (
                <button
                  onClick={openCreateModal}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Start New Film
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="group rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-5 transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                Active Slate
              </span>
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3"
                style={{
                  backgroundColor: "var(--s-accent-soft)",
                  borderColor: "var(--s-accent-border)",
                  color: "var(--s-accent)",
                }}
              >
                <SlateReelIcon className="w-[18px] h-[18px]" />
              </div>
            </div>
            <div className="text-2xl font-bold mt-3 tracking-tight text-[var(--s-text)]">
              {loadingProds ? "—" : productions.length}
            </div>
            <p className="text-xs text-[var(--s-muted)] mt-1">
              {totalEpisodes} total {totalEpisodes === 1 ? "episode" : "episodes"} across slate
            </p>
          </div>

          <div className="group rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-5 transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                Studio Team
              </span>
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                <Users className="w-[18px] h-[18px]" />
              </div>
            </div>
            <div className="text-2xl font-bold mt-3 tracking-tight text-[var(--s-text)]">
              {studioLoading ? "—" : team.length || 1}
            </div>
            <p className="text-xs text-[var(--s-muted)] mt-1">
              Collaborators with workspace access
            </p>
          </div>

          <div className="group rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-5 transition-all duration-300">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                Your Role
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 transition-transform duration-300 group-hover:scale-110">
                <ShieldCheck className="w-[18px] h-[18px]" />
              </div>
            </div>
            <div className="text-xl font-bold mt-3 text-[var(--s-text)] tracking-tight">
              {user?.role.name || "Member"}
            </div>
            <p className="text-xs text-[var(--s-muted)] mt-1 line-clamp-1">
              {user?.role.description || "Production privileges enabled"}
            </p>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--s-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter productions by title or synopsis..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--s-surface)] border border-[var(--s-border)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--s-muted)]">Format:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
            >
              <option value="all">All Formats</option>
              <option value="film">Feature Films</option>
              <option value="series">Episodic Series</option>
              <option value="short">Short Films</option>
              <option value="trailer">Teasers &amp; Trailers</option>
            </select>
          </div>
        </div>

        {/* Productions Grid / Skeleton / Empty */}
        {loadingProds ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] overflow-hidden animate-pulse flex flex-col justify-between"
              >
                <div className="h-36 bg-[var(--s-surface-2)]" />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-3/4 bg-[var(--s-surface-2)] rounded" />
                  <div className="h-3 w-full bg-[var(--s-surface-2)] rounded" />
                  <div className="h-4 w-1/2 bg-[var(--s-surface-2)] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProductions.length === 0 ? (
          <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-14 text-center bg-[var(--s-surface)]/50 flex flex-col items-center justify-center">
            <div
              className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-4"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                borderColor: "var(--s-accent-border)",
                color: "var(--s-accent)",
              }}
            >
              <GospelTalesLogoMark className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              {productions.length === 0
                ? "No productions on the slate yet"
                : "No matching productions"}
            </h3>
            <p className="text-xs text-[var(--s-muted)] max-w-md mt-1.5 mb-5 leading-relaxed">
              {productions.length === 0
                ? "Create your first film or series project to begin breaking down scripts, casting characters, and organizing episodes."
                : "Try clearing your search query or switching the format filter."}
            </p>
            {canManage && productions.length === 0 && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs transition-all"
                style={{
                  background:
                    "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                  color: "var(--s-accent-fg)",
                }}
              >
                <Plus className="w-4 h-4" />
                Create First Production
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProductions.map((prod, idx) => (
              <Link
                key={prod.id}
                href={`/productions/${prod.id}`}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="group relative rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl animate-in fade-in slide-in-from-bottom-2"
              >
                {/* Cinematic Cover Art */}
                <div className="relative h-36 w-full overflow-hidden bg-black">
                  <img
                    src={getCoverImage(prod.production_type, idx)}
                    alt={prod.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-semibold tracking-wider px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md border border-white/15 text-zinc-100">
                        {prod.production_type}
                      </span>
                      <span
                        className={`text-[10px] font-medium capitalize px-2 py-0.5 rounded-full border backdrop-blur-md ${
                          STATUS_BADGES[prod.status] || STATUS_BADGES.planning
                        }`}
                      >
                        {prod.status.replace("_", " ")}
                      </span>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          type="button"
                          onClick={(e) => openEditModal(e, prod)}
                          className="p-1.5 rounded-lg bg-black/65 backdrop-blur-md text-zinc-200 hover:text-white border border-white/10 transition-colors"
                          title="Edit production"
                          aria-label="Edit production"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDeletingProd(prod);
                          }}
                          className="p-1.5 rounded-lg bg-black/65 backdrop-blur-md text-zinc-200 hover:text-rose-400 border border-white/10 transition-colors"
                          title="Delete production"
                          aria-label="Delete production"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Details */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-base text-[var(--s-text)] transition-colors tracking-tight line-clamp-1 group-hover:text-[var(--s-accent)]">
                        {prod.title}
                      </h3>
                      <ArrowUpRight className="w-4 h-4 text-[var(--s-muted)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform flex-shrink-0 mt-0.5" />
                    </div>
                    <p className="text-xs text-[var(--s-muted)] mt-1.5 line-clamp-2 leading-relaxed">
                      {prod.description || "No project synopsis provided yet."}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[var(--s-border)] flex items-center justify-between text-[11px] text-[var(--s-muted)]">
                    <div className="flex items-center gap-1.5">
                      <ScriptQuillIcon className="w-3.5 h-3.5 text-[var(--s-accent)]" />
                      <span>
                        {prod.episodes?.length || 0}{" "}
                        {(prod.episodes?.length || 0) === 1
                          ? "episode"
                          : "episodes"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(prod.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Team Roster */}
        {team.length > 0 && (
          <section className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-6 transition-colors duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users
                  className="w-4 h-4"
                  style={{ color: "var(--s-accent)" }}
                />
                <h2 className="text-sm font-semibold text-[var(--s-text)]">
                  Studio Team Roster
                </h2>
              </div>
              <span className="text-[11px] text-[var(--s-muted)]">
                {team.length} active members
              </span>
            </div>
            <div className="divide-y divide-[var(--s-border)]">
              {team.map((member) => (
                <div
                  key={member.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg border flex items-center justify-center text-xs font-semibold flex-shrink-0"
                      style={{
                        backgroundColor: "var(--s-accent-soft)",
                        borderColor: "var(--s-accent-border)",
                        color: "var(--s-accent)",
                      }}
                    >
                      {member.full_name?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--s-text)] truncate">
                        {member.full_name}
                      </div>
                      <div className="text-[11px] text-[var(--s-muted)] truncate">
                        {member.email}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium px-2.5 py-1 rounded-full bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)] flex-shrink-0">
                    {member.role.name}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Create / Edit Production Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--s-border)]">
              <div className="flex items-center gap-2">
                <SlateReelIcon className="w-4 h-4 text-[var(--s-accent)]" />
                <h3 className="text-sm font-semibold text-[var(--s-text)]">
                  {editingProd ? "Edit Production" : "New Production"}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--s-muted)] hover:text-[var(--s-text)] p-1 rounded-lg transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduction} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Production Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. David & Goliath: The Animated Tale"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Format
                  </label>
                  <select
                    value={prodType}
                    onChange={(e) =>
                      setProdType(e.target.value as ProductionType)
                    }
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="film">Feature Film</option>
                    <option value="series">Episodic Series</option>
                    <option value="short">Short Film</option>
                    <option value="trailer">Teaser / Trailer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Stage
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as ProductionStatus)
                    }
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="planning">Planning</option>
                    <option value="pre_production">Pre-Production</option>
                    <option value="production">Production</option>
                    <option value="post_production">Post-Production</option>
                    <option value="review">Review</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Synopsis / Logline
                </label>
                <textarea
                  rows={3}
                  placeholder="Brief synopsis of this production..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] resize-none transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs shadow-lg disabled:opacity-50 transition-all"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingProd ? "Save Changes" : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProd && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              Delete production?
            </h3>
            <p className="text-xs text-[var(--s-muted)] mt-2 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="text-[var(--s-text)] font-medium">
                &ldquo;{deletingProd.title}&rdquo;
              </span>
              ? This will permanently remove its episodes and scene breakdowns.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingProd(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduction}
                disabled={deleting}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs disabled:opacity-50 transition-colors"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
