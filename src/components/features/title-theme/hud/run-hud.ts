/**
 * JARVIS's HUD over Iron Man's hero: the loop, the input and the page's rules
 * (pause off screen and in hidden tabs, the frame-time governor, reduced motion).
 *
 * Cost model: one small canvas (about 7 ring radii across) rides with the
 * reticle on a CSS transform and is redrawn each frame (a few Path2D strokes).
 * When nothing moves but the rings' own scan it draws at 30 fps; powered down
 * (the hero scrolled away), off screen or in a hidden tab it does not run at all.
 * Nothing in the frame loop or the input handlers reads layout: the hero and its
 * controls are measured on resize and while content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault. Hovering a real
 * control is found by hit-testing the measured rects, so the buttons keep working.
 */

import { drawBlast } from "./blast";
import { drawHud } from "./draw";
import { hitControl, measureHudScene, PHONE_WIDTH, type HudScene } from "./layout";
import {
  createHud,
  createRng,
  fire,
  isCalm,
  powerDown,
  powerUp,
  powerWanted,
  scrollTilt,
  stepHud,
  type Hud,
  type HudInput,
} from "./motion";
import type { HudParams } from "./params";

export interface HudParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  /** The blast's own canvas, the size of the layer only while a blast is in flight. */
  fx: HTMLCanvasElement;
  params: HudParams;
  reducedMotion: boolean;
  /** Development: a fixed seed. */
  seed?: number;
}

/** Development counters for the perf and render checks (`window.__hud`). */
interface HudDebug {
  frames: number;
  workMs: number;
  power: string;
  x: number;
  y: number;
  lock: number;
  ctrl: string;
  scene: () => HudScene | null;
  /** Shoot scripts: jump to the next glide now; boot again. */
  glide: () => void;
  reboot: () => void;
}

