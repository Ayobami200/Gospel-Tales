import React from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Play, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SESSION_COOKIE_NAME } from "@/lib/session";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import {
  GospelTalesLogoMark,
  SlateReelIcon,
  ScriptQuillIcon,
  CharacterCastIcon,
  EnvironmentSetIcon,
  StudioSparkleIcon,
  StudioMicIcon,
  StudioWandIcon,
} from "@/components/ui/StudioIcons";

async function checkValidSession(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cookieStore = await cookies();
  const expiryRaw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const expiryTs = expiryRaw ? Number(expiryRaw) : 0;
  return Boolean(user) && Number.isFinite(expiryTs) && expiryTs > Date.now();
}

export default async function Home() {
  const hasValidSession = await checkValidSession();

  const pipelineStages = [
    {
      step: "01",
      title: "Screenplay Ingestion",
      description:
        "Author or paste Fountain scripts. Automatically parse scene headings, action beats, emotional tones, and dialogue.",
      icon: ScriptQuillIcon,
    },
    {
      step: "02",
      title: "Character & Locations Bibles",
      description:
        "Maintain unified wardrobe prompts, voice profiles, and reusable ancient sets across every episode.",
      icon: CharacterCastIcon,
    },
    {
      step: "03",
      title: "Storyboard & Shot Prompts",
      description:
        "Auto-compose establishing, medium, and close-up shots with compiled AI prompts per camera angle.",
      icon: SlateReelIcon,
    },
    {
      step: "04",
      title: "Frames & Neural Voiceovers",
      description:
        "Render 16:9 storyboard frames and generate multi-voice dialogue audio directly in the studio.",
      icon: EnvironmentSetIcon,
    },
  ];

  const showcaseGallery = [
    {
      src: "/images/cover-film.jpg",
      label: "Feature Films",
      caption: "Theatrical pacing & lighting",
      tag: "CINEMA",
    },
    {
      src: "/images/cover-series.jpg",
      label: "Episodic Series",
      caption: "Multi-episode arcs & acts",
      tag: "SERIES",
    },
    {
      src: "/images/characters-banner.jpg",
      label: "Character Bible",
      caption: "Cast prompts & voice IDs",
      tag: "CAST",
    },
    {
      src: "/images/environments-banner.jpg",
      label: "Locations Bible",
      caption: "Reusable worldbuilding sets",
      tag: "SETS",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--s-bg)] text-[var(--s-text)] flex flex-col transition-colors duration-300">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-16 bg-[var(--s-surface)]/85 backdrop-blur-xl border-b border-[var(--s-border)] px-6 md:px-12 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg ring-1 ring-white/20 group-hover:scale-105 group-hover:rotate-3 transition-transform duration-300"
            style={{
              background:
                "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
              color: "var(--s-accent-fg)",
            }}
          >
            <GospelTalesLogoMark className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-base tracking-tight text-[var(--s-text)]">
              GospelTales
            </span>
            <span
              className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border font-semibold"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                borderColor: "var(--s-accent-border)",
                color: "var(--s-accent)",
              }}
            >
              Studio
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <ThemeSwitcher compact />

          {hasValidSession ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs shadow-lg hover:scale-[1.02] transition-all"
              style={{
                background:
                  "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                color: "var(--s-accent-fg)",
              }}
            >
              Open Studio
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl border border-[var(--s-border)] bg-[var(--s-surface-2)] hover:border-[var(--s-accent-border)] text-xs font-semibold text-[var(--s-text)] transition-all"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-xs shadow-lg hover:scale-[1.02] transition-all"
                style={{
                  background:
                    "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                  color: "var(--s-accent-fg)",
                }}
              >
                Sign Up
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Full-Bleed Editorial Cinema Hero */}
      <section className="relative overflow-hidden border-b border-[var(--s-border)]">
        <img
          src="/images/studio-hero-banner.jpg"
          alt="GospelTales Animated Film Production"
          className="absolute inset-0 w-full h-full object-cover object-center scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-black/70 to-black/50" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent" />

        <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-12 py-20 md:py-28">
          <div className="max-w-2xl space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-500">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-medium text-amber-200 shadow-lg">
              <StudioSparkleIcon className="w-3.5 h-3.5 text-amber-400" />
              <span className="tracking-wide">
                Next-Generation Animation Production Suite
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.06]">
              From Sacred Script to{" "}
              <span className="font-editorial italic font-normal text-amber-400 text-5xl sm:text-6xl lg:text-[68px] tracking-normal">
                Animated Cinema
              </span>
            </h1>

            <p className="text-sm md:text-base text-zinc-300 leading-relaxed max-w-xl">
              GospelTales unifies screenplay breakdown, character &amp; location
              bibles, shot-by-shot storyboarding, and AI frame &amp; voice
              rendering in one cohesive studio command center.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              {hasValidSession ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                    color: "var(--s-accent-fg)",
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  Continue to Studio Slate
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                      color: "var(--s-accent-fg)",
                    }}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Create Studio Account
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-sm font-semibold text-white transition-all"
                  >
                    Sign In to Workspace
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </>
              )}
            </div>

            {/* Studio Specs Strip */}
            <div className="flex flex-wrap items-center gap-6 pt-5 border-t border-white/10 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                Fountain Script Parser
              </span>
              <span className="inline-flex items-center gap-2">
                <StudioWandIcon className="w-4 h-4 text-amber-400" />
                Auto-Compiled Shot Prompts
              </span>
              <span className="inline-flex items-center gap-2">
                <StudioMicIcon className="w-4 h-4 text-amber-400" />
                Neural Character Voices
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Stage Pipeline Section */}
      <section className="max-w-6xl mx-auto w-full px-6 md:px-12 py-16 md:py-22 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-xl">
            <span
              className="text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: "var(--s-accent)" }}
            >
              End-to-End Pipeline
            </span>
            <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-[var(--s-text)] mt-1.5">
              Every department,{" "}
              <span className="font-editorial italic font-normal">
                one unified slate
              </span>
            </h2>
          </div>
          <p className="text-xs md:text-sm text-[var(--s-muted)] max-w-sm leading-relaxed">
            Built for directors, scriptwriters, and animators crafting timeless
            stories at studio speed.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pipelineStages.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="group relative rounded-2xl bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] p-6 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl overflow-hidden"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div
                      className="w-11 h-11 rounded-xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3"
                      style={{
                        backgroundColor: "var(--s-accent-soft)",
                        borderColor: "var(--s-accent-border)",
                        color: "var(--s-accent)",
                      }}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-mono font-semibold text-[var(--s-muted)] opacity-75">
                      {stage.step}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-[var(--s-text)]">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-[var(--s-muted)] mt-2 leading-relaxed">
                      {stage.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Visual Showcase Strip */}
      <section className="max-w-6xl mx-auto w-full px-6 md:px-12 pb-20 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {showcaseGallery.map((item) => (
            <div
              key={item.label}
              className="group relative h-52 rounded-2xl overflow-hidden border border-[var(--s-border)] bg-black shadow-lg"
            >
              <img
                src={item.src}
                alt={item.label}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
              <span className="absolute top-3 left-3 text-[9px] font-mono font-semibold tracking-widest px-2 py-0.5 rounded bg-black/60 backdrop-blur-md border border-white/15 text-amber-300">
                {item.tag}
              </span>
              <div className="absolute bottom-4 left-4 right-4">
                <div className="text-sm font-semibold text-white">
                  {item.label}
                </div>
                <div className="text-[11px] text-zinc-300 mt-0.5">
                  {item.caption}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Footer */}
      <footer className="mt-auto border-t border-[var(--s-border)] bg-[var(--s-surface)]">
        <div className="max-w-6xl mx-auto px-6 md:px-12 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: "var(--s-accent-soft)",
                color: "var(--s-accent)",
              }}
            >
              <GospelTalesLogoMark className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--s-text)]">
                GospelTales Studio
              </div>
              <div className="text-[11px] text-[var(--s-muted)]">
                AI-powered film &amp; animation production workspace
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl border border-[var(--s-border)] bg-[var(--s-surface-2)] hover:border-[var(--s-accent-border)] text-xs font-semibold text-[var(--s-text)] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl font-semibold text-xs shadow-md transition-all"
              style={{
                background:
                  "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                color: "var(--s-accent-fg)",
              }}
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
