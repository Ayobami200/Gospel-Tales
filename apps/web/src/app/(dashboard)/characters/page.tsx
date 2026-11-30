"use client";

import React, { useEffect, useState } from "react";
import {
  Users,
  Plus,
  Mic,
  Smile,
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
import { CharacterCastIcon } from "@/components/ui/StudioIcons";
import { characterApi } from "@/lib/api";
import type { Character, VoiceProfile } from "@/types/character";

export default function CharactersPage() {
  const { loading: studioLoading, canManage } = useStudio();
  const { toast } = useToast();

  const [characters, setCharacters] = useState<Character[]>([]);
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingChar, setEditingChar] = useState<Character | null>(null);
  const [name, setName] = useState("");
  const [appearance, setAppearance] = useState("");
  const [personality, setPersonality] = useState("");
  const [age, setAge] = useState("");
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [initialRefFile, setInitialRefFile] = useState<File | null>(null);
  const [showNewVoiceForm, setShowNewVoiceForm] = useState(false);
  const [newVoiceName, setNewVoiceName] = useState("");
  const [newVoiceProviderId, setNewVoiceProviderId] = useState("en-US-AndrewNeural");
  const [creatingVoice, setCreatingVoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Modal
  const [deletingChar, setDeletingChar] = useState<Character | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingCharId, setUploadingCharId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (studioLoading) return;
      try {
        const [chars, voiceList] = await Promise.all([
          characterApi.listCharacters(),
          characterApi.listVoices(),
        ]);
        if (!active) return;
        setCharacters(chars);
        setVoices(voiceList);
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
    setEditingChar(null);
    setName("");
    setAppearance("");
    setPersonality("");
    setAge("");
    setSelectedVoiceId("");
    setInitialRefFile(null);
    setShowNewVoiceForm(false);
    setIsModalOpen(true);
  };

  const openEditModal = (char: Character) => {
    setEditingChar(char);
    setName(char.name);
    setAppearance(char.physical_appearance || "");
    setPersonality(char.personality || "");
    setAge(char.age_description || "");
    setSelectedVoiceId(char.default_voice_profile_id || "");
    setInitialRefFile(null);
    setShowNewVoiceForm(false);
    setIsModalOpen(true);
  };

  const handleCreateVoiceProfile = async () => {
    if (!newVoiceName.trim()) return;
    setCreatingVoice(true);
    try {
      const vp = await characterApi.createVoiceProfile({
        name: newVoiceName.trim(),
        provider: "edge-tts",
        provider_voice_id: newVoiceProviderId,
        language: "en",
      });
      setVoices((prev) => [...prev, vp]);
      setSelectedVoiceId(vp.id);
      setNewVoiceName("");
      setShowNewVoiceForm(false);
      toast({
        title: "Voice profile created",
        description: `Assigned "${vp.name}" (${vp.provider_voice_id}) to this actor.`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Voice creation failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setCreatingVoice(false);
    }
  };

  const handleSaveCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      if (editingChar) {
        const updated = await characterApi.updateCharacter(editingChar.id, {
          name: name.trim(),
          physical_appearance: appearance.trim() || undefined,
          personality: personality.trim() || undefined,
          age_description: age.trim() || undefined,
          default_voice_profile_id: selectedVoiceId || undefined,
        });
        setCharacters((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        toast({
          title: "Digital Actor updated",
          description: `Saved updates for "${updated.name}".`,
          variant: "success",
        });
      } else {
        let newChar = await characterApi.createCharacter({
          name: name.trim(),
          physical_appearance: appearance.trim() || undefined,
          personality: personality.trim() || undefined,
          age_description: age.trim() || undefined,
          default_voice_profile_id: selectedVoiceId || undefined,
        });
        if (initialRefFile) {
          newChar = await characterApi.uploadReference(
            newChar.id,
            initialRefFile,
            "face"
          );
        }
        setCharacters((prev) => [newChar, ...prev]);
        toast({
          title: "Digital Actor created",
          description: `Added "${newChar.name}" to your permanent Digital Actors roster.`,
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

  const handleDeleteCharacter = async () => {
    if (!deletingChar) return;
    setDeleting(true);
    try {
      await characterApi.deleteCharacter(deletingChar.id);
      setCharacters((prev) => prev.filter((c) => c.id !== deletingChar.id));
      toast({
        title: "Character removed",
        description: `"${deletingChar.name}" was removed from the bible.`,
        variant: "info",
      });
      setDeletingChar(null);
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
        description: "Visual appearance prompt copied to clipboard.",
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

  const handleUploadReference = async (characterId: string, file: File) => {
    setUploadingCharId(characterId);
    try {
      const updated = await characterApi.uploadReference(
        characterId,
        file,
        "face"
      );
      setCharacters((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      toast({
        title: "Reference portrait uploaded",
        description: `Attached visual consistency anchor to ${updated.name}.`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setUploadingCharId(null);
    }
  };

  const handleDeleteReference = async (characterId: string, refId: string) => {
    try {
      await characterApi.deleteReference(refId);
      setCharacters((prev) =>
        prev.map((c) =>
          c.id === characterId
            ? {
                ...c,
                references: (c.references || []).filter((r) => r.id !== refId),
              }
            : c
        )
      );
      toast({
        title: "Reference removed",
        description: "Visual anchor removed from character.",
        variant: "info",
      });
    } catch (err: unknown) {
      toast({
        title: "Remove failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    }
  };

  const filteredCharacters = characters.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description?.toLowerCase().includes(search.toLowerCase()) ||
      c.personality?.toLowerCase().includes(search.toLowerCase()) ||
      c.physical_appearance?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      {/* Top App Bar */}
      <header className="relative z-30 h-16 bg-[var(--s-surface)] border-b border-[var(--s-border)] px-6 md:px-8 flex items-center justify-between flex-shrink-0 transition-colors duration-300">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold tracking-tight text-[var(--s-text)]">
            Character Bible
          </h1>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
            {characters.length}{" "}
            {characters.length === 1 ? "Digital Actor" : "Digital Actors"}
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
            Build Digital Actor
          </button>
        </div>
      </header>

      {/* Scrollable Container */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        {/* Art Department Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-[var(--s-border)] min-h-[160px] flex items-end group shadow-xl">
          <img
            src="/images/characters-banner.jpg"
            alt="Digital Actors Studio"
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/25" />
          <div className="relative z-10 w-full p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-300 mb-1.5">
                <Sparkles className="w-3 h-3" />
                <span>Permanent Talent Roster</span>
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
                Studio{" "}
                <span className="font-editorial italic font-normal text-amber-400 text-2xl md:text-3xl">
                  Digital Actors
                </span>
              </h2>
              <p className="text-xs text-zinc-300 mt-1 max-w-lg">
                Build reusable AI actors from scratch with reference portraits, physical traits, and neural voice profiles — then cast them into any role across productions.
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-xs font-semibold text-white transition-all flex-shrink-0"
            >
              + Build Digital Actor
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--s-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search characters by name, traits, or wardrobe..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--s-surface)] border border-[var(--s-border)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] transition-all"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--s-muted)]">
            <Palette
              className="w-4 h-4"
              style={{ color: "var(--s-accent)" }}
            />
            <span>Consistent AI Appearance &amp; Voice Profiles</span>
          </div>
        </div>

        {/* Character Grid / Skeleton / Empty */}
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
        ) : filteredCharacters.length === 0 ? (
          <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-14 text-center bg-[var(--s-surface)]/50 flex flex-col items-center justify-center">
            <div
              className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-4"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                borderColor: "var(--s-accent-border)",
                color: "var(--s-accent)",
              }}
            >
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              {characters.length === 0
                ? "No characters registered yet"
                : "No matching characters"}
            </h3>
            <p className="text-xs text-[var(--s-muted)] max-w-md mt-1.5 mb-5 leading-relaxed">
              {characters.length === 0
                ? "Add biblical figures, heroes, and narrators to the studio bible, or import them directly from a screenplay breakdown."
                : "Try adjusting your search filter."}
            </p>
            {characters.length === 0 && (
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
                Add First Character
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCharacters.map((char, idx) => (
              <div
                key={char.id}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl group animate-in fade-in slide-in-from-bottom-2"
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center text-sm font-bold transition-transform duration-300 group-hover:scale-110"
                        style={{
                          backgroundColor: "var(--s-accent-soft)",
                          borderColor: "var(--s-accent-border)",
                          color: "var(--s-accent)",
                        }}
                      >
                        {char.name.charAt(0).toUpperCase()}
                      </div>
                      {char.age_description && (
                        <span className="text-[10px] font-medium text-[var(--s-muted)] bg-[var(--s-surface-2)] px-2.5 py-0.5 rounded-full border border-[var(--s-border)] max-w-[160px] truncate">
                          {char.age_description}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <button
                        onClick={() => openEditModal(char)}
                        className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface-2)] transition-colors"
                        title="Edit character"
                        aria-label="Edit character"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {canManage && (
                        <button
                          onClick={() => setDeletingChar(char)}
                          className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete character"
                          aria-label="Delete character"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="font-semibold text-base text-[var(--s-text)] tracking-tight">
                    {char.name}
                  </h3>

                  {char.physical_appearance ? (
                    <div className="mt-3 text-xs text-[var(--s-text)] bg-[var(--s-surface-2)] p-3.5 rounded-xl border border-[var(--s-border)] leading-relaxed">
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className="text-[10px] uppercase font-semibold flex items-center gap-1"
                          style={{ color: "var(--s-accent)" }}
                        >
                          <Palette className="w-3 h-3" />
                          Visual Prompt
                        </span>
                        <button
                          onClick={() =>
                            handleCopyPrompt(char.physical_appearance || "")
                          }
                          className="text-[var(--s-muted)] hover:text-[var(--s-text)] transition-colors"
                          title="Copy prompt"
                          aria-label="Copy visual prompt"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="line-clamp-4 text-[var(--s-muted)]">
                        {char.physical_appearance}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--s-muted)] mt-2 italic leading-relaxed">
                      {char.description ||
                        "No visual appearance prompt specified yet."}
                    </p>
                  )}

                  {char.personality && (
                    <div className="mt-3 text-xs text-[var(--s-muted)] flex items-center gap-1.5 bg-[var(--s-surface-2)] px-3 py-1.5 rounded-lg border border-[var(--s-border)]">
                      <Smile
                        className="w-3.5 h-3.5 flex-shrink-0"
                        style={{ color: "var(--s-accent)" }}
                      />
                      <span className="truncate">{char.personality}</span>
                    </div>
                  )}

                  {/* Visual Reference Anchors */}
                  <div className="mt-3.5 pt-3 border-t border-[var(--s-border)]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                        Reference Anchors ({char.references?.length || 0})
                      </span>
                      <label className="inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer px-2 py-0.5 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[var(--s-text)] transition-colors">
                        {uploadingCharId === char.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ImagePlus
                            className="w-3 h-3"
                            style={{ color: "var(--s-accent)" }}
                          />
                        )}
                        <span>
                          {uploadingCharId === char.id
                            ? "Uploading..."
                            : "+ Reference"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingCharId === char.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadReference(char.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {char.references && char.references.length > 0 ? (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {char.references.map((ref) => (
                          <div
                            key={ref.id}
                            className="relative group/ref w-14 h-14 rounded-xl overflow-hidden border border-[var(--s-border)] bg-black flex-shrink-0"
                          >
                            {ref.image_url && (
                              <img
                                src={ref.image_url}
                                alt={`${char.name} reference`}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteReference(char.id, ref.id)
                              }
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center opacity-0 group-hover/ref:opacity-100 transition-opacity"
                              title="Remove reference"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--s-muted)] italic">
                        No face/costume reference uploaded yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-[var(--s-border)] flex items-center justify-between text-[11px] text-[var(--s-muted)]">
                  <div className="flex items-center gap-1.5">
                    <Mic
                      className="w-3.5 h-3.5"
                      style={{ color: "var(--s-accent)" }}
                    />
                    <span className="text-[var(--s-text)] font-medium">
                      {char.default_voice_profile?.name || "Default Voice Model"}
                    </span>
                  </div>
                  <span>{new Date(char.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Character Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--s-border)]">
              <div className="flex items-center gap-2">
                <CharacterCastIcon className="w-4 h-4 text-[var(--s-accent)]" />
                <h3 className="text-sm font-semibold text-[var(--s-text)]">
                  {editingChar ? "Edit Digital Actor" : "Build Digital Actor"}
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

            <form onSubmit={handleSaveCharacter} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Actor Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Caleb, Miriam, Marcus"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Age &amp; Build
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Young adult ~20, athletic"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Physical Appearance &amp; Facial Traits (AI Prompt)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Curly dark hair, warm olive skin, expressive brown eyes, strong jawline, stylized 3D animated cinema look..."
                  value={appearance}
                  onChange={(e) => setAppearance(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Personality &amp; Acting Style
                </label>
                <input
                  type="text"
                  placeholder="e.g. Courageous, calm authority, warm delivery"
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              {!editingChar && (
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Face Reference Portrait (Optional)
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
                          : "Choose face portrait image (PNG, JPG, WebP)..."}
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

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[var(--s-muted)]">
                    Default Voice Profile
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewVoiceForm((v) => !v)}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: "var(--s-accent)" }}
                  >
                    {showNewVoiceForm ? "Cancel" : "+ New Voice Profile"}
                  </button>
                </div>

                {showNewVoiceForm ? (
                  <div className="p-3 rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-accent-border)] space-y-2.5">
                    <input
                      type="text"
                      placeholder="Voice name (e.g. Warm Shepherd)"
                      value={newVoiceName}
                      onChange={(e) => setNewVoiceName(e.target.value)}
                      className="w-full bg-[var(--s-surface)] border border-[var(--s-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--s-text)]"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={newVoiceProviderId}
                        onChange={(e) => setNewVoiceProviderId(e.target.value)}
                        className="flex-1 bg-[var(--s-surface)] border border-[var(--s-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--s-text)]"
                      >
                        <option value="en-US-AndrewNeural">Andrew (Warm Male)</option>
                        <option value="en-US-BrianNeural">Brian (Deep Narrator)</option>
                        <option value="en-US-ChristopherNeural">Christopher (Calm Male)</option>
                        <option value="en-US-AriaNeural">Aria (Expressive Female)</option>
                        <option value="en-US-JennyNeural">Jenny (Gentle Female)</option>
                        <option value="en-GB-RyanNeural">Ryan (British Male)</option>
                        <option value="en-GB-SoniaNeural">Sonia (British Female)</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleCreateVoiceProfile}
                        disabled={creatingVoice || !newVoiceName.trim()}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                        style={{
                          background:
                            "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                          color: "var(--s-accent-fg)",
                        }}
                      >
                        {creatingVoice ? "Saving..." : "Save Voice"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={selectedVoiceId}
                    onChange={(e) => setSelectedVoiceId(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="">Default Voice Model</option>
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.provider_voice_id || v.provider})
                      </option>
                    ))}
                  </select>
                )}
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
                  {editingChar ? "Save Changes" : "Create Digital Actor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingChar && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-sm font-semibold text-[var(--s-text)]">
              Remove character?
            </h3>
            <p className="text-xs text-[var(--s-muted)] mt-2 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="text-[var(--s-text)] font-medium">
                &ldquo;{deletingChar.name}&rdquo;
              </span>{" "}
              from the Character Bible?
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingChar(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCharacter}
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
