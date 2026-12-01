"use client";

import React, { useEffect, useState } from "react";
import {
  MapPin,
  Plus,
  Sun,
  Clock,
  X,
  Search,
  Palette,
  Pencil,
  Trash2,
  Copy,
  Loader2,
  Sparkles,
  ImagePlus,
} from "lucide-react";
import { useStudio } from "@/components/layout/StudioContext";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { useToast } from "@/components/ui/toast";
import { EnvironmentSetIcon } from "@/components/ui/StudioIcons";
import { environmentApi } from "@/lib/api";
import type { Environment } from "@/types/environment";

export default function EnvironmentsPage() {
  const { loading: studioLoading, canManage } = useStudio();
  const { toast } = useToast();

  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEnv, setEditingEnv] = useState<Environment | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visual, setVisual] = useState("");
  const [lighting, setLighting] = useState("");
  const [timePeriod, setTimePeriod] = useState("");
  const [initialRefFile, setInitialRefFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Modal
  const [deletingEnv, setDeletingEnv] = useState<Environment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingEnvId, setUploadingEnvId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (studioLoading) return;
      try {
        const list = await environmentApi.listEnvironments();
        if (active) setEnvironments(list);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [studioLoading]);

  const openCreateModal = () => {
    setEditingEnv(null);
    setName("");
    setDescription("");
    setVisual("");
    setLighting("");
    setTimePeriod("");
    setIsModalOpen(true);
  };

  const openEditModal = (env: Environment) => {
    setEditingEnv(env);
    setName(env.name);
    setDescription(env.description || "");
    setVisual(env.visual_characteristics || "");
    setLighting(env.lighting_info || "");
    setTimePeriod(env.time_period || "");
    setIsModalOpen(true);
  };

  const handleSaveEnvironment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      if (editingEnv) {
        const updated = await environmentApi.updateEnvironment(editingEnv.id, {
          name: name.trim(),
          description: description.trim() || undefined,
          visual_characteristics: visual.trim() || undefined,
          lighting_info: lighting.trim() || undefined,
          time_period: timePeriod.trim() || undefined,
        });
        setEnvironments((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        toast({
          title: "Location updated",
          description: `Saved updates for "${updated.name}".`,
          variant: "success",
        });
      } else {
        let created = await environmentApi.createEnvironment({
          name: name.trim(),
          description: description.trim() || undefined,
          visual_characteristics: visual.trim() || undefined,
          lighting_info: lighting.trim() || undefined,
          time_period: timePeriod.trim() || undefined,
        });
        if (initialRefFile) {
          created = await environmentApi.uploadReference(
            created.id,
            initialRefFile,
            "establishing"
          );
        }
        setEnvironments((prev) => [created, ...prev]);
        setInitialRefFile(null);
        toast({
          title: "Location created",
          description: `Added "${created.name}" to the Locations Bible.`,
          variant: "success",
        });
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadReference = async (envId: string, file: File) => {
    setUploadingEnvId(envId);
    try {
      const updated = await environmentApi.uploadReference(
        envId,
        file,
        "establishing"
      );
      setEnvironments((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      toast({
        title: "Location reference uploaded",
        description: "Set reference image saved for visual consistency.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setUploadingEnvId(null);
    }
  };

  const handleDeleteReference = async (envId: string, refId: string) => {
    try {
      await environmentApi.deleteReference(refId);
      setEnvironments((prev) =>
        prev.map((item) =>
          item.id === envId
            ? {
                ...item,
                references: (item.references || []).filter(
                  (r) => r.id !== refId
                ),
              }
            : item
        )
      );
      toast({ title: "Reference removed", variant: "info" });
    } catch (err) {
      toast({
        title: "Remove failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    }
  };

  const handleDeleteEnvironment = async () => {
    if (!deletingEnv) return;
    setDeleting(true);
    try {
      await environmentApi.deleteEnvironment(deletingEnv.id);
      setEnvironments((prev) => prev.filter((e) => e.id !== deletingEnv.id));
      toast({
        title: "Location removed",
        description: `"${deletingEnv.name}" was removed from the bible.`,
        variant: "info",
      });
      setDeletingEnv(null);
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

  const handleCopyPrompt = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      toast({
        title: "Prompt copied",
        description: "Environment visual prompt copied to clipboard.",
        variant: "info",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Could not access clipboard.",
        variant: "error",
      });
    }
  };

  const filtered = environments.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.description?.toLowerCase().includes(search.toLowerCase()) ||
      e.visual_characteristics?.toLowerCase().includes(search.toLowerCase()) ||
      e.lighting_info?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      {/* Top App Bar */}
      <header className="relative z-30 h-16 bg-[var(--s-surface)] border-b border-[var(--s-border)] px-6 md:px-8 flex items-center justify-between flex-shrink-0 transition-colors duration-300">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold tracking-tight text-[var(--s-text)]">
            Locations Bible
          </h1>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
            {environments.length}{" "}
            {environments.length === 1 ? "Location" : "Locations"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher />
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
            New Location
          </button>
        </div>
      </header>

      {/* Scrollable Container */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        {/* Environments Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-[var(--s-border)] min-h-[160px] flex items-end group shadow-xl">
          <img
            src="/images/environments-banner.jpg"
            alt="Locations and Environments Concept Art"
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/25" />
          <div className="relative z-10 w-full p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-300 mb-1.5">
                <Sparkles className="w-3 h-3" />
                <span>Worldbuilding &amp; Set Design</span>
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
                Environments &amp;{" "}
                <span className="font-editorial italic font-normal text-amber-400 text-2xl md:text-3xl">
                  Locations Bible
                </span>
              </h2>
              <p className="text-xs text-zinc-300 mt-1 max-w-lg">
                Define reusable landscapes, temple courtyards, lighting presets, and era details linked directly to scenes.
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-xs font-semibold text-white transition-all flex-shrink-0"
            >
              + Add Set / Location
            </button>
          </div>
        </section>

        {/* Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--s-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search locations by name, architecture, lighting..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--s-surface)] border border-[var(--s-border)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] transition-all"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--s-muted)]">
            <EnvironmentSetIcon className="w-4 h-4 text-[var(--s-accent)]" />
            <span>Linkable to any Scene in Breakdown</span>
          </div>
        </div>

        {/* Grid / Skeleton / Empty */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-5 animate-pulse flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-9 w-9 bg-[var(--s-surface-2)] rounded-xl" />
                  <div className="h-5 w-1/2 bg-[var(--s-surface-2)] rounded" />
                  <div className="h-16 w-full bg-[var(--s-surface-2)] rounded-xl" />
                </div>
                <div className="h-4 w-2/3 bg-[var(--s-surface-2)] rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-14 text-center bg-[var(--s-surface)]/50 flex flex-col items-center justify-center">
            <div
              className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-4"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                borderColor: "var(--s-accent-border)",
                color: "var(--s-accent)",
              }}
            >
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              {environments.length === 0
                ? "No locations registered yet"
                : "No matching locations"}
            </h3>
            <p className="text-xs text-[var(--s-muted)] max-w-md mt-1.5 mb-5 leading-relaxed">
              {environments.length === 0
                ? "Create your first environment (e.g. Valley of Elah, Solomon's Temple, Sea of Galilee) to keep sets visually consistent across scenes."
                : "Try adjusting your search query."}
            </p>
            {environments.length === 0 && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs transition-colors"
                style={{
                  background:
                    "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                  color: "var(--s-accent-fg)",
                }}
              >
                <Plus className="w-4 h-4" />
                Add First Location
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((env, idx) => (
              <div
                key={env.id}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl group animate-in fade-in slide-in-from-bottom-2"
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                        style={{
                          backgroundColor: "var(--s-accent-soft)",
                          borderColor: "var(--s-accent-border)",
                          color: "var(--s-accent)",
                        }}
                      >
                        <EnvironmentSetIcon className="w-4 h-4" />
                      </div>
                      {env.time_period && (
                        <span className="text-[10px] font-medium text-[var(--s-muted)] bg-[var(--s-surface-2)] px-2.5 py-0.5 rounded-full border border-[var(--s-border)] max-w-[160px] truncate">
                          {env.time_period}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <button
                        onClick={() => openEditModal(env)}
                        className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface-2)] transition-colors"
                        title="Edit location"
                        aria-label="Edit location"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canManage && (
                        <button
                          onClick={() => setDeletingEnv(env)}
                          className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete location"
                          aria-label="Delete location"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="font-semibold text-base text-[var(--s-text)] tracking-tight">
                    {env.name}
                  </h3>

                  {env.visual_characteristics ? (
                    <div className="mt-3 text-xs text-[var(--s-text)] bg-[var(--s-surface-2)] p-3.5 rounded-xl border border-[var(--s-border)] leading-relaxed">
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className="text-[10px] uppercase font-semibold flex items-center gap-1"
                          style={{ color: "var(--s-accent)" }}
                        >
                          <Palette className="w-3 h-3" />
                          Set &amp; Visual Prompt
                        </span>
                        <button
                          onClick={() =>
                            handleCopyPrompt(env.visual_characteristics || "")
                          }
                          className="text-[var(--s-muted)] hover:text-[var(--s-text)] transition-colors"
                          title="Copy prompt"
                          aria-label="Copy visual prompt"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="line-clamp-4 text-[var(--s-muted)]">
                        {env.visual_characteristics}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--s-muted)] mt-2 italic leading-relaxed">
                      {env.description || "No visual set prompt specified yet."}
                    </p>
                  )}

                  {env.lighting_info && (
                    <div className="mt-3 text-xs text-[var(--s-muted)] flex items-center gap-1.5 bg-[var(--s-surface-2)] px-3 py-1.5 rounded-lg border border-[var(--s-border)]">
                      <Sun
                        className="w-3.5 h-3.5 flex-shrink-0"
                        style={{ color: "var(--s-accent)" }}
                      />
                      <span className="truncate">{env.lighting_info}</span>
                    </div>
                  )}

                  {/* Visual Reference Anchors */}
                  <div className="mt-3.5 pt-3 border-t border-[var(--s-border)]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                        Set References ({env.references?.length || 0})
                      </span>
                      <label className="inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer px-2 py-0.5 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[var(--s-text)] transition-colors">
                        {uploadingEnvId === env.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ImagePlus
                            className="w-3 h-3"
                            style={{ color: "var(--s-accent)" }}
                          />
                        )}
                        <span>
                          {uploadingEnvId === env.id
                            ? "Uploading..."
                            : "+ Reference"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingEnvId === env.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadReference(env.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {env.references && env.references.length > 0 ? (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {env.references.map((ref) => (
                          <div
                            key={ref.id}
                            className="relative group/ref w-20 h-14 rounded-lg overflow-hidden border border-[var(--s-border)] bg-[var(--s-surface-2)] flex-shrink-0"
                          >
                            {ref.image_url && (
                              <img
                                src={ref.image_url}
                                alt={ref.reference_type}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteReference(env.id, ref.id)
                              }
                              className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/75 text-white opacity-0 group-hover/ref:opacity-100 transition-opacity"
                              title="Remove reference"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--s-muted)] italic">
                        No set reference images uploaded yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-[var(--s-border)] flex items-center justify-between text-[11px] text-[var(--s-muted)]">
                  <div className="flex items-center gap-1.5">
                    <MapPin
                      className="w-3.5 h-3.5"
                      style={{ color: "var(--s-accent)" }}
                    />
                    <span className="text-[var(--s-text)] font-medium">
                      Reusable Set
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(env.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--s-border)]">
              <div className="flex items-center gap-2">
                <EnvironmentSetIcon className="w-4 h-4 text-[var(--s-accent)]" />
                <h3 className="text-sm font-semibold text-[var(--s-text)]">
                  {editingEnv ? "Edit Location" : "New Location"}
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

            <form onSubmit={handleSaveEnvironment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Location Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Valley of Elah"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Era / Time Period
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1000 BC, Iron Age Judea"
                    value={timePeriod}
                    onChange={(e) => setTimePeriod(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Visual Characteristics &amp; Architecture (AI Prompt)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Wide rocky ravine flanked by terraced limestone hills, dry creek bed with smooth river stones, olive trees..."
                  value={visual}
                  onChange={(e) => setVisual(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Default Lighting &amp; Atmosphere
                </label>
                <input
                  type="text"
                  placeholder="e.g. Golden sunrise mist, long dramatic shadows"
                  value={lighting}
                  onChange={(e) => setLighting(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              {!editingEnv && (
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Establishing Reference Image (Optional)
                  </label>
                  <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--s-surface-2)] border border-dashed border-[var(--s-border)] hover:border-[var(--s-accent-border)] cursor-pointer text-xs text-[var(--s-text)] transition-colors">
                    <span className="flex items-center gap-2 truncate">
                      <ImagePlus
                        className="w-4 h-4 flex-shrink-0"
                        style={{ color: "var(--s-accent)" }}
                      />
                      <span className="truncate">
                        {initialRefFile
                          ? initialRefFile.name
                          : "Choose set reference image (PNG, JPG, WebP)..."}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        setInitialRefFile(e.target.files?.[0] || null)
                      }
                    />
                  </label>
                </div>
              )}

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
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs shadow-lg disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {submitting && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  {editingEnv ? "Save Changes" : "Save Location"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingEnv && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              Remove location?
            </h3>
            <p className="text-xs text-[var(--s-muted)] mt-2 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="text-[var(--s-text)] font-medium">
                &ldquo;{deletingEnv.name}&rdquo;
              </span>{" "}
              from the Locations Bible?
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingEnv(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteEnvironment}
                disabled={deleting}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs disabled:opacity-50"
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
