/**
 * The hawkmoth on The Silence of the Lambs' logo: the loop, the input and the
 * page's rules.
 *
 * Cost model: wings and body are painted once into sprites. The moth is one
 * small canvas (3.4 x 3 body lengths) moved with a CSS transform and
 * recomposed from the sprites only on frames where something moves: its wings
 * opening or folding, a shiver, a flight (about 2.5 s). Between those it
 * sleeps: no rAF, a timer wakes it to open its wings again. Nothing in the
 * frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { clamp, type Point } from "../kit/geometry";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { letterTops, loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { drawMoth, MOTH_BOX, paintMoth, STAND, type MothPose, type MothSprites } from "./draw";
import { flightAt, planFlight, type FlightPlan } from "./flight";
import { fallbackPerches, fleePerch, measureMothScene, nearestPerch, perchesFromTops, type MothScene } from "./layout";
import type { HawkmothParams } from "./params";

export interface HawkmothParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  moth: HTMLCanvasElement;
  params: HawkmothParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__hawkmoth`). */
interface MothDebug {
  frames: number;
  workMs: number;
  mode: string;
  flights: number;
  open: number;
  x: number;
  y: number;
  scene: () => (Omit<MothScene, "logoImg"> & { perches: Point[]; perch: number }) | null;
  /** Hold the wings at `v` (stills); negative lets go. */
  openTo: (v: number) => void;
  /** Fly to perch i (or the next one). */
  fly: (i?: number) => void;
  /** Freeze a flight to perch i at a share of its length. */
  flyAt: (share: number, i?: number) => void;
}

/** Pure: one step of the wings toward `target`: slow both ways, quicker when told to shut. */
export function stepWings(open: number, target: number, dt: number, shut = false): number {
  const d = target - open;
  const rate = d > 0 ? clamp(d * 1.7, 0.04, 0.34) : shut ? -1.5 : clamp(d * 1.2, -0.26, -0.035);
  const next = open + rate * dt;
  return d > 0 ? Math.min(target, next) : Math.max(target, next);
}

const STILL_OPEN = 0.5;

