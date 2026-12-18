"use client";

/**
 * Voice chat in progress: the lamp, the subtitles, and End. Loaded lazily by
 * `VoiceStage` (voice-controls.tsx) only while voice chat is on.
 *
 * - dock: a strip above the input row (whenever the conversation has messages,
 *   and always in the compact panel).
 * - hero: a centred stage in the body when voice starts on an empty conversation.
 *
 * Captions are plain DOM text. The visitor's words show their END (bottom-anchored,
 * fading out at the top) while they talk. The chat itself shows the full question
 * and the full reply in voice chat too, so the dock does not repeat Cue's words
 * (it says how to interrupt); only the hero, on an empty chat, subtitles Cue one
 * sentence at a time from the playback progress. The stage is not a live region:
 * one sr-only status announces state changes only.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { TRANSITION_EASE } from "../types";
import { useCueVoice, type CueVoiceState } from "./cue-voice";
import { DEFAULT_MAX_PIECE, sentenceAt, splitSentences } from "./caption";
import { VoiceLamp, type LampPhase } from "./voice-lamp";
import type { VoiceTone } from "./voice-controls";
import styles from "./voice-stage.module.css";

export type StageSize = "dock" | "hero";

export const STAGE_LABEL: Record<LampPhase, string> = {
  listening: "Listening",
  hearing: "Listening",
  thinking: "Thinking",
  speaking: "Cue is talking",
};

export const STAGE_HINT = {
  listening: "Just talk. Pause when you're done.",
  speaking: "Talk or tap the star to interrupt.",
} as const;

/** Rough width of one `text-sm` character, for sizing two-line subtitle pieces. */
const DOCK_CHAR_PX = 7.4;
const HERO_MAX_PIECE = 100;
const PROGRESS_POLL_MS = 150;

interface VoiceStageBodyProps {
  tone: VoiceTone;
  size: StageSize;
  /** Lamp size in px; defaults 64 (dock) / 144 (hero). */
  lampSize?: number;
}

/** Fires on sound actually playing and on sentence changes while Cue talks. */
function useSpeechPlayback(voice: CueVoiceState, pieces: readonly string[]) {
  const speakingNow = voice.liveState === "speaking";
  const [soundOn, setSoundOn] = useState(false);
  const [index, setIndex] = useState(0);
  const [prevSpeaking, setPrevSpeaking] = useState(speakingNow);
  const [prevPieces, setPrevPieces] = useState(pieces);
  if (prevSpeaking !== speakingNow) {
    setPrevSpeaking(speakingNow);
    setSoundOn(false);
    setIndex(0);
  }
  if (prevPieces !== pieces) {
    setPrevPieces(pieces);
    setIndex(0);
  }

  const { getSpeechProgress, getOutputLevel } = voice;
  useEffect(() => {
    if (!speakingNow) return;
    const poll = () => {
      const progress = getSpeechProgress();
      if (progress > 0 || getOutputLevel() >= 0.02) setSoundOn(true);
      if (progress > 0) setIndex(sentenceAt(pieces, progress));
    };
    poll();
    const id = window.setInterval(poll, PROGRESS_POLL_MS);
    return () => window.clearInterval(id);
  }, [speakingNow, getSpeechProgress, getOutputLevel, pieces]);

  return { soundOn: speakingNow && soundOn, index };
}

