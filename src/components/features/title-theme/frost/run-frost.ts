/**
 * Fern frost over Frozen's hero: the loop, the input and the page's rules
 * (pause off screen and in hidden tabs, the frame-time governor, reduced
 * motion).
 *
 * On load four ferns grow in from the left edge and top-left corner and stop
 * (about 5 s); then nothing runs. After a rest the outer frost melts back, tips
 * first, over 4 s and regrows along slightly different lines. The pointer is
 * Elsa's hand: rest it 0.4 s on the empty dark and a crystal seeds there; move
 * it slowly and frost spreads sideways behind it; click (or tap) for a larger
 * crystal; a fast pointer does nothing. Scrolling away lets the frost creep a
 * little further.
 *
 * Input never blocks the page: the layer is `pointer-events: none` and every
 * listener is passive on window; nothing is cancelled.
 */

import { drawSegs, type DrawOptions } from "./draw";
import { createRng, FrostSim, smoothstep, type Seg } from "./grow";
import { frostLayout, measureLogo, measureMeta, PHONE_WIDTH, type Layout } from "./layout";
import type { FrostParams } from "./params";

export interface FrostParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  params: FrostParams;
  reducedMotion: boolean;
  seed?: number;
}

interface FrostDebug {
  ready: boolean;
  frames: number;
  workMs: number;
  mode: string;
  segs: number;
  layout: () => Layout | null;
  seed: (x: number, y: number) => void;
  burst: (x: number, y: number) => void;
  melt: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const MELT_S = 4;
const POINTER_CAP = 2600;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runFrost(parts: FrostParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) return () => {};
  const ctx: CanvasRenderingContext2D = maybeCtx;
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const core = document.createElement("canvas");

  let lay: Layout | null = null;
  let sim: FrostSim | null = null;
  let dpr = 1;
  let level = quality(article);
  let visible = true;
  let disposed = false;
  let frame = 0;
  let last = 0;
  let drawn = 0;
  let meltT = -1; // seconds into the melt, -1 = not melting
  let meltFrom = 0; // segments added after the melt began draw normally
  let meltTimer = 0;
  let started = false;
  let creeps = 0;
  let scrollAcc = 0;
  let lastScrollY = window.scrollY;
  let lastPointerAt = 0;

  // Pointer state (mouse): dwell anchor, speed, trail.
  let dwellTimer = 0;
  let anchor: { x: number; y: number } | null = null;
  let lastSeed: { x: number; y: number } | null = null;
  let prev: { x: number; y: number; t: number } | null = null;
  let speed = 0;
  let trailFrom: { x: number; y: number } | null = null;
  let trailAcc = 0;
  let touch: { x: number; y: number; t: number; moved: number } | null = null;
  let touchTimer = 0;

