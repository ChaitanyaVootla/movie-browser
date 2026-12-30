/**
 * The flux capacitor on Back to the Future's hero: the loop, the input and the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model: the box is painted ONCE into a small canvas; a frame redraws
 * only the light canvas (a dozen gradients) round the box. In the soft pause
 * between two resting pulses nothing moves, so the loop sleeps until the next
 * pulse (a timer, or the visitor's input, wakes it). Nothing in the frame loop
 * or the input handlers reads layout: the hero is measured on resize and while
 * its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's.
 */

import { fluxGeometry, paintBox, type FluxGeometry, type Pt } from "./art";
import {
  FIRE_HOLD,
  createChase,
  createRng,
  feed,
  isBusy,
  stepChase,
  stillChase,
  strongPulse,
  untilNextPulse,
  type Chase,
  type ChaseTraits,
} from "./chase";
import { PAD, measureFluxScene, type FluxScene } from "./layout";
import { paintLight } from "./light";
import type { FluxParams } from "./params";
import type { FluxLink } from "./run-picture";

export interface FluxParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  box: HTMLCanvasElement;
  light: HTMLCanvasElement;
  params: FluxParams;
  reducedMotion: boolean;
  seed?: number;
  /** Told when the lights meet in the hub and when it fires: the picture answers. */
  link?: FluxLink;
}

/** Development counters and hooks for the render and perf checks (`window.__flux`). */
interface FluxDebug {
  frames: number;
  workMs: number;
  level: number;
  charge: number;
  fires: number;
  pulses: number;
  scene: () => FluxScene | null;
  /** Arm it: the next frame fires. */
  fire: () => void;
  /** The tap's strong pulse. */
  pulse: () => void;
  /** Feed scroll px as if the visitor scrolled. */
  drive: (px: number) => void;
  /** Stop the clock; `advance` then steps it by hand (60 Hz) and draws. */
  pause: (on: boolean) => void;
  advance: (seconds: number) => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
/** Ignore a pointer jump larger than this (entering the window, a tab switch). */
const MAX_POINTER_STEP = 260;
const MAX_SCROLL_STEP = 320;
const TAP_GAP_MS = 450;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runFlux(parts: FluxParts): () => void {
  const { layer, section, article, box, light, params, reducedMotion } = parts;
  const lightCtx = light.getContext("2d");
  if (!lightCtx) return () => {};
  const traits: ChaseTraits = { pace: params.pace, cooldown: params.cooldown };
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  let chase: Chase = createChase(rng);

  let scene: FluxScene | null = null;
  let geo: FluxGeometry | null = null;
  let boxKey = "";
  let lightDpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
  let paused = false;
  let pendingScroll = 0;
  let pendingPointer = 0;
  let lastPointer: { x: number; y: number } | null = null;
  let lastScrollY = window.scrollY;
  let lastTouch = -1e9;
  let lastTap = -1e9;

  const debug: FluxDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          level: 0,
          charge: 0,
          fires: 0,
          pulses: 0,
          scene: () => scene,
          fire: () => {
            chase.level = 1;
            chase.charge = 1.3;
            chase.held = FIRE_HOLD;
            chase.sinceFire = Infinity;
            chase.spent = 0;
            start();
          },
          pulse: () => {
            strongPulse(chase);
            start();
          },
          drive: (px: number) => {
            pendingScroll += px;
            start();
          },
          pause: (on: boolean) => {
            paused = on;
            if (on) stop();
            else start();
          },
          advance: (seconds: number) => {
            const n = Math.max(1, Math.round(seconds * 60));
            for (let i = 0; i < n; i++) step(1 / 60);
            draw();
          },
        }
      : null;
  if (debug) (window as unknown as { __flux?: FluxDebug }).__flux = debug;

  const still = () => reducedMotion || level >= 3;

  /** The logo's nearest top edge in box space, for the light's extra warmth there. */
  function towardLogo(s: FluxScene): Pt | null {
    if (s.placement === "beside") return { x: -s.S * 0.2, y: s.S * 0.9 };
    if (s.placement === "above") return { x: s.W * 0.5, y: s.S * 1.16 };
    return null;
  }

  function draw(): void {
    if (!geo || !scene) return;
    const pad = Math.round(scene.S * PAD);
    const toward = towardLogo(scene);
    lightCtx?.setTransform(lightDpr, 0, 0, lightDpr, pad * lightDpr, pad * lightDpr);
    if (lightCtx) paintLight(lightCtx, geo, chase, pad, { cheap: level >= 2, dpr: lightDpr, toward });
  }

