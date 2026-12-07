/**
 * The light engine: runs one light on a canvas laid over a title hero.
 *
 * Cheap by construction: soft lights render at 40-50% of css size and are
 * upscaled by the browser (a free blur; device pixel ratio is ignored), every
 * shape is prebuilt into a plate and a frame only composites plates, frames
 * are capped (12-30 fps by how fast each light moves) with a safety valve
 * that halves the rate on slow devices, the loop stops off screen and in
 * hidden tabs, and reduced motion draws one still frame.
 *
 * The effects box (title-fx.module.css) masks every layer down to ~20% over
 * the title block, so lights are tuned to read on the picture. `guard` is an
 * extra, per-light pull-back for the few that spill sideways.
 */

import type { LayerSettings } from "@/lib/title-looks/types";
import { loadLumaGrid } from "./hotspot";
import { KINDS, type LightKind } from "./kinds";
import { buildArt, pickHotspot, type LightColors, type LumaGrid, type Scene } from "./scene";
import { drawLightFrame, lightTuning } from "./settings";
import type { Renderer } from "./types";
import { seededRandom, withRandom, type Rgb3 } from "./util";

export type { LightKind } from "./kinds";
export type { LightColors } from "./scene";

/** A fresh renderer for a kind (state such as strikes and motes lives inside it). */
export function createLightRenderer(kind: LightKind, rng: (() => number) | null = null): Renderer {
  return withRandom(rng, () => KINDS[kind].create());
}

/** Largest canvas edge in px, whatever the hero size. */
const MAX_EDGE = 1600;

export function lightBlend(kind: LightKind): "screen" | "normal" {
  return KINDS[kind].blend;
}

function cssRgb(el: Element, name: string, fallback: Rgb3): Rgb3 {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const parts = raw.split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number);
  return parts.length === 3 && parts.every((n) => Number.isFinite(n)) ? [parts[0], parts[1], parts[2]] : fallback;
}

/** Colors from the title's CSS variables (set by TitleTheme on the page). */
export function readLightColors(el: Element): LightColors {
  return {
    accent: cssRgb(el, "--brand-rgb", [234, 36, 52]),
    secondary: cssRgb(el, "--title-secondary-rgb", [120, 170, 240]),
    base: cssRgb(el, "--hero-base-rgb", [10, 10, 12]),
  };
}

export interface LightOptions {
  colors: LightColors;
  /** CORS-enabled backdrop URL; lets sun-like lights start at its brightest spot. */
  backdropSrc?: string | null;
  /** Authored layer settings (undefined = today's tuning). */
  settings?: LayerSettings;
}

/** Run a light on a canvas. Returns a stop function. */
export function startLight(cv: HTMLCanvasElement, kind: LightKind, opts: LightOptions): () => void {
  const g = cv.getContext("2d");
  if (!g) return () => {};
  const def = KINDS[kind];
  const tuning = lightTuning(opts.settings, opts.colors);
  if (tuning.intensity <= 0) {
    // Intensity 0: nothing to draw, so no loop at all.
    g.clearRect(0, 0, cv.width, cv.height);
    return () => {};
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rng = tuning.seed === null ? null : seededRandom(tuning.seed);
  let render = createLightRenderer(kind, rng);
  let grid: LumaGrid | null = null;
  let alive = true;

  const scene: Scene = { w: 1, h: 1, px: def.scale, mobile: false, art: { x: 0, y: 0, w: 1, h: 1 }, colors: opts.colors, hot: null, tint: tuning.tint };

  const resize = () => {
    // Layout size (offsetWidth), not the transformed box, so a scaled preview
    // still lays out like the real hero.
    const cssW = Math.max(1, cv.offsetWidth);
    const cssH = Math.max(1, cv.offsetHeight);
    const sc = Math.min(def.scale, MAX_EDGE / Math.max(cssW, cssH));
    const w = Math.max(1, Math.round(cssW * sc));
    const h = Math.max(1, Math.round(cssH * sc));
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    scene.w = w;
    scene.h = h;
    scene.px = sc;
    scene.mobile = cssW < 768;
    scene.art = buildArt(w, h, scene.mobile);
    scene.hot = grid ? pickHotspot(grid, w, h, scene.mobile) : null;
  };

  // Speed is a time scale: the light's clock runs slower or faster.
  let t = rng ? 0 : Math.random() * 0.2;
  const draw = (dt: number) => drawLightFrame(g, kind, render, scene, t, dt * tuning.speed, tuning, rng);

  const still = () => {
    // One calm, representative moment (event lights show their resting state).
    render = createLightRenderer(kind, rng);
    t = def.stillAt ?? 1;
    draw(0);
  };

  resize();
  const ro = new ResizeObserver(() => {
    resize();
    if (reduced) still();
  });
  ro.observe(cv);

  if (opts.backdropSrc) {
    loadLumaGrid(opts.backdropSrc).then((gr) => {
      if (!alive || !gr) return;
      grid = gr;
      scene.hot = pickHotspot(gr, scene.w, scene.h, scene.mobile);
      if (reduced) still();
    });
  }

  if (reduced) {
    still();
    return () => {
      alive = false;
      ro.disconnect();
    };
  }

  // Frame cap, and a safety valve: if this light's own work averages over
  // ~6 ms a frame on this device, it halves its frame rate (down to 10 fps).
  let minStep = 1 / def.fps - 0.002;
  let cost = 0;
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    if (acc < minStep) return;
    const dt = Math.min(0.1, acc);
    acc = 0;
    t += dt * tuning.speed;
    const t0 = performance.now();
    draw(dt);
    cost = cost * 0.9 + (performance.now() - t0) * 0.1;
    if (cost > 6 && minStep < 0.1) {
      minStep = Math.min(0.1, minStep * 2);
      cost = 0;
    }
  };
  const play = () => {
    if (raf || !visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const pause = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) play();
    else pause();
  });
  io.observe(cv);
  const onVis = () => (document.hidden ? pause() : play());
  document.addEventListener("visibilitychange", onVis);
  play();

  return () => {
    alive = false;
    pause();
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    // Release the backing store now rather than at GC.
    cv.width = 0;
    cv.height = 0;
  };
}
