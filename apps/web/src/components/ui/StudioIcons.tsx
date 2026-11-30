"use client";

import React from "react";
import {
  FilmSlate,
  FilmStrip,
  Scroll,
  UsersThree,
  Mountains,
  Sparkle,
  MicrophoneStage,
  VideoCamera,
  SunHorizon,
  MagicWand,
  SlidersHorizontal,
} from "@phosphor-icons/react";

interface IconProps {
  className?: string;
}

export function GospelTalesLogoMark({ className = "w-5 h-5" }: IconProps) {
  return <FilmStrip weight="duotone" className={className} />;
}

export function SlateReelIcon({ className = "w-5 h-5" }: IconProps) {
  return <FilmSlate weight="duotone" className={className} />;
}

export function CharacterCastIcon({ className = "w-5 h-5" }: IconProps) {
  return <UsersThree weight="duotone" className={className} />;
}

export function ScriptQuillIcon({ className = "w-5 h-5" }: IconProps) {
  return <Scroll weight="duotone" className={className} />;
}

export function EnvironmentSetIcon({ className = "w-5 h-5" }: IconProps) {
  return <Mountains weight="duotone" className={className} />;
}

export function StudioSparkleIcon({ className = "w-5 h-5" }: IconProps) {
  return <Sparkle weight="duotone" className={className} />;
}

export function StudioMicIcon({ className = "w-5 h-5" }: IconProps) {
  return <MicrophoneStage weight="duotone" className={className} />;
}

export function StudioCameraIcon({ className = "w-5 h-5" }: IconProps) {
  return <VideoCamera weight="duotone" className={className} />;
}

export function StudioSunIcon({ className = "w-5 h-5" }: IconProps) {
  return <SunHorizon weight="duotone" className={className} />;
}

export function StudioWandIcon({ className = "w-5 h-5" }: IconProps) {
  return <MagicWand weight="duotone" className={className} />;
}

export function StudioClapperIcon({ className = "w-5 h-5" }: IconProps) {
  return <FilmSlate weight="duotone" className={className} />;
}

export function StudioSlidersIcon({ className = "w-5 h-5" }: IconProps) {
  return <SlidersHorizontal weight="duotone" className={className} />;
}
