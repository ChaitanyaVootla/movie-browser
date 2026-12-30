/**
 * The Avatar hero: a few woodsprites (atokirina', seeds of the Tree of Souls;
 * three on desktop, two on phones) swim about the whole hero like tiny
 * jellyfish, in smooth pulses (`wisp.ts`), each going where it likes
 * (`layout.ts`) and reacting to the visitor the way the seeds react to Jake
 * (`behaviour.ts`): they come to a still pointer and settle beside it; a swat
 * sends the near ones swimming away; a click scatters them gently; scrolling
 * leaves them behind for a moment, and they fade with the hero. Now and then one
 * lands on a letter of the title, glows there a while, and lifts off again.
 *
 * Phone: a resting finger calls the nearest, a flick sends them away, a tap on
 * empty space scatters. Never on a control; scrolling is never blocked.
 *
 * Cost model:
 * - one simulation step per drawn frame, of the real frame time;
 * - drawn every frame (the motion is slow and continuous, so a lower rate
 *   shows as judder); 30 fps at the frame governor's level 2;
 * - one 2D canvas at most 1.5x device pixels, additive, baked halo sprites;
 * - no layout reads in the frame loop or the event handlers;
 * - stops off screen, in a hidden tab, scrolled away, and at the frame
 *   governor's level 3 (a still frame); level 2 drops the wide glow pass and
 *   the canvas goes to 1x.
 */

import {
  CURIOUS_SPEED,
  SWIPE_SPEED,
  direct,
  makeMind,
  makePerchPlan,
  pushOn,
  scatterAll,
  swipeNear,
  type Mind,
  type PointerState,
} from "./behaviour";
import { bakeInk, drawWisp } from "./draw";
import { PHONE_WIDTH, homesFor, rng, roamMapFor, type RoamMap } from "./layout";
import { measureHero } from "./measure";
import { readLogoPerches } from "./perch";
import { phoneCount, type EywaParams } from "./params";
import { createWisp, settleWisp, shiftWisp, stepWisp, type Steer, type Vec, type Wisp, type WispStyle } from "./wisp";

const STEP_MS = 1000 / 60;
const FRAME_MS = 14;
const CHEAP_MS = 1000 / 30;
/**
 * Filament length of the nearest sprite, CSS px. Its open bell is 1.5x that across: about
 * 86px on desktop and 90px on a phone (v1: about 60 and 36; the 62px phone bell read as
 * tiny on the phone's dark left, owner Dec 10 2026).
 */
const DESK_SIZE = 56;
const PHONE_SIZE = 60;
/** Scroll lag: the most a sprite is left behind, px (near; less for the far ones). */
const LAG_PX = 24;
const LAG_TAU_S = 0.28;
/** A touch shorter than this is a tap (scatter), longer a resting finger (curious). */
const TAP_MS = 260;
const CONTROLS = "a, button, input, select, textarea, label, [role=button], [role=link], [role=dialog]";

export interface EywaParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The prop's own layer (covers the hero section). */
  layer: HTMLElement;
  params: EywaParams;
  reducedMotion: boolean;
}

interface EywaDebug {
  frames: number;
  workMs: number;
  wisps: number;
  mode: string;
  scatters: number;
  perches?: number;
  state?: () => { depth: number; x: number; y: number; vx: number; vy: number; heading: number; mode: string; perch: number; phase: number; size: number }[];
}

