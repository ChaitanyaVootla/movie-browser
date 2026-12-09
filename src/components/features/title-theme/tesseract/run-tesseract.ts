/**
 * The Tesseract over The Avengers' hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model:
 * - one small WebGL canvas (five cube-edges square) that the page moves with
 *   a CSS transform: the GPU shades a few hundred pixels square, never the
 *   whole hero; the cube's light on the hero is a CSS gradient moved the same way;
 * - 30 fps while only the slow cloud turns, 60 while the energy surges, arcs
 *   are alive or the pointer is near (30 again while the page scrolls); governor level
 *   2 drops to 1x resolution, half the volume samples and 24 fps; level 3
 *   leaves one still frame;
 * - nothing in the frame loop or the input handlers reads layout: the hero is
 *   measured on resize and while its content streams in;
 * - the portal ring is a gradient div animated on the compositor (WAAPI,
 *   transform and opacity), made on a click and removed when it ends.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, and nothing calls preventDefault. A click on
 * a control is the control's, never a pulse.
 */

import { createCube, cubePose, cubeRotation, isLively, pulse, stepCube, type CubePointer, type CubeScene } from "./motion";
import { measureCubeScene } from "./layout";
import type { TesseractParams } from "./params";
import { createCubeRenderer, type ArcFrame, type CubeRenderer } from "./renderer";

export interface TesseractParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  /** The cool light the cube casts on the hero (and the back of the logo). */
  light: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  /** Class for a portal ring element. */
  ringClass: string;
  params: TesseractParams;
  reducedMotion: boolean;
}

/** Development counters for the perf and render checks (`window.__tesseract`). */
interface TesseractDebug {
  frames: number;
  workMs: number;
  near: number;
  surge: number;
  x: number;
  y: number;
  edge: number;
  pulse: () => void;
  surgeNow: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
/** The canvas box, in cube edges (room for the glow and the arcs). */
const BOX = 5;
/** The light the cube casts on the hero, in cube edges across. */
const LIGHT = 7;
/** A composed angle for the still frame (three faces, a corner toward the title). */
const STILL_TURN = 32;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function arcFrames(arcs: ReturnType<typeof cubePose>["arcs"], time: number, box: number, dpr: number): ArcFrame[] {
  const c = box / 2;
  return arcs.map((a) => {
    const age = Math.min(1, Math.max(0, (time - a.born) / a.life));
    const grow = Math.min(1, age / 0.35);
    const fade = age < 0.35 ? 1 : 1 - ((age - 0.35) / 0.65) ** 1.5;
    return {
      x0: (c + a.x0) * dpr,
      y0: (c - a.y0) * dpr,
      x1: (c + a.x1) * dpr,
      y1: (c - a.y1) * dpr,
      grow: 1 - (1 - grow) * (1 - grow),
      fade,
      seed: a.seed,
      strength: a.strength,
    };
  });
}

export function runTesseract(parts: TesseractParts): () => void {
  const { layer, canvas, light, section, article, params, reducedMotion, ringClass } = parts;
  let renderer: CubeRenderer | null = null;
  try {
    renderer = createCubeRenderer(canvas, params.seed);
  } catch (error: unknown) {
    if (process.env.NODE_ENV !== "production") console.warn("tesseract: no WebGL2", error);
    renderer = null;
  }
  if (!renderer) return () => {};
  const gl: CubeRenderer = renderer;

  let scene: CubeScene = measureCubeScene(layer, section, params.size);
  const state = createCube(params.seed);
  let level = quality(article);
  let dpr = 1;
  let box = 0;
  let pageLeft = 0;
  let pageTop = 0;
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let pointer: CubePointer | null = null;
  let touchUntil = 0;
  let scrollY = window.scrollY;
  let lastScroll = -1000;
  const rings = new Set<HTMLElement>();

  const debug: TesseractDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          near: 0,
          surge: 0,
          x: 0,
          y: 0,
          edge: 0,
          pulse: () => firePulse(),
          surgeNow: () => {
            state.nextSurge = state.time;
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __tesseract?: TesseractDebug }).__tesseract = debug;

  function size(): void {
    box = Math.ceil(scene.edge * BOX);
    // 1.5x is as sharp as the glow and the energy need; the edges are antialiased in the shader.
    dpr = level >= 2 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.round(box * dpr);
    if (canvas.width !== w || canvas.height !== w) {
      canvas.width = w;
      canvas.height = w;
    }
    canvas.style.width = `${box}px`;
    canvas.style.height = `${box}px`;
    const l = Math.round(scene.edge * LIGHT);
    light.style.width = `${l}px`;
    light.style.height = `${l}px`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measureCubeScene(layer, section, params.size);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    size();
    render(reducedMotion || level >= 3);
  }

