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

import type { Light } from "../catalog";
import { loadLumaGrid } from "./hotspot";
import { aurora, godRays, lensFlare, sunset } from "./kinds-sky";
import { lightning } from "./kinds-storm";
import { candle, neon, police, projector, searchlight, spotlight } from "./kinds-stage";
import { buildArt, pickHotspot, type LightColors, type LumaGrid, type Scene } from "./scene";
import type { KindDef } from "./types";
import type { Rgb3 } from "./util";

export type LightKind = Exclude<Light, "caustics">;
export type { LightColors } from "./scene";

const KINDS: Record<LightKind, KindDef> = {
  "god-rays": { scale: 0.5, blend: "screen", fps: 24, guard: 0, create: godRays, stillAt: 3 },
  "lens-flare": { scale: 0.5, blend: "screen", fps: 24, guard: 0.2, create: lensFlare, stillAt: 4.5 },
  projector: { scale: 0.6, blend: "normal", fps: 24, guard: 0, create: projector, stillAt: 1 },
  neon: { scale: 0.45, blend: "screen", fps: 30, guard: 0.15, create: neon, stillAt: 1 },
  police: { scale: 0.45, blend: "screen", fps: 30, guard: 0.2, create: police, stillAt: 0.05 },
  lightning: { scale: 0.6, blend: "normal", fps: 30, guard: 0, create: lightning, stillAt: 0 },
  candle: { scale: 0.4, blend: "screen", fps: 24, guard: 0, create: candle, stillAt: 1 },
  // Drawn on the STAGE layer (behind the title), see title-fx-stage.tsx. Normal
  // blend on purpose: over the dark sky it looks the same as screen, and it
  // spares the compositor a blend pass (with its GPU pipeline) behind the text.
  aurora: { scale: 0.5, blend: "normal", fps: 20, guard: 0, create: aurora, stillAt: 20 },
  sunset: { scale: 0.4, blend: "screen", fps: 12, guard: 0.3, create: sunset, stillAt: 1 },
  searchlight: { scale: 0.5, blend: "screen", fps: 24, guard: 0, create: searchlight, stillAt: 4 },
  spotlight: { scale: 0.5, blend: "normal", fps: 20, guard: 0, create: spotlight, stillAt: 2 },
};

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

/** Take light back over the title block: left side on desktop, below the photo on mobile. */
function applyGuard(g: CanvasRenderingContext2D, s: Scene, amount: number) {
  if (amount <= 0) return;
  g.save();
  g.globalCompositeOperation = "destination-out";
  let grad: CanvasGradient;
  if (s.mobile) {
    grad = g.createLinearGradient(0, s.art.h * 0.85, 0, s.art.h * 1.12);
  } else {
    grad = g.createLinearGradient(s.w * 0.5, 0, s.w * 0.34, 0);
  }
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, `rgba(0,0,0,${amount})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s.w, s.h);
  g.restore();
}

export interface LightOptions {
  colors: LightColors;
  /** CORS-enabled backdrop URL; lets sun-like lights start at its brightest spot. */
  backdropSrc?: string | null;
}

/** Run a light on a canvas. Returns a stop function. */
export function startLight(cv: HTMLCanvasElement, kind: LightKind, opts: LightOptions): () => void {
  const g = cv.getContext("2d");
  if (!g) return () => {};
  const def = KINDS[kind];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let render = def.create();
  let grid: LumaGrid | null = null;
  let alive = true;

  const scene: Scene = { w: 1, h: 1, px: def.scale, mobile: false, art: { x: 0, y: 0, w: 1, h: 1 }, colors: opts.colors, hot: null };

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

  let t = Math.random() * 0.2;
  const draw = (dt: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, scene.w, scene.h);
    render(g, scene, t, dt);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    applyGuard(g, scene, def.guard);
  };

  const still = () => {
    // One calm, representative moment (event lights show their resting state).
    render = def.create();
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
    t += dt;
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
