/**
 * The Goblet of Fire over the film's hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model:
 * - one WebGL canvas, a box round the cup and its tallest flame (a few hundred
 *   px square), placed by a CSS transform; the shader is a handful of value
 *   noise taps per pixel;
 * - 30 fps while it only burns, 60 while it is steered, choosing, the scrap
 *   flies or the page scrolls; governor level 2 drops to 24 fps at 1x with
 *   less noise detail, level 3 leaves the composed still;
 * - the scrap is a small 2D canvas written only while it flies (~4 s);
 * - its light on the logo is two gradient boxes whose opacity changes;
 * - nothing in the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault. A click on a
 * control is the control's, never a choosing.
 */

import { buildCup, type CupMaps } from "./cup";
import {
  choose,
  createFlame,
  draughtAt,
  flamePose,
  isChoosing,
  mulberry32,
  reachAt,
  stepFlame,
  stillPose,
  type FlamePose,
} from "./flame";
import { FLAME_MAX, measureGobletScene, type GobletScene } from "./layout";
import type { GobletParams } from "./params";
import { createGobletRenderer, type GobletRenderer } from "./renderer";
import { createScrapView } from "./scrap-view";

export interface GobletParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  scrap: HTMLCanvasElement;
  /** Its cool light on the logo's top, and the red one that replaces it. */
  glow: HTMLElement;
  glowRed: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  params: GobletParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters for the perf and render checks (`window.__gobletFire`). */
interface GobletDebug {
  frames: number;
  workMs: number;
  mode: string;
  red: number;
  lean: number;
  height: number;
  scrap: boolean;
  choose: () => boolean;
  scene: () => GobletScene;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runGobletFire(parts: GobletParts): () => void {
  const { layer, canvas, glow, glowRed, section, article, params, reducedMotion } = parts;
  let renderer: GobletRenderer | null = null;
  try {
    renderer = createGobletRenderer(canvas);
  } catch (error: unknown) {
    if (process.env.NODE_ENV !== "production") console.warn("goblet-fire: no WebGL2", error);
    renderer = null;
  }
  if (!renderer) return () => {};
  const gl: GobletRenderer = renderer;
  const seed = parts.seed ?? (Math.random() * 1e6) | 0;
  const flame = createFlame(seed);
  const scrapView = createScrapView(parts.scrap, mulberry32(seed + 1));

  let scene: GobletScene = measureGobletScene(layer, section, params);
  let level = quality(article);
  let dpr = 1;
  let boxW = 0;
  let boxH = 0;
  let maps: CupMaps | null = null;
  let mapsKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let scrollY = window.scrollY;
  let lastScrollY = scrollY;
  let scrollV = 0;
  let scrolledAt = -Infinity;
  /** The pointer as air: position and smoothed velocity, hero px. */
  let pointer: { x: number; y: number; vx: number; vy: number } | null = null;
  let movedAt = -Infinity;
  let lastMove: { x: number; y: number; t: number } | null = null;

  const debug: GobletDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "burn",
          red: 0,
          lean: 0,
          height: 1,
          scrap: false,
          choose: () => {
            const ok = choose(flame, params.cooldown);
            if (ok) start();
            return ok;
          },
          scene: () => scene,
        }
      : null;
  if (debug) (window as unknown as { __gobletFire?: GobletDebug }).__gobletFire = debug;

  /** The canvas box (CSS px) and where the foot stands in it. */
  const footInBox = () => ({ x: boxW / 2, y: boxH - 8 });

