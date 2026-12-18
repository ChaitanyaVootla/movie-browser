"use client";

import { useEffect, useRef, useMemo, type KeyboardEvent } from "react";
import { useFocusOnSignal } from "./use-chat-trigger";
import { m } from "framer-motion";
import { X, ArrowRight, Minimize2, RotateCcw } from "lucide-react";
import { AISparkIcon } from "./ai-icon";
import { cn } from "@/lib/utils";
import { useAnalytics } from "@/hooks/use-analytics";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { RichMessageContent, collectMediaTags } from "./rich-message-content";
import { PulsingSpark } from "./ai-animations";
import { TRANSITION_EASE, type ExpandedChatProps } from "./types";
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
import { toQuestionText } from "@/lib/ai/parse-media-tags";

const HEADER_BUTTON = cn(ICON_BUTTON, iconTone("theme"));

// =============================================================================
// ExpandedChat Component
// =============================================================================

export function ExpandedChat({
  messages,
  isLoading,
  input,
  onInputChange,
  onSend,
  onCollapse,
  onDismiss,
  onReset,
  pendingNavigation,
  onNavigate,
  focusSignal,
}: ExpandedChatProps) {
  const { trackAIChatSubmit } = useAnalytics();
  const voice = useCueVoice();
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOnSignal(inputRef, focusSignal);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const keyboardHeight = useKeyboardInset();

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim()) trackAIChatSubmit(input);
      onSend();
    }
    if (e.key === "Escape") onCollapse();
  };

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const _allMediaTags = useMemo(() => {
    return collectMediaTags(messages.filter((m) => m.role === "assistant").map((m) => m.content));
  }, [messages]);

  // Calculate bottom position and height accounting for keyboard
  const bottomPosition = keyboardHeight > 0 ? keyboardHeight + 8 : undefined;

  const live = voice?.mode === "live";
  // ONE stage: the hero in the body when voice starts on an empty chat, else the dock.
  const heroStage = live && messages.length === 0;
  const send = () => {
    if (input.trim()) trackAIChatSubmit(input);
    onSend();
  };

  return (
    <>
      {/* Backdrop */}
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
        onClick={onCollapse}
      />

      {/* Chat panel */}
      <m.div
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ duration: 0.25, ease: TRANSITION_EASE }}
        className={cn(
          "fixed left-1/2 -translate-x-1/2 z-50",
          keyboardHeight === 0 && "bottom-20 md:bottom-6", // Above bottom nav on mobile (when no keyboard)
          keyboardHeight === 0 && "h-[70dvh] md:h-[80dvh] max-h-[800px]", // Normal height when no keyboard
          "w-[calc(100vw-32px)] max-w-[600px]",
          "bg-background/95 backdrop-blur-xl",
          "border rounded-2xl transition-colors duration-200",
          live ? "border-brand/35" : "border-border/50",
          "shadow-[0_8px_30px_rgba(0,0,0,0.5),0_16px_50px_rgba(0,0,0,0.4),0_24px_70px_rgba(0,0,0,0.3)]",
          "flex flex-col overflow-hidden"
        )}
        style={
          keyboardHeight > 0
            ? {
                bottom: bottomPosition,
                // Adjust height when keyboard is open - take available space minus some padding
                height: `calc(100dvh - ${keyboardHeight + 16}px - 60px)`, // 60px for top padding
              }
            : undefined
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
          <CueHeading tone="theme" />
          <div className="-mr-2 flex items-center">
            {messages.length > 0 && (
              <button type="button" onClick={onReset} data-testid="ai-new-chat-btn" className={HEADER_BUTTON} title="New conversation" aria-label="New conversation">
                <RotateCcw className="size-4" />
              </button>
            )}
            <VoiceRepliesToggle tone="theme" />
            <button type="button" onClick={onCollapse} data-testid="ai-collapse-btn" className={HEADER_BUTTON} title="Collapse" aria-label="Collapse">
              <Minimize2 className="size-4" />
            </button>
            <button type="button" onClick={onDismiss} data-testid="ai-close-btn" className={HEADER_BUTTON} title="Close" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {heroStage ? (
            <div className="flex h-full items-center justify-center">
              <VoiceStage tone="theme" size="hero" lampSize={168} />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <AISparkIcon size={32} className="text-brand mb-3" />
              <p className="text-lg font-medium text-foreground">What are you in the mood for?</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {voice?.micSupported
                  ? "Ask for a recommendation, a title, or what’s trending. Type, or tap the waveform and talk."
                  : "Ask for a recommendation, a title, or what’s trending."}
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn("flex gap-3", msg.role === "user" ? "flex-row-reverse" : "")}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                    msg.role === "user"
                      ? "bg-brand text-brand-foreground"
                      : "bg-muted text-foreground"
                  )}
                >
                  {msg.role === "user" ? (
                    <span className="text-xs font-medium">You</span>
                  ) : (
                    <AISparkIcon size={16} />
                  )}
                </div>
                <div
                  className={cn(
                    "max-w-[80%] px-4 py-3 rounded-2xl",
                    msg.role === "user"
                      ? "bg-brand text-brand-foreground rounded-br-md"
                      : "bg-muted/60 text-foreground rounded-bl-md"
                  )}
                >
                  {msg.role === "assistant" ? (
                    msg.isStreaming && !msg.content ? (
                      <span className="flex items-center gap-2 py-1">
                        <PulsingSpark size={18} />
                      </span>
                    ) : (
                      <RichMessageContent content={msg.content} messageId={msg.id} fresh={msg.live} showPosterRow isStreaming={msg.isStreaming} />
                    )
                  ) : (
                    <p className="text-sm">{toQuestionText(msg.content)}</p>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Navigation prompt */}
        {pendingNavigation && (
          <div className="px-4 pb-2">
            <button
              onClick={onNavigate}
              className={cn(
                "w-full flex items-center justify-center gap-2",
                "px-4 py-2.5 rounded-lg",
                "bg-brand/10 hover:bg-brand/20",
                "border border-brand/30",
                "text-sm font-medium text-brand",
                "transition-colors duration-200"
              )}
            >
              Go to page
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-border/30 flex flex-col gap-3">
          {!heroStage && <VoiceStage tone="theme" size="dock" lampSize={64} />}
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={voicePlaceholder(voice, "Ask Cue anything about movies...")}
              disabled={isLoading}
              data-testid="ai-chat-input"
              className={cn(
                "min-w-0 flex-1 px-4 py-2.5 text-sm rounded-full",
                "bg-muted/50 border border-border",
                "placeholder:text-muted-foreground/60",
                "focus:outline-none focus:border-brand/50",
                "disabled:opacity-50 transition-colors duration-200"
              )}
            />
            <ComposerActions tone="theme" hasText={!!input.trim()} disabled={isLoading} onSend={send} />
          </div>
          <VoiceNotice tone="theme" />
        </div>
      </m.div>
    </>
  );
}