export function runEywaWisps({ canvas, ctx, layer, params, reducedMotion }: EywaParts): () => void {
  let disposed = false;
  const debug: EywaDebug | null =
    process.env.NODE_ENV !== "production" ? { frames: 0, workMs: 0, wisps: 0, mode: "", scatters: 0 } : null;
  if (debug) (window as Window & { __eywa?: EywaDebug }).__eywa = debug;

  const ink = bakeInk(params.tint);
  const hero = layer.closest("section") ?? layer.parentElement ?? layer;
  const article = layer.closest<HTMLElement>("[data-title-theme]");
  const random = rng((params.tint === "sea" ? 76600 : 19995) + params.count * 7919);

  let width = 0;
  let height = 0;
  let originX = 0;
  let originY = 0;
  let dpr = 1;
  let map: RoamMap | null = null;
  let wisps: Wisp[] = [];
  let minds: Mind[] = [];
  let lags: number[] = [];
  /** Landing on the title: points on the letters, read from the logo once per layout. */
  const perchPlan = makePerchPlan(random);
  let perchRead = 0;
  /** Per sprite: how much of the pointer parallax it takes, eased (0 beside the pointer). */
  let pars: number[] = [];
  /** Draw order: far first. */
  let order: number[] = [];
  const style: WispStyle = { ribs: 20, tendrils: 3, drift: params.drift, sea: params.tint === "sea" };
  let quality = 0;

  // Pointer, client coords (converted to canvas space when used).
  let clientX = 0;
  let clientY = 0;
  let pointerOn = false;
  let lastMoveAt = 0;
  let speed = 0; // px/s
  let stillSince = 0;
  let touchDownAt = 0;
  let touchHeld = false;
  let touchOnControl = false;
  let holdTimer = 0;
  // Parallax: the pointer's place in the hero, -1..1, smoothed.
  let parX = 0;
  let parY = 0;

  let smoothScroll = window.scrollY;
  let fadeAlpha = 1;

  let running = false;
  let raf = 0;
  let lastFrame = 0;
  let lastSim = 0;
  let simT = 0;
  let onScreen = true;

  function readQuality(): number {
    const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  }

  function scrollFade(scroll: number): number {
    const span = Math.max(260, height * 0.8);
    const u = Math.min(1, Math.max(0, scroll / span));
    return 1 - u * u * (3 - 2 * u);
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1 : 1.5);
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function sizeFor(phone: boolean, depth: number): number {
    return (phone ? PHONE_SIZE : DESK_SIZE) * params.size * (0.62 + 0.38 * depth);
  }

  function build() {
    if (!map) return;
    style.ribs = map.phone ? 16 : 20;
    style.tendrils = map.phone ? 2 : 3;
    const count = map.phone ? phoneCount(params.count) : params.count;
    wisps = [];
    minds = [];
    homesFor(map, count).forEach((home, i) => {
      // They rise into place as they fade in (still: right at home).
      const start = { x: home.x, y: home.y + (reducedMotion ? 0 : 14 + random() * 16) };
      const w = createWisp(start, home.depth, sizeFor(map?.phone ?? false, home.depth), style, random);
      w.goalX = home.x;
      w.goalY = home.y;
      // Spread over the cycle, so they never pulse together.
      w.phase = (i * 0.37 + random() * 0.2) % 1;
      if (reducedMotion) {
        w.fade = 1;
        w.pulse = 0.6;
      }
      settleWisp(w, style);
      wisps.push(w);
      const mind = makeMind({ x: home.x, y: home.y });
      // Hover at home a while first, one after another.
      mind.goalUntil = 2.5 + i * 1.8 + random() * 2;
      minds.push(mind);
    });
    lags = wisps.map(() => 0);
    pars = wisps.map(() => 1);
    order = wisps.map((_, i) => i).sort((a, b) => wisps[a].depth - wisps[b].depth);
    if (debug) {
      debug.wisps = wisps.length;
      debug.state = () =>
        wisps.map((w) => ({
          depth: w.depth,
          x: Math.round(w.x * 10) / 10,
          y: Math.round(w.y * 10) / 10,
          vx: Math.round(w.vx * 10) / 10,
          vy: Math.round(w.vy * 10) / 10,
          heading: Math.round(w.heading * 1000) / 1000,
          mode: w.mode,
          perch: Math.round(w.perch * 100) / 100,
          phase: Math.round(w.phase * 1000) / 1000,
          size: Math.round(w.size),
        }));
    }
  }

  function layout() {
    const m = measureHero(layer, hero);
    width = m.width;
    height = m.height;
    originX = m.originX;
    originY = m.originY;
    const before = map;
    // Margins grow with the biggest bell (size param included).
    const reach = sizeFor(m.width < PHONE_WIDTH, 1) * 0.85;
    map = roamMapFor(m.boxes, reach);
    resizeCanvas();
    // The letters to land on (async: the logo is fetched once more, readable). A newer layout wins.
    const read = ++perchRead;
    const logoImg = hero.querySelector<HTMLImageElement>('[data-testid="hero-logo"] img');
    void readLogoPerches(logoImg, m.boxes.logo).then((points) => {
      if (disposed || read !== perchRead) return;
      perchPlan.points = points;
      if (debug) debug.perches = points.length;
    });
    if (!map) {
      wisps = [];
      return;
    }
    if (!wisps.length || !before || before.phone !== map.phone || Math.abs(before.width - map.width) > 40) {
      build();
    } else {
      // Same group, new geometry: move their homes; a goal that is no longer free is re-picked.
      const homes = homesFor(map, wisps.length);
      minds.forEach((mind, i) => {
        if (homes[i]) mind.home = { x: homes[i].x, y: homes[i].y };
      });
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (fadeAlpha <= 0.003) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    const cheap = quality >= 2;
    // Far first, near last.
    for (const i of order) {
      const w = wisps[i];
      // Parallax by depth (eased out for one beside the pointer).
      const p = (3 + 7 * w.depth) * pars[i];
      ctx.setTransform(dpr, 0, 0, dpr, -parX * p * dpr, -parY * p * dpr);
      drawWisp(ctx, w, ink, { alpha: fadeAlpha, cheap });
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (debug) debug.mode = cheap ? "cheap" : "full";
  }

  function toCanvas(x: number, y: number): { x: number; y: number } {
    return { x: x + window.scrollX - originX, y: y + window.scrollY - originY };
  }

  /** The pointer (or a resting finger) over the hero, in canvas space, or null. */
  function pointerState(now: number): PointerState | null {
    if (!pointerOn && !touchHeld) return null;
    const p = toCanvas(clientX, clientY);
    if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) return null;
    const sp = touchHeld ? 0 : speed;
    return { x: p.x, y: p.y, speed: sp, stillFor: (now - stillSince) / 1000 };
  }

  /** Steering off the title, the text, the face, the edges and each other. */
  function push(w: Wisp, out: Vec) {
    if (map) pushOn(w, wisps, map, out);
  }

  function tick(now: number) {
    if (!running) return;
    raf = window.requestAnimationFrame(tick);
    const scroll = window.scrollY;
    // No move events while the mouse rests: its speed decays to zero.
    if (now - lastMoveAt > 100) speed = 0;
    // About 60 fps (every second frame of a 120 or 144 Hz display); 30 at the governor's level 2.
    if (now - lastFrame < (quality >= 2 ? CHEAP_MS : FRAME_MS) - 2) return;
    const frameDt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const t0 = debug ? performance.now() : 0;

    // Scroll: the page leaves them behind for a moment (near most), then they catch up.
    smoothScroll += (scroll - smoothScroll) * (1 - Math.exp(-frameDt / LAG_TAU_S));
    const behind = Math.max(-LAG_PX, Math.min(LAG_PX, scroll - smoothScroll));
    wisps.forEach((w, i) => {
      // Eased, so even an instant jump of the page carries them smoothly, whole (no smear).
      const lag = lags[i] + (behind * (0.3 + 0.7 * w.depth) - lags[i]) * (1 - Math.exp(-frameDt / 0.18));
      shiftWisp(w, 0, lag - lags[i]);
      lags[i] = lag;
    });
    fadeAlpha = scrollFade(scroll);

    // Parallax eases after the pointer.
    const pointer = pointerState(now);
    const tx = pointer ? Math.max(-1, Math.min(1, (pointer.x / Math.max(1, width)) * 2 - 1)) : 0;
    const ty = pointer ? Math.max(-1, Math.min(1, (pointer.y / Math.max(1, height)) * 2 - 1)) : 0;
    const ease = 1 - Math.exp(-frameDt / 0.5);
    parX += (tx - parX) * ease;
    parY += (ty - parY) * ease;
    wisps.forEach((w, i) => {
      pars[i] += ((w.mode === "roam" || w.mode === "flee" ? 1 : 0) - pars[i]) * ease;
    });

    if (map) direct(wisps, minds, map, pointer, simT, random, perchPlan);

    // One step of the real frame time (true to the clock at 60, 120 or 144 Hz; a long gap
    // is one ordinary step, never a jump).
    const gap = now - lastSim;
    lastSim = now;
    const dt = gap > 250 ? STEP_MS / 1000 : Math.min(0.05, Math.max(0.004, gap / 1000));
    simT += dt;
    const steer: Steer = { t: simT, random, push };
    for (const w of wisps) stepWisp(w, style, steer, dt * 60, dt);
    draw();
    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - t0;
    }
    if (fadeAlpha <= 0.003) stop();
  }

  function start() {
    if (running || disposed || reducedMotion || !onScreen || document.hidden || quality >= 3) return;
    if (scrollFade(window.scrollY) <= 0.003 && fadeAlpha <= 0.003) return;
    running = true;
    lastSim = performance.now();
    lastFrame = lastSim - STEP_MS;
    raf = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
  }

  /** A still, composed frame (reduced motion, or the governor's last level). */
  function still() {
    fadeAlpha = scrollFade(window.scrollY);
    draw();
  }

  // ---- events --------------------------------------------------------------
  function onControl(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest(CONTROLS);
  }

  function insideHero(x: number, y: number): boolean {
    const p = toCanvas(x, y);
    return p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height;
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") {
      if (touchHeld) {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      return;
    }
    const now = performance.now();
    const dt = now - lastMoveAt;
    const px = clientX;
    const py = clientY;
    if (dt < 200 && pointerOn) {
      // A floor on dt: high-rate mice send moves under a frame apart.
      const v = (Math.hypot(e.clientX - px, e.clientY - py) / Math.max(dt, 12)) * 1000;
      speed = speed * 0.4 + v * 0.6;
    } else {
      speed = 0;
    }
    if (speed >= CURIOUS_SPEED) stillSince = now;
    lastMoveAt = now;
    clientX = e.clientX;
    clientY = e.clientY;
    const inside = insideHero(e.clientX, e.clientY);
    if (inside && !pointerOn) stillSince = now;
    pointerOn = inside;
    if (inside && speed > SWIPE_SPEED) {
      const a = toCanvas(px, py);
      const b = toCanvas(e.clientX, e.clientY);
      const n = swipeNear(wisps, minds, a.x, a.y, b.x, b.y, simT);
      if (debug && n > 0) debug.scatters += 1;
    }
    if (inside) start();
  }
  function onClick(e: MouseEvent) {
    // A tap already scattered them (onPointerUp); this is its synthetic click.
    if (e instanceof PointerEvent && e.pointerType !== "" && e.pointerType !== "mouse") return;
    if (onControl(e.target) || !insideHero(e.clientX, e.clientY)) return;
    const p = toCanvas(e.clientX, e.clientY);
    scatterAll(wisps, minds, p.x, p.y, width, simT);
    if (debug) debug.scatters += 1;
    start();
  }
  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    touchOnControl = onControl(e.target);
    if (touchOnControl) return;
    touchDownAt = performance.now();
    clientX = e.clientX;
    clientY = e.clientY;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      // A resting finger: curious, like a still pointer.
      touchHeld = true;
      stillSince = performance.now() - 600;
      start();
    }, TAP_MS);
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    window.clearTimeout(holdTimer);
    const tap = performance.now() - touchDownAt < TAP_MS;
    touchHeld = false;
    if (tap && !touchOnControl && !onControl(e.target) && insideHero(e.clientX, e.clientY)) {
      const p = toCanvas(e.clientX, e.clientY);
      scatterAll(wisps, minds, p.x, p.y, width, simT);
      start();
    }
  }
  function onPointerCancel(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    // The finger became a scroll: let go.
    window.clearTimeout(holdTimer);
    touchHeld = false;
  }
  // A flick on a phone is a scroll gesture, so it is read from passive touchmoves:
  // a fast finger startles whatever it sweeps past.
  let touchX = 0;
  let touchY = 0;
  let touchAt = 0;
  function onTouchMove(e: TouchEvent) {
    const t = e.touches[0];
    if (!t) return;
    const now = performance.now();
    const dt = now - touchAt;
    if (dt > 0 && dt < 120) {
      const v = (Math.hypot(t.clientX - touchX, t.clientY - touchY) / Math.max(dt, 12)) * 1000;
      if (v > SWIPE_SPEED && insideHero(t.clientX, t.clientY)) {
        const a = toCanvas(touchX, touchY);
        const b = toCanvas(t.clientX, t.clientY);
        swipeNear(wisps, minds, a.x, a.y, b.x, b.y, simT);
      }
    }
    touchX = t.clientX;
    touchY = t.clientY;
    touchAt = now;
  }
  function onPointerOut(e: PointerEvent) {
    if (e.pointerType === "mouse" && !e.relatedTarget) pointerOn = false;
  }
  function onScroll() {
    start();
  }
  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0]?.isIntersecting ?? true;
    if (onScreen) start();
    else stop();
  });
  io.observe(layer);

  let lastSize = "";
  const ro = new ResizeObserver(() => {
    const r = layer.getBoundingClientRect();
    const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (size === lastSize) return;
    lastSize = size;
    layout();
    if (reducedMotion || quality >= 3) still();
  });
  ro.observe(layer);
  // The logo image and the badges stream in after the layer mounts.
  const relayouts = [900, 2600].map((ms) =>
    window.setTimeout(() => {
      if (disposed) return;
      layout();
      if (reducedMotion || quality >= 3) still();
    }, ms)
  );

  const mo = new MutationObserver(() => {
    const q = readQuality();
    if (q === quality) return;
    quality = q;
    resizeCanvas();
    if (quality >= 3) {
      stop();
      still();
    }
  });
  if (article) mo.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });
  quality = readQuality();

  layout();
  if (reducedMotion || quality >= 3) {
    still();
  } else {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerCancel, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    stop();
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    relayouts.forEach((t) => window.clearTimeout(t));
    window.clearTimeout(holdTimer);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
