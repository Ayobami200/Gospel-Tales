"use client";

import React, { useEffect, useState } from "react";
import {
  HardDrive,
  Cloud,
  Film,
  Sparkles,
  CheckCircle2,
  Loader2,
  FolderOpen,
  Save,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { useToast } from "@/components/ui/toast";
import { mediaApi } from "@/lib/api";

type StorageStatus = Awaited<ReturnType<typeof mediaApi.getStorageStatus>>;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function StorageSettingsPage() {
  const { toast } = useToast();
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [backend, setBackend] = useState("local");
  const [publicUrl, setPublicUrl] = useState("");
  const [s3Endpoint, setS3Endpoint] = useState("");
  const [s3Bucket, setS3Bucket] = useState("");
  const [s3Region, setS3Region] = useState("us-east-1");
  const [videoProvider, setVideoProvider] = useState("local_ffmpeg");

  useEffect(() => {
    async function load() {
      try {
        const data = await mediaApi.getStorageStatus();
        setStatus(data);
        setBackend(data.storage_backend);
        setPublicUrl(data.public_media_base_url || "");
        setS3Endpoint(data.s3_endpoint_url || "");
        setS3Bucket(data.s3_bucket_name || "");
        setS3Region(data.s3_region || "us-east-1");
        setVideoProvider(data.video_provider || "local_ffmpeg");
      } catch (err) {
        toast({
          title: "Failed to load storage settings",
          description: err instanceof Error ? err.message : "Unexpected error",
          variant: "error",
        });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await mediaApi.updateStorageConfig({
        storage_backend: backend,
        public_media_base_url: publicUrl,
        s3_endpoint_url: s3Endpoint,
        s3_bucket_name: s3Bucket,
        s3_region: s3Region,
        video_provider: videoProvider,
      });
      setStatus(updated);
      toast({
        title: "Storage & render options saved",
        description: `Active storage: ${updated.storage_backend.toUpperCase()} · Video engine: ${updated.video_provider}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="relative z-30 h-16 bg-[var(--s-surface)]/90 backdrop-blur-md border-b border-[var(--s-border)] px-6 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <HardDrive
            className="w-4 h-4"
            style={{ color: "var(--s-accent)" }}
          />
          <h1 className="text-sm font-semibold text-[var(--s-text)]">
            Storage &amp; Render Options
          </h1>
        </div>
        <ThemeSwitcher compact />
      </header>

      <main className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl w-full mx-auto">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-[var(--s-muted)] gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading studio storage status...
          </div>
        ) : (
          <>
            {/* Live Studio Usage Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                  Active Storage
                </div>
                <div className="text-lg font-bold text-[var(--s-text)] mt-1 capitalize flex items-center gap-2">
                  {status?.storage_backend === "local" ? (
                    <FolderOpen
                      className="w-4 h-4"
                      style={{ color: "var(--s-accent)" }}
                    />
                  ) : (
                    <Cloud
                      className="w-4 h-4"
                      style={{ color: "var(--s-accent)" }}
                    />
                  )}
                  {status?.storage_backend}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                  Stored Media Files
                </div>
                <div className="text-lg font-bold text-[var(--s-text)] mt-1">
                  {status?.total_files ?? 0} files
                </div>
                <div className="text-[11px] text-[var(--s-muted)] mt-0.5">
                  {formatBytes(status?.total_bytes ?? 0)} on disk
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                  Media Breakdown
                </div>
                <div className="text-xs text-[var(--s-text)] mt-1.5 space-y-0.5">
                  <div>Refs: {status?.categories.references ?? 0}</div>
                  <div>Renders: {status?.categories.renders ?? 0} · Audio: {status?.categories.audio ?? 0}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--s-muted)]">
                  Video Engine
                </div>
                <div className="text-sm font-bold text-[var(--s-text)] mt-1 flex items-center gap-1.5">
                  <Film
                    className="w-4 h-4"
                    style={{ color: "var(--s-accent)" }}
                  />
                  {status?.video_provider}
                </div>
                <div className="text-[11px] text-[var(--s-muted)] mt-0.5">
                  Quota: {status?.max_daily_renders_per_user} renders/day
                </div>
              </div>
            </div>

            {/* Configuration Form */}
            <form
              onSubmit={handleSave}
              className="rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] p-6 space-y-6 shadow-sm"
            >
              <div>
                <h2 className="text-sm font-semibold text-[var(--s-text)] flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4"
                    style={{ color: "var(--s-accent)" }}
                  />
                  Media Storage Backend
                </h2>
                <p className="text-xs text-[var(--s-muted)] mt-1">
                  Choose where Digital Actor reference portraits, storyboard frames, voiceovers, and compiled MP4 videos are stored and served.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                  {[
                    {
                      id: "local",
                      title: "Local Studio Disk",
                      desc: "Free ($0.00) storage in apps/api/storage. Sends base64 data URIs to external AI APIs.",
                    },
                    {
                      id: "supabase",
                      title: "Supabase Storage",
                      desc: "Public/signed cloud bucket URLs for multi-user teams & external video APIs.",
                    },
                    {
                      id: "s3",
                      title: "S3 / Cloudflare R2",
                      desc: "S3-compatible object storage for high-volume MP4 renders & CDN delivery.",
                    },
                  ].map((opt) => {
                    const active = backend === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBackend(opt.id)}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          active
                            ? "bg-[var(--s-accent-soft)] border-[var(--s-accent-border)]"
                            : "bg-[var(--s-surface-2)] border-[var(--s-border)] hover:border-[var(--s-accent-border)]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[var(--s-text)]">
                            {opt.title}
                          </span>
                          {active && (
                            <CheckCircle2
                              className="w-4 h-4"
                              style={{ color: "var(--s-accent)" }}
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--s-muted)] mt-1.5 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--s-border)]">
                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Public Media Base URL (optional)
                  </label>
                  <input
                    type="url"
                    value={publicUrl}
                    onChange={(e) => setPublicUrl(e.target.value)}
                    placeholder="https://cdn.gospeltales.studio"
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] placeholder-[var(--s-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                    Default Video Generation Engine
                  </label>
                  <select
                    value={videoProvider}
                    onChange={(e) => setVideoProvider(e.target.value)}
                    className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                  >
                    <option value="local_ffmpeg">
                      Local FFmpeg Studio (Free $0.00 Ken Burns + Voice)
                    </option>
                    <option value="grok">
                      xAI Grok Imagine Video 1.5 (XAI_API_KEY)
                    </option>
                    <option value="grok_lite">
                      xAI Grok Imagine Video 1.5 Lite (XAI_API_KEY)
                    </option>
                    <option value="runway">Runway Gen-3 / Gen-4 (API Key)</option>
                    <option value="kling">Kling Video AI (API Key)</option>
                    <option value="luma">Luma Dream Machine (API Key)</option>
                    <option value="veo">Google Veo (API Key)</option>
                  </select>
                </div>

                {backend !== "local" && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                        Bucket Name
                      </label>
                      <input
                        type="text"
                        value={s3Bucket}
                        onChange={(e) => setS3Bucket(e.target.value)}
                        placeholder="gospeltales-media"
                        className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--s-muted)] mb-1.5">
                        S3 / Supabase Endpoint URL
                      </label>
                      <input
                        type="url"
                        value={s3Endpoint}
                        onChange={(e) => setS3Endpoint(e.target.value)}
                        placeholder="https://<project>.supabase.co/storage/v1/s3"
                        className="w-full bg-[var(--s-surface-2)] border border-[var(--s-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--s-text)] focus:outline-none focus:ring-2 focus:ring-[var(--s-accent-border)]"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--s-border)]">
                <span className="text-[11px] text-[var(--s-muted)] font-mono truncate max-w-md">
                  Local Root: {status?.local_root}
                </span>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {saving ? "Saving..." : "Save Storage Options"}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </>
  );
}
