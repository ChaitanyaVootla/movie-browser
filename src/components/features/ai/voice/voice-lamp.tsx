"use client";

/**
 * The lamp: Cue's voice-chat visual. It IS Cue's icon: the lamp renders
 * `AISparkIcon` itself (not a copy of its paths, not a redrawn star) and only
 * animates it. Nothing is drawn around it: no glow, no halo, no beam.
 *
 * Each frame every ray (`path[data-ray]` inside the icon) gets a transform that
 * stretches it along its own axis from the centre, so the voice only lengthens
 * the icon's rays; at rest the transform is removed and the lamp is the icon,
 * pixel for pixel. A short level history feeds the rays in turn (ray i shows the
 * level from i·3 frames ago), so speech ripples around the star. While Cue
 * thinks, a pulse chases round the rays.
 *
 * One requestAnimationFrame loop while mounted and the tab is visible. No React
 * state in the loop, no canvas, no generated geometry. Under
 * prefers-reduced-motion there is no loop: the static icon (thinking pulses its
 * opacity in CSS).
 */
import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { AISparkIcon } from "../ai-icon";
import { CUE_SPARK_CENTER, CUE_SPARK_RAYS } from "../cue-spark";
import { useCueVoice } from "./cue-voice";
import styles from "./voice-stage.module.css";

export type LampPhase = "listening" | "hearing" | "thinking" | "speaking";

const RAYS = CUE_SPARK_RAYS.length;
/** Frames of level history; ray i reads `i * RAY_LAG` frames back. */
const RAY_LAG = 3;
const HISTORY = RAYS * RAY_LAG;
/** Speech pins `getLevel` near 1 (it is RMS × 6), so damp it before it drives the rays. */
const VOICE_GAIN = 0.8;
const ATTACK = 0.35;
const RELEASE = 0.12;

/** A ray's length at full level, as a multiple of the icon's (1 = the icon at rest). */
const MAX_STRETCH = 1.55;
/**
 * The icon's size inside the lamp box. Its rays reach 9/24 of the icon from the
 * centre, so a fully stretched ray (×1.55) reaches 0.8 × 0.58 = 0.47 of the box:
 * inside it, never clipped.
 */
const ICON_SCALE = 0.8;

const zero = () => 0;

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

/** How long a ray is at `level` 0..1, as a multiple of its icon length (pure). */
export function rayStretch(level: number): number {
  return 1 + (MAX_STRETCH - 1) * clamp01(level);
}

/**
 * The affine matrix [a, b, c, d, e, f] that stretches a ray by `k` along its own
 * axis (`angle`, degrees clockwise from up) about the spark's centre, leaving its
 * width alone. So the ray keeps the icon's silhouette and only gets longer.
 * k = 1 is the identity. Pure (exported for tests).
 */
export function rayMatrix(angle: number, k: number): [number, number, number, number, number, number] {
  const rad = (angle * Math.PI) / 180;
  const ux = Math.sin(rad);
  const uy = -Math.cos(rad);
  const s = k - 1;
  const a = 1 + s * ux * ux;
  const b = s * ux * uy;
  const d = 1 + s * uy * uy;
  const c0 = CUE_SPARK_CENTER;
  return [a, b, b, d, c0 - (a + b) * c0, c0 - (b + d) * c0];
}

function matrixAttr(m: readonly number[]): string {
  return `matrix(${m.map((v) => v.toFixed(4)).join(" ")})`;
}

/** Ray levels for one frame (pure, exported for tests). */
export function rayLevels(phase: LampPhase, history: readonly number[], t: number): number[] {
  const levels = new Array<number>(RAYS);
  for (let i = 0; i < RAYS; i++) {
    if (phase === "thinking") {
      // A pulse chasing around the rays, like a loading spinner made of the star.
      const wave = Math.max(0, Math.sin(t * 5 - (i * Math.PI) / 4));
      levels[i] = 0.12 + 0.6 * wave * wave * wave;
    } else {
      const voice = VOICE_GAIN * (history[i * RAY_LAG] ?? 0);
      // Breathing at rest, so a quiet room still shows the star is listening.
      const breath = 0.08 + 0.06 * Math.sin(t * 1.6 + i * 0.9);
      levels[i] = Math.max(breath, voice);
    }
  }
  return levels;
}

interface VoiceLampProps {
  /** Box size in px (56 / 64 dock, 144 / 168 hero). */
  size: number;
  phase: LampPhase;
  layout: "dock" | "hero";
  /** Talking → interrupt, hearing → send now; undefined = not pressable. */
  onPress?: () => void;
  pressLabel: string;
}

export function VoiceLamp({ size, phase, layout, onPress, pressLabel }: VoiceLampProps) {
  const voice = useCueVoice();
  const getLevel = voice?.getLevel ?? zero;
  const getOutputLevel = voice?.getOutputLevel ?? zero;
  const reduced = useReducedMotion() ?? false;

  const iconRef = useRef<HTMLSpanElement>(null);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });

  useEffect(() => {
    const host = iconRef.current;
    if (!host) return;
    // The icon's own paths, indexed like CUE_SPARK_RAYS (and like rayLevels).
    const rays = CUE_SPARK_RAYS.map((_, i) => host.querySelector<SVGPathElement>(`path[data-ray="${i}"]`));
    // Back to the icon exactly (no transform) whenever the loop stops or restarts.
    const rest = () => rays.forEach((ray) => ray?.removeAttribute("transform"));
    if (reduced) {
      rest();
      return;
    }

    let frame = 0;
    let mic = 0;
    let out = 0;
    const history = new Array<number>(HISTORY).fill(0);
    const loop = (now: number) => {
      const p = phaseRef.current;
      const micTarget = clamp01(getLevel());
      const outTarget = clamp01(getOutputLevel());
      mic += (micTarget - mic) * (micTarget > mic ? ATTACK : RELEASE);
      out += (outTarget - out) * (outTarget > out ? ATTACK : RELEASE);
      if (p !== "speaking") out = 0;

      // Whose voice the rays carry: Cue's while it talks (yours still shows if
      // you talk over it), yours otherwise.
      const voiceNow = p === "speaking" ? Math.max(out, mic * 0.6) : mic;
      history.pop();
      history.unshift(voiceNow);
      const levels = rayLevels(p, history, now / 1000);
      for (let i = 0; i < RAYS; i++) {
        rays[i]?.setAttribute("transform", matrixAttr(rayMatrix(CUE_SPARK_RAYS[i].angle, rayStretch(levels[i]))));
      }
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (!frame && document.visibilityState === "visible") frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      rest();
    };
  }, [reduced, getLevel, getOutputLevel]);

  return (
    <div className={styles.lamp} style={{ width: size, height: size }} data-phase={phase} data-layout={layout}>
      <button
        type="button"
        onClick={onPress}
        disabled={!onPress}
        aria-label={pressLabel}
        title={onPress ? pressLabel : undefined}
        data-testid="ai-voice-lamp"
        className={cn(
          styles.hit,
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
        )}
      >
        <span ref={iconRef} className={styles.star} aria-hidden>
          <AISparkIcon size={Math.round(size * ICON_SCALE)} animated={false} />
        </span>
      </button>
    </div>
  );
}
