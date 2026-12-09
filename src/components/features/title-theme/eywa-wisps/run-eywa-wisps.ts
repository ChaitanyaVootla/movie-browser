/**
 * The Avatar hero: woodsprites (atokirina', seeds of the Tree of Souls) drift
 * in the dark beside the title, notice the visitor's pointer and float to it;
 * a few settle around it and cling, pulsing brighter, like the seeds that
 * settle on Jake. A fast move scatters them (they contract and dart off), and
 * they come back. Scrolling lifts them away and fades them out.
 *
 * Phone: a held finger (or a tap, for a few seconds) calls them the same way;
 * scrolling lifts them; tilting the phone drifts them (where the browser gives
 * orientation without a permission prompt).
 *
 * Cost model:
 * - 30 fps while they just drift, 60 fps while the visitor plays with them;
 *   the simulation itself always steps at 60 Hz;
 * - one 2D canvas at most 1.5x device pixels, drawn additively with baked
 *   halo sprites (no shadowBlur, no gradients per frame);
 * - nothing in the frame loop or in the event handlers reads layout: the hero
 *   is measured on resize and cached;
 * - stops off screen, in a hidden tab, once scrolled fully away, and at the
 *   frame governor's level 3; level 2 drops the glow strokes and half of them.
 */

import { bakeInk, drawWisp } from "./draw";
import { homesFor, rng, zonesFor, type Box, type Home } from "./layout";
import { phoneCount, type EywaParams } from "./params";
import { createWisp, settleWisp, stepWisp, type Steer, type Wisp, type WispStyle } from "./wisp";

const PHONE = 768;
const STEP_MS = 1000 / 60;
const AMBIENT_MS = 1000 / 30;
/** Pointer speed (CSS px per ms) that scatters them. */
const SCATTER_SPEED = 2.3;
const SCATTER_RADIUS = 260;
const SCATTER_COOLDOWN_MS = 450;
/** A tap on a phone calls them for this long. */
const TAP_HOLD_MS = 3800;
const TOUCH_HOLD_MS = 180;
/** How many settle on the pointer, and how many hover near it. */
const CLINGERS = 3;
const FOLLOWERS = 3;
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
}

function relBox(el: Element | null, origin: DOMRect): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
}

/** Text runs and controls in the hero's column, except the logo: their union. */
function restBox(column: Element | null, logo: Element | null, origin: DOMRect): Box | null {
  if (!column) return null;
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const take = (rect: DOMRect) => {
    if (rect.width < 1 || rect.height < 1) return;
    l = Math.min(l, rect.left);
    t = Math.min(t, rect.top);
    r = Math.max(r, rect.right);
    b = Math.max(b, rect.bottom);
  };
  const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || logo?.contains(node)) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) take(rect);
  }
  for (const el of Array.from(column.querySelectorAll("a, button, img, svg"))) {
    if (logo?.contains(el)) continue;
    take(el.getBoundingClientRect());
  }
  if (!Number.isFinite(l)) return null;
  return { left: l - origin.left, top: t - origin.top, width: r - l, height: b - t };
}

