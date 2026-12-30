/**
 * The web over Spider-Man: Homecoming's hero: strands strung from the logo's
 * letters up to the hero's top-left edges, the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model: one canvas over the hero's top-left (the strands' reach), redrawn
 * only while something moves. At rest the strands only breathe, so the loop
 * sleeps between frames (~25 fps of a few strokes); a shiver, the pointer, a
 * click or a scroll wakes it to full rate, and once every vibration has died it
 * slows again. Nothing in the frame loop or the input handlers reads layout:
 * the hero is measured on resize and while its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's.
 */

import { firstInkLine, letterTops, loadReadableCopy, logoInkBox, perchPoints, readAlpha } from "../kit/logo-pixels";
import { heroLogoElement, isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, sizeCanvas } from "../kit/canvas";
import { createRng, randomSeed } from "../kit/rng";
import { smoothstep, type Point, type Rect } from "../kit/geometry";

import { anchorPoint, findGap, measureWebScene, planShot, type WebScene } from "./layout";
import type { WebParams } from "./params";
import {
  catchStrand,
  createStrand,
  crossedStrand,
  dropStrand,
  hangAtRest,
  kick,
  letGo,
  nearestOnStrand,
  quiet,
  releaseStrand,
  shiver,
  shootClick,
  shootIn,
  SLIP_STRETCH,
  stepStrand,
  type Strand,
} from "./strand";
import { drawStrand } from "./draw";

export interface WebParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  params: WebParams;
  reducedMotion: boolean;
  seed?: number;
}

const MAX_STRANDS = 7;
const MAX_GRABS = 2;
/** Scroll (px) where the strands let go, and where they come back. */
const LETGO_Y = 300;
const RETURN_Y = 90;

interface LogoPixels {
  ink: (box: Rect) => Rect;
  perch: Point[];
  gap: [Point, Point] | null;
  w: number;
  h: number;
}

/** Development counters and shoot hooks (`window.__web`). */
interface WebDebug {
  frames: number;
  workMs: number;
  shots: number;
  plucks: number;
  scene: () => WebScene | null;
  strands: () => { id: number; phase: string; stretch: number }[];
  /** Shoot scripts: click at layer (x, y); pluck strand i by (dx, dy) px at s = 0.5 and let go after `holdMs`. */
  shoot: (x: number, y: number) => boolean;
  pluck: (i: number, dx: number, dy: number, holdMs?: number) => void;
  shiver: (i: number) => void;
}

/** Reads the logo's letters from its pixels (async). Null when unreadable. */
async function readLogo(img: HTMLImageElement): Promise<LogoPixels | null> {
  const copy = await loadReadableCopy(img, "web");
  if (!copy) return null;
  const w = Math.min(600, copy.naturalWidth);
  const h = Math.max(1, Math.round((copy.naturalHeight * w) / copy.naturalWidth));
  const alpha = readAlpha(copy, w, h);
  if (!alpha) return null;
  const line = firstInkLine(alpha, w, h);
  if (!line) return null;
  const lineH = line.bottom - line.top;
  const tops = letterTops(alpha, w, h, { from: line.top, to: line.bottom, depth: Math.max(3, Math.round(lineH * 0.06)) });
  const perch = perchPoints(tops, { reach: Math.max(3, Math.round(w * 0.012)), apart: Math.max(12, Math.round(w * 0.045)), maxY: line.top + lineH * 0.3 });
  const g = findGap(tops, line.top, lineH);
  const gap: [Point, Point] | null = g ? [{ x: g[0], y: tops[g[0]] }, { x: g[1], y: tops[g[1]] }] : null;
  return { ink: (box) => logoInkBox(img, box), perch, gap, w, h };
}

