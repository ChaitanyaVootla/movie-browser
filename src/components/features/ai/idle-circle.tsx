"use client";

import { m, AnimatePresence } from "framer-motion";
import { AudioLines, MessageCircle, Lightbulb, X } from "lucide-react";
import { AISparkIcon } from "./ai-icon";
import { cn } from "@/lib/utils";
import { useAnalytics } from "@/hooks/use-analytics";
import { useCueVoice } from "./voice/cue-voice";
import { preloadVoiceStage } from "./voice/voice-controls";
import type { IdleCircleProps, PromptConfig } from "./types";

const TRANSITION_EASE = [0.4, 0, 0.2, 1] as const;

// =============================================================================
// IdleCircle: the Cue bubble (DESIGN.md → Components → Cue bubble)
// =============================================================================

/**
 * Always a labelled pill: "Ask Cue" says what it is, the waveform segment says
 * you can talk to it. Three looks: resting ("Ask Cue"), awake (a suggestion
 * slides out of the label), and conversation ("Cue" + the last question). It is
 * on every page, so nothing in it moves unless it has something to say.
 */
export function IdleCircle({
  onExpand,
  onExpandVoice,
  showPrompt,
  prompt,
  hasActiveConversation,
  lastQuestion,
  postWatch,
  onPostWatchQuestion,
  onPostWatchDismiss,
}: IdleCircleProps) {
  const { trackAIChatOpen } = useAnalytics();
  const voice = useCueVoice();

  // Post-watch mode takes priority over normal prompt cycling
  const isPostWatch = !!postWatch;
  // If there's an active conversation, clicking should restore it (no prompt)
  const isAwake = !!(showPrompt && prompt && !hasActiveConversation);
  const question = hasActiveConversation ? lastQuestion?.trim() : undefined;
  // micSupported is false on the server and the first client render, so the
  // segment appears only after mount (no hydration mismatch).
  const canTalk = !!voice?.micSupported && !!onExpandVoice;

  if (isPostWatch && postWatch) {
    return (
      <PostWatchBubble
        postWatch={postWatch}
        onQuestionClick={(message) => {
          trackAIChatOpen();
          onPostWatchQuestion?.(message);
        }}
        onDismiss={() => {
          onPostWatchDismiss?.();
        }}
      />
    );
  }

  return (
    <div
      className={cn(
        "relative flex h-10 items-center rounded-full",
        "bg-background/90 backdrop-blur-md border shadow-lg shadow-black/10",
        "transition-colors duration-200",
        isAwake ? "border-brand/40" : "border-border/50 hover:border-border",
        // Allow wider expansion for longer AI-enriched questions
        "max-w-[280px] sm:max-w-[360px] md:max-w-[50vw]"
      )}
    >
      <button
        type="button"
        onClick={() => {
          trackAIChatOpen();
          onExpand(isAwake ? (prompt as PromptConfig) : undefined);
        }}
        data-testid="ai-assistant-trigger"
        // No onKeyDown: it's a native <button>, so Enter/Space already fire
        // onClick. The old Enter/Space handler ran IN ADDITION to that click —
        // the chat opened twice and ai_chat_open was tracked twice per keypress.
        aria-label={question ? `Continue your chat with Cue: ${question}` : "Chat with Cue, the AI movie guide"}
        title="Chat with Cue, the AI movie guide"
        className={cn(
          "flex h-full min-w-0 items-center gap-2 rounded-full pl-3.5",
          canTalk ? "pr-3" : "pr-4",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
        )}
      >
        <AISparkIcon size={18} animated={false} className="shrink-0 text-brand" />
        <span
          className={cn(
            "shrink-0 text-sm font-semibold transition-colors duration-200",
            isAwake ? "text-brand" : "text-foreground"
          )}
        >
          {question ? "Cue" : "Ask Cue"}
        </span>

        {question ? (
          <span className="min-w-0 max-w-[24ch] truncate text-sm text-muted-foreground md:max-w-[36ch]" data-testid="ai-bubble-question">
            &ldquo;{question}&rdquo;
          </span>
        ) : (
          // Width grows with the CSS grid 0fr → 1fr trick (framer `layout` needs domMax).
          <span
            className="grid min-w-0 transition-[grid-template-columns] duration-[350ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
            style={{ gridTemplateColumns: isAwake ? "1fr" : "0fr" }}
            aria-hidden={!isAwake}
          >
            <span className="relative min-w-0 overflow-hidden">
              <AnimatePresence initial={false} mode="popLayout">
                {isAwake && prompt && (
                  <m.span
                    key={prompt.message}
                    className="block truncate text-sm font-medium text-foreground"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: TRANSITION_EASE }}
                  >
                    {/* prompt.message is the full question (prompt.text is cut to 25 chars). */}
                    {prompt.message}
                  </m.span>
                )}
              </AnimatePresence>
            </span>
          </span>
        )}
      </button>

      {canTalk && (
        <>
          <span className="h-5 w-px shrink-0 bg-border" aria-hidden />
          <button
            type="button"
            onClick={() => {
              trackAIChatOpen();
              // Open the chat and start voice chat in the same tap, so the mic
              // prompt and the audio unlock happen inside the user gesture.
              onExpandVoice?.();
              voice?.startLive();
            }}
            onPointerEnter={preloadVoiceStage}
            onFocus={preloadVoiceStage}
            aria-label="Talk to Cue"
            title="Talk to Cue (voice chat)"
            data-testid="ai-bubble-talk"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground",
              "transition-colors duration-200 hover:bg-muted/60 hover:text-brand",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
            )}
          >
            <AudioLines className="size-4" />
          </button>
        </>
      )}
    </div>
  );
}

