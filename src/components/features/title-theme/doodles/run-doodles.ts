/**
 * Deadpool's doodles on our page: the hand, the boil, the swaps and the
 * visitor's input, under the page's rules (pause off screen and in hidden
 * tabs, the frame-time governor, reduced motion).
 *
 * Cost model: each doodle is its own small canvas. While a doodle is being
 * drawn (about a second) it is repainted every frame; once finished, its three
 * boil drawings are painted once into offscreen canvases and the boil is one
 * drawImage per doodle every 150 ms, on a timer (no rAF). Nothing in the timers
 * or the input handlers reads layout: the hero is measured on resize and while
 * its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's (no heart).
 */

import { paintCrayon } from "./crayon";
import { DOODLE_KINDS, explainPlan, measureTargets, overlaps, planDoodle, stickmanPose, type DoodleKind, type DoodleTargets } from "./layout";
import type { DoodlesParams } from "./params";
import { between, createRng, drawDuration, penTiming, type PenTiming, type Rng } from "./pen";
import { boundsOf, handed, heartStrokes, inkLength, scribbleAlong, scribbleStrokes, type Box, type StickPose, type Stroke } from "./shapes";

export interface DoodleParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: DoodlesParams;
  reducedMotion: boolean;
  /** The class each doodle's canvas gets. */
  canvasClass: string;
  /** Development: a fixed seed. */
  seed?: number;
}

type Kind = DoodleKind | "click-heart";
type Phase = "draw" | "done" | "scribble" | "gone";

interface Doodle {
  kind: Kind;
  seed: number;
  strokes: Stroke[];
  box: Box;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Canvas origin in layer space and its CSS size. */
  ox: number;
  oy: number;
  cw: number;
  ch: number;
  dpr: number;
  phase: Phase;
  startAt: number;
  timing: PenTiming;
  scribble: Stroke[] | null;
  scribbleTiming: PenTiming | null;
  scribbleAt: number;
  boil: number;
  lastBoil: number;
  cache: Map<string, HTMLCanvasElement>;
  pose: StickPose;
  poses: Map<StickPose, Stroke[]>;
  hover: boolean;
  expireAt: number;
}

/** Development counters for the perf and render checks (`window.__doodles`). */
interface DoodlesDebug {
  frames: number;
  workMs: number;
  boils: number;
  list: () => { kind: Kind; phase: Phase; box: Box; pose: StickPose; hover: boolean }[];
  targets: () => DoodleTargets | null;
  draw: (kind: DoodleKind) => boolean;
  swap: () => void;
  heart: (x: number, y: number) => void;
  cover: (on: boolean) => void;
  finish: () => void;
  why: (kind: DoodleKind) => string;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const STICK_POSES: readonly StickPose[] = ["wave-a", "wave-b", "rest", "cover"];
// No arrow on a phone: its only room wrapped it round the Trailer button (layout.ts).
const PHONE_POOL: readonly DoodleKind[] = ["stickman", "heart", "star", "crown", "unicorn"];
const BOIL_VARIANTS = 3;
const HOVER_BOIL_MS = 70;
const HEART_LIFE_MS = 4000;
const MAX_HEARTS = 3;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runDoodles(parts: DoodleParts): () => void {
  const { layer, section, article, params, reducedMotion, canvasClass } = parts;
  const rng: Rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const seedNext = () => (rng() * 2 ** 31) >>> 0;

  let targets: DoodleTargets | null = null;
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let disposed = false;
  let frame = 0;
  let boilTimer = 0;
  let swapTimer = 0;
  let nextTimer = 0;
  let pausedAt = 0;
  let covering = false;
  let uncoverTimer = 0;
  let waveUntil = 0;
  let nextWaveAt = 0;
  let waveFlip = false;
  let lastTouch = -1e9;
  let lastHeart = 0;
  let queue: DoodleKind[] = [];
  const mountedAt = performance.now();
  const doodles: Doodle[] = [];
  const later = new Set<number>();

  const phone = () => targets?.phone ?? window.innerWidth < 768;
  const count = () => (phone() ? params.phoneCount : params.count);
  const inkWidth = () => (targets ? Math.max(3.2, 4.8 * (targets.phone ? 0.72 : Math.min(1.2, Math.max(0.85, targets.height / 540))) * params.size) : 3.5);
  const dprNow = () => (level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1));
  const boilMs = () => params.boilMs * (level >= 2 ? 2 : 1);
  const scale = () => (targets ? (targets.phone ? 0.72 : 1) * params.size : 1);
  const handDoodles = () => doodles.filter((d) => d.kind !== "click-heart" && d.phase !== "gone");