  const debug: FrostDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          ready: false,
          frames: 0,
          workMs: 0,
          mode: "rest",
          segs: 0,
          layout: () => lay,
          seed: (x, y) => seedAt(x, y, false),
          burst: (x, y) => seedAt(x, y, true),
          melt: () => beginMelt(),
        }
      : null;
  if (debug) (window as unknown as { __frost?: FrostDebug }).__frost = debug;

  const running = () => !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
  const drawOpts = (): DrawOptions => ({ dpr, haze: level < 2, strength: params.strength });

  // ---- layout --------------------------------------------------------------------------
  function build(): void {
    const rect = layer.getBoundingClientRect();
    const logo = measureLogo(layer, section);
    lay = frostLayout({
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      phone: window.innerWidth < PHONE_WIDTH,
      logo,
      meta: measureMeta(layer, section, logo),
      params,
    });
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    for (const c of [canvas, core]) {
      c.width = Math.round(lay.canvasW * dpr);
      c.height = Math.round(lay.canvasH * dpr);
    }
    canvas.style.width = `${lay.canvasW}px`;
    canvas.style.height = `${lay.canvasH}px`;
    layer.style.setProperty("--frost-w", `${Math.round(lay.field.xMax)}px`);
    sim = new FrostSim(lay.field, rng);
    lay.seeds.forEach((s, i) => {
      const jitter = { ...s, ang: s.ang + (rng() - 0.5) * 0.1, L: s.L * (0.92 + rng() * 0.16) };
      const stem = sim?.addStem(jitter);
      if (stem) stem.age = -i * 0.35; // staggered starts, eased in
    });
    meltT = -1;
    drawn = 0;
  }

  function redrawAll(): void {
    if (!sim) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = 0;
    drawn = sim.segs.length;
    drawSegs(ctx, sim.segs, 0, drawn, drawOpts());
  }

  /** The composed still: every fern grown, nothing melting. */
  function still(): void {
    if (!sim) return;
    if (sim.melting) sim.endMelt();
    meltT = -1;
    sim.complete();
    redrawAll();
    layer.dataset.grown = "";
    if (debug) debug.segs = sim.segs.length;
  }

  // ---- melting -------------------------------------------------------------------------
  function scheduleMelt(ms: number): void {
    window.clearTimeout(meltTimer);
    meltTimer = window.setTimeout(() => {
      meltTimer = 0;
      if (!running() || !sim || sim.active() || performance.now() - lastPointerAt < 1500) {
        scheduleMelt(3000);
        return;
      }
      beginMelt();
    }, Math.max(500, ms));
  }

  function beginMelt(): void {
    if (!sim || !lay || meltT >= 0 || !running()) return;
    if (sim.beginMelt(0.6 + rng() * 0.1) === 0) {
      sim.endMelt();
      return;
    }
    // Everything that stays goes into the core picture; the melting part is redrawn per frame.
    const cctx = core.getContext("2d");
    if (!cctx) return;
    cctx.setTransform(1, 0, 0, 1, 0, 0);
    cctx.clearRect(0, 0, core.width, core.height);
    drawSegs(cctx, sim.segs, 0, sim.segs.length, drawOpts(), (s) => (s.k < 0 ? 1 : 0));
    meltT = 0;
    meltFrom = sim.segs.length;
    start();
  }

  function meltFrame(): void {
    if (!sim) return;
    const e = smoothstep(0, 1, meltT / MELT_S);
    const cut = 1 - e;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(core, 0, 0);
    const fade = 1 - 0.3 * e;
    drawSegs(ctx, sim.segs, 0, meltFrom, drawOpts(), (s: Seg) =>
      s.k < 0 ? 0 : Math.min(1, Math.max(0, (cut - s.k) / 0.14)) * fade
    );
    drawSegs(ctx, sim.segs, meltFrom, sim.segs.length, drawOpts());
  }

  // ---- loop ----------------------------------------------------------------------------
  function start(): void {
    if (frame || !running() || !started) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(now: number): void {
    frame = 0;
    if (!running() || !sim) return;
    const budget = level >= 2 ? 1000 / 30 : 1000 / 60;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    sim.step(dt);
    if (meltT >= 0) {
      meltT += dt;
      if (meltT >= MELT_S) {
        sim.endMelt();
        meltT = -1;
        redrawAll();
      } else meltFrame();
    } else {
      drawSegs(ctx, sim.segs, drawn, sim.segs.length, drawOpts());
      drawn = sim.segs.length;
    }
    const busy = meltT >= 0 || sim.active();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.segs = sim.segs.length;
      debug.mode = meltT >= 0 ? "melt" : busy ? "grow" : "rest";
    }
    if (busy) frame = window.requestAnimationFrame(tick);
    else {
      layer.dataset.grown = "";
      if (!meltTimer) scheduleMelt((params.every - 5 + rng() * 10) * 1000);
    }
  }

  // ---- input ---------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    const r = layer.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  function allowed(p: { x: number; y: number }): boolean {
    return !!sim && !!lay && p.x >= 0 && p.y >= 0 && p.x < lay.field.xMax && p.y < lay.field.yMax && sim.free(p.x, p.y);
  }

  function seedAt(x: number, y: number, burst: boolean): void {
    if (!sim || !lay || !running() || sim.pointerSegs > POINTER_CAP) return;
    if (!allowed({ x, y })) return;
    if (burst) sim.seedCrystal(x, y, lay.burstR, 1.2);
    else sim.seedCrystal(x, y, lay.seedR, 2);
    lastPointerAt = performance.now();
    start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !sim || !running()) return;
    const now = performance.now();
    const p = toLayer(e.clientX, e.clientY);
    if (prev) {
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      const v = d / Math.max(0.008, (now - prev.t) / 1000);
      speed = speed * 0.6 + v * 0.4;
      // Slow movement leaves frost behind; fast movement does nothing (ice needs stillness).
      const interactive = e.target instanceof Element && e.target.closest(INTERACTIVE);
      if (speed > 25 && speed < 260 && !interactive && allowed(p)) {
        if (!trailFrom) trailFrom = p;
        trailAcc += d;
        if (trailAcc >= 12 && sim.pointerSegs < POINTER_CAP) {
          sim.trail(trailFrom.x, trailFrom.y, p.x, p.y);
          trailFrom = p;
          trailAcc = 0;
          lastPointerAt = now;
          start();
        }
      } else if (speed >= 260 || !allowed(p)) {
        trailFrom = null;
        trailAcc = 0;
      }
    }
    prev = { x: p.x, y: p.y, t: now };
    // A resting pointer seeds a crystal after 0.4 s.
    if (!anchor || Math.hypot(p.x - anchor.x, p.y - anchor.y) > 4) {
      anchor = p;
      window.clearTimeout(dwellTimer);
      const target = e.target;
      dwellTimer = window.setTimeout(() => {
        if (!anchor || (target instanceof Element && target.closest(INTERACTIVE))) return;
        if (lastSeed && Math.hypot(anchor.x - lastSeed.x, anchor.y - lastSeed.y) < 30) return;
        lastSeed = anchor;
        seedAt(anchor.x, anchor.y, false);
      }, 400);
    }
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
    const p = toLayer(e.clientX, e.clientY);
    seedAt(p.x, p.y, true);
  }

  function onTouchStart(e: TouchEvent): void {
    const t = e.touches[0];
    window.clearTimeout(touchTimer);
    if (!t || e.touches.length > 1 || (e.target instanceof Element && e.target.closest(INTERACTIVE))) {
      touch = null;
      return;
    }
    touch = { x: t.clientX, y: t.clientY, t: performance.now(), moved: 0 };
    touchTimer = window.setTimeout(() => {
      if (!touch || touch.moved > 8) return;
      const p = toLayer(touch.x, touch.y);
      seedAt(p.x, p.y, false);
      touch = null;
    }, 400);
  }
  function onTouchMove(e: TouchEvent): void {
    const t = e.touches[0];
    if (touch && t) touch.moved = Math.max(touch.moved, Math.hypot(t.clientX - touch.x, t.clientY - touch.y));
  }
  function onTouchEnd(): void {
    window.clearTimeout(touchTimer);
    if (touch && touch.moved < 8 && performance.now() - touch.t < 350) {
      const p = toLayer(touch.x, touch.y);
      seedAt(p.x, p.y, true);
    }
    touch = null;
  }

  function onScroll(): void {
    const y = window.scrollY;
    const dy = y - lastScrollY;
    lastScrollY = y;
    if (!sim || !running() || dy <= 0 || creeps >= 5 || y > (lay?.canvasH ?? 600)) return;
    scrollAcc += dy;
    if (scrollAcc < 60) return;
    scrollAcc = 0;
    if (sim.creep(6) > 0) {
      creeps++;
      start();
    }
  }

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((en) => en.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  let lastW = 0;
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    if (!started) return;
    const r = layer.getBoundingClientRect();
    if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 2) return;
    lastW = r.width;
    lastH = r.height;
    // A new size: lay the frost out again, grown (no second entrance).
    build();
    still();
  });
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const was = level;
    level = next;
    if (level >= 3) {
      stop();
      still();
      return;
    }
    if ((was >= 2) !== (level >= 2) && sim) {
      dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
      for (const c of [canvas, core]) {
        c.width = Math.round((lay?.canvasW ?? 0) * dpr);
        c.height = Math.round((lay?.canvasH ?? 0) * dpr);
      }
      if (meltT >= 0) {
        sim.endMelt();
        meltT = -1;
      }
      redrawAll();
    }
    start();
  });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });

  // Start once the logo has its size (it sets where the frost thins).
  function begin(): void {
    if (started || disposed) return;
    started = true;
    const r = layer.getBoundingClientRect();
    lastW = r.width;
    lastH = r.height;
    build();
    canvas.dataset.ready = "";
    layer.dataset.ready = "";
    if (debug) debug.ready = true;
    if (reducedMotion || level >= 3) {
      still();
      return;
    }
    start();
  }
  const logoImg = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const fallback = window.setTimeout(begin, 1800);
  if (logoImg && !logoImg.complete) logoImg.addEventListener("load", () => window.setTimeout(begin, 250), { once: true });
  else window.setTimeout(begin, 500);

  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(meltTimer);
    window.clearTimeout(dwellTimer);
    window.clearTimeout(touchTimer);
    window.clearTimeout(fallback);
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __frost?: FrostDebug }).__frost;
  };
}