export function runEywaWisps({ canvas, ctx, layer, params, reducedMotion }: EywaParts): () => void {
  let disposed = false;
  const debug: EywaDebug | null =
    process.env.NODE_ENV !== "production" ? { frames: 0, workMs: 0, wisps: 0, mode: "", scatters: 0 } : null;
  if (debug) (window as Window & { __eywa?: EywaDebug }).__eywa = debug;

  const ink = bakeInk(params.tint);
  const hero = layer.parentElement ?? layer;
  const article = layer.closest<HTMLElement>("[data-title-theme]");
  const seed = (params.tint === "sea" ? 76600 : 19995) + params.count * 7919;

  // Cached geometry (CSS px).
  let width = 0;
  let height = 0;
  let originX = 0; // layer's page position
  let originY = 0;
  let dpr = 1;
  let phone = false;

  let wisps: Wisp[] = [];
  let style: WispStyle = { ribs: 18, tendrils: 3, drift: params.drift, sea: params.tint === "sea" };
  let quality = 0;

  // Pointer (client coords; converted to canvas space each frame).
  let clientX = 0;
  let clientY = 0;
  let pointerOn = false;
  let rolesSet = false;
  let lastMoveAt = 0;
  let lastMoveX = 0;
  let lastMoveY = 0;
  let restX = 0;
  let restY = 0;
  let speed = 0;
  let lastScatter = 0;
  let touchDownAt = 0;
  let touchHeld = false;
  let tapUntil = 0;
  let holdTimer = 0;
  let windX = 0;

  let lastScroll = window.scrollY;
  let lastScrollAt = 0;
  let fadeAlpha = 1;

  let running = false;
  let raf = 0;
  let lastFrame = 0;
  let lastSim = 0;
  const started = performance.now();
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

  /** Lift factor: near ones rise faster than far ones (parallax). */
  function liftOf(w: Wisp): number {
    return 0.35 + 0.45 * w.depth;
  }

  function measure(): Home[] {
    const rect = layer.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    originX = rect.left + window.scrollX;
    originY = rect.top + window.scrollY;
    phone = width < PHONE;
    const logoEl = hero.querySelector('[data-testid="hero-logo"]');
    const logoImg = logoEl?.querySelector("img");
    const logo = relBox(logoImg && logoImg.getBoundingClientRect().width > 0 ? logoImg : logoEl, rect);
    const column = logoEl?.parentElement?.parentElement ?? null;
    const image =
      Array.from(hero.querySelectorAll("img[data-hero-backdrop]"))
        .map((img) => relBox(img, rect))
        .find((b) => b !== null) ?? null;
    const zones = zonesFor({ width, height, logo, rest: restBox(column, logoEl, rect), image });
    const count = phone ? phoneCount(params.count) : params.count;
    return homesFor(zones, count, seed);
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

  function build(homes: Home[]) {
    const random = rng(seed ^ 0x9e3779b9);
    style = {
      ribs: phone ? 14 : 18,
      tendrils: phone ? 2 : 3,
      drift: params.drift,
      sea: params.tint === "sea",
    };
    const base = (phone ? 34 : 58) * params.size;
    const scroll = window.scrollY;
    wisps = homes
      .map((h) => {
        const w = createWisp(h, base, style, random);
        // They arrive floating down into place, like the seeds in the film.
        if (!reducedMotion) w.y -= (60 + random() * 80) * h.depth;
        // Already scrolled (a reload mid-page): start lifted.
        const dy = -scroll * liftOf(w);
        w.y += dy;
        w.homeY += dy;
        if (reducedMotion) {
          w.fade = 1;
          w.phase = 0.55 + random() * 0.3;
        }
        settleWisp(w, style);
        return w;
      })
      // Far ones first, so near ones draw over them.
      .sort((a, b) => a.depth - b.depth);
    rolesSet = false;
    if (debug) debug.wisps = wisps.length;
  }

  function layout() {
    const homes = measure();
    resizeCanvas();
    if (homes.length !== wisps.length) {
      build(homes);
      return;
    }
    // Same group: only move their homes; they drift over.
    const scroll = window.scrollY;
    const sorted = [...homes].sort((a, b) => a.depth - b.depth);
    wisps.forEach((w, i) => {
      const h = sorted[i];
      if (!h) return;
      w.homeX = h.x;
      w.homeY = h.y - scroll * liftOf(w);
    });
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (fadeAlpha <= 0.003) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    const cheap = quality >= 2;
    const shown = cheap ? Math.ceil(wisps.length * 0.5) : wisps.length;
    // Cheap mode keeps the near half (they are sorted far to near).
    for (let i = wisps.length - shown; i < wisps.length; i++) {
      drawWisp(ctx, wisps[i], ink, { alpha: fadeAlpha, cheap });
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (debug) debug.mode = cheap ? "cheap" : "full";
  }

  /** Pointer in canvas space, or null when it is not over the hero. */
  function pointerInCanvas(now: number): { x: number; y: number } | null {
    const touchActive = touchHeld || now < tapUntil;
    if (!pointerOn && !touchActive) return null;
    const x = clientX + window.scrollX - originX;
    const y = clientY + window.scrollY - originY;
    if (x < -20 || x > width + 20 || y < -20 || y > height + 20) return null;
    return { x, y };
  }

  function assignRoles(x: number, y: number) {
    const order = wisps
      .map((w, i) => ({ i, d: Math.hypot(w.x - x, w.y - y) }))
      .sort((a, b) => a.d - b.d);
    const clingers = Math.min(CLINGERS, wisps.length);
    order.forEach(({ i }, rank) => {
      const w = wisps[i];
      if (rank < clingers) {
        w.role = 2;
        w.slotAngle = (rank / clingers) * Math.PI * 2 - Math.PI / 2 + 0.4;
        w.slotRadius = (phone ? 20 : 30) + rank * (phone ? 7 : 10);
      } else if (rank < clingers + FOLLOWERS) {
        w.role = 1;
        w.slotAngle = ((rank - clingers) / FOLLOWERS) * Math.PI * 2 + 1.1;
        w.slotRadius = (phone ? 70 : 110) + (rank - clingers) * (phone ? 18 : 30);
      } else {
        w.role = 0;
      }
    });
    rolesSet = true;
  }

  function releaseRoles() {
    for (const w of wisps) w.role = 0;
    rolesSet = false;
  }

  /**
   * A flick from (x0, y0) to (x1, y1): everything near its path is blown away
   * from the path and along the flick, contracts at once, and ignores the
   * pointer for a moment.
   */
  function scatter(x0: number, y0: number, x1: number, y1: number, now: number) {
    if (debug) debug.scatters += 1;
    const fx = x1 - x0;
    const fy = y1 - y0;
    const len = Math.hypot(fx, fy) || 1;
    const ux = fx / len;
    const uy = fy / len;
    for (const w of wisps) {
      // Nearest point on the flick's path.
      const u = Math.max(0, Math.min(1, ((w.x - x0) * fx + (w.y - y0) * fy) / (len * len)));
      const dx = w.x - (x0 + fx * u);
      const dy = w.y - (y0 + fy * u);
      const d = Math.hypot(dx, dy);
      if (d > SCATTER_RADIUS) continue;
      const f = (1 - d / SCATTER_RADIUS) * 8 + 2.5;
      const nx = d > 1 ? dx / d : -uy;
      const ny = d > 1 ? dy / d : ux;
      w.vx += (nx * 0.75 + ux * 0.6) * f;
      w.vy += (ny * 0.75 + uy * 0.6) * f - 1.4;
      w.startledUntil = now + 1300 + Math.random() * 900;
      w.phase = 0; // a startled one contracts at once
    }
  }

  function tick(now: number) {
    if (!running) return;
    raf = window.requestAnimationFrame(tick);
    const scroll = window.scrollY;
    if (scroll !== lastScroll) lastScrollAt = now;
    const pointer = pointerInCanvas(now);
    const lively =
      pointer !== null ||
      now - lastScrollAt < 700 ||
      now - started < 3500 ||
      wisps.some((w) => now < w.startledUntil);
    const minGap = lively && quality < 2 ? STEP_MS : AMBIENT_MS;
    if (now - lastFrame < minGap - 2) return;
    lastFrame = now;
    const t0 = debug ? performance.now() : 0;

    // Scroll: they rise faster than the page and fade.
    const dScroll = scroll - lastScroll;
    if (dScroll !== 0) {
      lastScroll = scroll;
      for (const w of wisps) {
        const dy = -dScroll * liftOf(w);
        w.y += dy;
        w.homeY += dy;
      }
    }
    fadeAlpha = scrollFade(scroll);

    if (pointer && !rolesSet) assignRoles(pointer.x, pointer.y);
    if (!pointer && rolesSet) releaseRoles();

    // The simulation steps at 60 Hz whatever the frame rate.
    const gap = now - lastSim;
    let steps = Math.round(gap / STEP_MS);
    lastSim = now;
    if (steps < 1) steps = 1;
    // Slow frames catch up (at most 4 steps); back from a real pause, no burst.
    if (gap > 250) steps = 1;
    else if (steps > 4) steps = 4;
    const steer: Steer = {
      t: (now - started) / 1000,
      now,
      px: pointer?.x ?? null,
      py: pointer?.y ?? null,
      windX,
    };
    // Bodies step at 60 Hz; their chains once per frame, covering all the steps.
    for (let s = 0; s < steps; s++) for (const w of wisps) stepWisp(w, style, steer, s === steps - 1 ? steps : 0);
    draw();
    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - t0;
    }

    // Scrolled fully away: nothing to show; the scroll handler wakes it.
    if (fadeAlpha <= 0.003) stop();
  }

  function start() {
    if (running || disposed || reducedMotion || !onScreen || document.hidden || quality >= 3) return;
    if (scrollFade(window.scrollY) <= 0.003 && fadeAlpha <= 0.003) return;
    running = true;
    lastSim = performance.now();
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
  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === "mouse") {
      const now = e.timeStamp || performance.now();
      const dt = now - lastMoveAt;
      if (dt < 200) {
        // High-rate mice (and coalesced events) deliver moves under a frame apart:
        // a floor on dt keeps one jittery pair from reading as a flick.
        const v = Math.hypot(e.clientX - lastMoveX, e.clientY - lastMoveY) / Math.max(dt, 12);
        speed = speed * 0.4 + v * 0.6;
      } else if (dt >= 200) {
        speed = 0;
      }
      // Where the pointer last rested: the start of a flick.
      if (speed < 0.8) {
        restX = e.clientX;
        restY = e.clientY;
      }
      lastMoveAt = now;
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      clientX = e.clientX;
      clientY = e.clientY;
      pointerOn = true;
      const p = pointerInCanvas(performance.now());
      if (p && speed > SCATTER_SPEED && performance.now() - lastScatter > SCATTER_COOLDOWN_MS) {
        lastScatter = performance.now();
        scatter(restX + window.scrollX - originX, restY + window.scrollY - originY, p.x, p.y, performance.now());
        restX = e.clientX;
        restY = e.clientY;
      }
      if (p) start();
    } else if (touchHeld) {
      clientX = e.clientX;
      clientY = e.clientY;
    }
  }
  // A finger on a control (Trailer, Watch, a link) is using the page, not calling them.
  let touchOnControl = false;
  function onControl(e: PointerEvent): boolean {
    return e.target instanceof Element && !!e.target.closest(CONTROLS);
  }
  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    touchOnControl = onControl(e);
    if (touchOnControl) return;
    touchDownAt = performance.now();
    clientX = e.clientX;
    clientY = e.clientY;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      touchHeld = true;
      rolesSet = false;
      start();
    }, TOUCH_HOLD_MS);
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    window.clearTimeout(holdTimer);
    const quick = performance.now() - touchDownAt < 320;
    touchHeld = false;
    if (quick && !touchOnControl && !onControl(e)) {
      // A tap calls them to that spot for a few seconds.
      clientX = e.clientX;
      clientY = e.clientY;
      tapUntil = performance.now() + TAP_HOLD_MS;
      rolesSet = false;
      start();
    }
  }
  function onPointerCancel(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    // The finger became a scroll: let go.
    window.clearTimeout(holdTimer);
    touchHeld = false;
  }
  function onPointerOut(e: PointerEvent) {
    if (e.pointerType === "mouse" && !e.relatedTarget) pointerOn = false;
  }
  function onBlur() {
    pointerOn = false;
  }
  function onScroll() {
    start();
  }
  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }
  function onOrientation(e: DeviceOrientationEvent) {
    const g = e.gamma ?? 0;
    windX = Math.max(-1, Math.min(1, g / 40)) * 0.006;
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
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const DOE = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & { requestPermission?: unknown }) | undefined;
    // iOS asks for permission first; we never prompt, so tilt is Android-only.
    if (coarse && DOE && typeof DOE.requestPermission !== "function") {
      window.addEventListener("deviceorientation", onOrientation, { passive: true });
    }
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
    document.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("deviceorientation", onOrientation);
  };
}
