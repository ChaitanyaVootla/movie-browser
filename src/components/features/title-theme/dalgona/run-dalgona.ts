/**
 * The dalgona beside Squid Game's logo: the loop, the input and the page's rules.
 *
 * Cost model: the tin and the candy are painted once into off-screen canvases;
 * the stage (about 240px square) is recomposed from them only when something
 * on it changed: a newly scored stretch, a crack growing (about 0.4 s), the
 * snap. The needle is its own small sprite moved with a CSS transform, the wet
 * light a gradient moved the same way. With the pointer away nothing runs.
 * Nothing in the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { measureDalgonaScene, TIN, type DalgonaScene } from "./layout";
import { drawCrack, drawScore } from "./marks";
import { candyPath, paintCandy, paintCandyShadow, paintNeedle, paintTin, tracePolyline } from "./paint";
import type { DalgonaParams } from "./params";
import { makeCrack, nearestOnOutline, nextUnscored, scoreAt, scoredShare, shardsFor, umbrellaOutline, type Crack, type Pt, type Shard } from "./shape";

export interface DalgonaParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  stage: HTMLCanvasElement;
  needle: HTMLCanvasElement;
  glintClip: HTMLElement;
  glint: HTMLElement;
  params: DalgonaParams;
  reducedMotion: boolean;
  seed?: number;
}

type Phase = "whole" | "broken" | "won" | "arrive";

/** Development counters and shoot hooks (`window.__dalgona`). */
interface DalgonaDebug {
  frames: number;
  workMs: number;
  mode: string;
  cracks: number;
  scored: number;
  scene: () => DalgonaScene | null;
  /** Score the first `share` of the outline. */
  scoreTo: (share: number) => void;
  /** A crack at (x, y) in candy units, fully run unless `share` is given. */
  crackAt: (x: number, y: number, share?: number) => void;
  /** Hold the needle at (x, y) in candy units. */
  needleAt: (x: number, y: number) => void;
  /** Jump to a moment (ms) of the snap or the win. */
  snap: (ms: number) => void;
  win: (ms: number) => void;
}

const CRACK_MS = 420;
const SCORE_REACH = 0.07;
const NEEDLE_ANGLE = 0.62;
const REST_ANGLE = -0.1;
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const ramp = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

