"use client";

/**
 * Voice for Cue, like other chat apps: the text box always works, plus
 *
 * - Dictation (mic button): words stream into the text box as you speak
 *   (Amazon Transcribe via our server, `live-transcriber.ts`). It stops after a
 *   pause or a tap; nothing is sent until you press send.
 * - Voice chat (waveform button): hands-free. The mic stays open; speech opens
 *   a turn, a ~1 s pause ends and sends it, Cue's reply is spoken, then it
 *   listens again. Talking over Cue interrupts it (barge-in, `turn-detector.ts`;
 *   echo cancellation keeps Cue from interrupting itself).
 * - Voice replies outside voice chat: the header speaker toggle reads each new
 *   reply aloud in the chosen voice (`lib/ai/voice-presets.ts`).
 *
 * A reply is spoken once, after it has finished streaming, and only if it
 * arrived in this page lifetime (`live`); restored history is never read out.
 * Closing the chat stops everything.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toSpokenText } from "@/lib/ai/spoken-text";
import { DEFAULT_VOICE_PRESET, getVoicePreset } from "@/lib/ai/voice-presets";
import { stripTuneTag } from "../tune-tag-text";
import { LiveTranscriber } from "./live-transcriber";
import { MicStream, type MicFrame } from "./mic-stream";
import { RobotSpeaker } from "./robot-audio";
import { TurnDetector } from "./turn-detector";

const REPLIES_KEY = "cue-voice-replies";
const PRESET_KEY = "cue-voice-preset";
const MAX_EVENTS = 20;
/** Audio kept from before speech was detected, so first words are not clipped. */
/** Audio sent from before "you started talking" fired, so the first words are not clipped. */
const PREROLL_MS = 700;
/** Before an interruption's first loud frame: its onset is a frame late at best. */
const BARGE_PREROLL_MS = 350;
/** Recent audio kept while listening: an interruption can take ~2 s to confirm. */
const RECENT_AUDIO_MS = 3000;

// Voice chat left on (a visitor wandered off, a TV in the room) must not keep
// a mic open or spend the site-wide daily Transcribe/Polly allowance.
/** No question heard (and Cue silent) this long: voice chat ends. */
const LIVE_QUIET_END_MS = 60_000;
/** Longest voice chat; one tap starts another. */
const LIVE_MAX_MS = 10 * 60_000;
/** The tab hidden this long: voice chat ends. */
const LIVE_HIDDEN_END_MS = 10_000;
const DICTATION_END_SILENCE_MS = 2500;
/** Give up on a turn that never had speech. */
const NO_SPEECH_MS = 8000;
/** Back to listening if no reply arrives. */
const THINKING_TIMEOUT_MS = 45_000;

export type VoiceMode = "off" | "dictation" | "live";
export type LiveState = "listening" | "hearing" | "thinking" | "speaking";

export interface LatestReply {
  id: string;
  content: string;
  done: boolean;
  live: boolean;
}

export interface CueVoiceState {
  /** The browser can record from a mic. */
  micSupported: boolean;
  mode: VoiceMode;
  /** Dictation: recording. */
  dictating: boolean;
  /** Dictation: waiting for the last words after the mic stopped. */
  transcribing: boolean;
  /** Voice chat state. */
  liveState: LiveState;
  /** Voice chat: what the visitor is saying (or last said), live. */
  liveYou: string;
  /** A reply is being fetched or played. */
  speaking: boolean;
  repliesOn: boolean;
  /** Last problem to show near the input, cleared by the next action. */
  notice: string | null;
  startDictation: () => void;
  stopDictation: () => void;
  startLive: () => void;
  stopLive: () => void;
  /** Voice chat: stop Cue talking and listen now. */
  interrupt: () => void;
  /** Voice chat: send what was heard without waiting for the pause. */
  sendNow: () => void;
  stopSpeaking: () => void;
  toggleReplies: () => void;
  /** Mic loudness 0..1, as a tiny external store (no re-render of the whole chat). */
  subscribeLevel: (listener: () => void) => () => void;
  getLevel: () => number;
  /** Loudness of Cue's voice as it plays, 0..1 (0 when silent). Polled, never re-renders. */
  getOutputLevel: () => number;
  /** How far through the spoken reply playback is, 0..1 (0 while fetching or idle). Polled. */
  getSpeechProgress: () => number;
  presetId: string;
  setPreset: (id: string) => void;
  /** Play any text now (voice lab). Call from a click. */
  playText: (text: string, presetId?: string) => void;
  /** The latest reply as it would be spoken ("" when none). */
  latestReplyText: string;
  /** Recent mic and transcription events, newest last (dev voice lab). */
  events: string[];
}

