/**
 * The sling-ring over Doctor Strange's hero: the portals' choreography, the
 * loop, the input and the page's rules (pause off screen and in hidden tabs,
 * the frame-time governor, reduced motion).
 *
 * Cost model: one canvas over the hero's left part, cleared and redrawn only
 * in the box that changed last frame, and only while something burns: while a
 * portal is open (12 to 18 s) it runs at frame rate; closed and with no sparks
 * left, the loop sleeps until the next opening (6 to 10 s) or the visitor's
 * input. The inside is painted once into two small textures. The warm light on
 * the letters is a gradient moved by transform and opacity. Nothing in the
 * frame loop or the input handlers reads layout: the hero is measured on
 * resize and while its content streams in, scrollY is cached by the listener.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's. On touch only a tap opens or closes (a
 * circling finger would be a scroll).
 */

import { firstInkLine, letterTops, loadReadableCopy, logoInkBox, readAlpha } from "../kit/logo-pixels";
import { heroLogoElement, isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { between, createRng, randomSeed } from "../kit/rng";
import { clamp, smoothstep, type Point, type Rect } from "../kit/geometry";

import { drawnRadius, inZone, measureSlingScene, placePortal, type SlingScene } from "./layout";
import type { SlingRingParams } from "./params";
import { closePortal, createPortal, ENV_COUNT, isLive, lookOf, openNow, stepPortal, type Portal, type PortalLook } from "./portal";
import { burst, createPool, emit, poolBounds, shedRing, stepPool, type Air } from "./sparks";
import { curl, detectCircling, prunePath, type PathSample } from "./gesture";
import { dot, drawEmbers, drawInside, drawRing, drawSparks, paintInterior, STREAK_S, type Interior } from "./draw";

export interface SlingRingParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  glow: HTMLElement;
  params: SlingRingParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Sparks per second shed by a full-size open ring (desktop, sparks = 1). */
const SHED_RATE = 240;
/** The first opening, s after mount. */
const FIRST_OPEN_S = 2;
/** Scroll (px) where the ring has shut, and where it may open again. */
const SHUT_Y = 300;
const RETURN_Y = 60;
const GLOW_HALF = 200;

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Development counters and shoot hooks (`window.__sling`). */
interface SlingDebug {
  frames: number;
  workMs: number;
  opens: number;
  bursts: number;
  sparks: () => number;
  scene: () => SlingScene | null;
  portals: () => { id: number; phase: string; x: number; y: number; r: number; spin: number; byVisitor: boolean }[];
  /** Shoot scripts: open one at (x, y) in layer space (home when omitted), already open when `ready`, showing place `env`; close all. */
  open: (x?: number, y?: number, ready?: boolean, env?: number) => boolean;
  close: () => void;
  /** Recompose the reduced-motion still. */
  still: () => void;
}

interface LogoTops {
  tops: Float32Array;
  w: number;
  h: number;
  ink: (box: Rect) => Rect;
}

/** Reads the letters' top edge from the logo's pixels (async). Null when unreadable. */
async function readLogo(img: HTMLImageElement): Promise<LogoTops | null> {
  const copy = await loadReadableCopy(img, "sling");
  if (!copy) return null;
  const w = Math.min(600, copy.naturalWidth);
  const h = Math.max(1, Math.round((copy.naturalHeight * w) / copy.naturalWidth));
  const alpha = readAlpha(copy, w, h);
  if (!alpha || !firstInkLine(alpha, w, h)) return null;
  const tops = letterTops(alpha, w, h, { depth: 3 });
  return { tops, w, h, ink: (box) => logoInkBox(img, box) };
}

export function runSlingRing(parts: SlingRingParts): () => void {
  const { layer, section, article, canvas, glow, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed);
  const pool = createPool(600);
  // The places seen through the ring, painted on first use (one per opening, in turn).
  const interiors: (Interior | null | undefined)[] = [];
  const interiorOf = (env: number): Interior | null => {
    if (interiors[env] === undefined) interiors[env] = paintInterior(env, createRng((seed ^ 0x5f3759df) + env * 7919));
    return interiors[env] ?? null;
  };
  let envNext = 0;
  const writeGlowT = styleWriter(glow, "transform");
  const writeGlowO = styleWriter(glow, "opacity");
  const t = () => performance.now() / 1000;
  const mountedAt = t();

  let scene: SlingScene | null = null;
  let portals: Portal[] = [];
  const radiusNow = new Map<number, number>();
  let nextId = 1;
  let logo: LogoTops | null = null;
  let disposed = false;
  let ctx: CanvasRenderingContext2D | null = null;
  let ctxKey = "";
  let dirty: Box | null = null;
  let pageLeft = 0;
  let pageTop = 0;
  let scrollY = window.scrollY;
  let shrink = 1;
  let autoAt = mountedAt + FIRST_OPEN_S;
  let shut = false;
  let pointer: PointerSample | null = null;
  let lastPoint: Point | null = null;
  const path: PathSample[] = [];
  let lastTouch = -1e9;
  let lastClick = -1e9;
  let lastBurst = -1e9;
  let trailDebt = 0;

  const debug: SlingDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          opens: 0,
          bursts: 0,
          sparks: () => pool.n,
          scene: () => scene,
          portals: () => portals.map((p) => ({ id: p.id, phase: p.phase, x: p.x, y: p.y, r: p.r, spin: p.spin, byVisitor: p.byVisitor })),
          open: (x, y, ready, env) => {
            if (!scene) return false;
            const c = x === undefined || y === undefined ? scene.home : placePortal(scene, { x, y }, scene.r);
            if (!c) return false;
            if (env !== undefined) envNext = env;
            const p = openPortal(c.x, c.y, c.r, rng() < 0.5 ? 1 : -1, true, false);
            if (ready) openNow(p, t());
            return true;
          },
          close: () => closeAll(t()),
          still: () => composeStill(),
        }
      : null;
  if (debug) (window as unknown as { __sling?: SlingDebug }).__sling = debug;

  // ---- canvas ----------------------------------------------------------------------------------
  function ensureCanvas(): void {
    if (!scene) return;
    const c = scene.canvas;
    const dpr = propDpr(loop.level());
    const key = `${c.left},${c.top},${c.width}x${c.height}@${dpr}`;
    if (key === ctxKey && ctx) return;
    ctxKey = key;
    canvas.style.left = `${c.left}px`;
    canvas.style.top = `${c.top}px`;
    const sized = sizeCanvas(canvas, c.width, c.height, dpr, 1_300_000);
    ctx = sized?.ctx ?? null;
    if (ctx && sized) ctx.setTransform(sized.size.dpr, 0, 0, sized.size.dpr, -c.left * sized.size.dpr, -c.top * sized.size.dpr);
    dirty = null;
  }

  function sizeScale(r: number): number {
    return clamp(r / 70, 0.7, 1.15);
  }

  function air(): Air {
    return { drag: 2.3, gravity: 210, ceiling: scene ? scene.ceiling : 0 };
  }

  function shedRate(p: Portal): number {
    const cheap = loop.level() >= 2 ? 0.5 : 1;
    return SHED_RATE * params.sparks * cheap * clamp(p.r / 70, 0.5, 1.3);
  }

  // ---- portals ----------------------------------------------------------------------------------
  function openPortal(x: number, y: number, r: number, spin: 1 | -1, byVisitor: boolean, drawn: boolean): Portal {
    const now = t();
    closeAll(now);
    const p = createPortal(
      { id: nextId++, x, y, r, spin, now, openFor: between(rng, params.openMin, params.openMax), byVisitor, drawn, env: envNext++ % ENV_COUNT },
      rng
    );
    portals.push(p);
    if (debug) debug.opens++;
    autoAt = Infinity;
    loop.start();
    return p;
  }

  function closeAll(now: number): void {
    for (const p of portals) closePortal(p, now);
  }

  function anyLive(): boolean {
    return portals.some(isLive);
  }

  function scheduleRest(now: number): void {
    autoAt = now + between(rng, params.restMin, params.restMax);
  }

  // ---- drawing ------------------------------------------------------------------------------------
  function grow(box: Box | null, l: number, tp: number, r: number, b: number): Box {
    return box ? { l: Math.min(box.l, l), t: Math.min(box.t, tp), r: Math.max(box.r, r), b: Math.max(box.b, b) } : { l, t: tp, r, b };
  }

  function draw(now: number, looks: ReadonlyMap<number, PortalLook>): void {
    if (!ctx || !scene) return;
    if (dirty) ctx.clearRect(dirty.l, dirty.t, dirty.r - dirty.l, dirty.b - dirty.t);
    let box: Box | null = null;
    let best: { p: Portal; look: PortalLook } | null = null;
    for (const p of portals) {
      const look = looks.get(p.id);
      if (!look) continue;
      const s = sizeScale(p.r);
      const inside = look.aperture > 0 ? interiorOf(p.env) : null;
      if (inside) drawInside(ctx, inside, p, look, now);
      ctx.globalCompositeOperation = "lighter";
      drawRing(ctx, p, look, now, s);
      drawEmbers(ctx, p, look, now, s);
      if (look.point > 0) dot(ctx, p.x, p.y, 16 * s + look.radius * 0.4, look.point);
      ctx.globalCompositeOperation = "source-over";
      const ext = Math.max(look.radius * 1.12 + 10 * s, 18 * s + look.radius * 0.4) + 4;
      if (look.radius > 0 || look.point > 0) box = grow(box, p.x - ext, p.y - ext, p.x + ext, p.y + ext);
      if (!best || look.open > best.look.open) best = { p, look };
    }
    ctx.globalCompositeOperation = "lighter";
    drawSparks(ctx, pool, 1);
    ctx.globalCompositeOperation = "source-over";
    const sb = poolBounds(pool, STREAK_S);
    if (sb) box = grow(box, sb.left - 4, sb.top - 4, sb.right + 4, sb.bottom + 4);
    dirty = box;
    // The warm light it throws on the letters.
    if (best && best.look.open > 0.01) {
      const k = (Math.max(best.look.radius, best.p.r * 0.35) * 2.7) / GLOW_HALF;
      writeGlowT(`translate(${(best.p.x - GLOW_HALF).toFixed(1)}px, ${(best.p.y - GLOW_HALF).toFixed(1)}px) scale(${k.toFixed(3)})`);
      writeGlowO((clamp(best.look.open, 0, 1) * 0.95).toFixed(3));
    } else {
      writeGlowO("0");
    }
  }

  // ---- the loop ------------------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene && !!ctx,
    stats: debug,
    onLevel: (next, previous) => {
      if (next >= 3) {
        composeStill();
        return;
      }
      if ((next >= 2) !== (previous >= 2)) ensureCanvas();
    },
    frame: (nowMs, dt) => {
      const now = nowMs / 1000;
      if (!scene) return false;
      // Scroll: the ring narrows with the page and shuts; back at the top it may open again.
      const target = 1 - smoothstep(20, 280, scrollY);
      shrink += (target - shrink) * Math.min(1, dt * 8);
      if (Math.abs(target - shrink) < 0.002) shrink = target;
      if (scrollY > SHUT_Y && !shut) {
        shut = true;
        closeAll(now);
        autoAt = Infinity;
      } else if (shut && scrollY < RETURN_Y) {
        shut = false;
        autoAt = now + 1.2;
      }
      if (!anyLive() && !shut && now >= autoAt && scene.home) {
        const h = scene.home;
        openPortal(h.x, h.y, h.r, rng() < 0.5 ? 1 : -1, false, false);
      }
      const looks = new Map<number, PortalLook>();
      for (const p of portals) {
        const look = stepPortal(p, now, dt);
        look.radius *= shrink;
        if (shrink < 0.08 && isLive(p)) closePortal(p, now);
        radiusNow.set(p.id, look.radius);
        looks.set(p.id, look);
        shedRing(pool, p, look, now, dt, shedRate(p) * (0.3 + 0.7 * shrink), rng);
      }
      const before = portals.length;
      portals = portals.filter((p) => p.phase !== "gone");
      if (portals.length < before) {
        for (const id of [...radiusNow.keys()]) if (!portals.some((p) => p.id === id)) radiusNow.delete(id);
        if (!anyLive() && autoAt === Infinity && !shut) scheduleRest(now);
      }
      stepPool(pool, dt, air());
      draw(now, looks);
      if (portals.length > 0 || pool.n > 0) return true;
      // Closed and burnt out: sleep until the next opening (input wakes it sooner).
      if (Number.isFinite(autoAt)) loop.sleepFor(Math.max(50, (autoAt - now) * 1000));
      return false;
    },
  });

  // ---- the composed still (reduced motion, governor level 3) --------------------------------------
  function composeStill(): void {
    if (!scene || !scene.home) return;
    ensureCanvas();
    if (!ctx) return;
    const still = createRng(seed ^ 0x2545f491);
    const h = scene.home;
    const p = createPortal({ id: 0, x: h.x, y: h.y, r: h.r, spin: 1, now: 0, openFor: 99, byVisitor: false }, still);
    openNow(p, 0);
    pool.n = 0;
    const dt = 1 / 60;
    let look = lookOf(p, 0);
    for (let k = 0; k < 60; k++) {
      look = stepPortal(p, k * dt, dt);
      shedRing(pool, p, look, k * dt, dt, SHED_RATE * params.sparks, still);
      stepPool(pool, dt, air());
    }
    portals = [];
    ctx.clearRect(scene.canvas.left, scene.canvas.top, scene.canvas.width, scene.canvas.height);
    dirty = null;
    portals = [p];
    draw(1, new Map([[p.id, look]]));
    portals = [];
    pool.n = 0;
  }

  // ---- input ------------------------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): Point {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !scene || scene.phone) return;
    const p = toLayer(e.clientX, e.clientY);
    const nowMs = performance.now();
    const now = nowMs / 1000;
    const prevMovedAt = pointer?.movedAt ?? nowMs;
    pointer = trackPointer(pointer, p.x, p.y, nowMs);
    const prev = lastPoint;
    lastPoint = p;
    if (p.y > scene.height + 40 || p.y < -40) {
      path.length = 0;
      return;
    }
    // Striking a live ring's edge throws a burst along its turn.
    if (prev && now - lastBurst > 0.12) {
      for (const portal of portals) {
        const R = radiusNow.get(portal.id) ?? 0;
        if (!isLive(portal) || R < 12) continue;
        const d0 = Math.hypot(prev.x - portal.x, prev.y - portal.y) - R;
        const d1 = Math.hypot(p.x - portal.x, p.y - portal.y) - R;
        if (d0 * d1 > 0) continue;
        const a = Math.atan2(p.y - portal.y, p.x - portal.x);
        burst(pool, portal.x + Math.cos(a) * R, portal.y + Math.sin(a) * R, -Math.sin(a) * portal.spin, Math.cos(a) * portal.spin, pointer.vx, pointer.vy, Math.round(26 * params.sparks), rng);
        lastBurst = now;
        if (debug) debug.bursts++;
        break;
      }
    }
    // The circling gesture over the empty left of the hero.
    if (inZone(scene, p, 20)) {
      path.push({ x: p.x, y: p.y, t: now });
      prunePath(path, now);
      const c = detectCircling(path, { minR: scene.rMin * 0.6, maxR: scene.rMax * 1.6 });
      if (c) {
        path.length = 0;
        const r = drawnRadius(scene, c.r);
        const at = placePortal(scene, { x: c.x, y: c.y }, r);
        if (at) openPortal(at.x, at.y, at.r, c.spin, true, true);
      } else {
        // A faint spark trail follows the pointer and grows as the two circles build
        // up (sparser and shorter-lived at first, dense and lingering near the end).
        const speed = Math.hypot(pointer.vx, pointer.vy);
        if (speed > 140) {
          const built = curl(path);
          const moveDt = Math.min(0.05, (nowMs - prevMovedAt) / 1000);
          trailDebt += (0.08 + 0.92 * built * built) * 150 * params.sparks * moveDt;
          while (trailDebt >= 1) {
            trailDebt -= 1;
            const k = rng();
            const ox = prev ? (prev.x - p.x) * k : 0;
            const oy = prev ? (prev.y - p.y) * k : 0;
            const life = 0.22 + built * 0.5 + rng() * 0.3;
            emit(pool, p.x + ox, p.y + oy, pointer.vx * 0.12 + (rng() - 0.5) * 70, pointer.vy * 0.12 + (rng() - 0.5) * 70 - 20, life, 0.8);
          }
        }
      }
    } else {
      path.length = 0;
    }
    if (!loop.queued()) loop.start();
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    // A click meant for a control stays the control's. (A tap is a click too; a scroll fires none.)
    if (isInteractiveTarget(e.target) || !scene) return;
    const nowMs = performance.now();
    if (nowMs - lastClick < 400) return;
    const tap = isTapClick(lastTouch, nowMs);
    if (tap) lastTouch = -1e9;
    const p = toLayer(e.clientX, e.clientY);
    if (p.x < 0 || p.y < 0 || p.x > scene.width || p.y > scene.height) return;
    lastClick = nowMs;
    const now = nowMs / 1000;
    if (anyLive()) {
      closeAll(now);
      scheduleRest(now + 1);
      loop.start();
      return;
    }
    const r = tap || scene.phone ? scene.tapR : scene.r;
    const at = placePortal(scene, p, r, 0.5);
    if (at) openPortal(at.x, at.y, at.r, p.x < at.x ? -1 : 1, true, false);
  }

  function onScroll(): void {
    scrollY = window.scrollY;
    if (!loop.queued()) loop.start();
  }

  // ---- lifecycle ------------------------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    const old = scene;
    scene = measureSlingScene(layer, section, params, logo);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    ensureCanvas();
    // A layout change moves the home spot: a portal open there by itself follows it.
    if (old && scene.home) {
      for (const p of portals) {
        if (p.byVisitor || !old.home) continue;
        p.x = scene.home.x;
        p.y = scene.home.y;
        p.r = scene.home.r;
      }
    }
    if (reducedMotion || loop.level() >= 3) composeStill();
    else loop.start();
  }

  function loadLogo(): void {
    const img = heroLogoElement(section);
    if (!(img instanceof HTMLImageElement)) return;
    const go = () => {
      readLogo(img)
        .then((px) => {
          logo = px;
          measure();
        })
        .catch((error: unknown) => {
          void error;
        });
    };
    if (img.complete && img.naturalWidth > 0) go();
    else img.addEventListener("load", go, { once: true });
  }

  const unwatch = watchHeroLayout(section, measure);
  measure();
  loadLogo();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({ pointermove: onPointerMove, click: onClick, touchstart: onTouchStart, scroll: onScroll });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __sling?: SlingDebug }).__sling;
  };
}
