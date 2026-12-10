/**
 * The Golden Snitch over a Harry Potter hero: the loop, the input and the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model:
 * - one overlay canvas; each frame clears and redraws only the area the
 *   Snitch covered (a few hundred CSS px square), from pre-rendered sprites;
 * - while it is away (between visits) the loop stops and a timer wakes it;
 * - nothing in the frame loop or the input handlers reads layout: the hero is
 *   measured on resize and while its content streams in.
 *
 * Input never blocks the page: the canvas is `pointer-events: none`, every
 * listener is passive on window, and nothing calls preventDefault. A click on
 * a button that happens to be under the Snitch is the button's, not a catch.
 */

import { buildEngraving, createProjection } from "./body3d";
import { clearDirty, createVisual, drawFrame, seedSparks, updateVisual, type DrawOptions } from "./draw";
import {
  createFlight,
  createRng,
  evade,
  isActive,
  scare,
  stepFlight,
  tryCatch,
  type PointerState,
  type Scene,
} from "./flight";
import { PHONE_WIDTH, measureHero, type HeroScene } from "./layout";
import { moodTraits, type SnitchParams } from "./params";
import { buildSprites, type SnitchSprites } from "./sprites";

export interface SnitchParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The skin's wrapper (skipped when measuring the hero's content). */
  skin: HTMLElement;
  /** The hero <section>. */
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: SnitchParams;
  reducedMotion: boolean;
}

/** Development counters for the perf and render checks (`window.__snitch`). */
interface SnitchDebug {
  frames: number;
  workMs: number;
  mode: string;
  x: number;
  y: number;
  catches: number;
}

