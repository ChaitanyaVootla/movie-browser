"use client";

/**
 * DEV ONLY (never rendered in production builds): a panel for choosing Cue's
 * voice and debugging the mic.
 *
 * - Voices: every preset with a preview; clicking a row makes it the voice for
 *   replies (remembered per browser).
 * - Play latest reply: hear the current answer in the selected voice.
 * - Mic check: which input device Chrome actually opens (its own setting at
 *   chrome://settings/content/microphone, not always the Windows default), a
 *   live level meter, and the mic and transcription event log.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Play, Square, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { VOICE_PRESETS } from "@/lib/ai/voice-presets";
import { useCueVoice } from "./cue-voice";

const SAMPLE =
  "Greetings, human. I scanned your watchlist and I have notes. Tonight you are watching Heat. You're welcome.";

interface MicCheck {
  label: string;
  level: number;
  devices: string[];
}

function useMicCheck() {
  const [check, setCheck] = useState<MicCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setCheck(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    stopRef.current?.();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = stream.getAudioTracks()[0];
      const devices = (await navigator.mediaDevices.enumerateDevices())
        .filter((d) => d.kind === "audioinput")
        .map((d) => `${d.deviceId === "default" || d.deviceId === "communications" ? `[${d.deviceId}] ` : ""}${d.label || "(no label)"}`);
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let frame = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setCheck({ label: track?.label ?? "(unknown device)", level: peak, devices });
        frame = requestAnimationFrame(tick);
      };
      tick();
      stopRef.current = () => {
        cancelAnimationFrame(frame);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
    } catch (e: unknown) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
  }, []);

  useEffect(() => () => stopRef.current?.(), []);
  return { check, error, start, stop };
}

export function VoiceLab() {
  const voice = useCueVoice();
  const mic = useMicCheck();
  const [open, setOpen] = useState(true);
  if (!voice) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-4 top-20 z-[60] hidden rounded-full border border-white/20 bg-black/90 px-3 py-1.5 text-xs text-white/80 md:block"
      >
        Voice lab
      </button>
    );
  }

  return (
    <aside
      aria-label="Voice lab (dev only)"
      className="fixed left-4 top-20 z-[60] hidden max-h-[calc(100dvh-7rem)] w-80 flex-col gap-4 overflow-y-auto rounded-2xl border border-white/20 bg-black p-4 text-white shadow-2xl md:flex"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Voice lab <span className="font-normal text-white/50">(dev only)</span></h2>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-white/60 hover:bg-white/10" aria-label="Hide voice lab">
          <X className="size-4" />
        </button>
      </div>

      <section className="flex flex-col gap-1.5">
        <h3 className="text-xs font-medium text-white/60">Voices: click to use, ▶ to preview</h3>
        {VOICE_PRESETS.map((preset) => {
          const selected = preset.id === voice.presetId;
          return (
            <div
              key={preset.id}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2",
                selected ? "border-brand/60 bg-brand/15" : "border-white/10 hover:bg-white/5"
              )}
            >
              <button type="button" onClick={() => voice.setPreset(preset.id)} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-medium">
                  {preset.label}
                  {selected && <span className="ml-1.5 text-xs text-brand">in use</span>}
                </span>
                <span className="block text-xs text-white/55">{preset.description}</span>
              </button>
              <button
                type="button"
                onClick={() => voice.playText(SAMPLE, preset.id)}
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                aria-label={`Preview ${preset.label}`}
              >
                <Play className="size-3.5 fill-current" />
              </button>
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-medium text-white/60">Latest reply</h3>
        <p className="line-clamp-4 text-xs text-white/75">{voice.latestReplyText || "No reply yet. Ask Cue something first."}</p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!voice.latestReplyText}
            onClick={() => voice.playText(voice.latestReplyText)}
            className="flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-xs font-medium text-brand-foreground disabled:opacity-40"
          >
            <Play className="size-3 fill-current" /> Play in selected voice
          </button>
          {voice.speaking && (
            <button type="button" onClick={voice.stopSpeaking} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs">
              <Square className="size-3 fill-current" /> Stop
            </button>
          )}
        </div>
        {voice.notice && <p className="text-xs text-amber-300">{voice.notice}</p>}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-medium text-white/60">Mic check</h3>
        <p className="text-xs text-white/55">
          Mic recording: {voice.micSupported ? "available in this browser" : "NOT available in this browser"} (speech goes to Amazon Transcribe)
        </p>
        {mic.check ? (
          <>
            <p className="text-xs">
              Chrome is using: <span className="font-medium">{mic.check.label}</span>
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-white/10" aria-label="Input level">
              <div className="h-full bg-brand transition-[width] duration-75" style={{ width: `${Math.min(100, mic.check.level * 160)}%` }} />
            </div>
            <details className="text-xs text-white/55">
              <summary className="cursor-pointer">Input devices Chrome sees ({mic.check.devices.length})</summary>
              <ul className="mt-1 list-disc pl-4">
                {mic.check.devices.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </details>
            <button type="button" onClick={mic.stop} className="self-start rounded-full bg-white/10 px-3 py-1.5 text-xs">
              Stop mic test
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void mic.start()} className="flex items-center gap-1.5 self-start rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">
            <Mic className="size-3" /> Test mic (talk and watch the bar)
          </button>
        )}
        {mic.error && <p className="text-xs text-amber-300">{mic.error}</p>}
        <div>
          <h4 className="mb-1 text-xs font-medium text-white/60">Mic and transcription events</h4>
          <ol className="max-h-40 overflow-y-auto rounded-lg bg-white/5 p-2 font-mono text-[11px] leading-relaxed text-white/75">
            {voice.events.length === 0 ? (
              <li className="text-white/40">Press the mic in the chat to start.</li>
            ) : (
              voice.events.map((e, i) => <li key={`${i}-${e}`}>{e}</li>)
            )}
          </ol>
        </div>
      </section>
    </aside>
  );
}
