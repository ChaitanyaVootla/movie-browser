/**
 * The One Ring over a Lord of the Rings hero: the loop, the input and the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model:
 * - one small WebGL canvas (about three ring-widths square) that the page
 *   moves with a CSS transform: the GPU shades a few hundred pixels square,
 *   never the whole hero;
 * - 30 fps while it only breathes and turns, 60 while it is falling, lifting,
 *   turning or following the pointer; governor level 2 halves the resolution
 *   and the frame rate, level 3 leaves one still frame;
 * - nothing in the frame loop or the input handlers reads layout: the hero is
 *   measured on resize and while its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, and nothing calls preventDefault. A click on
 * a control is the control's, never a drop.
 */

import { fadeIn } from "../kit/link";
import { CHAIN, createRing, drop, isLively, ringPose, stepRing, swingRoom, type RingPointer, type RingScene } from "./motion";
import { measureRingScene } from "./layout";
import { ringTraits, type RingParams } from "./params";
import { createRingRenderer, type RingRenderer } from "./renderer";
import { renderScript } from "./script";

export interface RingParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  /** The warm light the Ring casts on the hero as it heats. */
  warm: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: RingParams;
  reducedMotion: boolean;
}

/** Development counters for the perf and render checks (`window.__oneRing`). */
interface RingDebug {
  frames: number;
  workMs: number;
  mode: string;
  heat: number;
  x: number;
  y: number;
  drop: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
/** The canvas box, in ring diameters (room for the halo, the tilt and the haze above). */
const BOX_W = 2.6;
const BOX_H = 3.2;
/** Where the Ring's centre sits in its box, from the top. */
const BOX_CY = 0.62;
/** How near a click or tap must land to drop it, in ring diameters (and px at least). */
const DROP_REACH = 1.3;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runOneRing(parts: RingParts): () => void {
  const script = renderScript();
  if (!script) return () => {};
  return createRingRenderer(parts.canvas, script, (gl) => {
    fadeIn(parts.layer);
    return hang(parts, gl);
  });
}

function hang(parts: RingParts, gl: RingRenderer): () => void {
  const { layer, canvas, warm, section, article, params, reducedMotion } = parts;
  const traits = ringTraits(params.mood);

  let scene: RingScene = measureRingScene(layer, section);
  const state = createRing(scene, traits, (Math.random() * 1000) | 0);
  const debug: RingDebug | null =
    process.env.NODE_ENV !== "production"
      ? { frames: 0, workMs: 0, mode: "hang", heat: 0, x: 0, y: 0, drop: () => drop(state) && start() }
      : null;
  if (debug) (window as unknown as { __oneRing?: RingDebug }).__oneRing = debug;

  let level = quality(article);
  let dpr = 1;
  let boxW = 0;
  let boxH = 0;
  let pageLeft = 0;
  let pageTop = 0;
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let pointer: RingPointer | null = null;
  let touchUntil = 0;
  let hovered = false;
  let scrollY = window.scrollY;

  function size(): void {
    const d = scene.diameter;
    boxW = Math.ceil(d * BOX_W);
    boxH = Math.ceil(d * BOX_H);
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(boxW * dpr);
    const h = Math.round(boxH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = `${boxW}px`;
    canvas.style.height = `${boxH}px`;
    const glow = Math.round(d * 7);
    warm.style.width = `${glow}px`;
    warm.style.height = `${glow}px`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measureRingScene(layer, section);
    if (state.mode === "hang") {
      state.x = scene.homeX + state.ox;
      state.y = scene.homeY + state.oy;
    }
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    size();
    render(state.time);
  }

  function render(time: number, stillFrame = false): void {
    const still = stillFrame || reducedMotion;
    const pose = ringPose(state);
    const d = scene.diameter;
    // It hangs from a point CHAIN diameters above it, so a swing carries it along an arc.
    const arc = (pose.swing * Math.PI) / 180;
    const px = pose.x + Math.sin(arc) * d * CHAIN * swingRoom(scene);
    const py = pose.y - (1 - Math.cos(arc)) * d * CHAIN * swingRoom(scene);
    const left = px - boxW / 2;
    const top = py - boxH * BOX_CY;
    canvas.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0)`;
    const heat = still ? 0.5 : pose.heat;
    const glow = Math.round(d * 7);
    warm.style.transform = `translate3d(${(px - glow / 2).toFixed(1)}px, ${(py - glow / 2).toFixed(1)}px, 0)`;
    warm.style.opacity = Math.min(1, heat * heat * 0.9 + pose.flash * 0.8).toFixed(3);
    gl.draw({
      width: canvas.width,
      height: canvas.height,
      dpr,
      diameter: d,
      cx: boxW / 2,
      cy: boxH * BOX_CY,
      scale: pose.scale,
      yaw: still ? 24 : pose.yaw,
      tilt: pose.tilt,
      roll: pose.roll,
      spin: still ? 40 : pose.spin,
      heat,
      flash: pose.flash,
      time,
      warmth: traits.warmth,
      shimmer: level >= 2 ? 0 : traits.shimmer,
    });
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
    const touchActive = pointer?.touch === true && now < touchUntil;
    if (pointer?.touch && !touchActive) pointer = null;
    const lively = isLively(state, pointer !== null);
    const budget = 1000 / (level >= 2 ? 24 : lively ? 60 : 30);
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stepRing(state, dt, scene, traits, { pointer, scrollY });
    render(state.time);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.mode = state.mode;
      debug.heat = state.heat;
      debug.x = state.x;
      debug.y = state.y;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  const toHero = (e: PointerEvent) => ({ x: e.clientX + window.scrollX - pageLeft, y: e.clientY + window.scrollY - pageTop });
  const onHero = (x: number, y: number) => x >= 0 && y >= 0 && x <= scene.width && y <= scene.height;

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") {
      // A finger dragging (usually a scroll) keeps the Ring awake where it is.
      if (pointer?.touch) touchUntil = performance.now() + 1200;
      return;
    }
    const p = toHero(e);
    pointer = onHero(p.x, p.y) ? { x: p.x, y: p.y, touch: false } : null;
    const over = !reducedMotion && pointer !== null && Math.hypot(p.x - state.x, p.y - state.y) <= Math.max(44, scene.diameter * DROP_REACH);
    if (over !== hovered) {
      hovered = over;
      section.style.cursor = over ? "pointer" : "";
    }
    start();
  }

  function onPointerLeave(): void {
    if (pointer && !pointer.touch) pointer = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (reducedMotion || !running()) return;
    const p = toHero(e);
    if (!onHero(p.x, p.y)) return;
    const touch = e.pointerType === "touch";
    if (touch) {
      // Touch near it wakes it: the writing heats under the finger for a moment.
      pointer = { x: p.x, y: p.y, touch: true };
      touchUntil = performance.now() + 1600;
      start();
    }
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    const reach = Math.max(touch ? 56 : 44, scene.diameter * DROP_REACH);
    if (Math.hypot(p.x - state.x, p.y - state.y) <= reach && drop(state)) start();
  }

  function onScroll(): void {
    scrollY = window.scrollY;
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
      // The still: it stays, unmoving.
      stop();
      render(state.time);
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
  if (reducedMotion) {
    // A still, composed frame: the Ring at rest, its writing lit at half.
    render(0, true);
  } else {
    start();
  }
  layer.dataset.ready = "";

  return () => {
    disposed = true;
    if (hovered) section.style.cursor = "";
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
    gl.dispose();
    if (debug) delete (window as unknown as { __oneRing?: RingDebug }).__oneRing;
  };
}

