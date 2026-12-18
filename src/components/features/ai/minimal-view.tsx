"use client";

import { useEffect, useRef, useMemo, type KeyboardEvent } from "react";
import { useFocusOnSignal } from "./use-chat-trigger";
import { m } from "framer-motion";
import { X, ArrowRight, Maximize2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAnalytics } from "@/hooks/use-analytics";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import {
  parseContent,
  parseMediaTags,
  toChatText,
  toQuestionText,
  getDataFetchIds,
  type ParsedMediaTag,
} from "@/lib/ai/parse-media-tags";
import { TuneTagSlot } from "./tune-tag-slot";
import { stripTuneTag } from "./tune-tag-text";
import { ChatRatings, ChatTrailer, ChatWatchOptions, PersonChip, useTagData } from "./chat-tags";
import { SourceChip } from "./source-chip";
import { GlowContainer, PulsingSpark, BottomGlow } from "./ai-animations";
import { PosterCardLarge } from "./poster-card-large";
import { CARD_WIDTH, CARD_HEIGHT, TRANSITION_EASE, type MinimalViewProps } from "./types";
import { useCueVoice } from "./voice/cue-voice";
import {
  CueHeading,
  ICON_BUTTON,
  VoiceNotice,
  VoiceRepliesToggle,
  VoiceStage,
  iconTone,
  voicePlaceholder,
} from "./voice/voice-controls";
import { ComposerActions } from "./voice/composer-actions";

const HEADER_BUTTON = cn(ICON_BUTTON, iconTone("dark"));
const INPUT =
  "min-w-0 flex-1 px-4 py-2.5 text-sm rounded-full bg-white/5 text-white placeholder:text-white/40 border border-white/15 hover:border-white/25 focus:outline-none focus:border-brand/50 focus:bg-white/10 disabled:opacity-50 transition-colors duration-200";
/** While voice chat is on the panel border carries the brand (DESIGN.md → Cue voice stage). */
const panelBorder = (live: boolean) => (live ? "border-brand/35" : "border-white/20");

/** Window controls: [New] [Speaker] [Expand] [X]. New only when a conversation exists. */
function CompactControls({ onReset, onExpand, onDismiss }: { onReset?: () => void; onExpand: () => void; onDismiss: () => void }) {
  return (
    <div className="-mr-2 flex shrink-0 items-center">
      {onReset && (
        <button type="button" onClick={onReset} data-testid="ai-new-chat-btn" className={HEADER_BUTTON} title="New chat" aria-label="New chat">
          <RotateCcw className="size-4" />
        </button>
      )}
      <VoiceRepliesToggle tone="dark" />
      <button type="button" onClick={onExpand} data-testid="ai-expand-btn" className={HEADER_BUTTON} title="Expand" aria-label="Expand">
        <Maximize2 className="size-4" />
      </button>
      <button type="button" onClick={onDismiss} data-testid="ai-close-btn" className={HEADER_BUTTON} title="Close" aria-label="Close">
        <X className="size-4" />
      </button>
    </div>
  );
}

// =============================================================================
// Utilities
// =============================================================================

function extractCompleteMediaTags(content: string): ParsedMediaTag[] {
  return parseMediaTags(content);
}

function hasPartialTag(content: string): boolean {
  const partialTagRegex = /\[(MOVIE|SERIES):[^\]]*$/i;
  return partialTagRegex.test(content);
}

// =============================================================================
// MinimalView Component
// =============================================================================