export function runDalgona(parts: DalgonaParts): () => void {
  const { layer, section, article, stage, needle, glintClip, glint, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed);
  const outline = umbrellaOutline();
  const tinTex = document.createElement("canvas");
  const candyTex = document.createElement("canvas");
  const needleMove = styleWriter(needle, "transform");
  const needleFade = styleWriter(needle, "opacity");
  const glintMove = styleWriter(glint, "transform");
  const glintFade = styleWriter(glint, "opacity");

  let scene: DalgonaScene | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let candyCtx: CanvasRenderingContext2D | null = null;
  let paintKey = "";
  let dpr = 1;
  let half = 0; // half the stage, px
  let candySeed = seed;
  let scored = new Uint8Array(outline.length);
  let cracks: { crack: Crack; at: number; done: boolean }[] = [];
  let shards: Shard[] = [];
  let phase: Phase = "whole";
  let phaseAt = 0;
  let frozenAt: number | null = null;
  let dirty = true;
  let disposed = false;
  let pageLeft = 0;
  let pageTop = 0;
  // Pointer in layer px; the needle's tip (eased) and whether it is in hand.
  let px = -1e4;
  let py = -1e4;
  let movedAt = -1e9;
  let held: Pt | null = null;
  let tip: Pt | null = null;
  let tipAngle = REST_ANGLE;
  let needleAlpha = 0;
  let needlePad = 8;
  let needleH = 20;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let autoIdx = 0;
  let autoUntil = -1e9;
  let autoCarry = 0;

  const debug: DalgonaDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "whole",
          cracks: 0,
          scored: 0,
          scene: () => scene,
          scoreTo: (share) => {
            const fresh: number[] = [];
            for (let i = 0; i < Math.round(outline.length * share); i++) fresh.push(...scoreAt(scored, i, 0));
            markScore(fresh);
            compose(performance.now());
          },
          crackAt: (x, y, share = 1) => {
            const c = makeCrack({ x, y }, rng);
            cracks.push({ crack: c, at: performance.now() - CRACK_MS * share, done: true });
            if (candyCtx && scene) drawCrack(candyCtx, scene.R, c, share);
            compose(performance.now());
          },
          needleAt: (x, y) => {
            if (!scene) return;
            held = { x: scene.cx + x * scene.R, y: scene.cy + y * scene.R };
            tip = { ...held };
            tipAngle = NEEDLE_ANGLE;
            needleAlpha = 1;
            applyNeedle();
          },
          snap: (ms) => {
            shards = shardsFor(
              cracks.map((c) => c.crack),
              rng
            );
            phase = "broken";
            frozenAt = ms;
            compose(0);
          },
          win: (ms) => {
            phase = "won";
            frozenAt = ms;
            compose(0);
          },
        }
      : null;
  if (debug) (window as unknown as { __dalgona?: DalgonaDebug }).__dalgona = debug;

  // ---- painting ------------------------------------------------------------------------
  function offscreen(canvas: HTMLCanvasElement, size: number): CanvasRenderingContext2D | null {
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const c = canvas.getContext("2d");
    if (!c) return null;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);
    c.translate(size / 2, size / 2);
    return c;
  }

  function paintCandyTex(): void {
    if (!scene) return;
    candyCtx = offscreen(candyTex, half * 2);
    if (!candyCtx) return;
    paintCandy(candyCtx, scene.R, outline, candySeed);
    // What has been done to it so far (a repaint after a resize keeps it).
    const all: number[] = [];
    scored.forEach((v, i) => v && all.push(i));
    drawScore(candyCtx, scene.R, outline, all);
    const now = performance.now();
    for (const c of cracks) drawCrack(candyCtx, scene.R, c.crack, c.done ? 1 : easeOut((now - c.at) / CRACK_MS));
  }

  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const key = `${scene.R.toFixed(1)}@${want}`;
    if (key === paintKey) return;
    paintKey = key;
    const T = scene.R * TIN;
    half = Math.ceil(T * 1.3);
    const sized = sizeCanvas(stage, half * 2, half * 2, want);
    ctx = sized?.ctx ?? null;
    dpr = sized?.size.dpr ?? want;
    const tin = offscreen(tinTex, half * 2);
    if (tin) paintTin(tin, T, seed);
    paintCandyTex();
    // The needle: once, pointing left; the transform turns it.
    const len = scene.R * 1.55;
    needlePad = 8;
    needleH = 22;
    const n = sizeCanvas(needle, Math.ceil(len + needlePad * 2), needleH, want);
    if (n) paintNeedle(n.ctx, len, needlePad, needleH);
    needle.style.transformOrigin = `${needlePad}px ${needleH / 2}px`;
    glintClip.style.width = glintClip.style.height = `${(scene.R * 2).toFixed(1)}px`;
    dirty = true;
  }

  function place(): void {
    if (!scene) return;
    stage.style.transform = `translate3d(${(scene.cx - half).toFixed(1)}px, ${(scene.cy - half).toFixed(1)}px, 0)`;
    glintClip.style.transform = `translate3d(${(scene.cx - scene.R).toFixed(1)}px, ${(scene.cy - scene.R).toFixed(1)}px, 0)`;
  }

  function markScore(fresh: number[]): void {
    if (!fresh.length || !candyCtx || !scene) return;
    drawScore(candyCtx, scene.R, outline, fresh);
    dirty = true;
    if (debug) debug.scored = scoredShare(scored);
  }

  /** Recomposes the stage for `now`. */
  function compose(now: number): void {
    if (!scene || !ctx) return;
    dirty = false;
    const R = scene.R;
    const size = half * 2;
    const t = frozenAt ?? now - phaseAt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(tinTex, 0, 0, size, size);
    ctx.translate(half, half);
    const candy = () => ctx?.drawImage(candyTex, -half, -half, size, size);
    if (phase === "whole" || phase === "arrive") {
      const a = phase === "arrive" ? easeOut(t / 650) : 1;
      ctx.globalAlpha = a;
      paintCandyShadow(ctx, R);
      if (a < 1) {
        const s = 0.95 + 0.05 * a;
        ctx.scale(s, s);
      }
      candy();
      ctx.globalAlpha = 1;
    } else if (phase === "broken") {
      // The pieces part, lie there, then are cleared away.
      const e = easeOut(t / 520);
      const out = ramp(2700, 3250, t);
      ctx.globalAlpha = (1 - out) * (1 - 0.35 * e);
      paintCandyShadow(ctx, R);
      for (const s of shards) {
        ctx.save();
        ctx.globalAlpha = 1 - out;
        ctx.translate(s.dx * R * (0.03 * e + 0.05 * out), s.dy * R * (0.03 * e + 0.05 * out) + R * 0.03 * out);
        ctx.rotate(s.turn * e);
        tracePolyline(ctx, s.poly, R, true);
        ctx.clip();
        candyPath(ctx, R * 1.03);
        ctx.clip();
        candy();
        // The fresh broken edge: paler.
        tracePolyline(ctx, s.poly, R, true);
        ctx.strokeStyle = "rgba(255, 236, 196, 0.8)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else {
      // Won: everything outside the line falls away and the umbrella is left.
      const gone = easeOut(t / 900);
      const out = ramp(3900, 4450, t);
      ctx.save();
      ctx.globalAlpha = (1 - gone) * (1 - out);
      ctx.translate(0, R * 0.05 * gone);
      candyPath(ctx, R * 1.04);
      tracePolyline2(ctx, outline, R);
      ctx.clip("evenodd");
      paintCandyShadow(ctx, R);
      candy();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 1 - out;
      // Its own small shadow, now that it stands alone.
      ctx.save();
      ctx.translate(R * 0.035 * gone, R * 0.05 * gone);
      tracePolyline(ctx, outline, R, true);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.45 * gone).toFixed(2)})`;
      ctx.fill();
      ctx.restore();
      tracePolyline(ctx, outline, R, true);
      ctx.clip();
      candy();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (debug) {
      debug.mode = phase;
      debug.cracks = cracks.length;
    }
  }

  /** Adds the outline as a second sub-path (for an even-odd clip). */
  function tracePolyline2(c: CanvasRenderingContext2D, pts: readonly Pt[], R: number): void {
    pts.forEach((p, i) => (i ? c.lineTo(p.x * R, p.y * R) : c.moveTo(p.x * R, p.y * R)));
    c.closePath();
  }

  function applyNeedle(): void {
    if (!tip) return;
    needleMove(`translate3d(${(tip.x - needlePad).toFixed(1)}px, ${(tip.y - needleH / 2).toFixed(1)}px, 0) rotate(${tipAngle.toFixed(3)}rad)`);
    needleFade(needleAlpha.toFixed(2));
  }

  function restTip(): Pt {
    const s = scene;
    if (!s) return { x: 0, y: 0 };
    // Laid along the bottom of the tin, under the candy's edge.
    return { x: s.cx - s.R * 0.8, y: s.cy + s.R * 1.0 };
  }

  function newCandy(now: number): void {
    candySeed = (candySeed * 1664525 + 1013904223) >>> 0;
    scored = new Uint8Array(outline.length);
    cracks = [];
    shards = [];
    autoIdx = 0;
    paintCandyTex();
    phase = "arrive";
    phaseAt = now;
    dirty = true;
  }

  // ---- the frame -----------------------------------------------------------------------
  function frame(now: number, dt: number): boolean {
    if (!scene) return false;
    let active = false;
    const R = scene.R;

    // The needle: in the hand while the pointer is over the tin, else back on the rim.
    const auto = now < autoUntil && phase === "whole";
    const near = Math.hypot(px - scene.cx, py - scene.cy) < R * 1.6 && now - movedAt < 6000;
    const inHand = held !== null || auto || near;
    let goal = restTip();
    if (held) goal = held;
    else if (auto) {
      const p = outline[autoIdx % outline.length];
      goal = { x: scene.cx + p.x * R, y: scene.cy + p.y * R };
    } else if (near) goal = { x: px, y: py };
    if (!tip) tip = { ...goal };
    const k = 1 - Math.exp(-dt * (inHand ? 26 : 7));
    tip.x += (goal.x - tip.x) * k;
    tip.y += (goal.y - tip.y) * k;
    const wantAngle = inHand ? NEEDLE_ANGLE : REST_ANGLE;
    tipAngle += (wantAngle - tipAngle) * (1 - Math.exp(-dt * 8));
    needleAlpha += (1 - needleAlpha) * (1 - Math.exp(-dt * 6));
    if (Math.hypot(goal.x - tip.x, goal.y - tip.y) > 0.3 || Math.abs(wantAngle - tipAngle) > 0.004 || needleAlpha < 0.99) active = true;
    applyNeedle();

    // Scoring: the tip on the pressed line.
    if (phase === "whole" && inHand) {
      const c = { x: (tip.x - scene.cx) / R, y: (tip.y - scene.cy) / R };
      const hit = nearestOnOutline(outline, c);
      if (hit.dist < SCORE_REACH) {
        markScore(scoreAt(scored, hit.index, 1));
        if (scoredShare(scored) >= 0.97) {
          phase = "won";
          phaseAt = now;
        }
      }
    }

    // The wet light slides against the pointer.
    const gx = Math.max(-1, Math.min(1, (px - scene.cx) / (R * 4)));
    const gy = Math.max(-1, Math.min(1, (py - scene.cy) / (R * 4)));
    glintMove(`translate3d(${(-gx * R * 0.3).toFixed(1)}px, ${(-gy * R * 0.3).toFixed(1)}px, 0)`);
    glintFade(phase === "whole" && now - movedAt < 6000 ? "1" : "0");

    // Cracks running.
    for (const c of cracks) {
      if (c.done) continue;
      const s = (now - c.at) / CRACK_MS;
      if (candyCtx) drawCrack(candyCtx, R, c.crack, easeOut(s));
      dirty = true;
      active = true;
      if (s >= 1) {
        c.done = true;
        if (cracks.length >= params.cracks && cracks.every((x) => x.done) && phase === "whole") {
          shards = shardsFor(
            cracks.map((x) => x.crack),
            rng
          );
          phase = "broken";
          phaseAt = now;
        }
      }
    }

    // The snap, the win, the fresh candy.
    const t = now - phaseAt;
    if (phase === "broken") {
      if (t < 560 || t > 2650) dirty = true;
      if (t > 3300) newCandy(now);
      active = true;
    } else if (phase === "won") {
      if (t < 950 || t > 3850) dirty = true;
      if (t > 4500) newCandy(now);
      active = true;
    } else if (phase === "arrive") {
      dirty = true;
      active = true;
      if (t > 680) phase = "whole";
    }
    if (auto) active = true;
    if (dirty) compose(now);
    return active;
  }

  // ---- layout --------------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    scene = measureDalgonaScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    place();
    if (dirty) compose(performance.now());
    stage.dataset.on = "1";
    // The needle at rest on the rim (and always, under reduced motion).
    if (!held) {
      if (!tip || !loop.queued()) {
        tip = restTip();
        tipAngle = REST_ANGLE;
      }
      needleAlpha = 1;
      applyNeedle();
    }
  }

  // ---- the loop ------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) {
        paint();
        compose(performance.now());
      }
    },
    frame: (now, dt) => (frozenAt === null ? frame(now, dt) : false),
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    px = clientX + window.scrollX - pageLeft;
    py = clientY + window.scrollY - pageTop;
    movedAt = performance.now();
    held = null;
    if (!scene || loop.queued()) return;
    // Wake only when it matters: near the tin, or the needle is still out.
    if (Math.hypot(px - scene.cx, py - scene.cy) < scene.R * 4.2 || (tip && Math.hypot(tip.x - restTip().x, tip.y - restTip().y) > 1)) loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    track(t.clientX, t.clientY);
  }

  function crack(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || phase !== "whole" || !loop.running()) return;
    if (isInteractiveTarget(to)) return;
    const x = (clientX + window.scrollX - pageLeft - scene.cx) / scene.R;
    const y = (clientY + window.scrollY - pageTop - scene.cy) / scene.R;
    if (Math.hypot(x, y) > 0.97) return;
    cracks.push({ crack: makeCrack({ x, y }, rng), at: performance.now(), done: false });
    loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    crack(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    crack(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = Math.abs(y - lastScrollY);
    lastScrollY = y;
    if (!scene || phase !== "whole" || d < 1 || y > scene.height) return;
    // Scrolling works the needle on along the line (a phone has no pointer to do it with).
    autoCarry += d / 5;
    const steps = Math.floor(autoCarry);
    if (steps < 1) return;
    autoCarry -= steps;
    const now = performance.now();
    const fresh: number[] = [];
    for (let i = 0; i < Math.min(steps, 12); i++) {
      const next = nextUnscored(scored, autoIdx);
      if (next < 0) break;
      autoIdx = next;
      fresh.push(...scoreAt(scored, next, 0));
    }
    markScore(fresh);
    autoUntil = now + 1300;
    if (scoredShare(scored) >= 0.97) {
      phase = "won";
      phaseAt = now;
    }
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
    if (debug) delete (window as unknown as { __dalgona?: DalgonaDebug }).__dalgona;
  };
}