  const debug: DoodlesDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          boils: 0,
          list: () => doodles.map((d) => ({ kind: d.kind, phase: d.phase, box: d.box, pose: d.pose, hover: d.hover })),
          targets: () => targets,
          draw: (kind) => startDoodle(kind, performance.now()) !== null,
          swap: () => swap(),
          heart: (x, y) => heartAt(x, y),
          cover: (on) => setCover(on),
          why: (kind) => (targets ? explainPlan(kind, targets, { size: params.size, seed: 1 }) : "no-targets"),
          finish: () => {
            for (const d of doodles) if (d.phase === "draw") d.startAt = -1e9;
          },
        }
      : null;
  if (debug) (window as unknown as { __doodles?: DoodlesDebug }).__doodles = debug;

  function after(ms: number, fn: () => void): number {
    const id = window.setTimeout(() => {
      later.delete(id);
      fn();
    }, ms);
    later.add(id);
    return id;
  }

  // ---- canvases ---------------------------------------------------------------------
  function frameFor(d: Pick<Doodle, "box">, extra: Box | null): { ox: number; oy: number; cw: number; ch: number } {
    const b = extra ?? d.box;
    const pad = 12 + inkWidth() * 2;
    return { ox: Math.floor(b.x - pad), oy: Math.floor(b.y - pad), cw: Math.ceil(b.w + pad * 2), ch: Math.ceil(b.h + pad * 2) };
  }

  function placeCanvas(d: Doodle, extra: Box | null): void {
    const f = frameFor(d, extra);
    d.ox = f.ox;
    d.oy = f.oy;
    d.cw = f.cw;
    d.ch = f.ch;
    d.dpr = dprNow();
    d.canvas.width = Math.max(1, Math.round(f.cw * d.dpr));
    d.canvas.height = Math.max(1, Math.round(f.ch * d.dpr));
    const s = d.canvas.style;
    s.left = `${f.ox}px`;
    s.top = `${f.oy}px`;
    s.width = `${f.cw}px`;
    s.height = `${f.ch}px`;
    d.cache.clear();
  }

  function unionBox(list: Stroke[][]): Box {
    let l = Infinity;
    let t = Infinity;
    let r = -Infinity;
    let b = -Infinity;
    for (const s of list) {
      const x = boundsOf(s);
      l = Math.min(l, x.x);
      t = Math.min(t, x.y);
      r = Math.max(r, x.x + x.w);
      b = Math.max(b, x.y + x.h);
    }
    return { x: l, y: t, w: r - l, h: b - t };
  }

  function paintOpts(d: Doodle, seed: number, amp: number) {
    return { seed, amp, width: inkWidth(), dpr: d.dpr, originX: d.ox, originY: d.oy };
  }

  /** The finished doodle's boil drawing `i` (cached), copied onto its canvas. */
  function blit(d: Doodle): void {
    const amp = (d.hover ? 1.9 : 0.8) * scale();
    const key = `${d.pose}|${d.hover ? 1 : 0}|${d.boil % BOIL_VARIANTS}`;
    let src = d.cache.get(key);
    if (!src) {
      src = document.createElement("canvas");
      src.width = d.canvas.width;
      src.height = d.canvas.height;
      const c = src.getContext("2d");
      if (c) paintCrayon(c, d.strokes, paintOpts(d, d.seed + (d.boil % BOIL_VARIANTS) * 7 + (d.hover ? 101 : 0), amp));
      d.cache.set(key, src);
    }
    d.ctx.setTransform(1, 0, 0, 1, 0, 0);
    d.ctx.clearRect(0, 0, d.canvas.width, d.canvas.height);
    d.ctx.drawImage(src, 0, 0);
  }

  function createDoodle(kind: Kind, seed: number, strokes: Stroke[], frameBox: Box | null, totalMs: number, now: number): Doodle | null {
    const canvas = document.createElement("canvas");
    canvas.className = canvasClass;
    canvas.dataset.doodle = kind;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const box = boundsOf(strokes);
    const d: Doodle = {
      kind,
      seed,
      strokes,
      box,
      canvas,
      ctx,
      ox: 0,
      oy: 0,
      cw: 0,
      ch: 0,
      dpr: 1,
      phase: "draw",
      startAt: now,
      timing: penTiming(
        strokes.map((s) => s.pts),
        totalMs,
        createRng(seed)
      ),
      scribble: null,
      scribbleTiming: null,
      scribbleAt: 0,
      boil: 0,
      lastBoil: now,
      cache: new Map(),
      pose: "rest",
      poses: new Map(),
      hover: false,
      expireAt: Infinity,
    };
    placeCanvas(d, frameBox);
    layer.appendChild(canvas);
    doodles.push(d);
    return d;
  }

  function remove(d: Doodle, fade: boolean): void {
    if (d.phase === "gone") return;
    d.phase = "gone";
    if (!fade) {
      d.canvas.remove();
    } else {
      d.canvas.style.opacity = "0";
      after(380, () => d.canvas.remove());
    }
    const i = doodles.indexOf(d);
    if (i >= 0) doodles.splice(i, 1);
  }

  // ---- what to draw -----------------------------------------------------------------
  function planFor(kind: DoodleKind, seed: number, pose?: StickPose) {
    return targets ? planDoodle(kind, targets, { size: params.size, seed, pose }) : null;
  }

  /** Starts the hand on a doodle of this kind (null when it does not fit the page now). */
  function startDoodle(kind: DoodleKind, now: number): Doodle | null {
    if (!targets) return null;
    const seed = seedNext();
    const plan = planFor(kind, seed, kind === "stickman" ? "rest" : undefined);
    if (!plan) return null;
    let frameBox: Box | null = null;
    const poses = new Map<StickPose, Stroke[]>();
    if (kind === "stickman") {
      for (const p of STICK_POSES) {
        const s = stickmanPose(targets, { size: params.size, seed }, p);
        if (s) poses.set(p, s);
      }
      frameBox = unionBox([...poses.values()]);
    }
    const d = createDoodle(kind, seed, plan.strokes, frameBox, drawDuration(inkLength(plan.strokes)), now);
    if (!d) return null;
    d.poses = poses;
    if (reducedMotion || level >= 3) finishDrawing(d, now);
    else wakeFrames();
    return d;
  }

  function finishDrawing(d: Doodle, now: number): void {
    d.phase = "done";
    d.lastBoil = now;
    if (d.kind === "stickman") nextWaveAt = now + 500;
    blit(d);
  }

  /** The first doodles, one after another. */
  function drawFromQueue(): void {
    nextTimer = 0;
    if (!running() || !targets) return;
    if (handDoodles().some((d) => d.phase === "draw" || d.phase === "scribble")) return;
    const active = handDoodles();
    if (active.length >= count()) {
      armSwap();
      return;
    }
    const now = performance.now();
    while (queue.length) {
      const kind = queue.shift();
      if (kind && !active.some((d) => d.kind === kind) && fits(kind)) {
        if (startDoodle(kind, now)) return;
      }
    }
    // Nothing queued fits (yet): take any that does.
    if (!drawSomethingNew(null)) armSwap();
  }

  /** Would a doodle of this kind fit beside the ones on the page? */
  function fits(kind: DoodleKind, avoid: Box | null = null): boolean {
    const p = planFor(kind, 1);
    if (!p) return false;
    if (avoid && overlaps(p.box, avoid, 6)) return false;
    return !handDoodles().some((d) => overlaps(p.box, d.box, 12));
  }

  function drawSomethingNew(avoid: Box | null): boolean {
    const pool = (phone() ? PHONE_POOL : DOODLE_KINDS).filter((k) => !handDoodles().some((d) => d.kind === k));
    let options = pool.filter((k) => fits(k, avoid));
    if (!options.length && avoid) options = pool.filter((k) => fits(k));
    if (!options.length) return false;
    const kind = options[Math.floor(rng() * options.length)];
    return startDoodle(kind, performance.now()) !== null;
  }

  function armSwap(): void {
    if (swapTimer || reducedMotion || !running()) return;
    swapTimer = window.setTimeout(() => {
      swapTimer = 0;
      swap();
    }, between(rng, params.swapMin, params.swapMax) * 1000);
  }

  /** Scribbles one out (three quick zigzags), then draws a new one somewhere else. */
  function swap(): void {
    if (!running()) return;
    const now = performance.now();
    const done = handDoodles().filter((d) => d.phase === "done");
    // The figure is the artist: he stays. Everything else is fair game.
    const victims = done.filter((d) => d.kind !== "stickman");
    if (!victims.length || handDoodles().some((d) => d.phase === "draw" || d.phase === "scribble")) {
      armSwap();
      return;
    }
    const v = victims[Math.floor(rng() * victims.length)];
    const b = v.box;
    const r = createRng(v.seed + 5);
    // A long thin doodle (the arrow) is crossed out along its line; the rest with zigzags over their box.
    const scribble = v.kind === "arrow" ? scribbleAlong(v.strokes[0].pts, 9 * scale(), r) : scribbleStrokes(b.x - 4, b.y - 4, b.w + 8, b.h + 8, r);
    v.scribble = handed(scribble, v.seed + 9, scale());
    v.scribbleTiming = penTiming(
      v.scribble.map((s) => s.pts),
      v.kind === "arrow" ? 560 : 440,
      r
    );
    v.scribbleAt = now;
    v.phase = "scribble";
    wakeFrames();
  }

  function heartAt(x: number, y: number): void {
    if (!targets || reducedMotion || !running()) return;
    const now = performance.now();
    if (now - lastHeart < 160) return;
    lastHeart = now;
    const hearts = doodles.filter((d) => d.kind === "click-heart" && d.phase !== "gone");
    if (hearts.length >= MAX_HEARTS) remove(hearts[0], true);
    const s = targets.phone ? 30 : 38 * params.size;
    const seed = seedNext();
    const strokes = handed(heartStrokes(x, y - s * 0.42, s, s * 0.92, createRng(seed), 2.4), seed, scale() * 0.7);
    const d = createDoodle("click-heart", seed, strokes, null, 460, now);
    if (!d) return;
    d.expireAt = now + 460 + HEART_LIFE_MS;
    wakeFrames();
  }

  // ---- the stick figure -------------------------------------------------------------
  function figurePose(now: number): StickPose {
    if (covering) return "cover";
    if (now >= nextWaveAt && now >= waveUntil) {
      waveUntil = now + between(rng, 1300, 2200);
      nextWaveAt = waveUntil + between(rng, 2800, 5600);
    }
    if (now < waveUntil) {
      waveFlip = !waveFlip;
      return waveFlip ? "wave-a" : "wave-b";
    }
    return "rest";
  }

  function setPose(d: Doodle, pose: StickPose): void {
    if (pose === d.pose) return;
    const s = d.poses.get(pose);
    if (!s) return;
    d.pose = pose;
    d.strokes = s;
    d.box = boundsOf(s);
  }

  function setCover(on: boolean): void {
    covering = on;
    const fig = handDoodles().find((d) => d.kind === "stickman" && d.phase === "done");
    if (!fig) return;
    setPose(fig, on ? "cover" : "rest");
    blit(fig);
  }

  // ---- loops ------------------------------------------------------------------------
  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3;
  }

  function wakeFrames(): void {
    if (frame || !running() || reducedMotion) return;
    frame = window.requestAnimationFrame(tick);
  }

  /** Frames only while a hand is moving (drawing or scribbling). */
  function tick(now: number): void {
    frame = 0;
    if (!running()) return;
    const t0 = debug ? performance.now() : 0;
    let busy = false;
    for (const d of doodles.slice()) {
      if (d.phase === "draw") {
        const t = now - d.startAt;
        if (t >= d.timing.total) {
          finishDrawing(d, now);
          if (d.kind !== "click-heart") {
            window.clearTimeout(nextTimer);
            nextTimer = window.setTimeout(drawFromQueue, between(rng, 350, 700));
          }
          continue;
        }
        if (now - d.lastBoil >= boilMs()) {
          d.boil++;
          d.lastBoil = now;
        }
        paintCrayon(d.ctx, d.strokes, { ...paintOpts(d, d.seed + (d.boil % BOIL_VARIANTS) * 7, 0.8 * scale()), until: t, times: d.timing.times });
        busy = true;
      } else if (d.phase === "scribble" && d.scribble && d.scribbleTiming) {
        const t = now - d.scribbleAt;
        const all = [...d.strokes, ...d.scribble];
        const times = [...d.strokes.map((s) => s.pts.map(() => 0)), ...d.scribbleTiming.times];
        paintCrayon(d.ctx, all, { ...paintOpts(d, d.seed + (d.boil % BOIL_VARIANTS) * 7, 0.8 * scale()), until: Math.max(1, t), times });
        if (t >= d.scribbleTiming.total + 240) {
          const gone = d.box;
          remove(d, true);
          after(520, () => {
            if (!drawSomethingNew(gone)) armSwap();
          });
          continue;
        }
        busy = true;
      }
    }
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    if (busy) frame = window.requestAnimationFrame(tick);
  }

  /** The boil: a timer, not rAF. Also the figure's wave and the hearts' lives. */
  function boilTick(): void {
    boilTimer = 0;
    if (!running() || reducedMotion) return;
    const now = performance.now();
    const t0 = debug ? performance.now() : 0;
    let hovering = false;
    for (const d of doodles.slice()) {
      if (d.kind === "click-heart" && now >= d.expireAt && d.phase !== "gone") {
        remove(d, true);
        continue;
      }
      if (d.phase !== "done") continue;
      hovering ||= d.hover;
      const due = d.hover ? HOVER_BOIL_MS : boilMs();
      if (now - d.lastBoil < due - 12) continue;
      d.lastBoil = now;
      d.boil++;
      if (d.kind === "stickman") setPose(d, figurePose(now));
      blit(d);
      if (d.hover) {
        const r = between(rng, -1.6, 1.6).toFixed(2);
        d.canvas.style.transform = `scale(1.06) rotate(${r}deg)`;
      }
      if (debug) debug.boils++;
    }
    if (debug) debug.workMs += performance.now() - t0;
    boilTimer = window.setTimeout(boilTick, hovering ? HOVER_BOIL_MS : Math.min(boilMs(), 150));
  }

  function startLoops(): void {
    if (!running() || reducedMotion) return;
    if (pausedAt) {
      // Resume where we were: shift every clock by the pause.
      const dt = performance.now() - pausedAt;
      pausedAt = 0;
      for (const d of doodles) {
        d.startAt += dt;
        d.scribbleAt += dt;
        d.expireAt += dt;
        d.lastBoil += dt;
      }
      waveUntil += dt;
      nextWaveAt += dt;
    }
    if (!boilTimer) boilTimer = window.setTimeout(boilTick, boilMs());
    if (doodles.some((d) => d.phase === "draw" || d.phase === "scribble")) wakeFrames();
    else if (!nextTimer && targets?.logo) nextTimer = window.setTimeout(drawFromQueue, Math.max(200, 900 - (performance.now() - mountedAt)));
  }

  function stopLoops(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    window.clearTimeout(boilTimer);
    window.clearTimeout(swapTimer);
    window.clearTimeout(nextTimer);
    boilTimer = swapTimer = nextTimer = 0;
    if (!pausedAt) pausedAt = performance.now();
  }

  // ---- layout -----------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    const prev = targets;
    targets = measureTargets(layer, section);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    if (prev && prev.phone !== targets.phone) {
      // Phone <-> desktop: start over with that viewport's set.
      for (const d of doodles.slice()) remove(d, false);
      queue = initialQueue();
    }
    const now = performance.now();
    for (const d of handDoodles()) {
      if (d.kind === "click-heart") continue;
      const plan = planFor(d.kind, d.seed, d.kind === "stickman" ? d.pose : undefined);
      if (!plan) {
        remove(d, true);
        continue;
      }
      const moved = Math.abs(plan.box.x - d.box.x) > 1 || Math.abs(plan.box.y - d.box.y) > 1 || Math.abs(plan.box.w - d.box.w) > 1;
      if (!moved && d.dpr === dprNow()) continue;
      d.strokes = plan.strokes;
      d.box = plan.box;
      let frameBox: Box | null = null;
      if (d.kind === "stickman" && targets) {
        d.poses.clear();
        for (const p of STICK_POSES) {
          const s = stickmanPose(targets, { size: params.size, seed: d.seed }, p);
          if (s) d.poses.set(p, s);
        }
        frameBox = unionBox([...d.poses.values()]);
      }
      d.timing = penTiming(
        d.strokes.map((s) => s.pts),
        d.timing.total,
        createRng(d.seed)
      );
      placeCanvas(d, frameBox);
      if (d.phase === "done") blit(d);
    }
    if (reducedMotion) {
      placeStill();
      return;
    }
    if (!nextTimer && !frame && targets.logo && running() && handDoodles().length < count()) {
      nextTimer = window.setTimeout(drawFromQueue, Math.max(200, 900 - (now - mountedAt)));
    }
  }

  function initialQueue(): DoodleKind[] {
    const first: DoodleKind[] = phone() ? ["stickman", "heart"] : ["heart", "stickman", "arrow"];
    return [...first, ...(phone() ? ["star" as const] : ["star" as const, "unicorn" as const])];
  }

  /** Reduced motion: the first doodles, finished and still. */
  function placeStill(): void {
    if (!targets?.logo) return;
    const now = performance.now();
    for (const kind of initialQueue()) {
      if (handDoodles().length >= count()) break;
      if (handDoodles().some((d) => d.kind === kind) || !fits(kind)) continue;
      startDoodle(kind, now);
    }
  }

  // ---- input ------------------------------------------------------------------------
  function layerPoint(clientX: number, clientY: number): [number, number] {
    return [clientX + window.scrollX - pageLeft, clientY + window.scrollY - pageTop];
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    const [x, y] = layerPoint(e.clientX, e.clientY);
    let changed = false;
    for (const d of doodles) {
      if (d.phase !== "done") continue;
      const m = 8;
      const over = x > d.box.x - m && x < d.box.x + d.box.w + m && y > d.box.y - m && y < d.box.y + d.box.h + m;
      if (over === d.hover) continue;
      d.hover = over;
      changed = true;
      if (!over) d.canvas.style.transform = "";
      else d.canvas.style.transform = "scale(1.06)";
      blit(d);
    }
    if (changed && boilTimer && running()) {
      window.clearTimeout(boilTimer);
      boilTimer = window.setTimeout(boilTick, HOVER_BOIL_MS);
    }
  }

  function tapAt(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!targets) return;
    if (target instanceof Element && target.closest(INTERACTIVE)) return; // a control's click stays the control's
    const [x, y] = layerPoint(clientX, clientY);
    if (x < 0 || y < 0 || x > targets.width || y > targets.height) return;
    heartAt(x, y);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    tapAt(e.clientX, e.clientY, e.target);
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click).
    if (performance.now() - lastTouch > 700) return;
    tapAt(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    if (y > 24 && !covering) {
      window.clearTimeout(uncoverTimer);
      uncoverTimer = 0;
      if (running()) setCover(true);
      else covering = true;
    } else if (y < 12 && covering && !uncoverTimer) {
      uncoverTimer = window.setTimeout(() => {
        uncoverTimer = 0;
        if (window.scrollY < 12) {
          setCover(false);
          nextWaveAt = performance.now() + 250; // a little wave: "I'm back"
        }
      }, 380);
    }
  }

  function onVisibility(): void {
    if (document.hidden) stopLoops();
    else startLoops();
  }

  // ---- lifecycle --------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) startLoops();
    else stopLoops();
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
      stopLoops();
      for (const d of doodles) if (d.phase === "draw") finishDrawing(d, performance.now());
      return;
    }
    if (dprChanged) {
      for (const d of doodles) {
        placeCanvas(d, d.kind === "stickman" ? unionBox([...d.poses.values()]) : null);
        if (d.phase === "done") blit(d);
      }
    }
    startLoops();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [400, 1200, 2500, 4500].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("[data-testid='hero-logo'] img, img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  queue = initialQueue();
  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    onScroll();
    startLoops();
  }

  return () => {
    disposed = true;
    stopLoops();
    window.clearTimeout(uncoverTimer);
    later.forEach((id) => window.clearTimeout(id));
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    for (const d of doodles.slice()) remove(d, false);
    if (debug) delete (window as unknown as { __doodles?: DoodlesDebug }).__doodles;
  };
}