const CueVoiceContext = createContext<CueVoiceState | null>(null);

/** Null outside the provider, so views also render in tests and stories. */
export function useCueVoice(): CueVoiceState | null {
  return useContext(CueVoiceContext);
}

const noopSubscribe = () => () => {};

/** "mic peak 0.081, Cue's echo 0.012, interrupts at 0.040": tunes barge-in from the voice log. */
function cueMicStats(detector: TurnDetector): string {
  const { peak, echo, threshold } = detector.takeCueStats();
  return `mic peak ${peak.toFixed(3)}, Cue's echo ${echo.toFixed(3)}, interrupts at ${threshold.toFixed(3)}`;
}

function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

/** What to tell the visitor when the mic cannot open. */
export function micErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone is blocked. Allow it for this site in your browser settings.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No microphone found.";
  if (name === "NotReadableError") return "Your microphone is busy in another app.";
  return "Couldn't open the microphone. Try again or type instead.";
}

interface CueVoiceProviderProps {
  children: ReactNode;
  /** The chat is open (any view). Closing it stops everything. */
  active: boolean;
  latestReply: LatestReply | null;
  /** Dictation started: remember what is already typed. */
  onDictationStart: () => void;
  /** Dictated words so far (replace the dictated part of the input). */
  onDictation: (text: string) => void;
  /** Voice chat: send this question. */
  onSendVoice: (text: string) => void;
}

