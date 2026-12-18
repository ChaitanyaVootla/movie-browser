"use client";

/**
 * The end of the Cue input row, the same on every surface (DESIGN.md → Cue
 * input row): `[mic] [primary]`.
 *
 * - mic: dictation (`VoiceButton`), a ghost icon button; hidden during voice chat.
 * - primary: a 40px disc (36px from md). Box empty and a mic available → start
 *   voice chat (waveform). Text typed, voice chat on, or no mic → send. The two
 *   cross-fade in 120ms. This is how other chat apps do it, and it puts voice
 *   one tap away without a second look-alike icon.
 */
import { AnimatePresence, m } from "framer-motion";
import { ArrowUp, AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCueVoice } from "./cue-voice";
import { VoiceButton, preloadVoiceStage, type VoiceTone } from "./voice-controls";

const DISC =
  "absolute inset-0 inline-flex items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60";

interface ComposerActionsProps {
  tone: VoiceTone;
  /** The text box has something to send. */
  hasText: boolean;
  /** A reply is streaming: nothing new can be sent or started. */
  disabled?: boolean;
  onSend: () => void;
}

export function ComposerActions({ tone, hasText, disabled, onSend }: ComposerActionsProps) {
  const voice = useCueVoice();
  const voiceFirst = !!voice && voice.micSupported && voice.mode === "off" && !hasText;
  const sendDisabled = !!disabled || !hasText;

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <VoiceButton tone={tone} disabled={disabled} />
      <div className="relative size-10 shrink-0 md:size-9">
        <AnimatePresence initial={false}>
          {voiceFirst ? (
            <m.button
              key="talk"
              type="button"
              onClick={voice.startLive}
              onPointerEnter={preloadVoiceStage}
              onFocus={preloadVoiceStage}
              disabled={disabled}
              aria-label="Start voice chat"
              title="Voice chat (talk and listen)"
              data-testid="ai-voice-live"
              className={cn(DISC, "bg-brand/15 text-brand hover:bg-brand/25")}
              initial={{ opacity: 0 }}
              // The disabled look lives here: framer's inline opacity would beat a class.
              animate={{ opacity: disabled ? 0.4 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
            >
              <AudioLines className="size-4" />
            </m.button>
          ) : (
            <m.button
              key="send"
              type="button"
              onClick={onSend}
              disabled={sendDisabled}
              aria-label="Send"
              title="Send"
              data-testid="ai-send-btn"
              className={cn(DISC, "bg-brand text-brand-foreground enabled:hover:bg-brand/90")}
              initial={{ opacity: 0 }}
              animate={{ opacity: sendDisabled ? 0.3 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
            >
              <ArrowUp className="size-4" strokeWidth={2.5} />
            </m.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
