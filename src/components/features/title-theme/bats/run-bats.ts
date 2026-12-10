/**
 * The bats under Batman Begins' logo: the loop, the input and the page's rules.
 *
 * Cost model: two canvases. `roost` is a strip under the logo holding the
 * hanging bats; it is recomposed (one sprite blit per bat; only a bat that is
 * stretching a wing is drawn as vectors) on frames where one rocks, stretches,
 * leaves or lands. `air` covers the hero and
 * holds the flying ones: each is one `drawImage` from a wingbeat atlas painted
 * once, and a frame clears only the boxes the bats were in. With every bat
 * asleep the loop sleeps; a timer wakes it for the next stir. Nothing in the
 * frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import type { Point } from "../kit/geometry";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { batFrame, createBat, launch, nearHanging, peekOf, stepBat, stepSway, type Bat } from "./colony";
import { CELL, drawEyes, drawHanging, HANG, paintFlight, paintHanging } from "./draw";
import { ceilingRoosts, fallbackRoosts, fitRoosts, letterBottoms, measureBatsScene, roostsFromBottoms, type BatsScene } from "./layout";
import type { BatsParams } from "./params";

export interface BatsParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  roost: HTMLCanvasElement;
  air: HTMLCanvasElement;
  params: BatsParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__bats`). */
interface BatsDebug {
  frames: number;
  workMs: number;
  hanging: number;
  flying: number;
  launches: number;
  scene: () => (Omit<BatsScene, "logoImg"> & { roosts: Point[]; where: string }) | null;
  /** Startle the bats near a layer point. */
  startle: (x: number, y: number) => void;
  /** Send the whole colony out. */
  scatter: () => void;
  /** Send them all out and freeze `ms` later (stills). */
  scatterAt: (ms: number) => void;
  /** One bat (i) stretches a wing, held at its widest. */
  peek: (i: number) => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function runBats(parts: BatsParts): () => void {
  const { layer, section, article, roost, air, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed);
  const setRoost = styleWriter(roost, "transform");

  let scene: BatsScene | null = null;
  let bats: Bat[] = [];
  let roostCtx: CanvasRenderingContext2D | null = null;
  let airCtx: CanvasRenderingContext2D | null = null;
  let atlas: HTMLCanvasElement | null = null;
  let hangSprite: HTMLCanvasElement | null = null;
  let roostBox: Box = { x: 0, y: 0, w: 1, h: 1 };
  let paintKey = "";
  let roostKey = "";
  let dprRoost = 1;
  let dprAir = 1;
  let dirty: Box[] = [];
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let ready = false;
  let readable: HTMLImageElement | null | undefined;
  let readableFor = "";
  let bottoms: Float32Array | null = null;
  let bottomsKey = "";
  let frozenAt: number | null = null;
  let heldPeek = -1;
  let awakeUntil = 0;
  let lastTouch = -1e9;
  let lastStartle = 0;
  let wantL = 40;
  let where: "letters" | "ceiling" = "letters";

  const debug: BatsDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          hanging: 0,
          flying: 0,
          launches: 0,
          scene: () => (scene ? { ...scene, logoImg: null, roosts: bats.map((b) => b.roost), where } : null),
          startle: (x, y) => startle({ x, y }, true),
          scatter: () => scatter(),
          scatterAt: (ms) => {
            frozenAt = null;
            const now = performance.now();
            scatter(now);
            for (const b of bats) stepBat(b, now + ms, scene?.L ?? 40, rng);
            frozenAt = now + ms;
            render(frozenAt);
          },
          peek: (i) => {
            heldPeek = i;
            render(performance.now());
          },
        }
      : null;
  if (debug) (window as unknown as { __bats?: BatsDebug }).__bats = debug;