  function render(still = false): void {
    const pose = cubePose(state, scene);
    const x = still ? scene.homeX : pose.x;
    const y = still ? scene.homeY : pose.y;
    canvas.style.transform = `translate3d(${(x - box / 2).toFixed(2)}px, ${(y - box / 2).toFixed(2)}px, 0)`;
    const l = Math.round(scene.edge * LIGHT);
    light.style.transform = `translate3d(${(x - l / 2).toFixed(1)}px, ${(y - l / 2).toFixed(1)}px, 0)`;
    const glow = still ? 1.1 : pose.glow;
    light.style.opacity = Math.min(1, 0.5 * params.energy * (0.75 + 0.25 * glow) + (still ? 0 : pose.surge * 0.35)).toFixed(3);
    gl.draw({
      width: canvas.width,
      height: canvas.height,
      dpr,
      cx: (box / 2) * dpr,
      cy: (box / 2) * dpr,
      px: (scene.edge / 2) * dpr,
      rot: still ? cubeRotation(STILL_TURN) : pose.rot,
      glow,
      surge: still ? 0 : pose.surge,
      phase: still ? 7.3 : pose.phase,
      time: state.time,
      energy: params.energy,
      steps: level >= 2 ? 7 : 14,
      arcs: still ? [] : arcFrames(pose.arcs, state.time, box, dpr),
    });
    if (debug) {
      debug.near = pose.near;
      debug.surge = pose.surge;
      debug.x = x;
      debug.y = y;
      debug.edge = scene.edge;
    }
  }

  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
  }

  function start(): void {
    if (frame || !running()) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(now: number): void {
    frame = 0;
    if (!running()) return;
    if (pointer?.touch && now > touchUntil) pointer = null;
    // 60 fps only for the pointer's arcs; while the page scrolls the cube keeps to 30,
    // leaving the frame to the scroll.
    const scrolling = now - lastScroll < 200;
    const budget = 1000 / (level >= 2 ? 24 : !scrolling && (isLively(state) || pointer) ? 60 : 30);
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stepCube(state, dt, scene, { pointer, scrollY });
    render();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- the portal ring ------------------------------------------------------------------
  function firePulse(): void {
    if (!pulse(state)) return;
    start();
    const pose = cubePose(state, scene);
    // Across the left half of the hero on desktop; across the picture on a phone.
    const radius = scene.phone ? scene.width * 0.85 : Math.max(pose.x, scene.width * 0.45);
    [0, 170].forEach((delay, i) => {
      const ring = document.createElement("div");
      ring.className = ringClass;
      ring.style.width = `${radius * 2}px`;
      ring.style.height = `${radius * 2}px`;
      ring.style.left = `${(pose.x - radius).toFixed(1)}px`;
      ring.style.top = `${(pose.y - radius).toFixed(1)}px`;
      layer.appendChild(ring);
      rings.add(ring);
      const strength = i === 0 ? 1 : 0.45;
      const anim = ring.animate(
        [
          { transform: "scale(0.04)", opacity: 0 },
          { transform: "scale(0.1)", opacity: strength, offset: 0.06 },
          { transform: "scale(0.55)", opacity: strength * 0.95, offset: 0.45 },
          { transform: "scale(0.82)", opacity: strength * 0.55, offset: 0.75 },
          { transform: "scale(1)", opacity: 0 },
        ],
        { duration: 2100, delay, easing: "cubic-bezier(0.3, 0.45, 0.45, 1)", fill: "both" },
      );
      const done = () => {
        ring.remove();
        rings.delete(ring);
      };
      anim.addEventListener("finish", done);
      anim.addEventListener("cancel", done);
    });
  }

  // ---- input --------------------------------------------------------------------------
  const toHero = (e: PointerEvent) => ({ x: e.clientX + window.scrollX - pageLeft, y: e.clientY + window.scrollY - pageTop });
  const onHero = (x: number, y: number) => x >= 0 && y >= 0 && x <= scene.width && y <= scene.height;

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") {
      // A finger dragging (usually a scroll) keeps the cube awake for a moment.
      if (pointer?.touch) touchUntil = performance.now() + 1200;
      return;
    }
    const p = toHero(e);
    pointer = onHero(p.x, p.y) ? { x: p.x, y: p.y, touch: false } : null;
    start();
  }

  function onPointerLeave(): void {
    if (pointer && !pointer.touch) pointer = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (!running()) return;
    const p = toHero(e);
    if (!onHero(p.x, p.y)) return;
    if (e.pointerType === "touch") {
      // Touch near it brightens it, and its arcs reach for the finger.
      pointer = { x: p.x, y: p.y, touch: true };
      touchUntil = performance.now() + 1600;
      start();
    }
    if (e.button > 0) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    firePulse();
  }

  function onScroll(): void {
    scrollY = window.scrollY;
    lastScroll = performance.now();
    start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const resChanged = (next >= 2) !== (level >= 2);
    level = next;
    if (resChanged) measure();
    if (level >= 3) {
      // The still: lit, unmoving.
      stop();
      render(true);
      return;
    }
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  const remeasure = [600, 1800, 4000].map((ms) => window.setTimeout(measure, ms));
  const logoImg = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  logoImg?.addEventListener("load", measure);

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  measure();
  if (!reducedMotion && level < 3) start();
  layer.dataset.ready = "";

  return () => {
    disposed = true;
    stop();
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    logoImg?.removeEventListener("load", measure);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    rings.forEach((r) => r.remove());
    rings.clear();
    gl.dispose();
    if (debug) delete (window as unknown as { __tesseract?: TesseractDebug }).__tesseract;
  };
}