export function runWeb(parts: WebParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  let scene: WebScene | null = null;
  let strands: Strand[] = [];
  let nextId = 1;
  let logo: LogoPixels | null = null;
  let logoTried = false;
  let built = false;
  let pageLeft = 0;
  let pageTop = 0;
  let scrollY = window.scrollY;
  let tension = 0;
  let pointer: PointerSample | null = null;
  let lastPoint: Point | null = null;
  let lastTouch = -1e9;
  let disposed = false;
  let ctx: CanvasRenderingContext2D | null = null;
  let ctxKey = "";
  let nextShiver = 0;
  const kicks: { at: number; id: number; size: number }[] = [];
  const away = new Set<number>();
  /** Strands held by the dev pluck hook (no pointer to go idle). */
  const held = new Set<number>();
  const t = () => performance.now() / 1000;
  const born = t();

  const debug: WebDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          shots: 0,
          plucks: 0,
          scene: () => scene,
          strands: () => strands.map((s) => ({ id: s.id, phase: s.phase, stretch: s.stretch })),
          shoot: (x, y) => shootAt({ x, y }),
          pluck: (i, dx, dy, holdMs = 450) => {
            const s = strands.filter((x) => x.phase === "hang")[i];
            if (!s || !scene) return;
            const A = anchorPoint(scene, s.a);
            const B = anchorPoint(scene, s.b);
            if (!A || !B) return;
            catchStrand(s, { x: (A.x + B.x) / 2 + dx, y: (A.y + B.y) / 2 + dy });
            held.add(s.id);
            loop.start();
            window.setTimeout(() => {
              held.delete(s.id);
              release(s);
            }, holdMs);
          },
          shiver: (i) => {
            const s = strands.filter((x) => x.phase === "hang")[i];
            if (s) shiver(s, rng);
            loop.start();
          },
        }
      : null;
  if (debug) (window as unknown as { __web?: WebDebug }).__web = debug;

  function ensureCanvas(): void {
    if (!scene) return;
    const c = scene.canvas;
    const dpr = propDpr(loop.level());
    const key = `${c.left},${c.top},${c.width}x${c.height}@${dpr}`;
    if (key === ctxKey && ctx) return;
    ctxKey = key;
    canvas.style.left = `${c.left}px`;
    canvas.style.top = `${c.top}px`;
    const sized = sizeCanvas(canvas, c.width, c.height, dpr, 1_600_000);
    ctx = sized?.ctx ?? null;
    if (ctx && sized) ctx.setTransform(sized.size.dpr, 0, 0, sized.size.dpr, -c.left * sized.size.dpr, -c.top * sized.size.dpr);
  }

  function build(now: number): void {
    if (!scene) return;
    strands = scene.plan.map((p) => createStrand(nextId++, p.a, p.b, p.sag, rng, scene?.lineWidth ?? 2));
    strands.forEach((s, i) => {
      if (reducedMotion) hangAtRest(s, now, scene as WebScene);
      else {
        shootIn(s, now + 0.35 + i * 0.16);
      }
    });
    nextShiver = now + params.shiverEvery * (0.8 + rng() * 0.6);
    built = true;
  }

  function measure(): void {
    if (disposed) return;
    const old = scene;
    scene = measureWebScene(layer, section, params, logo);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    ensureCanvas();
    if (built && old && old.phone !== scene.phone) built = false;
    // The mask is known once the picture has loaded (this runs again then); strung before that, a line could cross it.
    const blind = !scene.face && t() - born < 4 && !!section.querySelector("img[data-hero-backdrop]");
    if (!built && logoTried && !blind && scene.plan.length) build(t());
    draw(t(), 0);
    loop.start();
  }

  // ---- drawing --------------------------------------------------------------------------
  function draw(now: number, dt: number): boolean {
    if (!scene || !ctx) return false;
    const c = scene.canvas;
    ctx.clearRect(c.left, c.top, c.width, c.height);
    let moving = false;
    const air = { now, tension, breath: reducedMotion ? 0 : scene.phone ? 1.8 : 2.6 };
    for (const s of strands) {
      if (stepStrand(s, scene, air, dt)) moving = true;
      if (s.phase === "gone" || now < s.t0) continue;
      const alpha = (s.phase === "fall" ? 1 - Math.min(1, (now - s.t0) / 2.4) : 1) * (1 - 0.35 * tension);
      const ends = { a: s.phase !== "fall" && !(s.phase === "shoot" && s.shot), b: s.phase === "hang" };
      drawStrand(ctx, s, { width: scene.lineWidth * (1 - 0.45 * tension), alpha }, ends);
    }
    return moving;
  }

  // ---- the loop ----------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    minSleepMs: 36,
    ready: () => !!scene && !!ctx,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) {
        ensureCanvas();
        draw(t(), 0);
      }
    },
    frame: (nowMs, dt) => {
      const now = nowMs / 1000;
      if (!scene) return false;
      // Scroll: taut and thin as the hero moves away, then they let go; back up, they shoot in again.
      const target = smoothstep(30, 260, scrollY);
      tension += (target - tension) * Math.min(1, dt * 6);
      if (Math.abs(target - tension) < 0.002) tension = target;
      strands.forEach((s, i) => {
        if (scrollY > LETGO_Y + i * 30 && (s.phase === "hang" || s.phase === "shoot" || s.phase === "swing")) {
          letGo(s, now);
          away.add(s.id);
        } else if (scrollY < RETURN_Y && away.has(s.id) && s.phase === "gone") {
          away.delete(s.id);
          shootIn(s, now + i * 0.12);
        }
      });
      // Pointer holds: slip off past the stretch, or when it rests or leaves.
      const idle = !pointer || nowMs - pointer.movedAt > 1200;
      for (const s of strands) {
        if (!s.grab) continue;
        if (held.has(s.id)) continue;
        if (s.stretch > SLIP_STRETCH || idle || !inCanvas(s.grab, 30)) release(s);
      }
      for (let k = kicks.length - 1; k >= 0; k--) {
        if (kicks[k].at > now) continue;
        const s = strands.find((x) => x.id === kicks[k].id);
        if (s) kick(s, kicks[k].size);
        kicks.splice(k, 1);
      }
      if (now >= nextShiver) {
        const hanging = strands.filter((s) => s.phase === "hang" && !s.grab);
        if (hanging.length && tension < 0.1) shiver(hanging[Math.floor(rng() * hanging.length)], rng);
        nextShiver = now + params.shiverEvery * (0.6 + rng() * 0.8);
      }
      const moving = draw(now, dt);
      const busy = moving || kicks.length > 0 || Math.abs(target - tension) > 0 || strands.some((s) => !quiet(s));
      if (busy || (pointer && nowMs - pointer.movedAt < 300)) return true;
      // Calm: only the breath. A slow frame rate while the strands are on screen; nothing while they are away.
      if (strands.some((s) => s.phase === "hang")) loop.sleepFor(36);
      return false;
    },
  });

  // ---- input ---------------------------------------------------------------------------------
  function inCanvas(p: Point, margin: number): boolean {
    if (!scene) return false;
    const c = scene.canvas;
    return p.x > c.left - margin && p.y > c.top - margin && p.x < c.left + c.width + margin && p.y < c.top + c.height + margin;
  }

  function release(s: Strand): void {
    if (!scene || !s.grab) return;
    const size = releaseStrand(s, scene, tension);
    if (debug) debug.plucks++;
    const A = anchorPoint(scene, s.a);
    const B = anchorPoint(scene, s.b);
    if (!A || !B) return;
    const now = t();
    // It shakes the strands tied near it: a share of the swing, a beat later.
    for (const o of strands) {
      if (o === s || o.phase !== "hang") continue;
      const oA = anchorPoint(scene, o.a);
      const oB = anchorPoint(scene, o.b);
      if (!oA || !oB) continue;
      const near = Math.min(...[oA, oB].flatMap((p) => [A, B].map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
      if (near > 110) continue;
      kicks.push({ at: now + 0.06 + near / 2400, id: o.id, size: Math.min(9, size * 0.2) * (rng() < 0.5 ? -1 : 1) });
    }
    loop.start();
  }

  function track(clientX: number, clientY: number): void {
    const p = { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
    const nowMs = performance.now();
    pointer = trackPointer(pointer, p.x, p.y, nowMs);
    const prev = lastPoint;
    lastPoint = p;
    if (!scene || reducedMotion || !inCanvas(p, 60)) return;
    let grabbed = strands.filter((s) => s.grab).length;
    for (const s of strands) {
      if (s.grab) {
        s.grab = p;
        continue;
      }
      if (s.phase !== "hang" || grabbed >= MAX_GRABS || !prev) continue;
      if (crossedStrand(s, prev, p) || (nearestOnStrand(s, p).d < 3 && Math.hypot(pointer.vx, pointer.vy) > 60)) {
        catchStrand(s, p);
        grabbed++;
      }
    }
    if (!loop.queued()) loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const touch = e.touches[0];
    if (!touch) return;
    if (e.type === "touchstart") {
      lastTouch = performance.now();
      pointer = null;
      lastPoint = null;
    }
    track(touch.clientX, touch.clientY);
  }

  function onTouchEnd(): void {
    for (const s of strands) if (s.grab) release(s);
  }

  function shootAt(p: Point): boolean {
    if (!scene || reducedMotion || !loop.running()) return false;
    const plan = planShot(scene, p);
    if (!plan) return false;
    const now = t();
    const active = strands.filter((s) => s.phase !== "gone" && s.phase !== "fall");
    if (active.length >= MAX_STRANDS) {
      const oldest = active.reduce((a, b) => (a.id < b.id ? a : b));
      dropStrand(oldest, now);
      away.delete(oldest.id);
    }
    strands = strands.filter((s) => s.phase !== "gone" || away.has(s.id));
    const tail = { kind: "point" as const, u: plan.tail.x / scene.width, v: plan.tail.y / scene.height };
    const s = createStrand(nextId++, tail, { kind: "letter", i: plan.letter }, params.sag, rng, scene.lineWidth);
    shootClick(s, now, plan);
    strands.push(s);
    if (debug) debug.shots++;
    loop.start();
    return true;
  }

  function onClick(e: MouseEvent): void {
    // A click meant for a control stays the control's. (A tap is a click too; a scroll fires none.)
    if (isInteractiveTarget(e.target)) return;
    if (isTapClick(lastTouch, performance.now())) lastTouch = -1e9;
    shootAt({ x: e.clientX + window.scrollX - pageLeft, y: e.clientY + window.scrollY - pageTop });
  }

  function onScroll(): void {
    scrollY = window.scrollY;
    if (!loop.queued()) loop.start();
  }

  // ---- lifecycle ---------------------------------------------------------------------------
  function loadLogo(): void {
    const img = heroLogoElement(section);
    const done = () => {
      if (disposed || logoTried) return;
      logoTried = true;
      measure();
    };
    window.setTimeout(done, 2500);
    if (!(img instanceof HTMLImageElement)) {
      done();
      return;
    }
    const go = () => {
      readLogo(img)
        .then((px) => {
          logo = px;
        })
        .catch((error: unknown) => {
          void error;
        })
        .finally(done);
    };
    if (img.complete && img.naturalWidth > 0) go();
    else img.addEventListener("load", go, { once: true });
  }

  const unwatch = watchHeroLayout(section, measure);
  measure();
  loadLogo();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointermove: onPointerMove,
        click: onClick,
        touchstart: onTouch,
        touchmove: onTouch,
        touchend: onTouchEnd,
        touchcancel: onTouchEnd,
        scroll: onScroll,
      });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __web?: WebDebug }).__web;
  };
}
