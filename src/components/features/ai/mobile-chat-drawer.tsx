"use client";

import { useRef, useEffect, useMemo, type KeyboardEvent } from "react";
import { useFocusOnSignal } from "./use-chat-trigger";
import Image from "next/image";
import Link from "next/link";
import { m } from "framer-motion";
import { ArrowRight, RotateCcw, ChevronDown, Film } from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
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
import { cn, getMediaPath } from "@/lib/utils";
import { CDN_IMAGE_BASE } from "@/lib/constants";
import { IS_IOS } from "@/lib/device";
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
import type { useChatStream } from "@/hooks/use-chat-stream";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import { ChatRatings, ChatTrailer, ChatWatchOptions, PersonChip, useTagData } from "./chat-tags";
import { SourceChip } from "./source-chip";
import { PulsingSpark } from "./ai-animations";

// =============================================================================
// Types & Config
// =============================================================================

interface PromptConfig {
  text: string;
  message: string;
}

const CARD_WIDTH = 120;
const CARD_HEIGHT = 180;
const HEADER_BUTTON = cn(ICON_BUTTON, iconTone("dark"));

// =============================================================================
// Utilities (shared with assistant-floaty)
// =============================================================================

function extractCompleteMediaTags(content: string): ParsedMediaTag[] {
  return parseMediaTags(content);
}

function hasPartialTag(content: string): boolean {
  const partialTagRegex = /\[(MOVIE|SERIES):[^\]]*$/i;
  return partialTagRegex.test(content);
}

// =============================================================================
// Poster Card (smaller for mobile)
// =============================================================================

function MobilePosterCard({ tag, onNavigate }: { tag: ParsedMediaTag; onNavigate?: () => void }) {
  const href =
    tag.id !== null
      ? getMediaPath(tag.type, tag.id, tag.title)
      : `/browse?q=${encodeURIComponent(tag.title)}`;
  const posterUrl = tag.id !== null ? `${CDN_IMAGE_BASE}/${tag.type}/${tag.id}/poster.webp` : null;

  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onNavigate}
      className="shrink-0 flex flex-col"
      style={{ width: CARD_WIDTH }}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-lg",
          "bg-neutral-900",
          "shadow-[0_4px_16px_rgba(0,0,0,0.5),0_8px_24px_rgba(0,0,0,0.4)]",
          "ring-1 ring-white/10"
        )}
        style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
      >
        {posterUrl ? (
          <Image
            src={posterUrl}
            alt={tag.title}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            className="object-cover"
            style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-900">
            <Film className="w-8 h-8 text-white/40" />
          </div>
        )}
      </div>
      <p className="mt-1.5 text-xs font-medium text-center text-white line-clamp-2">{tag.title}</p>
    </Link>
  );
}

// =============================================================================
// Main Mobile Chat Drawer
// =============================================================================

interface MobileChatDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  messages: ReturnType<typeof useChatStream>["messages"];
  isLoading: boolean;
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onReset: () => void;
  prompts: PromptConfig[];
  featuredPrompt: PromptConfig | null;
  onPromptClick: (message: string) => void;
  pendingNavigation: ReturnType<typeof useChatStream>["pendingNavigation"];
  onNavigate: () => void;
  /** Bumped when an entry point prefilled the input → focus it after the open animation. */
  focusSignal?: number;
}