const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runGoldenSnitch(parts: SnitchParts): () => void {
  const { canvas, ctx, skin, section, article, params, reducedMotion } = parts;
  const traits = moodTraits(params.mood);
  const built = buildSprites(traits.brightness, traits.tarnish);
  if (!built) return () => {};
  const sprites: SnitchSprites = built;
  const engraving = buildEngraving();
  const projection = createProjection(engraving);
  const visual = createVisual();
  const rng = createRng((Math.random() * 2 ** 32) >>> 0);
  const flight = createFlight(performance.now(), traits.firstDelayMs, rng);
  const debug: SnitchDebug | null =
    process.env.NODE_ENV !== "production" ? { frames: 0, workMs: 0, mode: "away", x: 0, y: 0, catches: 0 } : null;
  if (debug) (window as unknown as { __snitch?: SnitchDebug }).__snitch = debug;

  let hero: HeroScene | null = null;
  let scene: Scene | null = null;
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
  let pointer: PointerState | null = null;
  let lastScrollY = window.scrollY;
  let scrollKick = 0;
  let scrollAccum = 0;
  let scrollAccumAt = 0;
  let lastScare = 0;

  const phone = () => window.innerWidth < PHONE_WIDTH;
  // Dec 10 2026: the phone ball was 11px and read as a speck (the owner: "small"); it is the desktop 15px now.
  const radius = () => 15 * params.size;

  function options(): DrawOptions | null {
    if (!hero) return null;
    const cheap = level >= 2;
    return {
      dpr,
      width: hero.width,
      height: hero.height,
      radius: radius(),
      light: hero.light,
      wingSamples: cheap ? 4 : phone() ? 7 : 10,
      trail: !cheap,
      trailRate: traits.trail,
      glow: traits.glow,
      words: params.words === 1,
      occluder: hero.occluder,
    };
  }

  function measure(): void {
    if (disposed) return;
    hero = measureHero(canvas, section, skin);
    const rect = canvas.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(hero.width * dpr));
    const h = Math.max(1, Math.round(hero.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      visual.dirty = null;
    }
    scene = { width: hero.width, height: hero.height, anchors: hero.anchors, logo: hero.logo, radius: radius() };
    if (reducedMotion) drawStill();
  }

  /** Reduced motion: one composed frame, hovering in the best spot beside the title. */
  function drawStill(): void {
    const o = options();
    if (!o || !scene || !scene.anchors.length) return;
    // Composed: just right of the title, level with its middle (or the best-liked spot).
    const logo = scene.logo;
    const score = (p: { x: number; y: number; weight: number }) =>
      logo
        ? p.weight -
          Math.abs(p.y - (logo.top + logo.height * 0.45)) / 60 -
          Math.abs(p.x - (logo.left + logo.width + (phone() ? 40 : 110))) / 80
        : p.weight;
    const best = scene.anchors.reduce((a, b) => (score(b) > score(a) ? b : a));
    flight.mode = "hover";
    flight.x = best.x;
    flight.y = best.y;
    flight.vx = 0;
    flight.vy = 0;
    flight.depth = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    visual.yaw = -0.35;
    visual.spin = 0.6;
    // Wings held crisp in a raised V: a still frame has no beat to blur.
    visual.wingMid = 0.5;
    visual.wingAmp = 0;
    drawFrame(ctx, visual, flight, sprites, engraving, projection, { ...o, trail: false, wingSamples: 0 }, 0);
  }

  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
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
  }

  function sleepUntilReturn(now: number): void {
    stop();
    if (flight.awayUntil < 0) return;
    window.clearTimeout(wake);
    wake = window.setTimeout(() => {
      wake = 0;
      start();
    }, Math.max(50, flight.awayUntil - now));
  }

  function tick(now: number): void {
    frame = 0;
    if (!running() || !scene) return;
    const budget = level >= 2 ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;

    // Scroll since last frame: a nudge scares it to a new spot, a big scroll sends it off.
    if (scrollKick !== 0) {
      const kick = Math.abs(scrollKick);
      scrollKick = 0;
      if (now - scrollAccumAt > 450) scrollAccum = 0;
      scrollAccum += kick;
      scrollAccumAt = now;
      if (scrollAccum > 170) {
        scare(flight, now, scene, rng, 2);
        scrollAccum = 0;
      } else if (kick > 3 && now - lastScare > 500) {
        scare(flight, now, scene, rng, 1);
        lastScare = now;
      }
    }

    stepFlight(flight, dt, now, scene, rng, traits, pointer);
    const o = options();
    if (!o) return;
    updateVisual(visual, flight, dt, now / 1000, o, rng);
    clearDirty(ctx, visual, dpr);
    drawFrame(ctx, visual, flight, sprites, engraving, projection, o, now);

    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.mode = flight.mode;
      debug.x = flight.x;
      debug.y = flight.y;
    }
    if (!isActive(flight) && visual.moteCount === 0) {
      clearDirty(ctx, visual, dpr);
      sleepUntilReturn(now);
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  const toCanvas = (e: PointerEvent) => ({
    x: e.clientX + window.scrollX - pageLeft,
    y: e.clientY + window.scrollY - pageTop,
  });

  function onPointerMove(e: PointerEvent): void {
    // Fingers scroll; only a mouse or pen hunts the Snitch by hovering.
    if (e.pointerType === "touch") return;
    const p = toCanvas(e);
    pointer = { x: p.x, y: p.y, movedAt: performance.now() };
  }

  function onPointerDown(e: PointerEvent): void {
    if (!scene || reducedMotion || !running() || flight.mode === "away") return;
    const p = toCanvas(e);
    const now = performance.now();
    const target = e.target instanceof Element ? e.target : null;
    // A click meant for a control stays the control's.
    if (target?.closest(INTERACTIVE)) return;
    const touch = e.pointerType === "touch";
    if (tryCatch(flight, now, p.x, p.y, radius(), touch ? 26 : 12)) {
      seedSparks(visual, rng);
      if (debug) debug.catches++;
      start();
      return;
    }
    // A near miss: it saw you coming.
    const d = Math.hypot(p.x - flight.x, p.y - flight.y);
    if (d < (touch ? 170 : 90)) evade(flight, now, scene, rng, p);
  }

  function onScroll(): void {
    const y = window.scrollY;
    scrollKick += y - lastScrollY;
    lastScrollY = y;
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
    const dprChanged = (next >= 2) !== (level >= 2);
    level = next;
    if (level >= 3) {
      stop();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      visual.dirty = null;
      return;
    }
    if (dprChanged) measure();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [700, 2000, 4500].map((ms) => window.setTimeout(measure, ms));
  const logoImg = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  logoImg?.addEventListener("load", measure);

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  measure();
  start();

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(wake);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    logoImg?.removeEventListener("load", measure);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __snitch?: SnitchDebug }).__snitch;
  };
}