/** Width of the caption column, for the two-line subtitle budget and the label hint. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      setWidth((prev) => (Math.abs(prev - next) > 8 ? next : prev));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

export function VoiceStageBody({ tone, size, lampSize }: VoiceStageBodyProps) {
  const voice = useCueVoice();
  const reduced = useReducedMotion() ?? false;
  const { ref: colRef, width: colWidth } = useWidth<HTMLDivElement>();

  const maxPiece =
    size === "hero"
      ? HERO_MAX_PIECE
      : colWidth > 0
        ? Math.max(48, Math.floor((colWidth / DOCK_CHAR_PX) * 2 * 0.92))
        : DEFAULT_MAX_PIECE;
  const replyText = voice?.latestReplyText ?? "";
  const pieces = useMemo(() => splitSentences(replyText, maxPiece), [replyText, maxPiece]);

  // A stage that mounts mid-conversation is the hero → dock hand-off: fade only.
  const [swapIn] = useState(() => (voice?.liveState ?? "listening") !== "listening");

  if (!voice) return null;
  return (
    <StageInner
      voice={voice}
      tone={tone}
      size={size}
      lampSize={lampSize ?? (size === "hero" ? 144 : 64)}
      pieces={pieces}
      colRef={colRef}
      reduced={reduced}
      swapIn={swapIn}
    />
  );
}

interface StageInnerProps {
  voice: CueVoiceState;
  tone: VoiceTone;
  size: StageSize;
  lampSize: number;
  pieces: readonly string[];
  colRef: React.RefObject<HTMLDivElement | null>;
  reduced: boolean;
  swapIn: boolean;
}

function StageInner({ voice, tone, size, lampSize, pieces, colRef, reduced, swapIn }: StageInnerProps) {
  const { liveState, liveYou } = voice;
  const { soundOn, index } = useSpeechPlayback(voice, pieces);
  const dark = tone === "dark";
  const hero = size === "hero";

  // "Thinking" until sound actually plays (Polly takes a moment to arrive).
  const phase: LampPhase = liveState === "speaking" && !soundOn ? "thinking" : liveState;
  const label = STAGE_LABEL[phase];
  const lampAction =
    phase === "speaking" ? voice.interrupt : liveState === "hearing" ? voice.sendNow : undefined;
  const lampLabel = phase === "speaking" ? "Interrupt Cue" : liveState === "hearing" ? "Send now" : label;

  const cueLine = phase === "speaking" ? (pieces[index] ?? pieces[0] ?? "") : "";
  const youLine = liveYou.trim();
  const showHint = phase === "listening" || (phase === "hearing" && !youLine);

  const fg = dark ? "text-white" : "text-foreground";
  const muted = dark ? "text-white/60" : "text-muted-foreground";
  const fade = (ms: number, delay = 0) => ({
    duration: (reduced ? 150 : ms) / 1000,
    delay: reduced ? 0 : delay / 1000,
    ease: TRANSITION_EASE,
  });

  const enter = reduced || swapIn ? { opacity: 0 } : { opacity: 0, y: 8 };

  const youCaption = (
    <m.div
      key="you"
      className={cn("absolute inset-0 flex items-end", styles.fadeTop)}
      initial={{ opacity: 0 }}
      animate={{ opacity: phase === "hearing" ? 1 : 0.6, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, transition: fade(160) }}
      transition={fade(150)}
    >
      <p className={cn("w-full", fg)}>{youLine}</p>
    </m.div>
  );
  const hintCaption = (
    <m.div
      key="hint"
      // A fixed one-liner: top-anchored in hero (no gap under the label), bottom in the dock.
      className={cn("absolute inset-0 flex", hero ? "items-start" : "items-end")}
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.5 }}
      exit={{ opacity: 0, transition: fade(120) }}
      transition={fade(150)}
    >
      <p className={cn("w-full", fg)}>{STAGE_HINT.listening}</p>
    </m.div>
  );
  const cueCaption = (
    <m.div
      key={`cue-${index}`}
      className={cn("absolute inset-0 flex", hero ? "items-start justify-center" : "items-start")}
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      // Barge-in: Cue's words dim before the visitor's replace them.
      exit={{ opacity: 0.4, transition: { duration: reduced ? 0 : 0.12 } }}
      transition={reduced ? { duration: 0 } : fade(200, index === 0 ? 80 : 0)}
    >
      <p className={cn(hero ? "line-clamp-3" : "line-clamp-2", fg)}>{cueLine}</p>
    </m.div>
  );

  // In the dock the full reply is already on screen above it (the chat shows
  // every word), so while Cue talks the dock only says how to interrupt.
  const speakHintCaption = (
    <m.div
      key="speak-hint"
      className="absolute inset-0 flex items-start"
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.6 }}
      exit={{ opacity: 0, transition: fade(120) }}
      transition={fade(150)}
    >
      <p className={cn("w-full", fg)}>{STAGE_HINT.speaking}</p>
    </m.div>
  );

  const caption =
    phase === "speaking" ? (hero ? cueCaption : speakHintCaption) : showHint ? hintCaption : youCaption;

  return (
    <m.div
      className={cn(
        "relative w-full",
        hero
          ? "flex min-h-[260px] flex-col items-center justify-center gap-4 px-4 py-10 text-center"
          : cn(
              "flex min-h-[88px] items-center gap-3 overflow-hidden rounded-2xl border px-3 py-3",
              dark ? "border-white/10 bg-white/[0.04]" : "border-border/40 bg-muted/30"
            )
      )}
      data-tone={tone}
      data-size={size}
      data-testid="ai-voice-stage"
      initial={enter}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: (reduced ? 150 : 160) / 1000 } }}
      transition={fade(swapIn ? 200 : 240)}
    >
      <VoiceLamp size={lampSize} phase={phase} layout={size} onPress={lampAction} pressLabel={lampLabel} />

      {hero ? (
        <div className="relative z-10 flex w-full flex-col items-center gap-2">
          <p className={cn("text-sm font-semibold", fg)}>{label}</p>
          {phase === "speaking" && <p className={cn("text-xs", muted)}>{STAGE_HINT.speaking}</p>}
          {/* Your line: in hero it stays above Cue's sentence, at 50%, once Cue talks. */}
          {phase === "speaking" ? (
            youLine && (
              <div className={cn("flex h-5 w-full max-w-[18rem] items-end justify-center overflow-hidden text-sm leading-5 opacity-50", styles.fadeTop, fg)}>
                <p>{youLine}</p>
              </div>
            )
          ) : (
            <div className="relative h-10 w-full max-w-[18rem] overflow-hidden text-sm leading-5">
              <AnimatePresence initial={false}>{caption}</AnimatePresence>
            </div>
          )}
          {phase === "speaking" && (
            <div className="relative h-[4.75rem] w-full max-w-[20rem] overflow-hidden text-lg font-medium leading-snug">
              <AnimatePresence initial={false}>{cueCaption}</AnimatePresence>
            </div>
          )}
        </div>
      ) : (
        <div ref={colRef} className="relative z-10 min-w-0 flex-1">
          <p className={cn("truncate text-xs font-medium", muted)}>{label}</p>
          <div className="relative mt-0.5 h-10 overflow-hidden text-sm leading-5">
            <AnimatePresence initial={false}>{caption}</AnimatePresence>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={voice.stopLive}
        aria-label="End voice chat"
        title="End voice chat"
        data-testid="ai-voice-end"
        className={cn(
          "relative z-10 inline-flex shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
          hero ? "h-10 px-4" : "h-10 px-3 md:h-9",
          dark
            ? "bg-white/10 text-white hover:bg-white/20"
            : "border border-border bg-background text-foreground hover:bg-muted"
        )}
      >
        {hero ? "End voice chat" : "End"}
      </button>

      <span role="status" className="sr-only" data-testid="ai-voice-status">
        {label}
      </span>
    </m.div>
  );
}
