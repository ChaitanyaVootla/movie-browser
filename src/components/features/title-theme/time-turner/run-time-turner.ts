/**
 * The Time-Turner over Prisoner of Azkaban's hero: the loop, the input and the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model:
 * - one small WebGL canvas from the hero's top (the chain) to just under the
 *   pendant, about three ring-widths wide, left in place (the swing is drawn);
 * - 30 fps while it only turns, 60 while the pointer is near, a turn runs or
 *   the scroll spring moves; governor level 2 drops to 24 fps at dpr 1, level 3
 *   leaves one still frame;
 * - nothing in the frame loop or the input handlers reads layout: the hero is
 *   measured on resize and while its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on a
 * control is the control's, never a turn.
 */

import { levelTable, sandLevels, streamLength } from "./hourglass";
import { measureTurnerScene } from "./layout";
import { applyT } from "./math3";
import {
  createTurner,
  glassFrame,
  isLively,
  REST_OPEN,
  startTurn,
  stepTurner,
  swingOffset,
  turnerPose,
  type TurnerPointer,
  type TurnerScene,
} from "./motion";
import type { TurnerParams } from "./params";
import { createTurnerRenderer, type TurnerRenderer } from "./renderer";

export interface TurnerParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: TurnerParams;
  reducedMotion: boolean;
}

/** Development counters for the perf and render checks (`window.__timeTurner`). */
interface TurnerDebug {
  frames: number;
  workMs: number;
  mode: string;
  outer: number;
  inner: number;
  frac: number;
  timeRate: number;
  x: number;
  y: number;
  turn: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
/** The canvas: this many ring diameters wide, and down to this far under the pendant's centre. */
const BOX_W = 3.0;
const BOX_BELOW = 1.15;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runTimeTurner(parts: TurnerParts): () => void {
  const { layer, canvas, section, article, params, reducedMotion } = parts;
  let renderer: TurnerRenderer | null = null;
  try {
    renderer = createTurnerRenderer(canvas);
  } catch (error: unknown) {
    if (process.env.NODE_ENV !== "production") console.warn("time-turner: no WebGL2", error);
    renderer = null;
  }
  if (!renderer) return () => {};
  const gl: TurnerRenderer = renderer;
  const table = levelTable();

  let scene: TurnerScene = measureTurnerScene(layer, section);
  const state = createTurner({ speed: params.speed, sand: params.sand, seed: (Math.random() * 1e6) | 0 });
  const debug: TurnerDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "cruise",
          outer: 0,
          inner: 0,
          frac: 0,
          timeRate: 1,
          x: 0,
          y: 0,
          turn: () => {
            if (startTurn(state)) start();
          },
        }
      : null;
  if (debug) (window as unknown as { __timeTurner?: TurnerDebug }).__timeTurner = debug;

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
  let pointer: TurnerPointer | null = null;
  let touchUntil = 0;
  let scrollY = window.scrollY;
  let streamAlpha = 0;
  let streamPhase = 0;

  function size(): void {
    const d = scene.diameter;
    boxW = Math.ceil(d * BOX_W);
    boxH = Math.ceil(scene.homeY + d * BOX_BELOW);
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(boxW * dpr);
    const h = Math.round(boxH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = `${boxW}px`;
    canvas.style.height = `${boxH}px`;
    canvas.style.transform = `translate3d(${(scene.homeX - boxW / 2).toFixed(2)}px, 0px, 0)`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measureTurnerScene(layer, section);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    size();
    render(reducedMotion);
  }

  function render(still: boolean): void {
    const pose = turnerPose(state);
    const roll = still ? 0 : pose.roll;
    const pitch = still ? 0 : pose.pitch;
    // The still is the rest pose the page opens in.
    const outer = still ? 0 : pose.outer;
    const inner = still ? REST_OPEN : pose.inner;
    const up = still ? applyT(glassFrame(outer, inner, 0, 0), [0, 1, 0]) : pose.up;
    const frac = pose.frac;
    const levels = sandLevels(table, up[1], frac);
    const lower = up[1] >= 0 ? levels.bottom : levels.top;
    const off = swingOffset(scene, roll);
    gl.draw({
      width: canvas.width,
      height: canvas.height,
      dpr,
      diameter: scene.diameter,
      cx: boxW / 2 + off.dx,
      cy: scene.homeY + off.dy,
      pivotX: boxW / 2,
      pivotY: scene.pivotY,
      outer,
      inner,
      roll: still ? 0 : roll,
      pitch,
      up,
      levels,
      stream: { length: streamLength(up, lower), alpha: still ? 0 : streamAlpha, phase: streamPhase, flow: pose.flow },
      glow: still ? 0.3 : pose.glow,
      ripple: still || level >= 2 ? -1 : pose.ripple,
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
    if (pointer && now > touchUntil && touchUntil > 0) {
      pointer = null;
      touchUntil = 0;
    }
    const budget = 1000 / (level >= 2 ? 24 : isLively(state) ? 60 : 30);
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stepTurner(state, dt, scene, { pointer, scrollY });
    // The stream fades in and out with the flow; its grains run with time's direction.
    const target = Math.min(1, Math.max(0, (Math.abs(state.flow) - 0.004) / 0.03));
    streamAlpha += (target - streamAlpha) * Math.min(1, dt * 9);
    streamPhase += dt * Math.sign(state.flow) * (8 + 6 * Math.min(3, Math.abs(state.timeRate)));
    render(false);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.mode = state.mode;
      debug.outer = state.outer.angle;
      debug.inner = state.inner.angle;
      debug.frac = state.frac;
      debug.timeRate = state.timeRate;
      debug.x = scene.homeX;
      debug.y = scene.homeY;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  const toHero = (e: { clientX: number; clientY: number }) => ({
    x: e.clientX + window.scrollX - pageLeft,
    y: e.clientY + window.scrollY - pageTop,
  });
  const onHero = (x: number, y: number) => x >= 0 && y >= 0 && x <= scene.width && y <= scene.height;

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    const p = toHero(e);
    pointer = onHero(p.x, p.y) ? p : null;
    touchUntil = 0;
    start();
  }

  function onPointerLeave(): void {
    if (touchUntil === 0) pointer = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType !== "touch" || !running()) return;
    // A finger near it speeds the rings for a moment (it is never chased, and the
    // page still scrolls: nothing here prevents the default).
    const p = toHero(e);
    if (!onHero(p.x, p.y)) return;
    pointer = p;
    touchUntil = performance.now() + 1500;
    start();
  }

  function onClick(e: MouseEvent): void {
    if (!running()) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target || !section.contains(target) || target.closest(INTERACTIVE)) return;
    const p = toHero(e);
    if (!onHero(p.x, p.y)) return;
    if (startTurn(state)) start();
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
      stop();
      render(false);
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
  window.addEventListener("click", onClick, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  measure();
  if (!reducedMotion) start();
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
    window.removeEventListener("click", onClick);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    gl.dispose();
    if (debug) delete (window as unknown as { __timeTurner?: TurnerDebug }).__timeTurner;
  };
}