export function CueVoiceProvider({
  children,
  active,
  latestReply,
  onDictationStart,
  onDictation,
  onSendVoice,
}: CueVoiceProviderProps) {
  const micSupported = useSyncExternalStore(noopSubscribe, () => MicStream.supported(), () => false);
  const [repliesOn, setRepliesOn] = useState<boolean>(() =>
    typeof window === "undefined" ? false : readPref(REPLIES_KEY) === "on"
  );
  const [mode, setModeState] = useState<VoiceMode>("off");
  const [dictating, setDictating] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [liveState, setLiveStateState] = useState<LiveState>("listening");
  const [liveYou, setLiveYou] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string>(() =>
    typeof window === "undefined" ? DEFAULT_VOICE_PRESET : getVoicePreset(readPref(PRESET_KEY)).id
  );
  const [events, setEvents] = useState<string[]>([]);
  const logEvent = useCallback((event: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setEvents((prev) => [...prev, `${time} ${event}`].slice(-MAX_EVENTS));
  }, []);

  // Speaker: an external store that says when it is fetching or playing.
  const [robot] = useState(() => new RobotSpeaker());
  const speaking = useSyncExternalStore(robot.subscribe, robot.isSpeaking, () => false);
  const speakerRef = useRef<RobotSpeaker>(robot);
  const speaker = useCallback((): RobotSpeaker => speakerRef.current, []);
  const getOutputLevel = useCallback(() => speakerRef.current.getLevel(), []);
  const getSpeechProgress = useCallback(() => speakerRef.current.getProgress(), []);

  // Mic level: a ref plus listeners, read only by the buttons that show it.
  const levelRef = useRef(0);
  const levelListeners = useRef(new Set<() => void>());
  const subscribeLevel = useCallback((listener: () => void) => {
    levelListeners.current.add(listener);
    return () => levelListeners.current.delete(listener);
  }, []);
  const getLevel = useCallback(() => levelRef.current, []);
  const pushLevel = useCallback((level: number) => {
    levelRef.current = Math.min(1, level * 6);
    for (const listener of levelListeners.current) listener();
  }, []);

  // Everything the audio callbacks read lives in refs (they outlive renders).
  const modeRef = useRef<VoiceMode>("off");
  const liveStateRef = useRef<LiveState>("listening");
  const micRef = useRef<MicStream | null>(null);
  const transcriberRef = useRef<LiveTranscriber | null>(null);
  const detectorRef = useRef(new TurnDetector());
  const prerollRef = useRef<{ pcm: Int16Array; at: number }[]>([]);
  const turnStartedRef = useRef(0);
  const liveStartedRef = useRef(0);
  /** Last time a question was heard or Cue finished a reply (the quiet timeout counts from here). */
  const lastExchangeRef = useRef(0);
  /** Mic frames before this time are not speech (the start chime is playing). */
  const ignoreUntilRef = useRef(0);
  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spokenIdRef = useRef<string | null>(latestReply?.id ?? null);
  const latestIdRef = useRef<string | null>(latestReply?.id ?? null);
  const repliesOnRef = useRef(repliesOn);
  const callbacksRef = useRef({ onDictationStart, onDictation, onSendVoice });
  useEffect(() => {
    callbacksRef.current = { onDictationStart, onDictation, onSendVoice };
    latestIdRef.current = latestReply?.id ?? null;
    repliesOnRef.current = repliesOn;
  });

  const setMode = useCallback((next: VoiceMode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);
  const setLiveState = useCallback((next: LiveState) => {
    liveStateRef.current = next;
    setLiveStateState(next);
    if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
    thinkingTimerRef.current = null;
  }, []);

  const stopSpeaking = useCallback(() => {
    speakerRef.current.stop();
  }, []);

  const closeMic = useCallback(() => {
    micRef.current?.close();
    micRef.current = null;
    pushLevel(0);
  }, [pushLevel]);

  const setReplies = useCallback((on: boolean) => {
    setRepliesOn(on);
    repliesOnRef.current = on;
    writePref(REPLIES_KEY, on ? "on" : "off");
    if (on) spokenIdRef.current = latestIdRef.current; // never read the reply already on screen
  }, []);

  const toggleReplies = useCallback(() => {
    setNotice(null);
    if (repliesOnRef.current) {
      stopSpeaking();
      setReplies(false);
    } else {
      speaker().unlock(); // inside the click: iOS only allows audio after a tap
      setReplies(true);
    }
  }, [setReplies, speaker, stopSpeaking]);

  const language = () => (typeof navigator !== "undefined" && navigator.language) || "en-US";

  // ---------------------------------------------------------------- voice chat

  /** Start a spoken turn whose audio begins at `audioFrom` (performance.now() time). */
  const beginTurn = useCallback((audioFrom: number) => {
    setLiveState("hearing");
    setLiveYou("");
    turnStartedRef.current = performance.now();
    logEvent("you started talking");
    const transcriber = new LiveTranscriber({
      onText: (text) => {
        if (transcriberRef.current === transcriber) setLiveYou(text);
      },
      onDone: (text) => {
        if (transcriberRef.current !== transcriber) return;
        transcriberRef.current = null;
        if (modeRef.current !== "live") return;
        if (!text.trim()) {
          logEvent("heard nothing usable");
          setLiveState("listening");
          detectorRef.current.reset();
          return;
        }
        logEvent(`you said: "${text}"`);
        lastExchangeRef.current = performance.now();
        setLiveYou(text);
        setLiveState("thinking");
        thinkingTimerRef.current = setTimeout(() => {
          if (liveStateRef.current === "thinking") setLiveState("listening");
        }, THINKING_TIMEOUT_MS);
        callbacksRef.current.onSendVoice(text);
      },
      onError: (message) => {
        if (transcriberRef.current !== transcriber) return;
        transcriberRef.current = null;
        logEvent(`transcribe error: ${message}`);
        setNotice(message);
        if (modeRef.current === "live") {
          setLiveState("listening");
          detectorRef.current.reset();
        }
      },
    });
    transcriberRef.current = transcriber;
    for (const frame of prerollRef.current) if (frame.at >= audioFrom) transcriber.push(frame.pcm);
    transcriber.open(language()).catch((error: unknown) => {
      if (transcriberRef.current === transcriber) transcriberRef.current = null;
      setNotice(error instanceof Error ? error.message : "Couldn't start listening.");
      if (modeRef.current === "live") setLiveState("listening");
    });
  }, [logEvent, setLiveState]);

  const endTurn = useCallback(() => {
    logEvent("pause detected, sending");
    transcriberRef.current?.end();
  }, [logEvent]);

  const onLiveFrame = useCallback(
    (frame: MicFrame) => {
      pushLevel(frame.level);
      const preroll = prerollRef.current;
      preroll.push({ pcm: frame.pcm, at: frame.at });
      while (preroll.length > 0 && frame.at - preroll[0].at > RECENT_AUDIO_MS) preroll.shift();

      if (frame.at < ignoreUntilRef.current) return; // our own start chime
      const state = liveStateRef.current;
      const detector = detectorRef.current;
      const event = detector.update(frame.level, frame.at, state === "speaking");
      if (state === "speaking") speakerRef.current.duck(detector.mayBeInterrupting || event === "barge-in");
      if (state === "listening" && event === "speech-start") beginTurn(frame.at - PREROLL_MS);
      else if (state === "speaking" && event === "barge-in") {
        // The interruption began before it was confirmed: send its audio from there.
        const onset = detector.lastBargeOnset ?? frame.at;
        logEvent(
          `you interrupted Cue, ${Math.round(frame.at - onset)} ms after you started (${cueMicStats(detector)})`
        );
        stopSpeaking();
        beginTurn(onset - BARGE_PREROLL_MS);
      } else if (state === "hearing") {
        transcriberRef.current?.push(frame.pcm);
        if (event === "speech-end") endTurn();
        else if (!detectorRef.current.speaking && frame.at - turnStartedRef.current > NO_SPEECH_MS) endTurn();
      }
    },
    [beginTurn, endTurn, logEvent, pushLevel, stopSpeaking]
  );

  /** End voice chat; `reason` (a timeout) is shown so the visitor knows why it stopped. */
  const stopLive = useCallback(
    (reason?: string) => {
      if (modeRef.current !== "live") return;
      logEvent(reason ? `voice chat ended: ${reason}` : "voice chat ended");
      setMode("off");
      transcriberRef.current?.cancel();
      transcriberRef.current = null;
      closeMic();
      stopSpeaking();
      speaker().chime("end");
      setLiveState("listening");
      if (reason) setNotice(reason);
    },
    [closeMic, logEvent, setLiveState, setMode, speaker, stopSpeaking]
  );

  const startLive = useCallback(() => {
    if (!MicStream.supported() || modeRef.current !== "off") return;
    setNotice(null);
    stopSpeaking();
    speaker().unlock();
    setMode("live");
    setLiveState("listening");
    setLiveYou("");
    detectorRef.current = new TurnDetector();
    prerollRef.current = [];
    liveStartedRef.current = performance.now();
    lastExchangeRef.current = performance.now();
    const mic = new MicStream();
    micRef.current = mic;
    logEvent("voice chat started");
    mic
      .open(onLiveFrame)
      .then(() => {
        logEvent(`mic open: ${mic.deviceLabel || "(no device label)"}`);
        if (modeRef.current !== "live") return;
        // "I'm listening": played once the mic is really open, and not heard as speech.
        const chimeMs = speaker().chime("start");
        ignoreUntilRef.current = chimeMs > 0 ? performance.now() + chimeMs : 0;
      })
      .catch((error: unknown) => {
        logEvent(`mic error: ${error instanceof Error ? `${error.name} ${error.message}` : String(error)}`);
        setNotice(micErrorMessage(error));
        micRef.current = null;
        setMode("off");
      });
  }, [logEvent, onLiveFrame, setLiveState, setMode, speaker, stopSpeaking]);

  const interrupt = useCallback(() => {
    if (modeRef.current !== "live") return;
    stopSpeaking();
    detectorRef.current.reset();
    setLiveState("listening");
  }, [setLiveState, stopSpeaking]);

  const sendNow = useCallback(() => {
    if (modeRef.current === "live" && liveStateRef.current === "hearing") endTurn();
  }, [endTurn]);

  // ----------------------------------------------------------------- dictation

  const stopDictation = useCallback(() => {
    if (modeRef.current !== "dictation") return;
    closeMic();
    setDictating(false);
    const transcriber = transcriberRef.current;
    if (!transcriber) {
      setMode("off");
      return;
    }
    setTranscribing(true);
    transcriber.end();
  }, [closeMic, setMode]);

  const startDictation = useCallback(() => {
    if (!MicStream.supported() || modeRef.current !== "off") return;
    setNotice(null);
    stopSpeaking();
    setMode("dictation");
    setDictating(true);
    callbacksRef.current.onDictationStart();
    const detector = new TurnDetector(DICTATION_END_SILENCE_MS);
    const startedAt = performance.now();
    const finishTranscriber = () => {
      transcriberRef.current = null;
      setTranscribing(false);
      setDictating(false);
      closeMic();
      setMode("off");
    };
    const transcriber = new LiveTranscriber({
      onText: (text) => callbacksRef.current.onDictation(text),
      onDone: (text) => {
        logEvent(text ? `dictated: "${text}"` : "dictated nothing");
        if (text) callbacksRef.current.onDictation(text);
        else setNotice("Didn't catch that. Tap the mic and try again.");
        finishTranscriber();
      },
      onError: (message) => {
        logEvent(`transcribe error: ${message}`);
        setNotice(message);
        finishTranscriber();
      },
    });
    transcriberRef.current = transcriber;
    transcriber.open(language()).catch((error: unknown) => {
      setNotice(error instanceof Error ? error.message : "Couldn't start listening.");
      finishTranscriber();
    });

    const mic = new MicStream();
    micRef.current = mic;
    logEvent("dictation started");
    mic
      .open((frame) => {
        pushLevel(frame.level);
        transcriber.push(frame.pcm);
        const event = detector.update(frame.level, frame.at, false);
        if (event === "speech-end") stopDictation();
        else if (!detector.speaking && frame.at - startedAt > NO_SPEECH_MS) stopDictation();
      })
      .then(() => logEvent(`mic open: ${mic.deviceLabel || "(no device label)"}`))
      .catch((error: unknown) => {
        logEvent(`mic error: ${error instanceof Error ? `${error.name} ${error.message}` : String(error)}`);
        setNotice(micErrorMessage(error));
        transcriber.cancel();
        finishTranscriber();
      });
  }, [closeMic, logEvent, pushLevel, setMode, stopDictation, stopSpeaking]);

  // ------------------------------------------------------------------ speaking

  const setPreset = useCallback((id: string) => {
    const next = getVoicePreset(id).id;
    setPresetId(next);
    writePref(PRESET_KEY, next);
  }, []);

  const playText = useCallback(
    (text: string, voiceId?: string) => {
      setNotice(null);
      speaker().unlock();
      speaker()
        .speak(text, voiceId ?? presetId)
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setNotice(error instanceof Error ? error.message : "Cue couldn't speak that.");
        });
    },
    [presetId, speaker]
  );

  // Speak each new finished reply once: always in voice chat, else when voice replies are on.
  const replyId = latestReply?.id;
  const replyDone = latestReply?.done ?? false;
  const replyLive = latestReply?.live ?? false;
  const replyContent = latestReply?.content ?? "";
  useEffect(() => {
    if (!active || !replyId || !replyDone || !replyLive) return;
    const inVoiceChat = modeRef.current === "live";
    if (!inVoiceChat && !repliesOn) return;
    if (spokenIdRef.current === replyId) return;
    spokenIdRef.current = replyId;
    const text = toSpokenText(stripTuneTag(replyContent));
    const backToListening = () => {
      if (modeRef.current === "live") logEvent(`while Cue talked: ${cueMicStats(detectorRef.current)}`);
      lastExchangeRef.current = performance.now();
      if (modeRef.current === "live" && liveStateRef.current !== "hearing") {
        detectorRef.current.reset();
        setLiveState("listening");
      }
    };
    if (!text) {
      backToListening();
      return;
    }
    if (inVoiceChat) setLiveState("speaking");
    speaker()
      .speak(text, presetId)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setNotice(error instanceof Error ? error.message : "Cue couldn't speak that reply.");
      })
      .finally(backToListening);
    // presetId is read, not a trigger: changing voice must not re-read a reply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, repliesOn, replyId, replyDone, replyLive, replyContent, speaker, setLiveState]);

  const latestReplyText = useMemo(() => toSpokenText(stripTuneTag(replyContent)), [replyContent]);

  // Closing the chat stops everything.
  useEffect(() => {
    if (active) return;
    transcriberRef.current?.cancel();
    transcriberRef.current = null;
    micRef.current?.close();
    micRef.current = null;
    speakerRef.current.stop();
    modeRef.current = "off";
  }, [active]);

  // Voice chat left on ends by itself (see LIVE_*): only while it is just
  // listening, so a timeout never cuts off a question or Cue's reply.
  const endLive = useCallback(() => stopLive(), [stopLive]);
  useEffect(() => {
    if (!active || mode !== "live") return;
    const tick = setInterval(() => {
      if (liveStateRef.current !== "listening") return;
      const now = performance.now();
      if (now - liveStartedRef.current > LIVE_MAX_MS) {
        stopLive("Voice chat ends after 10 minutes. Tap the waveform to keep talking.");
      } else if (now - lastExchangeRef.current > LIVE_QUIET_END_MS) {
        stopLive("Voice chat ended after a quiet minute. Tap the waveform to talk again.");
      }
    }, 2000);
    let hiddenTimer: ReturnType<typeof setTimeout> | null = null;
    const onVisibility = () => {
      if (hiddenTimer) clearTimeout(hiddenTimer);
      hiddenTimer = null;
      if (document.visibilityState === "hidden") {
        hiddenTimer = setTimeout(
          () => stopLive("Voice chat ended when you left the tab. Tap the waveform to talk again."),
          LIVE_HIDDEN_END_MS
        );
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(tick);
      if (hiddenTimer) clearTimeout(hiddenTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, mode, stopLive]);

  useEffect(
    () => () => {
      transcriberRef.current?.cancel();
      micRef.current?.close();
      speakerRef.current.stop();
      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
    },
    []
  );

  const value = useMemo<CueVoiceState>(
    () => ({
      micSupported,
      mode: active ? mode : "off",
      dictating,
      transcribing,
      liveState,
      liveYou,
      speaking,
      repliesOn,
      notice,
      startDictation,
      stopDictation,
      startLive,
      stopLive: endLive,
      interrupt,
      sendNow,
      stopSpeaking,
      toggleReplies,
      subscribeLevel,
      getLevel,
      getOutputLevel,
      getSpeechProgress,
      presetId,
      setPreset,
      playText,
      latestReplyText,
      events,
    }),
    [
      micSupported,
      active,
      mode,
      dictating,
      transcribing,
      liveState,
      liveYou,
      speaking,
      repliesOn,
      notice,
      startDictation,
      stopDictation,
      startLive,
      endLive,
      interrupt,
      sendNow,
      stopSpeaking,
      toggleReplies,
      subscribeLevel,
      getLevel,
      getOutputLevel,
      getSpeechProgress,
      presetId,
      setPreset,
      playText,
      latestReplyText,
      events,
    ]
  );

  return <CueVoiceContext.Provider value={value}>{children}</CueVoiceContext.Provider>;
}
