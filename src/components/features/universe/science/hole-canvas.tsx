"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  createBlackHoleRenderer,
  DEFAULT_PARAMS,
  type BlackHoleRenderer,
  type CameraAngles,
  type LiveParams,
} from "@/components/features/title-theme/black-hole";

/**
 * Drives the title page's black-hole renderer for the science page's diagram,
 * through that folder's public entry (`title-theme/black-hole/index.ts`,
 * another owner's code; nothing else in the folder is imported).
 *
 * - ONE renderer for the page's life. The switches (beaming, colour shift,
 *   gravity's redshift) go through `renderer.setParams`: uniforms only.
 * - The explorer owns the view: where the hole sits, how large it is and where
 *   the camera stands (`HoleTarget`, eased there by the explorer's own loop).
 *   The markings are laid out from the same numbers, so the canvas never
 *   reports anything back and nothing is measured per frame.
 * - It stops when the canvas is off screen or the tab is hidden. With reduced
 *   motion it draws one still frame per change and never animates.
 */

const FPS = 30;
const FPS_MOVING = 60;
const FPS_CHEAP = 24;
const MIN_SCALE = 0.6;
const MAX_SCALE = 0.85;
const CHEAP_SCALE = 0.5;
const DPR_FACTOR = 0.6;
/** Frame interval (ms, median over a window) above which the page goes cheap. */
const SLOW_FRAME_MS = 48;
const STILL_TIME = 7;
const NO_BAND = [0, 0, 0, 0] as const;
/** The disk's tint (sRGB): the film's warm white-gold. */
const DISK_TINT = [246, 207, 150] as const;

export const HOLE_CHANGE_EVENT = "science-hole-change";

/** What the canvas is asked to show, read from a ref (no re-render). */
export interface HoleTarget {
  /** The hole's centre in the stage box, CSS px from its top left. */
  cx: number;
  cy: number;
  /** CSS px per horizon radius. 0 until the stage is measured. */
  k: number;
  /** Where the camera stands (never rolled: the markings assume a level view). */
  camera: CameraAngles;
  /** True while the view is easing or being dragged: draw at the display's rate. */
  moving: boolean;
  params: LiveParams;
  /** Bumped when `params` change. */
  paramsVersion: number;
  /** Bumped on every change, so a paused or still canvas knows to redraw. */
  version: number;
}

export interface HoleCanvasProps {
  targetRef: RefObject<HoleTarget>;
  /** "live" once a frame is on the canvas, "failed" when WebGL2 or the shader is missing. */
  onStatus: (status: "live" | "failed") => void;
}

export default function HoleCanvas({ targetRef, onStatus }: HoleCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: BlackHoleRenderer | null = null;
    let raf = 0;
    let disposed = false;
    let onScreen = true;
    let shown = false;
    let time = STILL_TIME;
    let last = 0;
    let lastDraw = 0;
    let cheap = false;
    let drawnVersion = -1;
    let appliedVersion = -1;
    const intervals: number[] = [];
    /** Backing size (device px) and device px per CSS px. */
    let size = { w: 0, h: 0, scale: 1 };

    const still = () => reduceMotion.matches;

    const measure = (cw: number, ch: number) => {
      if (!cw || !ch) return;
      const cap = cheap ? CHEAP_SCALE : MAX_SCALE;
      const scale = Math.min(cap, Math.max(Math.min(cap, MIN_SCALE), (window.devicePixelRatio || 1) * DPR_FACTOR));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      size = { w, h, scale };
    };

    const fail = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      renderer?.dispose();
      renderer = null;
      if (!disposed) {
        setReady(false);
        onStatus("failed");
      }
    };

    const draw = () => {
      const t = targetRef.current;
      if (!renderer || !size.w || !(t.k > 0)) return false;
      try {
        if (!renderer.ready()) return false;
      } catch {
        fail(); // shader failed to compile: the drawing underneath stays
        return false;
      }
      if (t.paramsVersion !== appliedVersion) {
        appliedVersion = t.paramsVersion;
        renderer.setParams(t.params);
      }
      renderer.draw({
        time,
        width: size.w,
        height: size.h,
        rsPerPx: 1 / (t.k * size.scale),
        brand: DISK_TINT,
        band: NO_BAND,
        camera: t.camera,
        samples: cheap ? 1 : 2,
        fade: 1,
        // GL y runs up from the bottom.
        center: [t.cx * size.scale, size.h - t.cy * size.scale],
      });
      drawnVersion = t.version;
      if (!shown) {
        shown = true;
        setReady(true);
        onStatus("live");
      }
      return true;
    };

    const running = () => onScreen && document.visibilityState === "visible" && !still();

    const govern = (dtMs: number) => {
      if (cheap || dtMs <= 0) return;
      intervals.push(dtMs);
      if (intervals.length < 45) return;
      const sorted = [...intervals].sort((a, b) => a - b);
      intervals.length = 0;
      if ((sorted[Math.floor(sorted.length / 2)] ?? 0) > SLOW_FRAME_MS) {
        cheap = true;
        measure(size.w / size.scale, size.h / size.scale);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      if (!renderer) return;
      const dtMs = last ? now - last : 0;
      last = now;
      time += Math.min(dtMs / 1000, 0.1);
      const fps = cheap ? FPS_CHEAP : targetRef.current.moving ? FPS_MOVING : FPS;
      if (now - lastDraw >= 1000 / fps - 2 || !shown) {
        if (lastDraw) govern(now - lastDraw);
        lastDraw = now;
        draw();
      }
      if (running() || !shown) raf = requestAnimationFrame(tick);
    };

    /** One frame, retried while the shaders link or the stage is unmeasured. */
    const drawOnce = () => {
      if (raf || !renderer) return;
      raf = requestAnimationFrame(function once() {
        raf = 0;
        if (!draw() && renderer && !shown) raf = requestAnimationFrame(once);
      });
    };

    const kick = () => {
      if (!renderer || raf) return;
      last = 0;
      lastDraw = 0;
      if (running()) raf = requestAnimationFrame(tick);
      else if (!shown || targetRef.current.version !== drawnVersion) {
        if (still()) time = STILL_TIME;
        drawOnce();
      }
    };

    const start = () => {
      if (disposed || renderer) return;
      try {
        renderer = createBlackHoleRenderer(canvas, DEFAULT_PARAMS);
      } catch {
        renderer = null; // no WebGL2: the drawing stays
        onStatus("failed");
        return;
      }
      kick();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
      renderer = null;
      shown = false;
      appliedVersion = -1;
      setReady(false);
    };
    const onRestored = () => start();
    const restart = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      kick();
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", kick);
    reduceMotion.addEventListener("change", restart);
    // The explorer says when the place or a switch changed. The animated loop
    // reads the ref every frame; a paused or still canvas needs one more frame.
    window.addEventListener(HOLE_CHANGE_EVENT, kick);

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      kick();
    });
    io.observe(canvas);
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      measure(box.width, box.height);
      drawnVersion = -1;
      kick();
    });
    ro.observe(canvas);

    // The hole is the first thing on the page: start on the next frame rather
    // than waiting for an idle slot, so the shaders begin compiling early.
    const first = requestAnimationFrame(start);

    return () => {
      disposed = true;
      cancelAnimationFrame(first);
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", kick);
      reduceMotion.removeEventListener("change", restart);
      window.removeEventListener(HOLE_CHANGE_EVENT, kick);
      renderer?.dispose();
      renderer = null;
    };
  }, [targetRef, onStatus]);

  return <canvas ref={ref} data-hole-canvas="" data-ready={ready ? "true" : undefined} aria-hidden="true" />;
}