  // ---- drawing -----------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const level = loop.level();
    const key = `${scene.L}@${propDpr(level)}|${scene.width}x${scene.height}`;
    if (key === paintKey) return;
    paintKey = key;
    const sized = sizeCanvas(air, Math.ceil(scene.width), Math.ceil(scene.height), propDpr(level), 2_000_000);
    airCtx = sized?.ctx ?? null;
    dprAir = sized?.size.dpr ?? 1;
    // The atlas is painted for the biggest a bat gets in the air.
    atlas = paintFlight(scene.L * 1.3 * dprAir);
    hangSprite = paintHanging(scene.L * 1.12 * propDpr(level));
    dirty = [];
    roostKey = "";
  }

  function sizeRoost(): void {
    if (!scene || !bats.length) return;
    const L = scene.L;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const b of bats) {
      x0 = Math.min(x0, b.roost.x);
      x1 = Math.max(x1, b.roost.x);
      y0 = Math.min(y0, b.roost.y);
      y1 = Math.max(y1, b.roost.y);
    }
    roostBox = { x: Math.floor(x0 - L * 1.1), y: Math.floor(y0 - L * 0.15), w: Math.ceil(x1 - x0 + L * 2.2), h: Math.ceil(y1 - y0 + L * 1.5) };
    const key = `${roostBox.w}x${roostBox.h}@${propDpr(loop.level())}`;
    if (key !== roostKey) {
      roostKey = key;
      const sized = sizeCanvas(roost, roostBox.w, roostBox.h, propDpr(loop.level()));
      roostCtx = sized?.ctx ?? null;
      dprRoost = sized?.size.dpr ?? 1;
    }
    setRoost(`translate3d(${roostBox.x}px, ${roostBox.y}px, 0)`);
  }

  function drawRoost(now: number): void {
    if (!scene || !roostCtx) return;
    const L = scene.L;
    roostCtx.setTransform(dprRoost, 0, 0, dprRoost, 0, 0);
    roostCtx.clearRect(0, 0, roostBox.w, roostBox.h);
    const awake = now < awakeUntil ? Math.min(1, (awakeUntil - now) / 600) : 0;
    bats.forEach((b, i) => {
      if (b.state !== "hang") return;
      const s = L * b.size;
      roostCtx?.setTransform(dprRoost, 0, 0, dprRoost, (b.roost.x - roostBox.x) * dprRoost, (b.roost.y - roostBox.y) * dprRoost);
      roostCtx?.rotate(b.sway + b.lean);
      roostCtx?.scale(s, s);
      if (!roostCtx) return;
      const peek = heldPeek === i ? 1 : peekOf(b, now);
      const eyes = Math.max(awake, Math.min(1, Math.abs(b.sway) * 6));
      if (peek > 0.01 || !hangSprite) drawHanging(roostCtx, peek, eyes);
      else {
        roostCtx.drawImage(hangSprite, HANG.x, HANG.y, HANG.w, HANG.h);
        drawEyes(roostCtx, eyes);
      }
    });
  }

  function drawAir(now: number): number {
    if (!scene || !airCtx || !atlas) return 0;
    const ctx = airCtx;
    ctx.setTransform(dprAir, 0, 0, dprAir, 0, 0);
    for (const d of dirty) ctx.clearRect(d.x, d.y, d.w, d.h);
    dirty = [];
    const cw = atlas.width / 8;
    let n = 0;
    for (const b of bats) {
      const f = batFrame(b, now);
      if (!f) continue;
      n++;
      const s = scene.L * f.scale;
      const w = CELL.w * s;
      const h = CELL.h * s;
      ctx.setTransform(dprAir, 0, 0, dprAir, f.x * dprAir, f.y * dprAir);
      ctx.rotate(f.bank);
      ctx.scale(f.unfurl, 1);
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(atlas, f.frame * cw, 0, cw, atlas.height, -CELL.ox * s, -CELL.oy * s, w, h);
      const r = Math.hypot(w, h) / 2 + 2;
      dirty.push({ x: Math.floor(f.x - r), y: Math.floor(f.y - r), w: Math.ceil(r * 2), h: Math.ceil(r * 2) });
    }
    ctx.globalAlpha = 1;
    return n;
  }

  /** Draws everything for `now` (no state stepping). */
  function render(now: number): number {
    drawRoost(now);
    const flying = drawAir(now);
    if (debug) {
      debug.flying = flying;
      debug.hanging = bats.filter((b) => b.state === "hang").length;
    }
    return flying;
  }

  // ---- behaviour ------------------------------------------------------------------------
  function startle(at: Point, force = false): void {
    if (!scene || !ready || !loop.running()) return;
    const now = performance.now();
    if (!force && now - lastStartle < 260) return;
    const near = nearHanging(bats, at, scene.L, scene.L * 1.7, now).slice(0, 2);
    if (!near.length) return;
    lastStartle = now;
    near.forEach((b, i) => {
      launch(b, now, scene?.L ?? 40, scene?.width ?? 1, scene?.height ?? 1, at, i * 110, rng);
      if (debug) debug.launches++;
    });
    // The ones beside them wake, and rock on their feet.
    for (const b of nearHanging(bats, at, scene.L, scene.L * 3.4, now)) b.swayV += (rng() - 0.5) * 1.6;
    awakeUntil = now + 2600;
    loop.start();
  }

  function scatter(at = performance.now()): void {
    if (!scene || !ready) return;
    const order = bats.filter((b) => b.state === "hang");
    order.forEach((b, i) => {
      launch(b, at, scene?.L ?? 40, scene?.width ?? 1, scene?.height ?? 1, null, i * 70 + rng() * 160, rng);
      if (debug) debug.launches++;
    });
    loop.start();
  }

  /** In its sleep: one of them stretches a wing, or shifts its grip. */
  function stir(): void {
    const now = performance.now();
    const asleep = bats.filter((b) => b.state === "hang");
    if (!asleep.length) return;
    const b = asleep[Math.min(asleep.length - 1, Math.floor(rng() * asleep.length))];
    if (rng() < 0.6) b.peekAt = now;
    else b.swayV += (rng() < 0.5 ? -1 : 1) * (0.9 + rng() * 0.6);
  }

  function scheduleStir(): void {
    if (params.restless <= 0) return;
    loop.sleepFor((3200 + rng() * 5200) / params.restless, () => {
      stir();
    });
  }

  // ---- layout --------------------------------------------------------------------------
  function findRoosts(): void {
    if (!scene) return;
    const ink = scene.ink;
    // The same seed every time, so a re-measure keeps every bat on its letter.
    const pick = createRng(seed ^ 0x9e3779b9);
    const want = wantL;
    let next: Point[] = [];
    if (ink && readable) {
      const w = Math.max(8, Math.round(ink.width));
      const h = Math.max(8, Math.round(ink.height));
      const key = `${w}x${h}`;
      if (key !== bottomsKey) {
        bottomsKey = key;
        const alpha = readAlpha(readable, w, h);
        bottoms = alpha ? letterBottoms(alpha, w, h, Math.max(2, Math.round(h * 0.08))) : null;
      }
      if (bottoms) next = roostsFromBottoms(bottoms, ink, want);
    }
    if (next.length < 3 && ink) next = fallbackRoosts(ink, scene.count + 3);
    if (next.length < 3) next = fallbackRoosts({ left: scene.width * 0.08, top: scene.height * 0.4, width: scene.width * 0.3, height: 10 }, scene.count);
    // Only where a bat has room to hang clear of what is under the logo (the tagline, badges, ratings).
    // They may be a little shorter to fit, never tiny.
    let fit = fitRoosts(next, want, scene.count, scene.under, pick, Math.round(want * 0.7));
    where = "letters";
    if (fit.roosts.length < 3 && params.ceiling >= 1) {
      // No room under the letters: the colony hangs from the top edge of the hero, clear of the navbar's links.
      const up = fitRoosts(ceilingRoosts(scene.width, want, scene.phone), want, scene.count, scene.top, pick, want);
      if (up.roosts.length >= 3) {
        fit = up;
        where = "ceiling";
      }
    }
    next = fit.roosts;
    scene.L = fit.L;
    paint();
    if (bats.length === next.length) bats.forEach((b, i) => (b.roost = next[i]));
    else {
      const make = createRng(seed ^ 0x51ed270b);
      bats = next.map((p) => createBat(p, make));
    }
    sizeRoost();
  }

  function measure(): void {
    if (disposed) return;
    scene = measureBatsScene(layer, section, params);
    wantL = scene.L;
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    const img = scene.logoImg;
    const src = img ? img.currentSrc || img.src : "";
    if (img && src && src !== readableFor) {
      readableFor = src;
      readable = undefined;
      bottomsKey = "";
      void loadReadableCopy(img, "bats").then((copy) => {
        if (disposed || readableFor !== src) return;
        readable = copy;
        show();
      });
    } else if (!img && scene.ink) readable = null;
    if (readable !== undefined || !img) show();
  }

  function show(): void {
    if (!scene) return;
    findRoosts();
    if (!ready) {
      ready = true;
      layer.dataset.on = "1";
    }
    render(frozenAt ?? performance.now());
    if (!reducedMotion && !loop.queued() && !loop.sleeping()) scheduleStir();
  }

  // ---- the loop ------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => ready && !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) {
        paint();
        sizeRoost();
        render(performance.now());
      }
    },
    frame: (now, dt) => {
      if (frozenAt !== null || !scene) return false;
      let busy = false;
      let roostMoved = false;
      for (const b of bats) {
        const was = b.state;
        if (stepBat(b, now, scene.L, rng)) busy = true;
        if (b.state !== was && (b.state === "hang" || was === "hang")) roostMoved = true;
        if (stepSway(b, dt)) roostMoved = busy = true;
        if (peekOf(b, now) > 0) roostMoved = busy = true;
        // A bat due to leave still hangs until its turn.
        if (b.state === "out" && now < b.t0) roostMoved = true;
      }
      if (now < awakeUntil) roostMoved = busy = true;
      if (roostMoved || heldPeek >= 0) drawRoost(now);
      const flying = drawAir(now);
      if (debug) {
        debug.flying = flying;
        debug.hanging = bats.filter((b) => b.state === "hang").length;
      }
      if (!busy) scheduleStir();
      return busy;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): Point {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    startle(toLayer(e.clientX, e.clientY));
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    startle(toLayer(t.clientX, t.clientY));
  }

  function press(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !ready || !loop.running() || isInteractiveTarget(to)) return;
    const p = toLayer(clientX, clientY);
    if (p.y < 0 || p.y > scene.height || p.x < 0 || p.x > scene.width) return;
    scatter();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    press(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    press(e.clientX, e.clientY, e.target);
  }

  let lastScrollY = window.scrollY;
  let lastRock = 0;
  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    const now = performance.now();
    if (!ready || Math.abs(d) < 4 || now - lastRock < 500) return;
    lastRock = now;
    // The page moving under them: every one rocks on its feet.
    for (const b of bats) if (b.state === "hang") b.swayV += (d > 0 ? 1 : -1) * (0.5 + rng() * 0.7);
    if (!loop.queued()) loop.start();
  }

  // ---- lifecycle -----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointermove: onPointerMove,
        pointerdown: onPointerDown,
        click: onClick,
        touchstart: onTouch,
        touchmove: onTouch,
        scroll: onScroll,
      });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __bats?: BatsDebug }).__bats;
  };
}
