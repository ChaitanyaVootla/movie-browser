/**
 * Cobb's top on the Inception hero: the loop, the input and the page's rules
 * (pause off screen and in hidden tabs, the frame-time governor, reduced
 * motion).
 *
 * Cost model: one small WebGL2 canvas boxed around the top and its shadow
 * (about 3.3 x 2 top heights), one draw call a frame, a few uniforms. Nothing
 * in the frame loop or the input handlers reads layout: the hero is measured
 * on resize and while its content streams in. The top never stops spinning,
 * so the loop runs while the hero is on screen; it stops when the hero is
 * off screen, the tab is hidden or the governor says stop.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's.
 */

import { fadeIn } from "../kit/link";
import { axisOf, createRng, createTop, flick, nudge, stepTop, tiltDeg, type TopMotion } from "./motion";
import type { TotemParams } from "./params";
import { ROOF, TOP_HEIGHT, besideLogo, imagePoint, parseObjectPosition, type Fit } from "./placement";
import { CAMERA_ELEVATION, createTopRenderer, type TopRenderer } from "./renderer";

export interface TotemParts {
  canvas: HTMLCanvasElement;
  /** The skin's layer (absolute, inset 0 over the hero section). */
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: TotemParams;
  reducedMotion: boolean;
}

/** Development hooks for the render and perf checks (`window.__totem`). */
interface TotemDebug {
  frames: number;
  workMs: number;
  phase: string;
  tilt: number;
  wobble(deep: boolean): void;
  flick(): void;
  pause(on: boolean): void;
  /** While paused: step the motion by `seconds` (at 60 Hz) and draw, for frame-exact captures. */
  advance(seconds: number): void;
  /** Simulated nudge from a page point (client px). */
  poke(clientX: number, clientY: number): void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const PHONE_WIDTH = 768;
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
/** The canvas box around the point, in top heights: left, right, above, below. */
const BOX = { left: 1.6, right: 1.35, up: 1.25, down: 0.45 };
/** Phone, beside the logo: the slab (0.9 top heights each side, soft 0.4 on the left) moves right by this. */
const PHONE_SLAB_SHIFT = 0.55;
const SIN_E = Math.sin(CAMERA_ELEVATION);
const COS_E = Math.cos(CAMERA_ELEVATION);
/** The desktop navbar covers the top 64px of the page. */
const NAVBAR = 64;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function asFit(raw: string): Fit {
  return raw === "fill" || raw === "contain" ? raw : "cover";
}

export function runTotem(parts: TotemParts): () => void {
  return createTopRenderer(parts.canvas, (gl) => {
    fadeIn(parts.layer);
    return spinTotem(parts, gl);
  });
}

function spinTotem(parts: TotemParts, first: TopRenderer): () => void {
  const { canvas, layer, section, article, params, reducedMotion } = parts;
  let renderer: TopRenderer | null = first;
  let endRestored = () => {};
  const rng = createRng((Math.random() * 2 ** 32) >>> 0);
  const top: TopMotion = createTop(rng, { pace: params.pace, depth: params.depth });
  const debugOn = process.env.NODE_ENV !== "production";

  let level = quality(article);
  let dpr = 1;
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let paused = false;
  // Geometry, CSS px in the layer's space.
  let H = 0;
  /** How far right of the point the slab is centred (top heights); see `draw`. */
  let slabShift = 0;
  let baseX = 0;
  let baseY = 0;
  let layerW = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let fadeEnd = 400;
  let measured = false;

  const debug: TotemDebug | null = debugOn
    ? {
        frames: 0,
        workMs: 0,
        phase: top.phase,
        tilt: 0,
        wobble(deep) {
          if (deep) top.sinceDeep = top.deepAfter;
          else top.sinceDeep = Math.min(top.sinceDeep, top.deepAfter - 1);
          top.phase = "steady";
          top.phaseT = top.phaseDur;
        },
        flick() {
          flick(top, rng);
        },
        pause(on) {
          paused = on;
          if (on) stop();
          else start();
        },
        advance(seconds) {
          const n = Math.max(1, Math.round(seconds * 60));
          for (let i = 0; i < n; i++) stepTop(top, 1 / 60, rng);
          draw(false);
          if (debug) {
            debug.phase = top.phase;
            debug.tilt = tiltDeg(top);
          }
        },
        poke(clientX, clientY) {
          pushFrom(clientX, clientY, true);
        },
      }
    : null;
  if (debug) (window as unknown as { __totem?: TotemDebug }).__totem = debug;

  const phone = () => window.innerWidth < PHONE_WIDTH;

  function measure(): void {
    if (disposed) return;
    const lr = layer.getBoundingClientRect();
    layerW = Math.max(1, lr.width);
    pageLeft = lr.left + window.scrollX;
    pageTop = lr.top + window.scrollY;
    const isPhone = phone();
    slabShift = 0;
    const spot = isPhone ? ROOF.phone : ROOF.desk;
    const logoEl = section.querySelector<HTMLElement>("[data-testid='hero-logo'] img") ?? section.querySelector<HTMLElement>("[data-testid='hero-logo']");
    const logoRect = logoEl?.getBoundingClientRect();
    const img = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find(
      (el) => el.getBoundingClientRect().width > 0
    );
    if (logoRect && logoRect.width > 8 && logoRect.height > 8) {
      // v2: beside the logo, on its baseline, about as tall as its capitals.
      const spot = besideLogo(
        { left: logoRect.left - lr.left, top: logoRect.top - lr.top, width: logoRect.width, height: logoRect.height },
        lr.width,
        isPhone,
        params.size
      );
      baseX = spot.x;
      baseY = spot.y;
      H = spot.height;
      // Beside the logo on a phone (a narrow gap): the slab's soft left end starts right of the letters.
      slabShift = isPhone && spot.beside ? PHONE_SLAB_SHIFT : 0;
    } else if (img) {
      const r = img.getBoundingClientRect();
      const cs = getComputedStyle(img);
      const p = imagePoint(
        { left: r.left - lr.left, top: r.top - lr.top, width: r.width, height: r.height },
        { width: img.naturalWidth, height: img.naturalHeight },
        asFit(cs.objectFit),
        parseObjectPosition(cs.objectPosition),
        spot.u,
        spot.v
      );
      baseX = p.x;
      baseY = p.y;
      H = p.pictureHeight * (isPhone ? TOP_HEIGHT.phone : TOP_HEIGHT.desk) * params.size;
    } else {
      baseX = lr.width * (isPhone ? 0.14 : 0.45);
      baseY = lr.height * (isPhone ? 0.45 : 0.82);
      H = lr.height * 0.11 * params.size;
    }
    H = Math.max(14, H);
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const left = baseX - BOX.left * H;
    const topPx = baseY - BOX.up * H;
    const w = (BOX.left + BOX.right) * H;
    const h = (BOX.up + BOX.down) * H;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${topPx}px`;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const dw = Math.max(1, Math.round(w * dpr));
    const dh = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }
    // The hero fades (and the top loses its fight) by the time the top would leave the screen.
    fadeEnd = Math.max(140, pageTop + baseY - (isPhone ? 0 : NAVBAR) - 0.2 * H);
    layer.style.setProperty("--totem-fade-end", `${Math.round(fadeEnd)}px`);
    measured = true;
    if (reducedMotion || !frame) draw(reducedMotion);
  }

  function draw(still: boolean): void {
    if (!renderer || !measured) return;
    const s = H * dpr;
    const contact = still ? { re: 0, im: 0 } : top.contact;
    const axis = still ? axisOf({ re: 0.012, im: 0.006 }) : axisOf(top.tilt);
    const spin = still ? 0.85 : top.spin;
    const rate = still ? 10 : top.spinRate;
    renderer.draw({
      width: canvas.width,
      height: canvas.height,
      baseX: BOX.left * s + contact.re * s,
      baseY: BOX.up * s - contact.im * SIN_E * s,
      scale: s,
      axis,
      spin,
      // Wider smear on the fastest spin (just after a flick).
      blur: 0.16 + rate * 0.032 + Math.max(0, rate - 12) * 0.04,
      full: level < 2,
      alpha: 1,
      // The slab stays where it is when the top skates on it. On a phone it is shifted right
      // so its left end stops short of the logo's last letter (the gutter is narrow there).
      slab: [-contact.re + slabShift, -contact.im],
    });
  }

  function running(): boolean {
    return !disposed && !paused && visible && !document.hidden && level < 3 && !reducedMotion && renderer !== null;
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
    // Upright and untouched, only the streak moves: 30 fps is enough (its blur is wider than a step).
    const calm =
      top.phase === "steady" && top.boost < 0.25 && top.scroll === 0 && tiltDeg(top) < 1.6 && now - lastNudge > 1500;
    const budget = level >= 2 || calm ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stepTop(top, dt, rng);
    draw(false);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.phase = top.phase;
      debug.tilt = tiltDeg(top);
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  let lastNudge = 0;
  /** The top's middle in layer space (CSS px). */
  const centre = () => ({
    x: baseX + top.base.re * H,
    y: baseY - top.base.im * SIN_E * H - 0.5 * COS_E * H,
  });

  function onPointerMove(e: PointerEvent): void {
    // Fingers scroll: on touch only a tap (a flick) talks to the top.
    if (e.pointerType === "touch" || !running()) return;
    pushFrom(e.clientX, e.clientY, false);
  }

  function pushFrom(clientX: number, clientY: number, force: boolean): void {
    if (!measured) return;
    const now = performance.now();
    if (!force && now - lastNudge < 240) return;
    const c = centre();
    const dx = c.x - (clientX + window.scrollX - pageLeft);
    const dy = c.y - (clientY + window.scrollY - pageTop);
    const d = Math.hypot(dx, dy);
    const reach = 0.15 * layerW;
    if (d >= reach) return;
    lastNudge = now;
    const strength = 0.25 + 0.75 * Math.pow(1 - d / reach, 1.4);
    // Screen down = toward the camera; the push leans it away from the pointer.
    nudge(top, { re: dx, im: -dy / SIN_E }, strength);
  }

  function onPointerDown(e: PointerEvent): void {
    if (!running() || !measured) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    const c = centre();
    const d = Math.hypot(c.x - (e.clientX + window.scrollX - pageLeft), c.y - (e.clientY + window.scrollY - pageTop));
    const near = e.pointerType === "touch" ? Math.max(64, 2.2 * H) : Math.max(56, 1.3 * H);
    if (d < near) flick(top, rng);
  }

  function onScroll(): void {
    top.scroll = Math.min(1, Math.max(0, window.scrollY / fadeEnd));
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((en) => en.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const dprChanged = next >= 2 !== level >= 2;
    level = next;
    if (level >= 3) {
      stop();
      renderer?.clear();
      return;
    }
    if (dprChanged) measure();
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  function onLost(e: Event): void {
    e.preventDefault();
    stop();
    renderer = null;
  }
  function onRestored(): void {
    endRestored();
    endRestored = createTopRenderer(canvas, (next) => {
      renderer = next;
      measure();
      start();
      return () => {};
    });
  }
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  // The hero's picture and content land after first paint: measure again as they do.
  const remeasure = [400, 1500, 4000].map((ms) => window.setTimeout(measure, ms));
  // The logo decides where the top stands (v2); the backdrop is the fallback.
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop], [data-testid='hero-logo'] img"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  measure();
  onScroll();
  start();

  return () => {
    disposed = true;
    stop();
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    renderer?.dispose();
    endRestored();
    if (debug) delete (window as unknown as { __totem?: TotemDebug }).__totem;
  };
}