  function sizeLight(): void {
    if (!scene) return;
    lightDpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    light.width = Math.max(1, Math.round(scene.canvas.width * lightDpr));
    light.height = Math.max(1, Math.round(scene.canvas.height * lightDpr));
  }

  function measure(): void {
    if (disposed) return;
    const next = measureFluxScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    scene = next;
    const c = next.canvas;
    for (const el of [box, light]) {
      el.style.transform = `translate3d(${c.left}px, ${c.top}px, 0)`;
      el.style.width = `${c.width}px`;
      el.style.height = `${c.height}px`;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const key = `${next.S}x${next.W}@${dpr}`;
    if (key !== boxKey) {
      boxKey = key;
      geo = fluxGeometry(next.S, next.W);
      paintBox(box, geo, Math.round(next.S * PAD), dpr);
      box.style.visibility = "visible";
      light.style.visibility = "visible";
      sizeLight();
    }
    if (still()) chase = stillChase();
    draw();
  }

  function running(): boolean {
    return !disposed && !paused && visible && !document.hidden && !still();
  }

  function start(): void {
    if (frame || !running()) return;
    window.clearTimeout(wake);
    wake = 0;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    window.clearTimeout(wake);
    wake = 0;
  }

  function step(dt: number): void {
    if (pendingScroll || pendingPointer) {
      feed(chase, pendingScroll, pendingPointer);
      pendingScroll = 0;
      pendingPointer = 0;
    }
    const hub = chase.hub;
    const fired = stepChase(chase, dt, traits, rng);
    if (fired) parts.link?.fire?.();
    else if (chase.hub > hub + 0.1) parts.link?.beat?.(chase.hub - hub);
    if (fired && debug) debug.fires++;
    if (debug) {
      debug.level = chase.level;
      debug.charge = chase.charge;
      debug.pulses = chase.pulses.length;
    }
  }

  function tick(now: number): void {
    frame = 0;
    if (!running()) return;
    // The resting chase is slow (0.9 s a pulse): 30 fps carries it; full rate once it speeds up.
    const budget = level >= 2 || (chase.level < 0.12 && chase.bloom === 0) ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    step(dt);
    draw();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    if (!isBusy(chase) && !pendingScroll && !pendingPointer) {
      // The soft pause between resting pulses: nothing moves, sleep until the next one.
      const ms = untilNextPulse(chase, traits) * 1000;
      if (ms > 60) {
        wake = window.setTimeout(() => {
          wake = 0;
          // The clock did not run while asleep: jump the phase to the pulse.
          chase.phase = Math.max(chase.phase, 0.999);
          start();
        }, ms - 20);
        return;
      }
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !scene) return;
    const x = e.clientX + window.scrollX - pageLeft;
    const y = e.clientY + window.scrollY - pageTop;
    const inside = x >= 0 && y >= 0 && x <= scene.width && y <= scene.height;
    if (inside && lastPointer) {
      const d = Math.hypot(x - lastPointer.x, y - lastPointer.y);
      if (d < MAX_POINTER_STEP) {
        pendingPointer += d;
        start();
      }
    }
    lastPointer = inside ? { x, y } : null;
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = Math.min(MAX_SCROLL_STEP, Math.abs(y - lastScrollY));
    lastScrollY = y;
    if (d > 0) {
      pendingScroll += d;
      start();
    }
  }

  function onBox(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!scene || !running()) return;
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    const m = scene.S * 0.12;
    if (x < scene.boxLeft - m || x > scene.boxLeft + scene.W + m || y < scene.boxTop - m || y > scene.boxTop + scene.S + m) return;
    const now = performance.now();
    if (now - lastTap < TAP_GAP_MS) return;
    lastTap = now;
    strongPulse(chase);
    start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    onBox(e.clientX, e.clientY, e.target);
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click).
    if (performance.now() - lastTouch > 700) return;
    onBox(e.clientX, e.clientY, e.target);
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
    const wasStill = still();
    const cheapChanged = (next >= 2) !== (level >= 2);
    level = next;
    if (still()) {
      stop();
      chase = stillChase();
      draw();
      return;
    }
    if (wasStill) chase = createChase(rng);
    if (cheapChanged) sizeLight();
    draw();
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [400, 1200, 2500, 4500].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop], [data-testid='hero-logo'] img"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    stop();
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __flux?: FluxDebug }).__flux;
  };
}
