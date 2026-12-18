"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import { Loader2, Mic, Square, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { AISparkIcon } from "../ai-icon";
import { useCueVoice, type CueVoiceState } from "./cue-voice";
import type { StageSize } from "./voice-stage";

/**
 * `dark`: the black compact panel and mobile drawer (white-on-black, like the
 * rest of those surfaces). `theme`: the expanded chat on semantic tokens.
 */
export type VoiceTone = "dark" | "theme";

// 40px targets on phones (DESIGN.md), 36px from md where a pointer is precise.
// The one recipe for every Cue header button and the input row's icon buttons.
export const ICON_BUTTON =
  "inline-flex size-10 md:size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60";

/** Resting colours for a ghost icon button on each surface. */
export function iconTone(tone: VoiceTone): string {
  return tone === "dark"
    ? "text-white/70 hover:text-white hover:bg-white/10"
    : "text-muted-foreground hover:text-foreground hover:bg-muted/60";
}

/** The input's placeholder while voice is busy, else `fallback`. */
export function voicePlaceholder(voice: CueVoiceState | null, fallback: string): string {
  if (voice?.dictating) return "Listening… your words appear here";
  if (voice?.transcribing) return "Finishing…";
  if (voice?.mode === "live") return "Or type a message…";
  return fallback;
}

/** A disc behind a button that grows with the mic level. */
function LevelDisc({ voice, className }: { voice: CueVoiceState; className?: string }) {
  const level = useSyncExternalStore(voice.subscribeLevel, voice.getLevel, () => 0);
  return (
    <span
      className={cn("absolute inset-0 rounded-full transition-transform duration-75", className)}
      style={{ transform: `scale(${1 + level * 0.6})` }}
      aria-hidden
    />
  );
}

