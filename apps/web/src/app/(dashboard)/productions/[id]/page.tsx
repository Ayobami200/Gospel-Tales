"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Sparkles,
  ArrowLeft,
  Layers,
  Send,
  Users,
  Compass,
  Plus,
  X,
  Loader2,
  MapPin,
  Copy,
  Pencil,
  Trash2,
  Clock,
  LayoutGrid,
  Mic,
  Image as ImageIcon,
  Film,
  Download,
} from "lucide-react";
import { useStudio } from "@/components/layout/StudioContext";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { useToast } from "@/components/ui/toast";
import {
  SlateReelIcon,
  ScriptQuillIcon,
  StudioCameraIcon,
  StudioSunIcon,
  StudioMicIcon,
  StudioWandIcon,
  StudioSlidersIcon,
  StudioSparkleIcon,
} from "@/components/ui/StudioIcons";
import {
  characterApi,
  environmentApi,
  mediaApi,
  productionApi,
  scriptApi,
  storyboardApi,
} from "@/lib/api";
import type { Character } from "@/types/character";
import type { Environment } from "@/types/environment";
import type { Episode, Production } from "@/types/production";
import type { Scene, ScriptParseResponse, Shot } from "@/types/script";

const SAMPLE_SCRIPT = `EXT. VALLEY OF ELAH - SUNRISE

The morning mist clings to the rocky slopes. Two armies face each other across the deep ravine.

GOLIATH
(bellowing across the valley)
Why come out in battle array? Choose a man for yourselves and let him come down to me!

SOLDIERS whisper in terror, clutching their bronze spears.

INT. ISRAELITE CAMP - CONTINUOUS

DAVID, youthful and carrying a simple wooden staff, weaves through the nervous ranks. He steps toward King Saul's royal tent.

DAVID
Let no man's heart fail on account of him. Your servant will go and fight this Philistine.

SAUL
(solemnly)
You are only a boy, and he has been a warrior from his youth.`;