// =============================================================================
// PostWatchBubble - Expanded pill with discussion prompts
// =============================================================================

interface PostWatchBubbleProps {
  postWatch: NonNullable<IdleCircleProps["postWatch"]>;
  onQuestionClick: (message: string) => void;
  onDismiss: () => void;
}

function PostWatchBubble({ postWatch, onQuestionClick, onDismiss }: PostWatchBubbleProps) {
  const questions = postWatch.questions.slice(0, 2);
  const trivia = postWatch.trivia.slice(0, 2);
  const contextSuffix = ` [About: ${postWatch.title}, TMDB ID: ${postWatch.tmdbId}]`;
  let staggerIndex = 0;

  return (
    <m.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ duration: 0.35, ease: TRANSITION_EASE }}
      className={cn(
        "relative flex flex-col gap-2.5 p-3.5 rounded-2xl",
        "bg-background/95 backdrop-blur-md",
        "border border-brand/30",
        "shadow-lg shadow-brand/10",
        "max-w-[90vw] sm:max-w-[420px]"
      )}
    >
      {/* Ambient glow */}
      <m.div
        className="absolute -inset-px rounded-2xl ring-1 ring-brand/30 shadow-[0_0_15px_3px] shadow-brand/15 pointer-events-none"
        animate={{ opacity: [0.5, 0.8, 0.5] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Header + close */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <m.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 3 }}
          >
            <AISparkIcon size={16} className="text-brand shrink-0" />
          </m.div>
          <span className="text-xs font-medium text-brand">
            Just watched {postWatch.title}?
          </span>
        </div>
        {/* 40px hit area (DESIGN.md touch target); the negative margin keeps the
            glyph where the old 22px button put it. */}
        <button
          onClick={onDismiss}
          className="-m-2.5 flex size-10 items-center justify-center rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/5 transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Trivia nuggets */}
      {trivia.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {trivia.map((t, i) => (
            <m.div
              key={`trivia-${i}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: 0.15 + staggerIndex++ * 0.08 }}
              className="flex gap-2 px-3 py-2 rounded-xl bg-brand/5 border border-brand/10"
            >
              <Lightbulb className="w-3.5 h-3.5 text-brand/70 shrink-0 mt-0.5" />
              <span className="text-xs text-foreground/70 leading-relaxed">{t}</span>
            </m.div>
          ))}
        </div>
      )}

      {/* Question pills */}
      {questions.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {questions.map((q, i) => (
            <m.button
              key={`q-${i}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: 0.15 + staggerIndex++ * 0.08 }}
              onClick={() => onQuestionClick(q + contextSuffix)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-xl text-left",
                "bg-white/5 hover:bg-brand/10 border border-white/5 hover:border-brand/20",
                "transition-colors duration-150 cursor-pointer group"
              )}
            >
              <MessageCircle className="w-3.5 h-3.5 text-muted-foreground group-hover:text-brand shrink-0 transition-colors" />
              <span className="text-xs text-foreground/80 group-hover:text-foreground transition-colors">
                {q}
              </span>
            </m.button>
          ))}
        </div>
      )}
    </m.div>
  );
}