export function MobileChatDrawer({
  isOpen,
  onOpenChange,
  onClose,
  messages,
  isLoading,
  input,
  onInputChange,
  onSend,
  onReset,
  prompts,
  featuredPrompt,
  onPromptClick,
  pendingNavigation,
  onNavigate,
  focusSignal,
}: MobileChatDrawerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const voice = useCueVoice();
  useFocusOnSignal(inputRef, focusSignal, 520);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Mobile Back button dismisses the chat to the idle bubble (never navigates
  // the page behind it).
  useHistoryDismiss(isOpen, () => onOpenChange(false));

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return messages[i];
    }
    return null;
  }, [messages]);

  // The question this answer is for, shown above it (typed or spoken).
  const lastUserMessage = useMemo(() => messages.findLast((msg) => msg.role === "user") ?? null, [messages]);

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
      onSend();
    }
  };

  const hasConversation = messages.length > 0;
  const live = voice?.mode === "live";
  // ONE stage: the hero in the body when voice starts on an empty chat, else the dock.
  const heroStage = live && !hasConversation;
  // Read in the focus timer below: entering voice must not open the keyboard over the stage.
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  });

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, cleanText, mediaTags.length]);

  // Keyboard open/close resizes the layout viewport (Android resizes-content),
  // shrinking the drawer — keep the latest message pinned to the bottom instead
  // of letting it slide out of view behind the input.
  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => messagesEndRef.current?.scrollIntoView({ block: "end" });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [isOpen]);

  // Focus AFTER the open animation settles (focusing mid-flight made the
  // keyboard resize fight the drawer transition), and only for a fresh chat —
  // with an existing conversation the user wants to read it first, not have
  // the keyboard cover it. (Vaul's onAnimationEnd doesn't fire for an
  // externally-controlled `open` prop, so time it to its 500ms transition.)
  useEffect(() => {
    if (!isOpen || messages.length > 0) return;
    const timer = setTimeout(() => {
      if (!liveRef.current) inputRef.current?.focus();
    }, 520);
    return () => clearTimeout(timer);
  }, [isOpen, messages.length]);

  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange} repositionInputs={IS_IOS}>
      {/* 92dvh tracks the keyboard via interactive-widget=resizes-content (Android);
          vaul repositionInputs (gated to iOS above) covers iOS. */}
      <DrawerContent
        className={cn("bg-black transition-colors duration-200", live ? "border-brand/35" : "border-white/10")}
        style={{ maxHeight: "92dvh" }}
      >
        <DrawerHeader className="flex flex-row items-center justify-between px-4 py-3 border-b border-white/10">
          <DrawerTitle className="sr-only">Chat with Cue</DrawerTitle>
          <CueHeading tone="dark" as="span" />
          <div className="-mr-2 flex items-center">
            {hasConversation && (
              <button type="button" onClick={onReset} data-testid="ai-new-chat-btn" className={HEADER_BUTTON} title="New conversation" aria-label="New conversation">
                <RotateCcw className="size-4" />
              </button>
            )}
            <VoiceRepliesToggle tone="dark" />
            <button type="button" onClick={onClose} data-testid="ai-close-btn" className={HEADER_BUTTON} title="Close" aria-label="Close">
              <ChevronDown className="size-5" />
            </button>
          </div>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto min-h-0">
          {heroStage ? (
            <div className="flex min-h-full items-center justify-center px-4">
              <VoiceStage tone="dark" size="hero" lampSize={144} />
            </div>
          ) : !hasConversation ? (
            // Empty state - show prompts
            <div className="p-4 space-y-4">
              <p className="text-sm text-white/60 text-center">
                {voice?.micSupported
                  ? "Ask for a recommendation, a title, or what’s trending. Type, or tap the waveform and talk."
                  : "Ask for a recommendation, a title, or what’s trending."}
              </p>

              {/* Featured prompt */}
              {featuredPrompt && (
                <div className="flex justify-center">
                  <button
                    onClick={() => onPromptClick(featuredPrompt.message)}
                    disabled={isLoading}
                    title={featuredPrompt.text}
                    className={cn(
                      // Full question, up to two balanced lines (never a hard character cut).
                      "max-w-full px-4 py-2.5 text-sm leading-snug rounded-3xl text-balance",
                      "bg-brand/25 hover:bg-brand/35 active:bg-brand/45",
                      "text-brand",
                      "border border-brand/40",
                      "font-medium transition-all duration-200",
                      "disabled:opacity-50"
                    )}
                  >
                    <span className="line-clamp-2">{featuredPrompt.text}</span>
                  </button>
                </div>
              )}

              {/* Quick prompts */}
              <div className="flex flex-wrap gap-2 justify-center">
                {prompts
                  .filter((p) => p.text !== featuredPrompt?.text)
                  .slice(0, featuredPrompt ? 3 : 4)
                  .map((prompt) => (
                    <button
                      key={prompt.text}
                      onClick={() => onPromptClick(prompt.message)}
                      disabled={isLoading}
                      title={prompt.text}
                      className={cn(
                        // Chips share the row and wrap to two lines instead of truncating.
                        "flex-1 basis-36 min-w-0 max-w-full px-3 py-2 text-sm leading-snug rounded-2xl",
                        "bg-white/10 hover:bg-white/20 active:bg-white/25",
                        "text-white/90",
                        "border border-white/15",
                        "transition-all duration-200",
                        "disabled:opacity-50"
                      )}
                    >
                      <span className="line-clamp-2">{prompt.text}</span>
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            // Conversation view
            <div className="p-4 space-y-4">
              {lastUserMessage && (
                <div className="flex justify-end">
                  <p
                    className="max-w-[85%] rounded-2xl rounded-br-md bg-white/10 px-3.5 py-2 text-sm text-white/85 whitespace-pre-line"
                    data-testid="ai-last-question"
                  >
                    {toQuestionText(lastUserMessage.content)}
                  </p>
                </div>
              )}

              {/* Poster cards horizontal scroll */}
              {(mediaTags.length > 0 || isReceivingTag) && (
                <div className="overflow-x-auto scrollbar-hide -mx-4 px-4">
                  <div className="flex gap-3 pb-2">
                    {mediaTags.map((tag, index) => (
                      <m.div
                        key={`${tag.type}-${tag.id ?? tag.title}-${index}`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                      >
                        <MobilePosterCard tag={tag} onNavigate={onClose} />
                      </m.div>
                    ))}
                    {isReceivingTag && (
                      <div
                        className="shrink-0 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center"
                        style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
                      >
                        <PulsingSpark size={24} />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Response text */}
              {lastAssistantMessage ? (
                isWaitingForResponse ? (
                  <div className="flex items-center justify-center py-4">
                    <PulsingSpark size={24} />
                  </div>
                ) : (
                  <>
                    {cleanText && (
                      <m.p
                        className="text-sm text-white leading-relaxed whitespace-pre-line"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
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
              ) : isLoading ? (
                <div className="flex items-center justify-center py-4">
                  <PulsingSpark size={24} />
                </div>
              ) : null}

              {/* Navigation prompt */}
              {pendingNavigation && (
                <button
                  onClick={onNavigate}
                  className={cn(
                    "w-full flex items-center justify-center gap-2",
                    "px-4 py-3 rounded-xl",
                    "bg-brand/20 hover:bg-brand/30 active:bg-brand/40",
                    "border border-brand/30",
                    "text-sm font-medium text-brand",
                    "transition-colors duration-200"
                  )}
                >
                  Go to page
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input area - always visible at bottom; safe-area pad for gesture bar */}
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-white/10 bg-black flex flex-col gap-3">
          {!heroStage && <VoiceStage tone="dark" size="dock" lampSize={64} />}
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={voicePlaceholder(voice, hasConversation ? "Ask Cue something else..." : "Ask Cue about movies...")}
              disabled={isLoading}
              data-testid="ai-chat-input"
              className={cn(
                "min-w-0 flex-1 px-4 py-2.5 text-base rounded-full",
                "bg-white/5 text-white placeholder:text-white/40",
                "border border-white/15",
                "focus:outline-none focus:border-brand/50 focus:bg-white/10",
                "disabled:opacity-50 transition-colors duration-200"
              )}
            />
            <ComposerActions tone="dark" hasText={!!input.trim()} disabled={isLoading} onSend={onSend} />
          </div>
          <VoiceNotice tone="dark" />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