export function MinimalView({
  messages,
  isLoading,
  input,
  onInputChange,
  onSend,
  onExpand,
  onDismiss,
  onReset,
  prompts,
  featuredPrompt,
  onPromptClick,
  pendingNavigation,
  onNavigate,
  focusSignal,
}: MinimalViewProps) {
  const { trackAIChatSubmit } = useAnalytics();
  const voice = useCueVoice();
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOnSignal(inputRef, focusSignal);

  // The question this answer is for: shown above it, so the compact view reads
  // as a conversation (before, the question vanished once sent).
  const lastUserMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "user") return messages[i];
    }
    return null;
  }, [messages]);

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return messages[i];
    }
    return null;
  }, [messages]);

  const isWaitingForResponse = lastAssistantMessage?.isStreaming && !lastAssistantMessage?.content;

  const { mediaTags, cleanText, parsedContent, dataFetchIds, isReceivingTag } = useMemo(() => {
    // `[TUNE:…]` renders as its own pill (tune-pill.tsx), never as text.
    const content = stripTuneTag(lastAssistantMessage?.content || "");
    if (!content) {
      return {
        mediaTags: [],
        cleanText: "",
        parsedContent: null,
        dataFetchIds: { movieIds: [], seriesIds: [], personIds: [], trailerMovieIds: [], trailerSeriesIds: [] },
        isReceivingTag: false,
      };
    }

    const isStreaming = lastAssistantMessage?.isStreaming ?? false;
    const completeMediaTags = extractCompleteMediaTags(content);
    const receivingPartialTag = isStreaming && hasPartialTag(content);
    const parsed = parseContent(content);
    const fetchIds = getDataFetchIds(content);

    const stripped = toChatText(content);

    const isSubstantial = stripped.length > 3 && /[a-zA-Z]/.test(stripped);

    return {
      mediaTags: completeMediaTags,
      cleanText: isSubstantial ? stripped : "",
      parsedContent: parsed,
      dataFetchIds: fetchIds,
      isReceivingTag: receivingPartialTag,
    };
  }, [lastAssistantMessage]);

  const { data: tagData, isLoading: isTagDataLoading } = useTagData(
    dataFetchIds.movieIds,
    dataFetchIds.seriesIds,
    dataFetchIds.personIds,
    dataFetchIds.trailerMovieIds,
    dataFetchIds.trailerSeriesIds
  );

  const hasInlineTags = useMemo(() => {
    if (!parsedContent) return false;
    return parsedContent.allTags.some(
      (tag) =>
        tag.kind === "ratings" ||
        tag.kind === "watch" ||
        tag.kind === "person" ||
        tag.kind === "trailer" ||
        tag.kind === "source"
    );
  }, [parsedContent]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim()) trackAIChatSubmit(input);
      onSend();
    }
    if (e.key === "Escape") onDismiss();
  };

  const hasConversation = messages.length > 0;
  const live = voice?.mode === "live";
  const keyboardHeight = useKeyboardInset();
  const send = () => {
    if (input.trim()) trackAIChatSubmit(input);
    onSend();
  };

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Calculate bottom position accounting for keyboard (iOS only — see hook)
  const bottomPosition =
    keyboardHeight > 0
      ? keyboardHeight + 8 // 8px above keyboard
      : undefined; // Use CSS default

  return (
    <m.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.98 }}
      transition={{ duration: 0.25, ease: TRANSITION_EASE }}
      className={cn(
        "fixed inset-x-0 flex flex-col items-center z-50 pointer-events-none",
        keyboardHeight === 0 && "bottom-20 md:bottom-6" // Above bottom nav on mobile (when no keyboard)
      )}
      style={bottomPosition ? { bottom: bottomPosition } : undefined}
    >
      {/* Bottom glow when loading */}
      <BottomGlow isActive={isLoading} />

      {!hasConversation ? (
        // Empty state - show input + quick prompts
        <GlowContainer isActive={isLoading} borderRadius={16}>
          <div
            className={cn(
              "relative px-6 py-4 rounded-2xl pointer-events-auto",
              "bg-black backdrop-blur-md",
              "border transition-colors duration-200",
              panelBorder(live),
              "ai-container-shadow"
            )}
          >
            <div className="w-[50vw] min-w-[340px] max-w-[550px] flex flex-col gap-3">
              {/* What this is: an AI you can type or talk to */}
              <div className="flex items-center justify-between gap-3 pb-1">
                <CueHeading tone="dark" />
                <CompactControls onExpand={onExpand} onDismiss={onDismiss} />
              </div>

              {/* Featured prompt */}
              {featuredPrompt && (
                <div className="flex justify-center">
                  <button
                    onClick={() => onPromptClick(featuredPrompt.message)}
                    disabled={isLoading}
                    data-testid="ai-featured-prompt"
                    title={featuredPrompt.text}
                    className={cn(
                      // Full question, up to two balanced lines (never a hard character cut).
                      "max-w-full px-4 py-2 text-sm leading-snug rounded-3xl text-balance",
                      "bg-brand/25 hover:bg-brand/35",
                      "text-brand hover:text-brand",
                      "border border-brand/40 hover:border-brand/60",
                      "font-medium transition-all duration-200",
                      "disabled:opacity-50"
                    )}
                  >
                    <span className="line-clamp-2">{featuredPrompt.text}</span>
                  </button>
                </div>
              )}

              {/* Quick prompts */}
              <div className="flex flex-wrap gap-2 justify-center" data-testid="ai-quick-prompts">
                {prompts
                  .filter((p) => p.text !== featuredPrompt?.text)
                  .slice(0, featuredPrompt ? 3 : 4)
                  .map((prompt, idx) => (
                    <button
                      key={prompt.text}
                      onClick={() => onPromptClick(prompt.message)}
                      disabled={isLoading}
                      data-testid={`ai-prompt-${idx}`}
                      title={prompt.text}
                      className={cn(
                        // Chips share the row and wrap to two lines instead of truncating.
                        "flex-1 basis-40 min-w-0 max-w-full px-3.5 py-1.5 text-xs leading-snug rounded-2xl",
                        "bg-white/10 hover:bg-white/20",
                        "text-white/90 hover:text-white",
                        "border border-white/15 hover:border-white/25",
                        "transition-all duration-200",
                        "disabled:opacity-50"
                      )}
                    >
                      <span className="line-clamp-2">{prompt.text}</span>
                    </button>
                  ))}
              </div>

              <VoiceStage tone="dark" size="dock" lampSize={56} />

              {/* Input row: input · mic · primary */}
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => onInputChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={voicePlaceholder(voice, "Ask Cue about movies...")}
                  disabled={isLoading}
                  data-testid="ai-chat-input"
                  className={INPUT}
                />
                <ComposerActions tone="dark" hasText={!!input.trim()} disabled={isLoading} onSend={send} />
              </div>
              <VoiceNotice tone="dark" />
            </div>
          </div>
        </GlowContainer>
      ) : (
        // Response content - two separate containers
        <div className="flex flex-col items-center gap-3 pointer-events-none">
          {/* Poster cards container - sizes to fit cards */}
          {(mediaTags.length > 0 || isReceivingTag) && (
            <m.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={cn(
                "rounded-2xl pointer-events-auto",
                "bg-black backdrop-blur-md",
                "border border-white/20",
                "ai-container-shadow",
                "overflow-x-auto scrollbar-hide",
                "max-w-[90vw]"
              )}
              data-testid="ai-poster-cards"
            >
              <div className="flex gap-4 py-5 px-6">
                {mediaTags.map((tag, index) => (
                  <m.div
                    key={`${tag.type}-${tag.id ?? tag.title}-${index}`}
                    initial={{ opacity: 0, y: 30, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.4,
                      delay: index * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <PosterCardLarge tag={tag} />
                  </m.div>
                ))}
                {isReceivingTag && (
                  <m.div
                    key="loading-placeholder"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                  >
                    <div
                      className="rounded-xl bg-white/5 border border-white/10 flex items-center justify-center"
                      style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
                    >
                      <PulsingSpark size={24} />
                    </div>
                  </m.div>
                )}
              </div>
            </m.div>
          )}

          {/* Text + input container - independent width */}
          <GlowContainer isActive={isLoading} borderRadius={16}>
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: mediaTags.length > 0 ? 0.1 : 0 }}
              className={cn(
                "rounded-2xl pointer-events-auto",
                "bg-black backdrop-blur-md",
                "border transition-colors duration-200",
                panelBorder(live),
                "ai-container-shadow",
                // Live: a fixed width so the dock under the text does not make the panel jump.
                // Capped so the answer keeps a readable line length (it ran to 70vw).
                live ? "w-[90vw] sm:w-[550px] sm:max-w-[70vw]" : "w-[90vw] sm:w-fit sm:min-w-[440px] sm:max-w-[min(70vw,600px)]"
              )}
            >
              <div
                className="px-5 pt-3 pb-4 flex flex-col"
                data-testid="ai-response-container"
              >
                <div className="flex items-center justify-between gap-3">
                  <CueHeading tone="dark" compact as="span" />
                  <CompactControls onReset={onReset} onExpand={onExpand} onDismiss={onDismiss} />
                </div>
                <div className="w-full flex flex-col gap-3 items-stretch pt-1">
                  {/* The question and the full reply show in voice chat too: the transcript. */}
                  {lastUserMessage && (
                    <p
                      className="max-w-full self-end rounded-2xl rounded-br-md bg-white/10 px-3.5 py-2 text-sm text-white/85 max-h-32 overflow-y-auto scrollbar-hide whitespace-pre-line"
                      data-testid="ai-last-question"
                    >
                      {toQuestionText(lastUserMessage.content)}
                    </p>
                  )}
                  {/* Response text with inline tags */}
                  {lastAssistantMessage ? (
                    isWaitingForResponse ? (
                      !live && (
                        <div className="flex items-center justify-center py-2">
                          <PulsingSpark size={24} />
                        </div>
                      )
                    ) : (
                      <>
                        {cleanText && (
                          <m.p
                            // Left-aligned. Normal answers show in full; only long ones (past ~20rem) scroll,
                            // with the scrollbar hidden. Expand shows everything.
                            className="max-h-[min(45dvh,20rem)] overflow-y-auto scrollbar-hide text-sm text-white leading-relaxed text-left font-medium whitespace-pre-line"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.2 }}
                            data-testid="ai-response-text"
                          >
                            {cleanText}
                          </m.p>
                        )}
                        {lastAssistantMessage && (
                          <TuneTagSlot content={lastAssistantMessage.content} messageId={lastAssistantMessage.id} isStreaming={lastAssistantMessage.isStreaming ?? false} fresh={lastAssistantMessage.live ?? false} />
                        )}
                        {hasInlineTags && parsedContent && (
                          <div className="flex flex-wrap items-center gap-2">
                            {parsedContent.allTags.map((tag, idx) => {
                              if (tag.kind === "ratings") {
                                const data =
                                  tag.mediaType === "movie"
                                    ? tagData.movies[tag.id]
                                    : tagData.series[tag.id];
                                return (
                                  <ChatRatings
                                    key={`ratings-${tag.id}-${idx}`}
                                    tag={tag}
                                    data={data}
                                    isLoading={isTagDataLoading}
                                  />
                                );
                              }
                              if (tag.kind === "watch") {
                                const data =
                                  tag.mediaType === "movie"
                                    ? tagData.movies[tag.id]
                                    : tagData.series[tag.id];
                                return (
                                  <ChatWatchOptions
                                    key={`watch-${tag.id}-${idx}`}
                                    tag={tag}
                                    data={data}
                                    isLoading={isTagDataLoading}
                                  />
                                );
                              }
                              if (tag.kind === "person") {
                                const data = tag.id ? tagData.persons[tag.id] : null;
                                return (
                                  <PersonChip
                                    key={`person-${tag.id ?? tag.name}-${idx}`}
                                    tag={tag}
                                    data={data}
                                    isLoading={isTagDataLoading && !!tag.id}
                                  />
                                );
                              }
                              if (tag.kind === "trailer") {
                                return (
                                  <ChatTrailer
                                    key={`trailer-${tag.mediaType}-${tag.id}-${idx}`}
                                    tag={tag}
                                    trailerData={tagData.trailers[`${tag.mediaType}:${tag.id}`]}
                                    isLoading={isTagDataLoading}
                                  />
                                );
                              }
                              // A web link Cue cites ([SOURCE:url|title]): its text is stripped, so the chip IS the link.
                              if (tag.kind === "source") {
                                return <SourceChip key={`source-${tag.url}-${idx}`} tag={tag} />;
                              }
                              return null;
                            })}
                          </div>
                        )}
                      </>
                    )
                  ) : isLoading && !live ? (
                    <div className="flex items-center justify-center py-2">
                      <PulsingSpark size={24} />
                    </div>
                  ) : null}

                  {/* Navigation prompt */}
                  {pendingNavigation && (
                    <div className="flex justify-center">
                      <button
                        onClick={onNavigate}
                        className={cn(
                          "flex items-center gap-2 px-3 py-1.5 rounded-full",
                          "bg-brand/20 hover:bg-brand/30",
                          "text-sm font-medium text-brand",
                          "border border-brand/30 transition-colors duration-200"
                        )}
                      >
                        Go to page
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <VoiceStage tone="dark" size="dock" lampSize={56} />

                  {/* Input row: input · mic · primary */}
                  <div className="flex items-center gap-1.5 w-full">
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => onInputChange(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={voicePlaceholder(voice, "Ask Cue something else...")}
                      disabled={isLoading}
                      data-testid="ai-chat-input"
                      className={INPUT}
                    />
                    <ComposerActions tone="dark" hasText={!!input.trim()} disabled={isLoading} onSend={send} />
                  </div>
                  <VoiceNotice tone="dark" />
                </div>
              </div>
            </m.div>
          </GlowContainer>
        </div>
      )}
    </m.div>
  );
}
