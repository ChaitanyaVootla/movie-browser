"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { m, AnimatePresence } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { navigateFromOverlay } from "@/hooks/use-history-dismiss";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useMobile } from "@/hooks/use-mobile";
import { useMediaContextState } from "@/stores/media-context";
import { useLoginDialog, LoginDialog } from "@/components/features/auth/login-dialog";
import { MobileChatDrawer } from "./mobile-chat-drawer";
import { WakeUpBorder } from "./ai-animations";

// Import extracted components and types
import { IdleCircle } from "./idle-circle";
import { MinimalView } from "./minimal-view";
import { ExpandedChat } from "./expanded-chat";
import { getContextualPrompts, IDLE_PROMPTS } from "./prompts";
import { type FloatyState, type PromptConfig, type PostWatchContext, TRANSITION_EASE } from "./types";
import { useChatTrigger } from "./use-chat-trigger";
import { useHasTasteProfile } from "./use-has-taste-profile";
import { CueVoiceProvider, type LatestReply } from "./voice/cue-voice";
import dynamic from "next/dynamic";
import { useAnalytics } from "@/hooks/use-analytics";
import { toQuestionText } from "@/lib/ai/parse-media-tags";

// Dev-only voice picker + mic debug panel; never part of a production bundle.
// Hidden unless asked for (owner, Dec 18 2026): NEXT_PUBLIC_VOICE_LAB=1 in dev
// shows it again, e.g. to read the "mic peak / Cue's echo" lines when tuning barge-in.
const VoiceLab =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_VOICE_LAB === "1"
    ? dynamic(() => import("./voice/voice-lab").then((m) => m.VoiceLab), { ssr: false })
    : null;

// =============================================================================
// Main Component
// =============================================================================