/** Three bars that bounce while Cue talks (static under reduced motion). */
function TalkingBars() {
  return (
    <span className="flex h-3.5 items-end gap-[3px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[3px] origin-bottom scale-y-50 rounded-full bg-current motion-safe:animate-[cue-voice-bar_0.9s_ease-in-out_infinite]"
          style={{ height: "100%", animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

/**
 * Mic = dictation: your words stream into the text box; you send when ready.
 * While Cue reads a reply aloud (outside voice chat) the same spot stops it.
 */
export function VoiceButton({ tone, disabled }: { tone: VoiceTone; disabled?: boolean }) {
  const voice = useCueVoice();
  if (!voice || voice.mode === "live") return null;
  const { micSupported, dictating, transcribing, speaking } = voice;

  if (transcribing) {
    return (
      <button type="button" disabled aria-label="Finishing your words" title="Finishing your words" className={cn(ICON_BUTTON, "bg-brand/20 text-brand")}>
        <Loader2 className="size-4 motion-safe:animate-spin" />
      </button>
    );
  }
  if (dictating) {
    return (
      <button
        type="button"
        onClick={voice.stopDictation}
        aria-label="Stop dictating"
        aria-pressed
        title="Stop dictating"
        data-testid="ai-voice-dictating"
        className={cn(ICON_BUTTON, "relative bg-brand text-brand-foreground")}
      >
        <LevelDisc voice={voice} className="bg-brand/35" />
        <Square className="relative size-3.5 fill-current" />
      </button>
    );
  }
  if (speaking) {
    return (
      <button
        type="button"
        onClick={voice.stopSpeaking}
        aria-label="Stop Cue talking"
        title="Stop Cue talking"
        data-testid="ai-voice-stop"
        className={cn(ICON_BUTTON, "bg-brand/20 text-brand hover:bg-brand/30")}
      >
        <TalkingBars />
      </button>
    );
  }
  if (!micSupported) return null;
  return (
    <button
      type="button"
      onClick={voice.startDictation}
      disabled={disabled}
      aria-label="Dictate"
      title="Dictate (your words appear in the box)"
      data-testid="ai-voice-mic"
      className={cn(ICON_BUTTON, "disabled:opacity-40", iconTone(tone))}
    >
      <Mic className="size-4" />
    </button>
  );
}

const LazyVoiceStage = dynamic(() => import("./voice-stage").then((mod) => mod.VoiceStageBody), {
  ssr: false,
  loading: () => null,
});

/** Start loading the stage chunk early (hover or focus on a voice-chat button). */
export function preloadVoiceStage(): void {
  void import("./voice-stage");
}

/**
 * Voice chat in progress (DESIGN.md → Cue voice stage). Renders nothing unless
 * voice chat is on; then the lazily loaded lamp + subtitles + End. Each view
 * mounts exactly ONE of these and picks its `size` in JS: `hero` in the body
 * when voice starts on an empty conversation, else `dock` above the input row.
 * When voice chat ends it announces "Voice chat ended" to screen readers.
 */
export function VoiceStage({ tone, size = "dock", lampSize }: { tone: VoiceTone; size?: StageSize; lampSize?: number }) {
  const voice = useCueVoice();
  const live = voice?.mode === "live";
  const [wasLive, setWasLive] = useState(live);
  const [ended, setEnded] = useState(false);
  if (wasLive !== live) {
    setWasLive(live);
    setEnded(wasLive && !live);
  }
  return (
    <>
      <AnimatePresence>
        {live && <LazyVoiceStage key="voice-stage" tone={tone} size={size} lampSize={lampSize} />}
      </AnimatePresence>
      {!live && (
        <span role="status" className="sr-only">
          {ended ? "Voice chat ended" : ""}
        </span>
      )}
    </>
  );
}

/** Header switch: should Cue read its replies out loud (outside voice chat)? */
export function VoiceRepliesToggle({ tone }: { tone: VoiceTone }) {
  const voice = useCueVoice();
  if (!voice) return null;
  const on = voice.repliesOn;
  const label = on ? "Turn off voice replies" : "Turn on voice replies";
  return (
    <button
      type="button"
      onClick={voice.toggleReplies}
      aria-pressed={on}
      aria-label={label}
      title={label}
      data-testid="ai-voice-replies"
      className={cn(ICON_BUTTON, on ? "text-brand hover:bg-brand/15" : iconTone(tone))}
    >
      {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
    </button>
  );
}

/** One line under the input for mic and voice problems. */
export function VoiceNotice({ tone }: { tone: VoiceTone }) {
  const voice = useCueVoice();
  const text = voice?.notice;
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("text-xs text-center", !text && "sr-only", tone === "dark" ? "text-white/60" : "text-muted-foreground")}
    >
      {text ?? ""}
    </p>
  );
}

/**
 * What this panel is: Cue, an AI you can type or talk to. Used by the compact
 * panel, the expanded chat header and the mobile drawer. `compact` is the slim
 * header of the compact panel once a conversation exists (16px spark + "Cue").
 */
export function CueHeading({
  tone,
  as: Tag = "h2",
  className,
  compact = false,
}: {
  tone: VoiceTone;
  as?: "h2" | "span";
  className?: string;
  compact?: boolean;
}) {
  const voice = useCueVoice();
  const canTalk = voice?.micSupported ?? false;
  if (compact) {
    return (
      <div className={cn("flex min-w-0 items-center gap-2", className)}>
        <AISparkIcon size={16} animated={false} className="shrink-0 text-brand" />
        <Tag className={cn("text-sm font-semibold", tone === "dark" ? "text-white" : "text-foreground")}>Cue</Tag>
      </div>
    );
  }
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone === "dark" ? "bg-brand/20" : "bg-brand/15")}
        aria-hidden
      >
        <AISparkIcon size={18} className="text-brand" />
      </span>
      <div className="min-w-0 text-left">
        <Tag className={cn("block text-sm font-semibold leading-tight", tone === "dark" ? "text-white" : "text-foreground")}>
          Chat with Cue
        </Tag>
        <span className={cn("block truncate text-xs leading-snug", tone === "dark" ? "text-white/60" : "text-muted-foreground")}>
          {canTalk ? "Your AI movie guide. Type or talk." : "Your AI movie guide. Ask about any movie or show."}
        </span>
      </div>
    </div>
  );
}