  function size(): void {
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const { cupW, cupH, flameH } = scene;
    boxW = Math.ceil(Math.max(cupW * 2.8, flameH * 1.7));
    boxH = Math.ceil(flameH * (FLAME_MAX + 0.15) + cupH * 1.2 + 8);
    const w = Math.round(boxW * dpr);
    const h = Math.round(boxH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = `${boxW}px`;
    canvas.style.height = `${boxH}px`;
    const key = `${Math.round(cupW * dpr)}x${Math.round(cupH * dpr)}`;
    if (key !== mapsKey) {
      mapsKey = key;
      maps = buildCup(Math.round(cupW * dpr), Math.round(cupH * 0.94 * dpr), seed % 997);
      gl.setCup(maps);
    }
    // Its light: on the logo's top round the foot, or (beside the logo) back
    // over the logo's near end and into the air under the cup.
    const beside = scene.side === "beside";
    const gw = Math.round(cupW * (beside ? 8 : 6.5));
    const gh = Math.round(cupH * (beside ? 3.4 : 2.6));
    // Beside: toward the logo (on a desktop it is left of the cup, on a phone right of it).
    const toward = scene.logo && scene.logo.left > scene.footX ? 1 : -1;
    const gx = scene.footX + (beside ? toward * cupW * 1.1 : 0);
    const gy = scene.footY - (beside ? cupH * 0.9 : 0);
    for (const el of [glow, glowRed]) {
      el.style.width = `${gw}px`;
      el.style.height = `${gh}px`;
      el.style.transform = `translate3d(${(gx - gw / 2).toFixed(1)}px, ${(gy - gh * 0.5).toFixed(1)}px, 0)`;
    }
    scrapView.resize(Math.max(30, scene.cupW * 0.9), dpr);
    canvas.style.transform = `translate3d(${(scene.footX - boxW / 2).toFixed(1)}px, ${(scene.footY - (boxH - 8)).toFixed(1)}px, 0)`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measureGobletScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    size();
    render(still() ? stillPose() : flamePose(flame), still() ? 7.3 : flame.time);
  }

  function still(): boolean {
    return reducedMotion || level >= 3;
  }

  function render(pose: FlamePose, time: number): void {
    if (!maps) return;
    const foot = footInBox();
    const mh = maps.h / dpr;
    const cupTop = foot.y - mh;
    const baseY = cupTop + maps.rimY / dpr;
    gl.draw({
      width: canvas.width,
      height: canvas.height,
      baseX: foot.x * dpr,
      baseY: (baseY + scene.cupH * 0.04) * dpr,
      flameH: scene.flameH * pose.height * dpr,
      flameW: scene.cupW * 0.44 * pose.width * dpr,
      lean: pose.lean,
      time,
      agit: pose.agit,
      red: pose.red,
      light: pose.light,
      cup: { x: (foot.x - maps.w / dpr / 2) * dpr, y: cupTop * dpr, w: maps.w, h: maps.h },
      footX: foot.x * dpr,
      footY: foot.y * dpr,
      cupH: scene.cupH * dpr,
      detail: level < 2,
    });
    const g = Math.min(1, pose.light * 0.9);
    glow.style.opacity = (g * (1 - pose.red)).toFixed(3);
    glowRed.style.opacity = (g * pose.red).toFixed(3);
  }

  function running(): boolean {
    return !disposed && visible && !document.hidden && !still();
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
    const ms = now;
    const steering = ms - movedAt < 1500;
    const lively = steering || isChoosing(flame) || scrapView.alive() || ms - scrolledAt < 900 || flame.reach > 0.05;
    const budget = 1000 / (level >= 2 ? 24 : lively ? 60 : 30);
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;

    // The pointer's air dies away when it stops moving.
    if (pointer) {
      const k = Math.exp(-dt * 5);
      pointer.vx *= k;
      pointer.vy *= k;
    }
    scrollV += ((scrollY - lastScrollY) / dt - scrollV) * Math.min(1, dt * 8);
    lastScrollY = scrollY;
    const pose0 = flamePose(flame);
    const fh = scene.flameH * pose0.height;
    const midX = scene.footX + pose0.lean * fh * 0.4;
    const midY = scene.footY - scene.cupH - fh * 0.45;
    const tipY = scene.footY - scene.cupH - fh;
    const thrown = stepFlame(flame, dt, {
      draught: draughtAt(pointer, midX, midY, scene.flameH),
      reachNear: reachAt(pointer, midX, tipY, scene.flameH),
      scroll: Math.min(1, Math.max(0, scrollY / Math.max(1, scene.height * 0.9))),
      scrollV,
    });
    if (thrown) {
      scrapView.launch(midX, scene.footY - scene.cupH - fh * 0.55, scene.flameH, { x: scene.landX, y: scene.landY }, flame.time);
    }
    scrapView.frame(dt, flame.time);
    const pose = flamePose(flame);
    render(pose, flame.time);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.mode = isChoosing(flame) ? "choose" : flame.time < flame.calmUntil ? "calm" : "burn";
      debug.red = pose.red;
      debug.lean = flame.lean;
      debug.height = flame.height;
      debug.scrap = scrapView.alive();
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  const toHero = (e: PointerEvent) => ({ x: e.clientX + window.scrollX - pageLeft, y: e.clientY + window.scrollY - pageTop });
  const onHero = (x: number, y: number) => x >= 0 && y >= 0 && x <= scene.width && y <= scene.height;

  function feel(x: number, y: number, t: number): void {
    if (lastMove && t > lastMove.t) {
      const dt = Math.max(0.008, (t - lastMove.t) / 1000);
      const vx = (x - lastMove.x) / dt;
      const vy = (y - lastMove.y) / dt;
      const k = Math.min(1, dt * 14);
      const p = pointer ?? { x, y, vx: 0, vy: 0 };
      pointer = { x, y, vx: p.vx + (vx - p.vx) * k, vy: p.vy + (vy - p.vy) * k };
    } else {
      pointer = { x, y, vx: 0, vy: 0 };
    }
    lastMove = { x, y, t };
    movedAt = t;
  }

  function onPointerMove(e: PointerEvent): void {
    const p = toHero(e);
    if (!onHero(p.x, p.y)) {
      pointer = null;
      lastMove = null;
      return;
    }
    // A finger dragging is usually a scroll: it moves the air too, gently.
    feel(p.x, p.y, performance.now());
    if (e.pointerType === "touch" && pointer) {
      pointer.vx *= 0.5;
      pointer.vy *= 0.5;
    }
    start();
  }

  function onPointerLeave(): void {
    pointer = null;
    lastMove = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (!running()) return;
    const p = toHero(e);
    if (!onHero(p.x, p.y)) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    if (choose(flame, params.cooldown)) start();
  }

  function onScroll(): void {
    scrollY = window.scrollY;
    scrolledAt = performance.now();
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
    if (resChanged || level >= 3) measure();
    if (level >= 3) {
      stop();
      scrapView.clear();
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

  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  document.addEventListener("visibilitychange", onVisibility);

  measure();
  start();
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
    scrapView.clear();
    gl.dispose();
    if (debug) delete (window as unknown as { __gobletFire?: GobletDebug }).__gobletFire;
  };
}