const FRAME_MS = 1000 / 60;
const CALM_FRAME_MS = 1000 / 30;
/** Desktop navbar height (DESIGN.md: exactly 64px): the HUD powers down before sliding under it. */
const NAVBAR = 64;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runHud(parts: HudParts): () => void {
  const { layer, section, article, canvas, fx, params, reducedMotion } = parts;
  const fxCtx = fx.getContext("2d");
  let fxDpr = 0;
  let blasts = 0;
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const debug: HudDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          power: "boot",
          x: 0,
          y: 0,
          lock: 0,
          ctrl: "",
          scene: () => scene,
          glide: () => {
            if (h) h.nextGlideAt = 0;
            start();
          },
          reboot: () => {
            if (!h) return;
            h.power = "boot";
            h.powerAt = performance.now();
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __hud?: HudDebug }).__hud = debug;

  let scene: HudScene | null = null;
  let h: Hud | null = null;
  let side = 0;
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let last = 0;
  let lastDraw = 0;
  let disposed = false;
  let lastScrollY = window.scrollY;
  let scrollDelta = 0;
  /** Smoothed scroll speed, px/s. */
  let scrollV = 0;
  let lastTouch = -1e9;
  let client: { x: number; y: number } | null = null;
  const input: HudInput = { pointer: null, touch: null };

  const phone = () => window.innerWidth < PHONE_WIDTH;

  function size(): void {
    if (!scene) return;
    const nextDpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const nextSide = scene.half * 2;
    if (nextSide === side && nextDpr === dpr) return;
    side = nextSide;
    dpr = nextDpr;
    canvas.width = Math.round(side * dpr);
    canvas.height = Math.round(side * dpr);
    canvas.style.width = `${side}px`;
    canvas.style.height = `${side}px`;
  }

  let lastTransform = "";
  function render(now: number): void {
    if (!h || !scene) return;
    const left = Math.round(h.x) - scene.half;
    const top = Math.round(h.y) - scene.half;
    const tf = `translate3d(${left}px, ${top}px, 0)`;
    if (tf !== lastTransform) canvas.style.transform = lastTransform = tf;
    drawHud(ctx as CanvasRenderingContext2D, h, scene, now, {
      side,
      dpr,
      ox: h.x - left,
      oy: h.y - top,
      cheap: level >= 2,
    });
    renderBlast(now);
    lastDraw = now;
    if (debug) {
      debug.power = h.power;
      debug.x = h.x;
      debug.y = h.y;
      debug.lock = h.lock;
      debug.ctrl = h.ctrl?.label ?? "";
    }
  }

  /** The blast canvas: allocated when a blast starts, drawn while it runs, emptied after (0 cost at rest). */
  function renderBlast(now: number): void {
    if (!fxCtx || !scene || !h) return;
    if (!h.blast) {
      if (fxDpr) {
        fx.width = 0;
        fx.height = 0;
        fx.style.visibility = "hidden";
        fxDpr = 0;
      }
      return;
    }
    if (!fxDpr) {
      // Soft light needs few pixels: about 1.3 M at most.
      fxDpr = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(1.3e6 / Math.max(1, scene.width * scene.height)));
      fx.width = Math.round(scene.width * fxDpr);
      fx.height = Math.round(scene.height * fxDpr);
      fx.style.width = `${scene.width}px`;
      fx.style.height = `${scene.height}px`;
      fx.style.visibility = "visible";
    }
    drawBlast(fxCtx, h.blast, scene, now, fxDpr);
  }

  function measure(): void {
    if (disposed) return;
    const next = measureHudScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    const old = scene;
    scene = next;
    size();
    const now = performance.now();
    if (!h) {
      h = createHud(next, now, rng, params.glideEvery, !reducedMotion);
      if (!reducedMotion && powerChange() === "down") {
        h.power = "off";
        h.powerAt = now;
      }
    } else if (old && (old.width !== next.width || old.sectionHeight !== next.sectionHeight || old.phone !== next.phone)) {
      // A new layout: go back to scanning at home.
      h.x = h.tx = next.home.x;
      h.y = h.ty = next.home.y;
      h.vx = h.vy = 0;
      h.spot = 0;
    }
    if (reducedMotion || level >= 3) {
      h.x = h.tx = next.home.x;
      h.y = h.ty = next.home.y;
      render(now);
      return;
    }
    if (!frame) render(now);
  }

  function isOff(): boolean {
    return h?.power === "off";
  }

  function powerChange(): "down" | "up" | null {
    if (!h || !scene) return null;
    const ceiling = scene.phone ? 0 : NAVBAR;
    return powerWanted(h.power, window.scrollY - pageTop, scene.sectionHeight, Math.min(h.y, h.ty), scene.R, ceiling);
  }

  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion && !isOff();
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
    if (!running() || !h || !scene) return;
    const calm = isCalm(h, now);
    const budget = level >= 2 || calm ? CALM_FRAME_MS : FRAME_MS;
    if (lastDraw && now - lastDraw < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (scrollDelta !== 0 || Math.abs(scrollV) > 1) {
      const inst = scrollDelta / Math.max(dt, 1 / 120);
      scrollV += (inst - scrollV) * (1 - Math.exp(-dt * 14));
      if (Math.abs(scrollV) <= 1) scrollV = 0;
      scrollTilt(h, scrollV);
      scrollDelta = 0;
    }
    if (input.touch && now - input.touch.at > 9000) input.touch = null;
    stepHud(h, dt, now, scene, input, rng, params.glideEvery);
    render(now);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    if (h.power === "off") {
      canvas.style.visibility = "hidden";
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  function inside(p: { x: number; y: number }): boolean {
    return !!scene && p.x >= 0 && p.x <= scene.width && p.y >= 0 && p.y <= scene.height;
  }

  function track(clientX: number, clientY: number, moved: boolean): void {
    if (!scene) return;
    const now = performance.now();
    const p = toLayer(clientX, clientY);
    if (!inside(p)) {
      input.pointer = null;
      return;
    }
    const ctrl = hitControl(scene.controls, p.x, p.y);
    const prev = input.pointer;
    if (prev) {
      const jitter = Math.hypot(p.x - prev.x, p.y - prev.y) < 2.5;
      if (moved && !jitter) prev.movedAt = now;
      prev.x = p.x;
      prev.y = p.y;
      if (ctrl !== prev.ctrl) {
        prev.ctrl = ctrl;
        prev.ctrlAt = now;
      }
    } else {
      input.pointer = { x: p.x, y: p.y, movedAt: now, ctrl, ctrlAt: now };
    }
    input.touch = null;
    start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers scroll; taps are handled on click
    client = { x: e.clientX, y: e.clientY };
    track(e.clientX, e.clientY, true);
  }

  function onPointerOut(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.relatedTarget) return;
    // Left the window.
    client = null;
    input.pointer = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0 || !h || !scene) return;
    if (!inside(toLayer(e.clientX, e.clientY))) return;
    if (fire(h, performance.now(), null, ++blasts * 2654435761)) start();
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click): lock onto what was touched, and ping.
    if (performance.now() - lastTouch > 700 || !h || !scene) return;
    const p = toLayer(e.clientX, e.clientY);
    if (!inside(p)) return;
    const now = performance.now();
    input.pointer = null;
    input.touch = { x: p.x, y: p.y, ctrl: hitControl(scene.controls, p.x, p.y), at: now };
    // The tap targets what it touched: lock on and fire there.
    if (fire(h, now, p, ++blasts * 2654435761)) start();
    start();
  }

  function onScroll(): void {
    const y = window.scrollY;
    scrollDelta += y - lastScrollY;
    lastScrollY = y;
    if (!h || !scene || reducedMotion) return;
    const now = performance.now();
    const change = powerChange();
    if (change === "down") powerDown(h, now);
    else if (change === "up") {
      powerUp(h, now);
      canvas.style.visibility = "";
    }
    // The page moved under a resting mouse: it now points somewhere else on the hero.
    if (client && !phone()) track(client.x, client.y, false);
    start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(layer);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  // Ratings, watch providers and the action row stream in after first paint.
  let mutTimer = 0;
  const mo = new MutationObserver(() => {
    window.clearTimeout(mutTimer);
    mutTimer = window.setTimeout(measure, 250);
  });
  mo.observe(section, { childList: true, subtree: true });
  const row = article?.querySelector("[data-title-cta='trailer']")?.parentElement?.parentElement;
  if (row) mo.observe(row, { childList: true, subtree: true });

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    level = next;
    size();
    if (level >= 3) {
      stop();
      measure(); // a still frame at home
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

  const remeasure = [600, 1800, 4000, 8000].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (isOff()) canvas.style.visibility = "hidden";
    start();
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(mutTimer);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("click", onClick);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __hud?: HudDebug }).__hud;
  };
}