export function AssistantFloaty({ className }: { className?: string }) {
  const [state, setState] = useState<FloatyState>("idle");
  const [input, setInput] = useState("");
  const [showIdlePrompt, setShowIdlePrompt] = useState(false);
  const [idlePromptIndex, setIdlePromptIndex] = useState(0);
  const [featuredPrompt, setFeaturedPrompt] = useState<PromptConfig | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [postWatch, setPostWatch] = useState<PostWatchContext | null>(null);
  const [showWakeUpBorder, setShowWakeUpBorder] = useState(false);
  /** Bumped when an entry point prefills the input → the open view focuses it. */
  const [focusSignal, setFocusSignal] = useState(0);

  const isMobile = useMobile();
  const pathname = usePathname();
  const { status } = useSession();
  const isAuthenticated = status === "authenticated";
  const mediaContext = useMediaContextState();
  const { isOpen: loginOpen, message: loginMessage, openLoginDialog, setIsOpen: setLoginOpen } = useLoginDialog();

  // Taste-aware prompts need a signed-in viewer with a taste profile.
  const hasTasteProfile = useHasTasteProfile(isAuthenticated, pathname);

  // Generate contextual prompts based on page and media context
  const contextualPrompts = useMemo(
    () => getContextualPrompts(pathname, mediaContext, { hasTasteProfile }),
    [pathname, mediaContext, hasTasteProfile]
  );

  // Build page context for chat stream (for AI agent context)
  // Includes media metadata so the agent has context without needing a tool call
  const pageContext = useMemo(() => {
    if (!pathname) return null;
    return {
      path: pathname,
      mediaType: mediaContext.mediaType || undefined,
      itemId: mediaContext.itemId || undefined,
      itemTitle: mediaContext.title || undefined,
      genres: mediaContext.genres || undefined,
      rating: mediaContext.rating || undefined,
      year: mediaContext.year || undefined,
      status: mediaContext.status || undefined,
    };
  }, [pathname, mediaContext]);

  // "Take me there": Cue's reply already says it moved you, so go now instead of
  // waiting on a button. Mobile goes through navigateFromOverlay (the drawer owns
  // a history entry); a typed request then closes the drawer so you see the page,
  // a spoken one keeps it open because voice chat lives in it.
  const router = useRouter();
  const lastSendWasVoiceRef = useRef(false);
  const autoNavigate = useCallback(
    (navigation: { path: string }) => {
      const here = `${window.location.pathname}${window.location.search}`;
      if (navigation.path === here || navigation.path === window.location.pathname) return;
      if (!isMobile) {
        router.push(navigation.path);
        return;
      }
      navigateFromOverlay(router, navigation.path);
      if (!lastSendWasVoiceRef.current) setMobileDrawerOpen(false);
    },
    [isMobile, router]
  );

  const {
    messages,
    isLoading,
    pendingNavigation,
    requiresLogin,
    sendMessage: sendChat,
    executeNavigation,
    clearMessages,
  } = useChatStream({ pageContext, isAuthenticated, onNavigate: autoNavigate });
  const sendMessage = useCallback(
    (text: string) => {
      lastSendWasVoiceRef.current = false;
      sendChat(text);
    },
    [sendChat]
  );

  // External chat triggers (AIQuestionsSection, CueEntryButton). `prefill`
  // opens the chat with the text in the input, focused, and does NOT send.
  const openChatSurface = useCallback(() => {
    if (isMobile) setMobileDrawerOpen(true);
    else setState((s) => (s === "idle" ? "active" : s));
  }, [isMobile]);
  useChatTrigger({
    send: (message) => {
      sendMessage(message);
      openChatSurface();
    },
    prefill: (message) => {
      setInput(message);
      setShowIdlePrompt(false);
      setFocusSignal((n) => n + 1);
      openChatSurface();
    },
  });

  // Show login dialog when anonymous message limit is hit
  useEffect(() => {
    if (requiresLogin) {
      openLoginDialog("Sign in to keep chatting with Cue");
    }
  }, [requiresLogin, openLoginDialog]);

  // Listen for post-watch engagement events
  useEffect(() => {
    const handlePostWatch = (
      event: CustomEvent<{ tmdbId: number; mediaType: "movie" | "series"; title: string }>
    ) => {
      const { tmdbId, mediaType: mType, title: mTitle } = event.detail;
      // Only trigger when agent is idle and not already in post-watch
      if (state !== "idle" || postWatch) return;

      // Use post-watch questions from media context, fall back to generic prompts
      const questions = mediaContext.postWatchQuestions?.length
        ? mediaContext.postWatchQuestions
        : [
            `What did you think of ${mTitle}?`,
            `What themes stood out in ${mTitle}?`,
            `Would you recommend ${mTitle}?`,
          ];

      const trivia = mediaContext.trivia ?? [];

      // Play the cascading border animation first
      setShowWakeUpBorder(true);
      // After cascade reaches bottom, show the post-watch bubble
      setTimeout(() => {
        setShowIdlePrompt(false);
        setPostWatch({ title: mTitle, tmdbId, mediaType: mType, questions, trivia });
      }, 700);

};

    window.addEventListener("ai-post-watch", handlePostWatch as EventListener);
    return () => {
      window.removeEventListener("ai-post-watch", handlePostWatch as EventListener);
    };
  }, [state, postWatch, mediaContext.postWatchQuestions]);

  // Reset prompt index when prompts change (e.g., navigating to different page)
  const promptCount = contextualPrompts.length || IDLE_PROMPTS.length;
  useEffect(() => {
    // Defer state update to avoid cascading renders
    const timer = setTimeout(() => setIdlePromptIndex(0), 0);
    return () => clearTimeout(timer);
  }, [promptCount]);

  // Idle prompt cycling - uses contextual prompts (page-aware)
  useEffect(() => {
    if (state !== "idle") return;

    const initialDelay = setTimeout(() => setShowIdlePrompt(true), 5000);

    const cycleInterval = setInterval(() => {
      setShowIdlePrompt(false);
      setTimeout(() => {
        setIdlePromptIndex((i) => (i + 1) % promptCount);
        setShowIdlePrompt(true);
      }, 300);
    }, 10000);

    const hideInterval = setInterval(() => {
      setTimeout(() => setShowIdlePrompt(false), 4000);
    }, 10000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(cycleInterval);
      clearInterval(hideInterval);
    };
  }, [state, promptCount]);

  // Voice chat sends what was heard; it leaves the text box alone (you may be typing).
  const { trackAIChatSubmit } = useAnalytics();
  const handleVoiceFinal = useCallback(
    (text: string) => {
      if (!text.trim() || isLoading) return;
      trackAIChatSubmit(text);
      lastSendWasVoiceRef.current = true;
      sendChat(text);
    },
    [isLoading, sendChat, trackAIChatSubmit]
  );
  // Dictation keeps what was already typed and adds the spoken words after it.
  const dictationBaseRef = useRef("");
  const handleDictationStart = useCallback(() => {
    dictationBaseRef.current = input.trim();
  }, [input]);
  const handleDictation = useCallback((text: string) => {
    const base = dictationBaseRef.current;
    setInput(base ? `${base} ${text}` : text);
  }, []);
  const lastAssistant = messages.findLast((msg) => msg.role === "assistant");
  // For the bubble: the last question, without the post-watch "[About: …]" context suffix.
  const lastQuestion = useMemo(() => {
    const last = messages.findLast((msg) => msg.role === "user");
    return last ? toQuestionText(last.content) : undefined;
  }, [messages]);
  const latestReply: LatestReply | null = lastAssistant
    ? {
        id: lastAssistant.id,
        content: lastAssistant.content,
        done: !lastAssistant.isStreaming,
        live: lastAssistant.live ?? false,
      }
    : null;

  const handleSend = useCallback(() => {
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setInput("");
  }, [input, isLoading, sendMessage]);

  const handlePromptClick = useCallback(
    (message: string) => {
      sendMessage(message);
      setState("active");
    },
    [sendMessage]
  );

  const handlePostWatchQuestion = useCallback(
    (message: string) => {
      setPostWatch(null);
      setShowWakeUpBorder(false);
      sendMessage(message);
      setState("active");
    },
    [sendMessage]
  );

  const handlePostWatchDismiss = useCallback(() => {
    setPostWatch(null);
    setShowWakeUpBorder(false);
  }, []);

  // Single non-destructive exit: back to the bubble, conversation preserved.
  // Clearing only ever happens via the explicit "New conversation" action.
  const handleDismiss = useCallback(() => {
    setState("idle");
  }, []);

  const handleNavigate = useCallback(() => {
    executeNavigation();
    handleDismiss(); // Back to bubble, context preserved
  }, [executeNavigation, handleDismiss]);

  const handleReset = useCallback(() => {
    clearMessages();
    setInput("");
  }, [clearMessages]);

  // Handle mobile drawer open/close
  const handleMobileExpand = useCallback(
    (clickedPrompt?: PromptConfig) => {
      setShowIdlePrompt(false);
      if (messages.length === 0) {
        setFeaturedPrompt(clickedPrompt || null);
      }
      setMobileDrawerOpen(true);
    },
    [messages.length]
  );

  const handleMobileDrawerChange = useCallback((open: boolean) => {
    setMobileDrawerOpen(open);
    // Don't clear messages when closing - preserve conversation
  }, []);

  const handleMobileNavigate = useCallback(() => {
    executeNavigation();
    setMobileDrawerOpen(false);
  }, [executeNavigation]);

  // Mobile: Use drawer
  if (isMobile) {
    return (
      <CueVoiceProvider
        active={mobileDrawerOpen}
        latestReply={latestReply}
        onDictationStart={handleDictationStart}
        onDictation={handleDictation}
        onSendVoice={handleVoiceFinal}
      >
        {/* Wake-up border animation (post-watch engagement) */}
        <WakeUpBorder
          isActive={showWakeUpBorder}
          onComplete={() => setShowWakeUpBorder(false)}
        />

        {/* Idle bubble - always visible when drawer is closed */}
        <AnimatePresence>
          {!mobileDrawerOpen && (
            <m.div
              key="idle-mobile"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2, ease: TRANSITION_EASE }}
              className={cn(
                "fixed left-1/2 -translate-x-1/2 z-50 w-max",
                // Above the h-14 (56px) bottom nav + margin; the nav itself grows
                // by the gesture-bar inset under edge-to-edge, so track it here too
                "bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]",
                className
              )}
            >
              <IdleCircle
                onExpand={handleMobileExpand}
                onExpandVoice={() => {
                  setShowIdlePrompt(false);
                  setMobileDrawerOpen(true);
                }}
                showPrompt={showIdlePrompt}
                prompt={contextualPrompts[idlePromptIndex % contextualPrompts.length] || IDLE_PROMPTS[0]}
                hasActiveConversation={messages.length > 0}
                lastQuestion={lastQuestion}
                postWatch={postWatch}
                onPostWatchQuestion={handlePostWatchQuestion}
                onPostWatchDismiss={handlePostWatchDismiss}
              />
            </m.div>
          )}
        </AnimatePresence>

        {/* Mobile drawer */}
        <MobileChatDrawer
          isOpen={mobileDrawerOpen}
          onOpenChange={handleMobileDrawerChange}
          onClose={() => setMobileDrawerOpen(false)}
          messages={messages}
          isLoading={isLoading}
          input={input}
          onInputChange={setInput}
          onSend={handleSend}
          onReset={handleReset}
          prompts={contextualPrompts}
          featuredPrompt={featuredPrompt}
          onPromptClick={handlePromptClick}
          pendingNavigation={pendingNavigation}
          onNavigate={handleMobileNavigate}
          focusSignal={focusSignal}
        />

        <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} message={loginMessage} />
      </CueVoiceProvider>
    );
  }

  // Desktop: Use floating UI
  return (
    <CueVoiceProvider
      active={state !== "idle"}
      latestReply={latestReply}
      onDictationStart={handleDictationStart}
      onDictation={handleDictation}
      onSendVoice={handleVoiceFinal}
    >
      {/* Wake-up border animation (post-watch engagement) */}
      <WakeUpBorder
        isActive={showWakeUpBorder}
        onComplete={() => setShowWakeUpBorder(false)}
      />

      <AnimatePresence mode="wait">
        {/* Idle state */}
        {state === "idle" && (
          <m.div
            key="idle"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2, ease: TRANSITION_EASE }}
            className={cn("fixed left-1/2 -translate-x-1/2 z-50 bottom-6 w-max", className)}
          >
            <IdleCircle
              onExpand={(clickedPrompt) => {
                setShowIdlePrompt(false);
                setPostWatch(null);
                // Only set featured prompt if no active conversation
                if (messages.length === 0) {
                  setFeaturedPrompt(clickedPrompt || null);
                }
                setState("active");
              }}
              onExpandVoice={() => {
                setShowIdlePrompt(false);
                setPostWatch(null);
                setState("active");
              }}
              showPrompt={showIdlePrompt}
              prompt={contextualPrompts[idlePromptIndex % contextualPrompts.length] || IDLE_PROMPTS[0]}
              hasActiveConversation={messages.length > 0}
              lastQuestion={lastQuestion}
              postWatch={postWatch}
              onPostWatchQuestion={handlePostWatchQuestion}
              onPostWatchDismiss={handlePostWatchDismiss}
            />
          </m.div>
        )}

      {state === "active" && (
        <MinimalView
          key="active"
          messages={messages}
          isLoading={isLoading}
          input={input}
          onInputChange={setInput}
          onSend={handleSend}
          onExpand={() => setState("expanded")}
          onDismiss={handleDismiss}
          onReset={handleReset}
          prompts={contextualPrompts}
          featuredPrompt={featuredPrompt}
          onPromptClick={handlePromptClick}
          pendingNavigation={pendingNavigation}
          onNavigate={handleNavigate}
          focusSignal={focusSignal}
        />
      )}

      {state === "expanded" && (
        <ExpandedChat
          key="expanded"
          messages={messages}
          isLoading={isLoading}
          input={input}
          onInputChange={setInput}
          onSend={handleSend}
          onCollapse={() => setState("active")}
          onDismiss={handleDismiss}
          onReset={handleReset}
          pendingNavigation={pendingNavigation}
          onNavigate={handleNavigate}
          focusSignal={focusSignal}
        />
      )}
      </AnimatePresence>

      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} message={loginMessage} />
      {VoiceLab && state !== "idle" && <VoiceLab />}
    </CueVoiceProvider>
  );
}