export function runHawkmoth(parts: HawkmothParts): () => void {
  const { layer, section, article, moth, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  const setTransform = styleWriter(moth, "transform");

  let scene: MothScene | null = null;
  let perches: Point[] = [];
  let perch = -1;
  let mode: "rest" | "fly" = "rest";
  let plan: FlightPlan | null = null;
  let target = -1;
  let frozen: number | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let sprites: MothSprites | null = null;
  let paintKey = "";
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let ready = false;
  let readable: HTMLImageElement | null | undefined;
  let readableFor = "";
  let alphaKey = "";
  let tops: Float32Array | null = null;

  let open = reducedMotion ? STILL_OPEN : 0;
  let openTo = 0;
  let holdUntil = 0;
  let shutUntil = 0;
  let landedAt = -1e9;
  let held: number | null = null;
  let lastTouch = -1e9;
  let drawn = "";

  const debug: MothDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "rest",
          flights: 0,
          open: 0,
          x: 0,
          y: 0,
          scene: () => (scene ? { ...scene, logoImg: null, perches, perch } : null),
          openTo: (v) => {
            held = v < 0 ? null : v;
            if (held !== null) open = held;
            render(performance.now());
          },
          fly: (i) => flyTo(i ?? (perch + 1) % Math.max(1, perches.length)),
          flyAt: (share, i) => {
            frozen = null;
            mode = "rest";
            flyTo(i ?? (perch + 1) % Math.max(1, perches.length));
            frozen = share;
            render(performance.now());
          },
        }
      : null;
  if (debug) (window as unknown as { __hawkmoth?: MothDebug }).__hawkmoth = debug;

  // ---- drawing -----------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    dpr = propDpr(loop.level());
    const key = `${scene.U}@${dpr}`;
    if (key === paintKey) return;
    paintKey = key;
    const U = scene.U;
    const sized = sizeCanvas(moth, Math.ceil(MOTH_BOX.w * U), Math.ceil(MOTH_BOX.h * U), dpr);
    ctx = sized?.ctx ?? null;
    dpr = sized?.size.dpr ?? dpr;
    sprites = paintMoth(U * dpr);
    drawn = "";
  }

  function draw(pose: MothPose, x: number, y: number): void {
    if (!scene || !ctx || !sprites) return;
    const U = scene.U;
    const key = `${pose.open.toFixed(4)}|${pose.beat.toFixed(3)}|${pose.blur.toFixed(2)}|${pose.lift.toFixed(3)}|${pose.heading.toFixed(3)}`;
    if (key !== drawn) {
      drawn = key;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, MOTH_BOX.w * U + 1, MOTH_BOX.h * U + 1);
      ctx.translate(MOTH_BOX.ox * U, MOTH_BOX.oy * U);
      ctx.scale(U, U);
      drawMoth(ctx, sprites, pose);
    }
    setTransform(`translate3d(${(x - MOTH_BOX.ox * U).toFixed(1)}px, ${(y - STAND * U - MOTH_BOX.oy * U).toFixed(1)}px, 0)`);
    if (debug) {
      debug.mode = mode;
      debug.open = pose.open;
      debug.x = x;
      debug.y = y - STAND * U;
    }
  }

  /** Composes and draws the frame for `now` (no state stepping). */
  function render(now: number): boolean {
    if (!scene || perch < 0) return false;
    if (mode === "fly" && plan) {
      const at = frozen === null ? now : plan.t0 + frozen * (plan.shiverMs + plan.airMs);
      const f = flightAt(plan, at);
      draw(f, f.x, f.y);
      if (f.phase === "done" && frozen === null) {
        mode = "rest";
        perch = target;
        plan = null;
        // It lands with its wings wide, and only then lets them fold.
        open = f.open;
        openTo = 0;
        holdUntil = now + 900 + rng() * 900;
        landedAt = now;
        return true;
      }
      return frozen === null;
    }
    const p = perches[perch];
    draw({ open, beat: 0, blur: 0, lift: 0, heading: 0 }, p.x, p.y);
    return false;
  }

  // ---- behaviour ------------------------------------------------------------------------
  /** On its own: the wings open part of the way, stay, and fold. */
  function breathe(): void {
    const now = performance.now();
    if (mode !== "rest" || held !== null) return;
    openTo = 0.32 + rng() * 0.36;
    holdUntil = now + 2600 + rng() * 2400;
  }

  function scheduleBreath(): void {
    if (params.restless <= 0) return;
    loop.sleepFor((3600 + rng() * 4800) / params.restless, () => {
      breathe();
    });
  }

  function flyTo(i: number): void {
    if (!scene || mode === "fly" || perch < 0 || i < 0 || i >= perches.length || i === perch) return;
    const now = performance.now();
    target = i;
    plan = planFlight(perches[perch], perches[i], scene.U, scene.top + STAND * scene.U, now, rng(), rng());
    mode = "fly";
    frozen = null;
    if (debug) debug.flights++;
    loop.start();
  }

  // ---- layout --------------------------------------------------------------------------
  function findPerches(): void {
    if (!scene) return;
    const ink = scene.ink;
    let next: Point[] = [];
    if (ink && readable) {
      const w = Math.max(8, Math.round(ink.width));
      const h = Math.max(8, Math.round(ink.height));
      const key = `${w}x${h}`;
      if (key !== alphaKey) {
        alphaKey = key;
        const alpha = readAlpha(readable, w, h);
        tops = alpha ? letterTops(alpha, w, h, { depth: Math.max(3, Math.round(h * 0.08)) }) : null;
      }
      if (tops) next = perchesFromTops(tops, ink, scene.U);
    }
    if (next.length < 2 && ink) next = fallbackPerches(ink, scene.U);
    if (next.length < 2) next = [
      { x: scene.width * 0.2, y: scene.height * 0.5 },
      { x: scene.width * 0.4, y: scene.height * 0.5 },
    ];
    // Never so high that its wings leave the hero.
    next = next.map((p) => ({ x: clamp(p.x, scene ? scene.U * 1.3 : 0, scene ? scene.width - scene.U * 1.3 : p.x), y: p.y }));
    const keepX = perch >= 0 && perches[perch] ? perches[perch].x : ink ? ink.left + ink.width * params.perch : next[0].x;
    const keepY = perch >= 0 && perches[perch] ? perches[perch].y : next[0].y;
    perches = next;
    if (mode === "rest") perch = Math.max(0, nearestPerch(perches, keepX, perch >= 0 ? keepY : perches.reduce((m, p) => Math.min(m, p.y), Infinity)));
    else target = Math.min(target, perches.length - 1);
  }

  function measure(): void {
    if (disposed) return;
    scene = measureMothScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    const img = scene.logoImg;
    const src = img ? img.currentSrc || img.src : "";
    if (img && src && src !== readableFor) {
      readableFor = src;
      readable = undefined;
      alphaKey = "";
      void loadReadableCopy(img, "hawkmoth").then((copy) => {
        if (disposed || readableFor !== src) return;
        readable = copy;
        show();
      });
    } else if (!img && scene.ink) readable = null;
    if (readable !== undefined || !img) show();
  }

  function show(): void {
    if (!scene) return;
    findPerches();
    if (!ready) {
      ready = true;
      moth.dataset.on = "1";
    }
    drawn = "";
    render(performance.now());
    if (!reducedMotion && !loop.queued() && !loop.sleeping()) scheduleBreath();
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
        render(performance.now());
      }
    },
    frame: (now, dt) => {
      if (frozen !== null) return false;
      if (mode === "fly") return render(now) || true;
      if (held === null) {
        const shut = now < shutUntil;
        const want = shut ? 0 : now < holdUntil ? openTo : 0;
        open = stepWings(open, want, dt, shut);
        render(now);
        const moving = Math.abs(open - want) > 0.0005 || now < holdUntil || shut;
        if (!moving) scheduleBreath();
        return moving;
      }
      render(now);
      return false;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): Point {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  /** Something came close: it shivers, lifts and goes to a letter away from it. */
  function startle(p: Point): void {
    if (!scene || !ready || mode !== "rest" || perch < 0 || !loop.running()) return;
    const now = performance.now();
    if (now - landedAt < 1400) return;
    const here = perches[perch];
    if (Math.hypot(p.x - here.x, p.y - (here.y - STAND * scene.U)) > scene.U * 1.45) return;
    flyTo(fleePerch(perches, perch, p, rng()));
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

  /** A click on the hero calls it over: to the letter nearest the click. */
  function call(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !ready || mode !== "rest" || !loop.running() || isInteractiveTarget(to)) return;
    const p = toLayer(clientX, clientY);
    if (p.y < 0 || p.y > scene.height || p.x < 0 || p.x > scene.width) return;
    let i = nearestPerch(perches, p.x, p.y, perches[perch], scene.U * 1.2);
    if (i < 0) i = nearestPerch(perches, p.x, p.y, perches[perch], 1);
    flyTo(i);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    call(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    call(e.clientX, e.clientY, e.target);
  }

  let lastScrollY = window.scrollY;
  function onScroll(): void {
    const y = window.scrollY;
    const d = Math.abs(y - lastScrollY);
    lastScrollY = y;
    if (!ready || mode === "fly" || d < 4) return;
    // The wall moving under it: wings shut, flat to the letter.
    shutUntil = performance.now() + 900;
    holdUntil = 0;
    if (open > 0.001 && !loop.queued()) loop.start();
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
    if (debug) delete (window as unknown as { __hawkmoth?: MothDebug }).__hawkmoth;
  };
}
