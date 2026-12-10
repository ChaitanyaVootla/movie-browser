/**
 * The bowl of marbles on Oppenheimer's logo: the loop, the input and the
 * page's rules.
 *
 * Cost model: the bowl is painted once (a layer under the marbles, a layer
 * over them) and the marbles are small sprites painted once. While marbles
 * move, one canvas over the logo is redrawn where they are (old places
 * cleared, then every marble drawn); when all are at rest the loop sleeps
 * with no frames. Nothing in the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { watchLogoLedge } from "../kit/ledge";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { marblesScene, type MarblesScene } from "./layout";
import { MARBLE_KINDS, drawMarble, paintBowlBack, paintBowlFront, paintMarbles, type MarbleSprites } from "./paint";
import type { MarblesParams } from "./params";
import { FLAT_WORLD, countInside, createBowl, dropMarble, push, settledBowl, stepBowl, type Bowl, type World } from "./sim";

export interface MarblesParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  back: HTMLCanvasElement;
  live: HTMLCanvasElement;
  front: HTMLCanvasElement;
  params: MarblesParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__marbles`). */
interface MarblesDebug {
  frames: number;
  workMs: number;
  mode: string;
  count: number;
  inside: number;
  scene: () => MarblesScene | null;
  /** n marbles at rest in the bowl (stills). */
  fill: (n: number) => void;
  /** Drop one and stop `seconds` later. */
  dropAt: (seconds: number) => void;
  /** n marbles at rest, still live (videos of the spill). */
  refill: (n: number) => void;
}

/** No more than this many marbles at once (the oldest spilt ones have long rolled off). */
const MAX_MARBLES = 64;

export function runMarbles(parts: MarblesParts): () => void {
  const { layer, section, article, back, live, front, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed);

  let scene: MarblesScene | null = null;
  let world: World = FLAT_WORLD;
  let bowl: Bowl = createBowl();
  let filled = false;
  let ctx: CanvasRenderingContext2D | null = null;
  let sprites: MarbleSprites | null = null;
  let dpr = 1;
  let paintKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let frozen = false;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let pointer: PointerSample | null = null;
  /** Where marbles were drawn last frame (canvas px), to clear. */
  let drawn: number[] = [];

  const debug: MarblesDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "rest",
          count: 0,
          inside: 0,
          scene: () => scene,
          fill: (n) => {
            bowl = settledBowl(n, world, createRng(seed + n), MARBLE_KINDS);
            frozen = true;
            draw(true);
          },
          refill: (n) => {
            bowl = settledBowl(n, world, createRng(seed + n), MARBLE_KINDS);
            draw(true);
          },
          dropAt: (seconds) => {
            dropMarble(bowl, 0.3, 4, scene?.dropFrom);
            for (let t = 0; t < seconds; t += 1 / 60) stepBowl(bowl, world, 1 / 60);
            frozen = true;
            draw(true);
          },
        }
      : null;
  if (debug) (window as unknown as { __marbles?: MarblesDebug }).__marbles = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const { R, box } = scene;
    const key = `${R}@${want}@${Math.round(box.width)}x${Math.round(box.height)}`;
    if (key !== paintKey) {
      paintKey = key;
      const pad = Math.ceil(R * 0.4);
      const side = Math.ceil(R * 2) + pad * 2;
      for (const [canvas, fn] of [
        [back, (g: CanvasRenderingContext2D) => paintBowlBack(g, R)],
        [front, (g: CanvasRenderingContext2D) => paintBowlFront(g, R, 872585)],
      ] as const) {
        const sized = sizeCanvas(canvas, side, side, want);
        if (sized) {
          sized.ctx.translate(side / 2, side / 2);
          fn(sized.ctx);
        }
        canvas.dataset.half = String(side / 2);
      }
      const sized = sizeCanvas(live, Math.ceil(box.width), Math.ceil(box.height), want);
      ctx = sized?.ctx ?? null;
      dpr = sized?.size.dpr ?? want;
      sprites = paintMarbles(scene.r, dpr);
      drawn = [];
    }
    const half = Number(back.dataset.half ?? 0);
    const at = `translate3d(${(scene.cx - half).toFixed(1)}px, ${(scene.cy - half).toFixed(1)}px, 0)`;
    back.style.transform = at;
    front.style.transform = at;
    live.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
  }

  function draw(all = false): void {
    if (!scene || !ctx || !sprites) return;
    const { R, cx, cy, box, r } = scene;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (all) ctx.clearRect(0, 0, box.width, box.height);
    else {
      const pad = r + 3;
      for (let i = 0; i < drawn.length; i += 2) ctx.clearRect(drawn[i] - pad, drawn[i + 1] - pad, pad * 2, pad * 2);
    }
    drawn = [];
    for (const m of bowl.marbles) {
      const x = cx + m.x * R - box.left;
      const y = cy + m.y * R - box.top;
      drawMarble(ctx, sprites, m.kind, x, y, m.spin);
      drawn.push(x, y);
    }
    if (debug) {
      debug.count = bowl.marbles.length;
      debug.inside = countInside(bowl);
    }
  }

  // ---- layout --------------------------------------------------------------------------
  const ledge = watchLogoLedge(layer, section, () => measure(), { bust: "marbles" });

  function measure(): void {
    const read = ledge.read();
    const next = marblesScene(read, params);
    scene = next.scene;
    world = next.world;
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    if (!filled && read.settled) {
      // The marbles it starts with, already at rest.
      filled = true;
      bowl = settledBowl(params.start, world, rng, MARBLE_KINDS);
    }
    paint();
    draw(true);
    // Show it once the letters are known (or never will be), so it does not hop into place.
    if (read.settled) layer.dataset.on = "1";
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
        draw(true);
      }
    },
    frame: (_now, dt) => {
      if (frozen) return false;
      const moving = stepBowl(bowl, world, dt);
      draw();
      if (debug) debug.mode = moving ? "moving" : "rest";
      return moving;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    const now = performance.now();
    pointer = trackPointer(pointer, x, y, now);
    const { R, cx, cy } = scene;
    const bx = (x - cx) / R;
    const by = (y - cy) / R;
    // A finger in the bowl: the marbles near it are shoved the way it moves.
    if (Math.hypot(bx, by) < 1.05) {
      const speed = Math.hypot(pointer.vx, pointer.vy);
      if (speed > 60) {
        const k = Math.min(1, speed / 900) * 5.5;
        push(bowl, bx, by, 0.5, (pointer.vx / speed) * k, (pointer.vy / speed) * k - 0.8);
        if (!loop.queued()) loop.start();
      }
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") {
      lastTouch = performance.now();
      pointer = null;
    }
    track(t.clientX, t.clientY);
  }

  function add(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running() || frozen) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    if (bowl.marbles.length >= MAX_MARBLES) return;
    dropMarble(bowl, rng() * 2 - 1, Math.floor(rng() * MARBLE_KINDS), scene.dropFrom);
    loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    add(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    add(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 3 || y > scene.height) return;
    // The page moving under it jolts the heap.
    const k = Math.min(1, Math.abs(d) / 60);
    push(bowl, 0, 0.5, 1.2, (rng() - 0.5) * 1.5 * k, -3.4 * k);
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
  loop.start();

  return () => {
    loop.dispose();
    ledge.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __marbles?: MarblesDebug }).__marbles;
  };
}