export default function ProductionDetailPage() {
  const params = useParams();
  const productionId = params.id as string;
  const { canManage } = useStudio();
  const { toast } = useToast();

  const [production, setProduction] = useState<Production | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [allCharacters, setAllCharacters] = useState<Character[]>([]);
  const [productionCast, setProductionCast] = useState<
    Array<{
      id: string;
      production_id: string;
      character_id: string;
      character_name: string;
      physical_appearance?: string | null;
      primary_reference_url?: string | null;
      role_in_production?: string | null;
      notes?: string | null;
    }>
  >([]);
  const [scriptText, setScriptText] = useState(SAMPLE_SCRIPT);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importingCast, setImportingCast] = useState(false);
  const [castCharacterId, setCastCharacterId] = useState("");
  const [castRoleName, setCastRoleName] = useState("");
  const [castNotes, setCastNotes] = useState("");
  const [savingCast, setSavingCast] = useState(false);
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(
    null
  );
  const [renderingShotId, setRenderingShotId] = useState<string | null>(null);
  const [voicingDialogueId, setVoicingDialogueId] = useState<string | null>(
    null
  );
  const [compilingSceneId, setCompilingSceneId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ScriptParseResponse | null>(null);
  const [activeTab, setActiveTab] = useState<
    "editor" | "cast" | "scenes" | "storyboard"
  >("editor");

  // New Episode Modal
  const [isEpModalOpen, setIsEpModalOpen] = useState(false);
  const [newEpTitle, setNewEpTitle] = useState("");
  const [newEpSynopsis, setNewEpSynopsis] = useState("");
  const [creatingEp, setCreatingEp] = useState(false);

  // Scene Direction Drawer
  const [editingScene, setEditingScene] = useState<Scene | null>(null);
  const [sceneEnvironmentId, setSceneEnvironmentId] = useState("");
  const [sceneTone, setSceneTone] = useState("");
  const [sceneCamera, setSceneCamera] = useState("");
  const [sceneLighting, setSceneLighting] = useState("");
  const [sceneAudio, setSceneAudio] = useState("");
  const [sceneCharacterIds, setSceneCharacterIds] = useState<string[]>([]);
  const [savingScene, setSavingScene] = useState(false);
  const [compilingEpisode, setCompilingEpisode] = useState(false);
  const [episodeVideoUrl, setEpisodeVideoUrl] = useState<string | null>(null);

  const handleCompileEpisodeVideo = async () => {
    if (!selectedEpisode) return;
    setCompilingEpisode(true);
    try {
      const res = await mediaApi.compileEpisodeVideo(selectedEpisode.id);
      setEpisodeVideoUrl(res.rendered_video_url);
      toast({
        title: "Episode Full Cut ready",
        description: `Assembled ${res.scene_count} scenes into an episode MP4.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Episode assembly failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setCompilingEpisode(false);
    }
  };

  // Shot Create / Edit Modal
  const [shotModalSceneId, setShotModalSceneId] = useState<string | null>(null);
  const [editingShot, setEditingShot] = useState<Shot | null>(null);
  const [shotType, setShotType] = useState("Medium Shot");
  const [shotAngle, setShotAngle] = useState("");
  const [shotMovement, setShotMovement] = useState("");
  const [shotDuration, setShotDuration] = useState("4");
  const [shotVisual, setShotVisual] = useState("");
  const [shotPrompt, setShotPrompt] = useState("");
  const [savingShot, setSavingShot] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const [prod, envList, charList, castList] = await Promise.all([
          productionApi.getProduction(productionId),
          environmentApi.listEnvironments().catch(() => []),
          characterApi.listCharacters().catch(() => []),
          productionApi.listCast(productionId).catch(() => []),
        ]);
        if (!active) return;
        setProduction(prod);
        setEnvironments(envList);
        setAllCharacters(charList);
        setProductionCast(castList);

        let eps = await productionApi.listEpisodes(productionId);
        if (eps.length === 0) {
          try {
            const firstEp = await productionApi.createEpisode(productionId, {
              title: "Episode 1: The Gathering",
              episode_number: 1,
            });
            eps = [firstEp];
          } catch (epErr) {
            console.error("Failed to auto-create initial episode:", epErr);
          }
        }
        if (!active) return;
        setEpisodes(eps);
        setSelectedEpisode(eps[0] ?? null);

        if (eps[0]) {
          const [loadedScenes, loadedShots] = await Promise.all([
            scriptApi.listScenes(eps[0].id),
            storyboardApi.listEpisodeShots(eps[0].id),
          ]);
          if (!active) return;
          setScenes(loadedScenes);
          setShots(loadedShots);
          if (loadedScenes.length > 0) {
            setActiveTab("scenes");
          }
        }
      } catch (err) {
        console.error(err);
        if (!active) return;
        const msg =
          err instanceof Error ? err.message : "Could not reach studio API.";
        setLoadError(msg);
        toast({
          title: "Failed to load production",
          description: msg,
          variant: "error",
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productionId]);

  const handleSelectEpisode = async (ep: Episode) => {
    setSelectedEpisode(ep);
    setPreview(null);
    try {
      const [loadedScenes, loadedShots] = await Promise.all([
        scriptApi.listScenes(ep.id),
        storyboardApi.listEpisodeShots(ep.id),
      ]);
      setScenes(loadedScenes);
      setShots(loadedShots);
    } catch (err) {
      toast({
        title: "Failed to load scenes",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    }
  };

  const handleCreateEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEpTitle.trim()) return;
    setCreatingEp(true);
    try {
      const ep = await productionApi.createEpisode(productionId, {
        title: newEpTitle.trim(),
        episode_number: episodes.length + 1,
        synopsis: newEpSynopsis.trim() || undefined,
      });
      setEpisodes((prev) => [...prev, ep]);
      setSelectedEpisode(ep);
      setScenes([]);
      setActiveTab("editor");
      setNewEpTitle("");
      setNewEpSynopsis("");
      setIsEpModalOpen(false);
      toast({
        title: "Episode added",
        description: `Created Episode ${ep.episode_number}: ${ep.title}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Could not create episode",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setCreatingEp(false);
    }
  };

  const handleParsePreview = async () => {
    if (!scriptText.trim()) return;
    setParsing(true);
    try {
      const res = await scriptApi.parseScript(scriptText);
      setPreview(res);
      toast({
        title: "Script analyzed",
        description: `Detected ${res.total_scenes} scenes and ${res.detected_characters.length} cast members.`,
        variant: "info",
      });
    } catch (err: unknown) {
      toast({
        title: "Parse failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setParsing(false);
    }
  };

  const handleImportCast = async () => {
    if (!preview || preview.detected_characters.length === 0) return;
    setImportingCast(true);
    try {
      await characterApi.batchCreateFromScript(
        preview.detected_characters,
        productionId
      );
      toast({
        title: "Cast imported to Character Bible",
        description: `Linked ${preview.detected_characters.join(", ")} to this production.`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Cast import failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setImportingCast(false);
    }
  };

  const handleApplyBreakdown = async () => {
    if (!scriptText.trim()) {
      toast({
        title: "Empty screenplay",
        description: "Enter screenplay text before saving.",
        variant: "error",
      });
      return;
    }
    setParsing(true);
    try {
      let targetEpisode = selectedEpisode;
      if (!targetEpisode) {
        if (!production) {
          toast({
            title: "Production not loaded",
            description: "Return to Slate and open a valid production first.",
            variant: "error",
          });
          return;
        }
        const createdEp = await productionApi.createEpisode(productionId, {
          title: "Episode 1: Opening",
          episode_number: episodes.length + 1,
        });
        setEpisodes((prev) => [...prev, createdEp]);
        setSelectedEpisode(createdEp);
        targetEpisode = createdEp;
      }

      const savedScenes = await scriptApi.applyBreakdown(
        targetEpisode.id,
        scriptText
      );
      setScenes(savedScenes);
      setShots([]);
      setPreview(null);
      setActiveTab("scenes");
      toast({
        title: "Breakdown saved",
        description: `Saved ${savedScenes.length} structured scenes into ${targetEpisode.title}.`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Failed to save breakdown",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setParsing(false);
    }
  };

  const openSceneEditor = (scene: Scene) => {
    setEditingScene(scene);
    setSceneEnvironmentId(scene.environment_id || "");
    setSceneTone(scene.emotional_tone || "");
    setSceneCamera(scene.camera_instructions || "");
    setSceneLighting(scene.lighting_instructions || "");
    setSceneAudio(scene.audio_instructions || "");
    setSceneCharacterIds(scene.character_ids || []);
  };

  const handleUpsertCast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!castCharacterId) return;
    setSavingCast(true);
    try {
      const updated = await productionApi.upsertCast(productionId, {
        character_id: castCharacterId,
        role_in_production: castRoleName.trim() || null,
        notes: castNotes.trim() || null,
      });
      setProductionCast((prev) => {
        const exists = prev.some((c) => c.character_id === updated.character_id);
        return exists
          ? prev.map((c) => (c.character_id === updated.character_id ? updated : c))
          : [...prev, updated];
      });
      setCastRoleName("");
      setCastNotes("");
      toast({
        title: "Actor cast to role",
        description: `${updated.character_name} cast as ${updated.role_in_production || "Featured Actor"}.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Casting failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSavingCast(false);
    }
  };

  const handleRemoveCast = async (characterId: string) => {
    try {
      await productionApi.removeCast(productionId, characterId);
      setProductionCast((prev) =>
        prev.filter((c) => c.character_id !== characterId)
      );
      toast({ title: "Actor uncast from production", variant: "info" });
    } catch (err) {
      toast({
        title: "Remove failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    }
  };

  const toggleSceneCharacter = (characterId: string) => {
    setSceneCharacterIds((prev) =>
      prev.includes(characterId)
        ? prev.filter((id) => id !== characterId)
        : [...prev, characterId]
    );
  };

  const handleSaveSceneDirection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingScene) return;
    setSavingScene(true);
    try {
      const updated = await scriptApi.updateScene(editingScene.id, {
        environment_id: sceneEnvironmentId || null,
        emotional_tone: sceneTone || undefined,
        camera_instructions: sceneCamera || undefined,
        lighting_instructions: sceneLighting || undefined,
        audio_instructions: sceneAudio || undefined,
        character_ids: sceneCharacterIds,
      });
      setScenes((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      setEditingScene(null);
      toast({
        title: "Scene direction updated",
        description: `Saved camera, lighting, and audio notes for Scene ${updated.scene_number}.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSavingScene(false);
    }
  };

  const handleAutoGenerateShots = async (scene: Scene) => {
    setGeneratingSceneId(scene.id);
    try {
      const generated = await storyboardApi.autoGenerateSceneShots(scene.id);
      setShots((prev) => [
        ...prev.filter((sh) => sh.scene_id !== scene.id),
        ...generated,
      ]);
      toast({
        title: "Storyboard generated",
        description: `Created ${generated.length} shots with compiled prompts for Scene ${scene.scene_number}.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Generation failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setGeneratingSceneId(null);
    }
  };

  const openCreateShotModal = (sceneId: string) => {
    setEditingShot(null);
    setShotModalSceneId(sceneId);
    setShotType("Medium Shot");
    setShotAngle("Eye Level");
    setShotMovement("Static");
    setShotDuration("4");
    setShotVisual("");
    setShotPrompt("");
  };

  const openEditShotModal = (shot: Shot) => {
    setEditingShot(shot);
    setShotModalSceneId(shot.scene_id);
    setShotType(shot.shot_type);
    setShotAngle(shot.camera_angle || "");
    setShotMovement(shot.camera_movement || "");
    setShotDuration(String(shot.duration_seconds ?? 4));
    setShotVisual(shot.visual_description || "");
    setShotPrompt(shot.compiled_prompt || "");
  };

  const handleSaveShot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shotModalSceneId) return;
    setSavingShot(true);
    try {
      const durationNum = parseFloat(shotDuration) || 4.0;
      if (editingShot) {
        const updated = await storyboardApi.updateShot(editingShot.id, {
          shot_type: shotType,
          camera_angle: shotAngle || undefined,
          camera_movement: shotMovement || undefined,
          duration_seconds: durationNum,
          visual_description: shotVisual || undefined,
          compiled_prompt: shotPrompt || undefined,
        });
        setShots((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
        toast({
          title: "Shot updated",
          description: `Updated Shot ${updated.shot_number}.`,
          variant: "success",
        });
      } else {
        const created = await storyboardApi.createShot(shotModalSceneId, {
          shot_type: shotType,
          camera_angle: shotAngle || undefined,
          camera_movement: shotMovement || undefined,
          duration_seconds: durationNum,
          visual_description: shotVisual || undefined,
          compiled_prompt: shotPrompt || undefined,
        });
        setShots((prev) => [...prev, created]);
        toast({
          title: "Shot added",
          description: `Added Shot ${created.shot_number} with compiled AI prompt.`,
          variant: "success",
        });
      }
      setShotModalSceneId(null);
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSavingShot(false);
    }
  };

  const handleDeleteShot = async (shot: Shot) => {
    try {
      await storyboardApi.deleteShot(shot.id);
      setShots((prev) => prev.filter((s) => s.id !== shot.id));
      toast({
        title: "Shot deleted",
        description: `Removed Shot ${shot.shot_number}.`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    }
  };

  const handleCopyPrompt = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      toast({
        title: "Prompt copied",
        description: "Compiled shot prompt copied to clipboard.",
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

  const handleRenderShotFrame = async (shot: Shot) => {
    setRenderingShotId(shot.id);
    try {
      const updated = await mediaApi.renderShotFrame(shot.id);
      setShots((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      toast({
        title: "Storyboard frame rendered",
        description: `Saved rendered frame for Shot ${updated.shot_number}.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Render failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setRenderingShotId(null);
    }
  };

  const handleGenerateVoiceover = async (
    sceneId: string,
    dialogueId: string
  ) => {
    setVoicingDialogueId(dialogueId);
    try {
      const updatedEntry = await mediaApi.generateDialogueVoiceover(dialogueId);
      setScenes((prev) =>
        prev.map((sc) =>
          sc.id === sceneId
            ? {
                ...sc,
                dialogue_entries: sc.dialogue_entries.map((d) =>
                  d.id === updatedEntry.id ? updatedEntry : d
                ),
              }
            : sc
        )
      );
      toast({
        title: "Voiceover generated",
        description: `Synthesized neural speech for ${updatedEntry.speaker_label}.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Voice generation failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setVoicingDialogueId(null);
    }
  };

  const handleCompileSceneVideo = async (scene: Scene) => {
    setCompilingSceneId(scene.id);
    try {
      let job = await mediaApi.compileSceneVideoAsync(scene.id);
      for (
        let attempt = 0;
        attempt < 120 && (job.status === "pending" || job.status === "processing");
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        job = await mediaApi.getJob(job.id);
      }

      if (job.status === "failed") {
        throw new Error(job.error_message || "Scene video render failed.");
      }
      if (job.status !== "completed" || !job.output_url) {
        throw new Error("Render is still running in the background. Check back shortly.");
      }

      setScenes((prev) =>
        prev.map((sc) =>
          sc.id === scene.id ? { ...sc, rendered_video_url: job.output_url } : sc
        )
      );
      toast({
        title: "Scene MP4 compiled",
        description: `Video rendered for Scene ${scene.scene_number}. Ready to play or download.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Video compilation failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setCompilingSceneId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-[var(--s-muted)]">
        <div className="flex flex-col items-center gap-3">
          <Sparkles
            className="w-5 h-5 animate-spin"
            style={{ color: "var(--s-accent)" }}
          />
          <span className="text-xs font-medium">
            Loading production workspace...
          </span>
        </div>
      </div>
    );
  }

  if (loadError || !production) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-8 text-center space-y-4 shadow-xl">
          <div
            className="w-12 h-12 rounded-2xl border mx-auto flex items-center justify-center"
            style={{
              backgroundColor: "var(--s-accent-soft)",
              borderColor: "var(--s-accent-border)",
              color: "var(--s-accent)",
            }}
          >
            <SlateReelIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--s-text)]">
              Production Not Found
            </h2>
            <p className="text-xs text-[var(--s-muted)] mt-1.5 leading-relaxed">
              {loadError ||
                "This production could not be loaded. It may have been deleted or belongs to a different database."}
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md"
            style={{
              background:
                "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
              color: "var(--s-accent-fg)",
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Productions Slate
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Top Breadcrumb Bar */}
      <header className="relative z-30 h-16 bg-[var(--s-surface)]/90 backdrop-blur-md border-b border-[var(--s-border)] px-6 flex items-center justify-between flex-shrink-0 transition-colors duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)] transition-all flex-shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Slate
          </Link>
          <span className="text-[var(--s-border)]">/</span>
          <div className="flex items-center gap-2.5 font-semibold text-sm tracking-tight text-[var(--s-text)] truncate">
            <div
              className="w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                borderColor: "var(--s-accent-border)",
              }}
            >
              <SlateReelIcon className="w-3.5 h-3.5 text-[var(--s-accent)]" />
            </div>
            <span className="truncate">{production?.title}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <span className="hidden sm:inline text-[10px] uppercase font-semibold tracking-wider px-2.5 py-1 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-text)]">
            {production?.production_type}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--s-text)] capitalize bg-[var(--s-surface-2)] px-2.5 py-1 rounded-full border border-[var(--s-border)]">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: "var(--s-accent)" }}
            />
            {production?.status.replace("_", " ")}
          </span>
          <ThemeSwitcher compact />
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Episodes Rail */}
        <aside className="w-full md:w-64 bg-[var(--s-surface)] border-b md:border-b-0 md:border-r border-[var(--s-border)] p-4 flex flex-col justify-between gap-4 flex-shrink-0 transition-colors duration-300">
          <div className="min-h-0 flex flex-col">
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--s-muted)]">
                Episodes ({episodes.length})
              </span>
              {canManage && (
                <button
                  onClick={() => setIsEpModalOpen(true)}
                  className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface-2)] border border-transparent hover:border-[var(--s-border)] transition-all"
                  title="Add Episode"
                  aria-label="Add Episode"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible md:overflow-y-auto pb-1 md:pb-0">
              {episodes.map((ep) => {
                const isSelected = selectedEpisode?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    onClick={() => handleSelectEpisode(ep)}
                    className={`relative min-w-[185px] md:min-w-0 w-full text-left p-3 rounded-xl text-xs transition-all flex flex-col gap-1.5 border ${
                      isSelected
                        ? "bg-[var(--s-accent-soft)] text-[var(--s-text)] border-[var(--s-accent-border)] shadow-sm"
                        : "text-[var(--s-muted)] hover:bg-[var(--s-surface-2)] hover:text-[var(--s-text)] border-transparent hover:border-[var(--s-border)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--s-surface)]/80 border border-[var(--s-border)]"
                        style={{ color: "var(--s-accent)" }}
                      >
                        EP {String(ep.episode_number).padStart(2, "0")}
                      </span>
                      <span className="text-[9px] uppercase font-medium tracking-wider text-[var(--s-muted)]">
                        {ep.status}
                      </span>
                    </div>
                    <div className="font-semibold text-xs text-[var(--s-text)] truncate">
                      {ep.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden md:block p-3.5 bg-[var(--s-surface-2)]/80 border border-[var(--s-border)] rounded-xl text-[11px] text-[var(--s-muted)] leading-relaxed">
            <div className="font-semibold text-[var(--s-text)] flex items-center gap-1.5 mb-1.5">
              <Sparkles
                className="w-3.5 h-3.5"
                style={{ color: "var(--s-accent)" }}
              />
              Fountain Syntax
            </div>
            Use{" "}
            <code
              className="px-1 py-0.5 rounded bg-[var(--s-surface)] border border-[var(--s-border)] text-[10px]"
              style={{ color: "var(--s-accent)" }}
            >
              INT.
            </code>{" "}
            /{" "}
            <code
              className="px-1 py-0.5 rounded bg-[var(--s-surface)] border border-[var(--s-border)] text-[10px]"
              style={{ color: "var(--s-accent)" }}
            >
              EXT.
            </code>{" "}
            headings and uppercase character cues for automatic scene breakdown.
          </div>
        </aside>

        {/* Workspace Content */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[var(--s-bg)] transition-colors duration-300">
          {/* Sub-header Tabs & Primary Actions */}
          <div className="min-h-14 px-6 py-2 border-b border-[var(--s-border)] flex flex-wrap items-center justify-between bg-[var(--s-surface)]/60 backdrop-blur-sm flex-shrink-0 gap-3">
            <div className="flex items-center gap-1.5 bg-[var(--s-surface-2)] p-1 rounded-xl border border-[var(--s-border)]">
              <button
                onClick={() => setActiveTab("editor")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === "editor"
                    ? "bg-[var(--s-surface)] text-[var(--s-text)] shadow-sm border border-[var(--s-border)]"
                    : "text-[var(--s-muted)] hover:text-[var(--s-text)] border border-transparent"
                }`}
              >
                <ScriptQuillIcon
                  className={`w-3.5 h-3.5 ${
                    activeTab === "editor" ? "text-[var(--s-accent)]" : ""
                  }`}
                />
                Screenplay
              </button>
              <button
                onClick={() => setActiveTab("cast")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === "cast"
                    ? "bg-[var(--s-surface)] text-[var(--s-text)] shadow-sm border border-[var(--s-border)]"
                    : "text-[var(--s-muted)] hover:text-[var(--s-text)] border border-transparent"
                }`}
              >
                <Users
                  className={`w-3.5 h-3.5 ${
                    activeTab === "cast" ? "text-[var(--s-accent)]" : ""
                  }`}
                />
                Cast &amp; Roles
                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
                  {productionCast.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("scenes")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === "scenes"
                    ? "bg-[var(--s-surface)] text-[var(--s-text)] shadow-sm border border-[var(--s-border)]"
                    : "text-[var(--s-muted)] hover:text-[var(--s-text)] border border-transparent"
                }`}
              >
                <Layers
                  className="w-3.5 h-3.5"
                  style={
                    activeTab === "scenes"
                      ? { color: "var(--s-accent)" }
                      : undefined
                  }
                />
                Scenes
                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
                  {scenes.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("storyboard")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === "storyboard"
                    ? "bg-[var(--s-surface)] text-[var(--s-text)] shadow-sm border border-[var(--s-border)]"
                    : "text-[var(--s-muted)] hover:text-[var(--s-text)] border border-transparent"
                }`}
              >
                <LayoutGrid
                  className="w-3.5 h-3.5"
                  style={
                    activeTab === "storyboard"
                      ? { color: "var(--s-accent)" }
                      : undefined
                  }
                />
                Storyboard &amp; Shots
                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
                  {shots.length}
                </span>
              </button>
            </div>

            {activeTab === "editor" && (
              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleParsePreview}
                  disabled={parsing}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--s-border)] bg-[var(--s-surface-2)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-text)] transition-colors disabled:opacity-50"
                >
                  {parsing ? "Parsing..." : "Analyze & Preview"}
                </button>
                <button
                  onClick={handleApplyBreakdown}
                  disabled={parsing}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-md disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {parsing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  {parsing ? "Saving..." : "Save Breakdown"}
                </button>
              </div>
            )}

            {activeTab === "storyboard" && scenes.length > 0 && selectedEpisode && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCompileEpisodeVideo}
                  disabled={compilingEpisode}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-md disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {compilingEpisode ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Film className="w-3.5 h-3.5" />
                  )}
                  {compilingEpisode ? "Assembling Episode..." : "Assemble Episode MP4"}
                </button>
              </div>
            )}
          </div>

          {/* Tab 1: Screenplay Editor & Live Preview */}
          {activeTab === "editor" && (
            <div className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-y-auto">
              <div className="flex flex-col min-h-[500px] bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b border-[var(--s-border)] bg-[var(--s-surface-2)]/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ScriptQuillIcon className="w-3.5 h-3.5 text-[var(--s-accent)]" />
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--s-text)]">
                      Screenplay Draft
                    </label>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--s-surface)] border border-[var(--s-border)] text-[var(--s-muted)]">
                      Fountain
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--s-muted)]">
                    <span className="hidden sm:inline truncate max-w-[160px]">
                      {selectedEpisode?.title}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--s-surface)] border border-[var(--s-border)]">
                      {scriptText.trim() ? scriptText.trim().split(/\s+/).length : 0}w
                    </span>
                  </div>
                </div>
                <textarea
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder="EXT. SCENE HEADING - DAY&#10;&#10;Action description...&#10;&#10;CHARACTER&#10;Spoken dialogue..."
                  className="flex-1 w-full bg-transparent p-5 font-mono text-xs leading-relaxed text-[var(--s-text)] placeholder-[var(--s-muted)]/60 focus:outline-none resize-none"
                />
              </div>

              <div className="flex flex-col min-h-[500px] bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b border-[var(--s-border)] bg-[var(--s-surface-2)]/60 flex items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--s-text)]">
                    Breakdown Preview
                  </label>
                  {preview && (
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: "var(--s-accent-soft)",
                        borderColor: "var(--s-accent-border)",
                        color: "var(--s-accent)",
                      }}
                    >
                      {preview.total_scenes} Scenes Detected
                    </span>
                  )}
                </div>

                <div className="flex-1 p-5 overflow-y-auto">
                  {preview ? (
                    <div className="space-y-4">
                      <div className="p-3.5 bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <Users
                            className="w-4 h-4 flex-shrink-0"
                            style={{ color: "var(--s-accent)" }}
                          />
                          <div className="text-xs text-[var(--s-muted)] truncate">
                            <span className="font-semibold text-[var(--s-text)] mr-1.5">
                              Cast:
                            </span>
                            {preview.detected_characters.join(", ") || "None"}
                          </div>
                        </div>

                        {preview.detected_characters.length > 0 && (
                          <button
                            onClick={handleImportCast}
                            disabled={importingCast}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex-shrink-0 disabled:opacity-50 shadow-sm"
                            style={{
                              background:
                                "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                              color: "var(--s-accent-fg)",
                            }}
                          >
                            {importingCast ? "Importing..." : "+ Add Cast to Bible"}
                          </button>
                        )}
                      </div>

                      {preview.scenes.map((sc) => (
                        <div
                          key={sc.scene_number}
                          className="bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] rounded-xl p-4 space-y-2.5 transition-colors animate-in fade-in slide-in-from-bottom-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-6 rounded-md border flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                                style={{
                                  backgroundColor: "var(--s-accent-soft)",
                                  borderColor: "var(--s-accent-border)",
                                  color: "var(--s-accent)",
                                }}
                              >
                                {sc.scene_number}
                              </span>
                              <span className="font-semibold text-xs text-[var(--s-text)] truncate">
                                {sc.heading}
                              </span>
                            </div>
                            <span
                              className="text-[10px] font-medium px-2.5 py-0.5 rounded-full border flex-shrink-0"
                              style={{
                                backgroundColor: "var(--s-accent-soft)",
                                borderColor: "var(--s-accent-border)",
                                color: "var(--s-accent)",
                              }}
                            >
                              {sc.emotional_tone}
                            </span>
                          </div>
                          {sc.action && (
                            <p className="text-xs text-[var(--s-muted)] leading-relaxed">
                              {sc.action}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-[11px] text-[var(--s-muted)]">
                            <span className="px-2 py-0.5 rounded-md bg-[var(--s-surface)] border border-[var(--s-border)]">
                              {sc.dialogues.length} dialogue beats
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[var(--s-muted)]">
                      <div
                        className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-3"
                        style={{
                          backgroundColor: "var(--s-accent-soft)",
                          borderColor: "var(--s-accent-border)",
                          color: "var(--s-accent)",
                        }}
                      >
                        <Compass className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs font-semibold text-[var(--s-text)] mb-1">
                        Breakdown Preview Ready
                      </h4>
                      <p className="text-xs max-w-xs leading-relaxed">
                        Click &ldquo;Analyze &amp; Preview&rdquo; to inspect
                        detected scenes, cast cues, and emotional tones before
                        saving.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 1.5: Digital Actor -> Role Casting */}
          {activeTab === "cast" && (
            <div className="flex-1 p-6 overflow-y-auto space-y-6">
              <div className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-5 space-y-4 shadow-sm">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--s-text)]">
                    Cast Digital Actors to Script Roles
                  </h3>
                  <p className="text-xs text-[var(--s-muted)] mt-1">
                    Assign permanent Digital Actors from your Character Bible to play specific roles in{" "}
                    <span className="font-semibold text-[var(--s-text)]">
                      {production?.title}
                    </span>
                    . Their face references and voice profiles follow them into every scene and shot.
                  </p>
                </div>

                {scenes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                      Script Roles:
                    </span>
                    {Array.from(
                      new Set(
                        scenes.flatMap((sc) =>
                          sc.dialogue_entries.map((d) => d.speaker_label)
                        )
                      )
                    ).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setCastRoleName(role)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[var(--s-text)] transition-colors"
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleUpsertCast}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1"
                >
                  <select
                    required
                    value={castCharacterId}
                    onChange={(e) => setCastCharacterId(e.target.value)}
                    className="bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="">Select Digital Actor...</option>
                    {allCharacters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={castRoleName}
                    onChange={(e) => setCastRoleName(e.target.value)}
                    placeholder="Role name (e.g. DAVID)"
                    className="bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />

                  <input
                    type="text"
                    value={castNotes}
                    onChange={(e) => setCastNotes(e.target.value)}
                    placeholder="Costume / role notes (optional)"
                    className="bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />

                  <button
                    type="submit"
                    disabled={savingCast || !castCharacterId}
                    className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                      color: "var(--s-accent-fg)",
                    }}
                  >
                    {savingCast ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    {savingCast ? "Casting..." : "Cast Actor"}
                  </button>
                </form>
              </div>

              {productionCast.length === 0 ? (
                <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-12 text-center bg-[var(--s-surface)]/50">
                  <p className="text-xs text-[var(--s-muted)]">
                    No Digital Actors cast in this production yet. Pick an actor above and assign them to a script role.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {productionCast.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-4 flex items-start gap-3.5 shadow-sm"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-[var(--s-surface-2)] border border-[var(--s-border)] flex-shrink-0 flex items-center justify-center">
                        {entry.primary_reference_url ? (
                          <img
                            src={entry.primary_reference_url}
                            alt={entry.character_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Users className="w-5 h-5 text-[var(--s-muted)] opacity-50" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-[var(--s-text)] truncate">
                            {entry.character_name}
                          </span>
                          <button
                            onClick={() => handleRemoveCast(entry.character_id)}
                            className="p-1 rounded text-[var(--s-muted)] hover:text-rose-400 transition-colors"
                            title="Remove from cast"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mt-1">
                          <span
                            className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: "var(--s-accent-soft)",
                              borderColor: "var(--s-accent-border)",
                              color: "var(--s-accent)",
                            }}
                          >
                            Role: {entry.role_in_production || "Featured"}
                          </span>
                        </div>
                        {entry.notes && (
                          <p className="text-[11px] text-[var(--s-muted)] mt-1.5 line-clamp-2">
                            {entry.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Saved Scene Breakdown */}
          {activeTab === "scenes" && (
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {scenes.length === 0 ? (
                <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-14 text-center bg-[var(--s-surface)]/50 flex flex-col items-center justify-center">
                  <div
                    className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-4"
                    style={{
                      backgroundColor: "var(--s-accent-soft)",
                      borderColor: "var(--s-accent-border)",
                      color: "var(--s-accent)",
                    }}
                  >
                    <ScriptQuillIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--s-text)]">
                    No scenes broken down yet
                  </h3>
                  <p className="text-xs text-[var(--s-muted)] max-w-sm mt-1.5 mb-5 leading-relaxed">
                    Open the Screenplay Editor and click &ldquo;Save Breakdown&rdquo;
                    to populate structured scenes and dialogue beats.
                  </p>
                  <button
                    onClick={() => setActiveTab("editor")}
                    className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                      color: "var(--s-accent-fg)",
                    }}
                  >
                    Open Screenplay Editor
                  </button>
                </div>
              ) : (
                scenes.map((sc, idx) => (
                  <div
                    key={sc.id}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] transition-all duration-200 p-5 space-y-4 shadow-sm animate-in fade-in slide-in-from-bottom-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s-border)] pb-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold shadow-sm"
                          style={{
                            backgroundColor: "var(--s-accent-soft)",
                            borderColor: "var(--s-accent-border)",
                            color: "var(--s-accent)",
                          }}
                        >
                          {sc.scene_number}
                        </span>
                        <div>
                          <h3 className="font-semibold text-sm text-[var(--s-text)]">
                            {sc.title}
                          </h3>
                          <p className="text-[11px] text-[var(--s-muted)]">
                            {sc.dialogue_entries?.length || 0} dialogue beats
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {sc.environment_id && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--s-surface-2)] text-[var(--s-text)] border border-[var(--s-border)]">
                            <MapPin
                              className="w-3 h-3"
                              style={{ color: "var(--s-accent)" }}
                            />
                            {environments.find((e) => e.id === sc.environment_id)
                              ?.name || "Linked Set"}
                          </span>
                        )}
                        <span
                          className="text-[10px] font-medium px-2.5 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: "var(--s-accent-soft)",
                            borderColor: "var(--s-accent-border)",
                            color: "var(--s-accent)",
                          }}
                        >
                          {sc.emotional_tone || "Dramatic"}
                        </span>
                        <button
                          onClick={() => openSceneEditor(sc)}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--s-surface-2)] hover:border-[var(--s-accent-border)] border border-[var(--s-border)] text-[11px] font-medium text-[var(--s-text)] transition-colors"
                        >
                          <StudioSlidersIcon className="w-3.5 h-3.5 text-[var(--s-accent)]" />
                          Direction Notes
                        </button>
                      </div>
                    </div>

                    {sc.action && (
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)] mb-1.5">
                          Action &amp; Setting
                        </div>
                        <p className="text-xs text-[var(--s-text)] leading-relaxed bg-[var(--s-surface-2)] p-3.5 rounded-xl border border-[var(--s-border)]">
                          {sc.action}
                        </p>
                      </div>
                    )}

                    {(sc.camera_instructions ||
                      sc.lighting_instructions ||
                      sc.audio_instructions) && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {sc.camera_instructions && (
                          <div className="p-3 rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)] text-xs">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-sky-400 mb-1">
                              <StudioCameraIcon className="w-3.5 h-3.5" /> Camera
                            </div>
                            <p className="text-[var(--s-text)]">
                              {sc.camera_instructions}
                            </p>
                          </div>
                        )}
                        {sc.lighting_instructions && (
                          <div className="p-3 rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)] text-xs">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-amber-400 mb-1">
                              <StudioSunIcon className="w-3.5 h-3.5" /> Lighting
                            </div>
                            <p className="text-[var(--s-text)]">
                              {sc.lighting_instructions}
                            </p>
                          </div>
                        )}
                        {sc.audio_instructions && (
                          <div className="p-3 rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)] text-xs">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-emerald-400 mb-1">
                              <StudioMicIcon className="w-3.5 h-3.5" /> Audio
                            </div>
                            <p className="text-[var(--s-text)]">
                              {sc.audio_instructions}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {sc.dialogue_entries && sc.dialogue_entries.length > 0 && (
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)] mb-2">
                          Dialogue ({sc.dialogue_entries.length})
                        </div>
                        <div className="space-y-2">
                          {sc.dialogue_entries.map((d) => {
                            const isVoicing = voicingDialogueId === d.id;
                            return (
                              <div
                                key={d.id}
                                className="flex flex-col gap-2.5 bg-[var(--s-surface-2)] p-3 rounded-xl border border-[var(--s-border)] text-xs"
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex items-start gap-4 flex-1">
                                    <div className="min-w-[100px]">
                                      <span
                                        className="font-semibold"
                                        style={{ color: "var(--s-accent)" }}
                                      >
                                        {d.speaker_label}
                                      </span>
                                      {d.delivery_notes && (
                                        <div className="text-[10px] text-[var(--s-muted)] italic mt-0.5">
                                          ({d.delivery_notes})
                                        </div>
                                      )}
                                    </div>
                                    <div className="text-[var(--s-text)] flex-1 leading-relaxed">
                                      &ldquo;{d.text}&rdquo;
                                    </div>
                                  </div>

                                  <button
                                    onClick={() =>
                                      handleGenerateVoiceover(sc.id, d.id)
                                    }
                                    disabled={isVoicing}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[11px] font-medium text-[var(--s-text)] transition-colors flex-shrink-0 disabled:opacity-50"
                                  >
                                    {isVoicing ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Mic
                                        className="w-3 h-3"
                                        style={{ color: "var(--s-accent)" }}
                                      />
                                    )}
                                    {isVoicing
                                      ? "Synthesizing..."
                                      : d.audio_url
                                        ? "Re-Voice"
                                        : "Generate Voice"}
                                  </button>
                                </div>

                                {d.audio_url && (
                                  <audio
                                    controls
                                    src={d.audio_url}
                                    className="w-full h-8 rounded-lg"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Storyboard & Shot List */}
          {activeTab === "storyboard" && (
            <div className="flex-1 p-6 overflow-y-auto space-y-6">
              {scenes.length === 0 ? (
                <div className="border border-dashed border-[var(--s-border)] rounded-2xl p-14 text-center bg-[var(--s-surface)]/50 flex flex-col items-center justify-center">
                  <div
                    className="w-12 h-12 rounded-2xl border flex items-center justify-center mb-4"
                    style={{
                      backgroundColor: "var(--s-accent-soft)",
                      borderColor: "var(--s-accent-border)",
                      color: "var(--s-accent)",
                    }}
                  >
                    <LayoutGrid className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--s-text)]">
                    Break down a script first
                  </h3>
                  <p className="text-xs text-[var(--s-muted)] max-w-sm mt-1.5 mb-5 leading-relaxed">
                    Save a screenplay breakdown in the Screenplay Editor to generate scenes before storyboarding shots.
                  </p>
                  <button
                    onClick={() => setActiveTab("editor")}
                    className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                      color: "var(--s-accent-fg)",
                    }}
                  >
                    Open Screenplay Editor
                  </button>
                </div>
              ) : (
                <>
                  {episodeVideoUrl && (
                    <section className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-accent-border)] p-5 space-y-3 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Film
                            className="w-4 h-4"
                            style={{ color: "var(--s-accent)" }}
                          />
                          <h3 className="text-sm font-semibold text-[var(--s-text)]">
                            {selectedEpisode?.title} — Episode Full Cut
                          </h3>
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--s-surface-2)] border border-[var(--s-border)] text-[var(--s-muted)]">
                            MP4 Ready
                          </span>
                        </div>
                        <a
                          href={episodeVideoUrl}
                          download={`episode-${selectedEpisode?.episode_number || 1}.mp4`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-text)] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Episode MP4
                        </a>
                      </div>
                      <video
                        controls
                        src={episodeVideoUrl}
                        className="w-full max-h-[420px] rounded-xl bg-black border border-[var(--s-border)]"
                      />
                    </section>
                  )}
                  {scenes.map((sc) => {
                  const sceneShots = shots
                    .filter((sh) => sh.scene_id === sc.id)
                    .sort((a, b) => a.shot_number - b.shot_number);
                  const isGenerating = generatingSceneId === sc.id;

                  return (
                    <section
                      key={sc.id}
                      className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s-border)] pb-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className="w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-bold"
                            style={{
                              backgroundColor: "var(--s-accent-soft)",
                              borderColor: "var(--s-accent-border)",
                              color: "var(--s-accent)",
                            }}
                          >
                            {sc.scene_number}
                          </span>
                          <div>
                            <h3 className="font-semibold text-sm text-[var(--s-text)]">
                              {sc.title}
                            </h3>
                            <p className="text-[11px] text-[var(--s-muted)]">
                              {sceneShots.length}{" "}
                              {sceneShots.length === 1 ? "shot" : "shots"}{" "}
                              planned
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleCompileSceneVideo(sc)}
                            disabled={compilingSceneId === sc.id}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-text)] transition-colors disabled:opacity-50"
                          >
                            {compilingSceneId === sc.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Film
                                className="w-3.5 h-3.5"
                                style={{ color: "var(--s-accent)" }}
                              />
                            )}
                            {compilingSceneId === sc.id
                              ? "Compiling MP4..."
                              : sc.rendered_video_url
                                ? "Re-Compile MP4"
                                : "Compile Scene MP4"}
                          </button>
                          <button
                            onClick={() => openCreateShotModal(sc.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-xs font-medium text-[var(--s-text)] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Shot
                          </button>
                          <button
                            onClick={() => handleAutoGenerateShots(sc)}
                            disabled={isGenerating}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                            style={{
                              background:
                                "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                              color: "var(--s-accent-fg)",
                            }}
                          >
                            {isGenerating ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <StudioWandIcon className="w-3.5 h-3.5" />
                            )}
                            {isGenerating
                              ? "Generating..."
                              : sceneShots.length > 0
                                ? "Regenerate Shots"
                                : "Auto-Generate Shots"}
                          </button>
                        </div>
                      </div>

                      {sc.rendered_video_url && (
                        <div className="rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-accent-border)] p-4 space-y-3 shadow-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-xs font-semibold flex items-center gap-2"
                                style={{ color: "var(--s-accent)" }}
                              >
                                <Film className="w-4 h-4" />
                                Compiled Scene Video
                              </span>
                              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--s-surface)] border border-[var(--s-border)] text-[var(--s-muted)]">
                                MP4 Ready
                              </span>
                            </div>
                            <a
                              href={sc.rendered_video_url}
                              download={`scene-${sc.scene_number}.mp4`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[11px] font-medium text-[var(--s-text)] transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download MP4
                            </a>
                          </div>
                          <video
                            controls
                            src={sc.rendered_video_url}
                            className="w-full max-h-[380px] rounded-xl bg-black border border-[var(--s-border)]"
                          />
                        </div>
                      )}

                      {sceneShots.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--s-border)] p-8 text-center text-xs text-[var(--s-muted)]">
                          No shots yet for Scene {sc.scene_number}. Click{" "}
                          <span className="font-semibold text-[var(--s-text)]">
                            Auto-Generate Shots
                          </span>{" "}
                          to compose a 3-shot sequence from your scene direction, environment, and character prompts.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {sceneShots.map((sh) => {
                            const isRendering = renderingShotId === sh.id;
                            return (
                              <div
                                key={sh.id}
                                className="group rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-4 flex flex-col justify-between gap-3.5 shadow-sm hover:shadow-md transition-all"
                              >
                                <div className="space-y-3">
                                  {/* 16:9 Rendered Storyboard Frame */}
                                  <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-[var(--s-surface)] border border-[var(--s-border)] flex items-center justify-center">
                                    {sh.rendered_image_url ? (
                                      <>
                                        <img
                                          src={sh.rendered_image_url}
                                          alt={`Shot ${sh.shot_number} frame`}
                                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                        />
                                        <button
                                          onClick={() =>
                                            handleRenderShotFrame(sh)
                                          }
                                          disabled={isRendering}
                                          className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-white hover:bg-black/90 transition-colors disabled:opacity-50"
                                        >
                                          {isRendering ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : (
                                            <StudioSparkleIcon className="w-3.5 h-3.5 text-amber-400" />
                                          )}
                                          {isRendering
                                            ? "Rendering..."
                                            : "Re-Render"}
                                        </button>
                                      </>
                                    ) : (
                                      <div className="flex flex-col items-center gap-2 p-4 text-center">
                                        <ImageIcon className="w-6 h-6 text-[var(--s-muted)] opacity-50" />
                                        <button
                                          onClick={() =>
                                            handleRenderShotFrame(sh)
                                          }
                                          disabled={isRendering}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all disabled:opacity-50"
                                          style={{
                                            background:
                                              "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                                            color: "var(--s-accent-fg)",
                                          }}
                                        >
                                          {isRendering ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : (
                                            <Sparkles className="w-3 h-3" />
                                          )}
                                          {isRendering
                                            ? "Rendering Frame..."
                                            : "Render Frame"}
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="text-[10px] font-bold px-2 py-0.5 rounded-md border flex-shrink-0"
                                        style={{
                                          backgroundColor: "var(--s-accent-soft)",
                                          borderColor: "var(--s-accent-border)",
                                          color: "var(--s-accent)",
                                        }}
                                      >
                                        Shot {sc.scene_number}
                                        {String.fromCharCode(64 + sh.shot_number)}
                                      </span>
                                      <span className="text-xs font-semibold text-[var(--s-text)] truncate">
                                        {sh.shot_type}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1 opacity-65 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                      <button
                                        onClick={() => openEditShotModal(sh)}
                                        className="p-1 rounded-md text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface)] transition-colors"
                                        title="Edit shot"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteShot(sh)}
                                        className="p-1 rounded-md text-[var(--s-muted)] hover:text-rose-400 hover:bg-[var(--s-surface)] transition-colors"
                                        title="Delete shot"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--s-muted)]">
                                    {sh.camera_angle && (
                                      <span className="px-2 py-0.5 rounded-md bg-[var(--s-surface)] border border-[var(--s-border)]">
                                        {sh.camera_angle}
                                      </span>
                                    )}
                                    {sh.camera_movement && (
                                      <span className="px-2 py-0.5 rounded-md bg-[var(--s-surface)] border border-[var(--s-border)]">
                                        {sh.camera_movement}
                                      </span>
                                    )}
                                    {sh.duration_seconds && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono bg-[var(--s-surface)] border border-[var(--s-border)]">
                                        <Clock className="w-2.5 h-2.5" />
                                        00:{String(sh.duration_seconds).padStart(2, "0")}s
                                      </span>
                                    )}
                                  </div>

                                  {sh.visual_description && (
                                    <p className="text-xs text-[var(--s-text)] leading-relaxed">
                                      {sh.visual_description}
                                    </p>
                                  )}
                                </div>

                                {sh.compiled_prompt && (
                                  <div className="pt-2.5 border-t border-[var(--s-border)]">
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span
                                        className="text-[10px] font-semibold uppercase tracking-wider"
                                        style={{ color: "var(--s-accent)" }}
                                      >
                                        Compiled AI Prompt
                                      </span>
                                      <button
                                        onClick={() =>
                                          handleCopyPrompt(
                                            sh.compiled_prompt || ""
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[10px] font-medium text-[var(--s-muted)] hover:text-[var(--s-text)] transition-colors"
                                      >
                                        <Copy className="w-3 h-3" />
                                        Copy
                                      </button>
                                    </div>
                                    <div className="max-h-28 overflow-y-auto overscroll-contain bg-[var(--s-surface)] p-2.5 pr-2 rounded-lg border border-[var(--s-border)] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--s-border)] hover:[&::-webkit-scrollbar-thumb]:bg-[var(--s-accent-border)]">
                                      <p className="text-[11px] text-[var(--s-muted)] leading-relaxed font-mono whitespace-pre-wrap break-words">
                                        {sh.compiled_prompt}
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Episode Modal */}
      {isEpModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--s-border)]">
              <h3 className="text-sm font-semibold text-[var(--s-text)]">
                New Episode
              </h3>
              <button
                onClick={() => setIsEpModalOpen(false)}
                className="text-[var(--s-muted)] hover:text-[var(--s-text)] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEpisode} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Episode Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder={`e.g. Episode ${episodes.length + 1}: The Confrontation`}
                  value={newEpTitle}
                  onChange={(e) => setNewEpTitle(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Synopsis
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional episode summary..."
                  value={newEpSynopsis}
                  onChange={(e) => setNewEpSynopsis(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEpModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingEp}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {creatingEp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Episode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Scene Direction Editor Modal */}
      {editingScene && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--s-border)]">
              <div>
                <h3 className="text-sm font-semibold text-[var(--s-text)]">
                  Scene {editingScene.scene_number} Direction
                </h3>
                <p className="text-[11px] text-[var(--s-muted)] mt-0.5">
                  {editingScene.title}
                </p>
              </div>
              <button
                onClick={() => setEditingScene(null)}
                className="text-[var(--s-muted)] hover:text-[var(--s-text)] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSceneDirection} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Linked Set / Environment
                </label>
                <select
                  value={sceneEnvironmentId}
                  onChange={(e) => setSceneEnvironmentId(e.target.value)}
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                >
                  <option value="">No environment linked</option>
                  {environments.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.name}
                      {env.time_period ? ` (${env.time_period})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Emotional Tone
                </label>
                <input
                  type="text"
                  value={sceneTone}
                  onChange={(e) => setSceneTone(e.target.value)}
                  placeholder="e.g. Tense / Reverent / Dramatic"
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Camera Instructions
                </label>
                <textarea
                  rows={2}
                  value={sceneCamera}
                  onChange={(e) => setSceneCamera(e.target.value)}
                  placeholder="e.g. Low-angle tracking shot slowly pushing toward David..."
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Lighting Instructions
                </label>
                <textarea
                  rows={2}
                  value={sceneLighting}
                  onChange={(e) => setSceneLighting(e.target.value)}
                  placeholder="e.g. Golden sunrise rim light cutting through valley mist..."
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Audio &amp; Score Cues
                </label>
                <textarea
                  rows={2}
                  value={sceneAudio}
                  onChange={(e) => setSceneAudio(e.target.value)}
                  placeholder="e.g. Low war drums, wind howl, subtle strings swell..."
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Cast in Scene (Speaking &amp; Silent Actors)
                </label>
                {allCharacters.length === 0 ? (
                  <p className="text-[11px] text-[var(--s-muted)]">
                    No Digital Actors in your Character Bible yet.
                  </p>
                ) : (
                  <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)]">
                    {allCharacters.map((ch) => {
                      const checked = sceneCharacterIds.includes(ch.id);
                      const roleMatch = productionCast.find(
                        (pc) => pc.character_id === ch.id
                      );
                      return (
                        <label
                          key={ch.id}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border transition-colors ${
                            checked
                              ? "bg-[var(--s-accent-soft)] border-[var(--s-accent-border)] text-[var(--s-text)]"
                              : "bg-[var(--s-surface)] border-[var(--s-border)] text-[var(--s-muted)] hover:text-[var(--s-text)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSceneCharacter(ch.id)}
                            className="accent-[var(--s-accent)]"
                          />
                          <span className="truncate font-medium">
                            {ch.name}
                          </span>
                          {roleMatch?.role_in_production && (
                            <span className="text-[9px] uppercase text-[var(--s-accent)] truncate">
                              ({roleMatch.role_in_production})
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingScene(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingScene}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {savingScene && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Save Direction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Shot Modal */}
      {shotModalSceneId && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--s-surface)] border border-[var(--s-border)] rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--s-border)]">
              <h3 className="text-sm font-semibold text-[var(--s-text)]">
                {editingShot
                  ? `Edit Shot ${editingShot.shot_number}`
                  : "Add Storyboard Shot"}
              </h3>
              <button
                onClick={() => setShotModalSceneId(null)}
                className="text-[var(--s-muted)] hover:text-[var(--s-text)] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveShot} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Shot Framing
                  </label>
                  <select
                    value={shotType}
                    onChange={(e) => setShotType(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="Wide Establishing">Wide Establishing</option>
                    <option value="Full Shot">Full Shot</option>
                    <option value="Medium Shot">Medium Shot</option>
                    <option value="Close-Up">Close-Up</option>
                    <option value="Extreme Close-Up">Extreme Close-Up</option>
                    <option value="Over-the-Shoulder">Over-the-Shoulder</option>
                    <option value="Aerial / Drone">Aerial / Drone</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Duration (seconds)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="120"
                    value={shotDuration}
                    onChange={(e) => setShotDuration(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Camera Angle
                  </label>
                  <input
                    type="text"
                    value={shotAngle}
                    onChange={(e) => setShotAngle(e.target.value)}
                    placeholder="e.g. Low Angle, Eye Level"
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Camera Movement
                  </label>
                  <input
                    type="text"
                    value={shotMovement}
                    onChange={(e) => setShotMovement(e.target.value)}
                    placeholder="e.g. Slow Push-In, Static"
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Visual Action Description
                </label>
                <textarea
                  rows={2}
                  value={shotVisual}
                  onChange={(e) => setShotVisual(e.target.value)}
                  placeholder="Describe what happens in this shot..."
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                  Compiled AI Prompt (leave blank on new shot to auto-compile)
                </label>
                <textarea
                  rows={3}
                  value={shotPrompt}
                  onChange={(e) => setShotPrompt(e.target.value)}
                  placeholder="Auto-compiled from Scene, Environment & Character Bible..."
                  className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs font-mono text-[var(--s-text)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShotModalSceneId(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--s-muted)] hover:text-[var(--s-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingShot}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {savingShot && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  {editingShot ? "Save Shot" : "Create Shot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
