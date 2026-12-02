"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import styles from "./guide.module.css";
import {
  MIN_SPACING,
  STAGE_SHAPES,
  homesFromMask,
  rasterise,
  type ShapeHomes,
  type ShapeMask,
} from "./sand-shapes";
import { WORM_SEGMENTS, createWorm, type Worm } from "./sand-worm";
import { STOP_COUNT, stageState } from "./stage-timeline";

const MAX_GRAINS = 14000;
const MAX_GRAINS_PHONE = 9000;
const PHONE_WIDTH = 768;
const MAX_DPR = 1.5;
/** Spring that holds a grain to its home, per frame. */
const HOLD = 0.05;
/** Radius, in CSS pixels, of the push around a mouse pointer. */
const POINTER_RADIUS = 110;
/** Below this the shape area is too small to read; the stops stay stacked. */
const MIN_SHAPE_SIDE = 150;
/** Three tones of sand. Grains are in random order, so index ranges mix evenly. */
const TONES: readonly { until: number; fill: string }[] = [
  { until: 0.45, fill: "rgba(241, 233, 218, 0.95)" },
  { until: 0.85, fill: "rgba(227, 192, 141, 0.9)" },
  { until: 1, fill: "rgba(227, 192, 141, 0.5)" },
];

interface StageParts {
  root: HTMLElement;
  shapeBox: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/**
 * Runs the stage until the returned function is called. Everything that moves
 * lives in this closure; React never re-renders for it.
 */
function runStage({ root, shapeBox, canvas, ctx }: StageParts): () => void {
  const panels = Array.from(root.querySelectorAll<HTMLElement>("[data-stop]"));
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  let width = 0;
  let height = 0;
  let layoutKey = "";
  let count = 0;
  let homes: ShapeHomes[] = [];
  let worm: Worm | null = null;
  let posX = new Float32Array(0);
  let posY = new Float32Array(0);
  let velX = new Float32Array(0);
  let velY = new Float32Array(0);
  let seed = new Float32Array(0);
  const wormPrevX = new Float32Array(WORM_SEGMENTS);
  const wormPrevY = new Float32Array(WORM_SEGMENTS);
  const wormVelX = new Float32Array(WORM_SEGMENTS);
  const wormVelY = new Float32Array(WORM_SEGMENTS);
  let wormPlaced = false;
  let grainSize = 2;
  let pointerX = -9999;
  let pointerY = -9999;
  let shownPanel = -2;
  let frame = 0;
  let running = false;
  let active = false;
  let onScreen = true;
  let disposed = false;

  /** 0 when the stage pins, 1 when it lets go. */
  function progress(rect: DOMRect): number {
    const travel = rect.height - height;
    return travel > 0 ? clamp01(-rect.top / travel) : 0;
  }

  function showPanel(index: number) {
    if (index === shownPanel) return;
    shownPanel = index;
    panels.forEach((panel, i) => {
      panel.dataset.active = i === index ? "true" : "false";
    });
  }

  /**
   * Switches the pinned layout on, measures it, and builds grains, homes and
   * worm for that size. False when the stage cannot run at this size.
   */
  function build(): boolean {
    showPanel(stageState(progress(root.getBoundingClientRect())).panel);
    // The canvas and the shape area only have a size once the pinned layout applies.
    root.dataset.stage = "on";
    const stage = canvas.getBoundingClientRect();
    const box = shapeBox.getBoundingClientRect();
    const nextWidth = Math.round(stage.width);
    const nextHeight = Math.round(stage.height);
    const boxWidth = Math.floor(box.width);
    const boxHeight = Math.floor(box.height);
    const boxLeft = Math.round(box.left - stage.left);
    const boxTop = Math.round(box.top - stage.top);
    if (nextWidth < 1 || nextHeight < 1 || Math.min(boxWidth, boxHeight) < MIN_SHAPE_SIDE) {
      return false;
    }
    // Phone browsers fire resize when their toolbars move; nothing here changed.
    const key = [nextWidth, nextHeight, boxWidth, boxHeight, boxLeft, boxTop].join(":");
    if (key === layoutKey && count > 0) return true;

    const fontFamily = window.getComputedStyle(canvas).fontFamily;
    const masks: ShapeMask[] = [];
    for (const paint of STAGE_SHAPES) {
      const mask = rasterise(paint, boxWidth, boxHeight, fontFamily);
      if (!mask) return false;
      masks.push(mask);
    }
    const nextWorm = createWorm(nextWidth, nextHeight, dpr);
    if (!nextWorm) return false;

    // Enough grains to fill the largest shape at the closest packing, up to the cap.
    const largest = Math.max(...masks.map((mask) => mask.area));
    const cap = nextWidth < PHONE_WIDTH ? MAX_GRAINS_PHONE : MAX_GRAINS;
    const nextCount = Math.min(cap, Math.round(largest / (MIN_SPACING * MIN_SPACING)));
    if (nextCount < 1) return false;

    homes = masks.map((mask) => homesFromMask(mask, nextCount, boxLeft, boxTop));
    worm = nextWorm;
    wormPlaced = false;
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (nextCount !== count) {
      count = nextCount;
      posX = new Float32Array(count);
      posY = new Float32Array(count);
      velX = new Float32Array(count);
      velY = new Float32Array(count);
      seed = new Float32Array(count);
      // Loose sand, mostly upwind of the stage, waiting to be gathered.
      for (let i = 0; i < count; i += 1) {
        posX[i] = (Math.random() * 1.2 - 0.2) * width;
        posY[i] = Math.random() * height;
        seed[i] = Math.random();
      }
    }
    layoutKey = key;
    return true;
  }

  function tick(now: number) {
    if (!running) return;
    frame = window.requestAnimationFrame(tick);

    const rect = root.getBoundingClientRect();
    const state = stageState(progress(rect));
    showPanel(state.panel);

    // The first shape gathers as the stage scrolls into view: 0 with its top at
    // the bottom of the screen, 1 once it is pinned.
    const arrival = clamp01(1 - rect.top / height);
    const target = state.shape >= 0 ? homes[state.shape] : undefined;
    let grip = target ? 1 : 0;
    if (target && state.shape === 0) grip = smoothstep(0.2, 0.85, arrival);
    const loose = 1 - grip;
    const drag = 0.94 - 0.08 * grip;
    const wind = state.direction * loose;

    // Worm: where it is this frame, how fast it got there, and a box around it.
    let wormOn = false;
    let wormLeft = 0;
    let wormRight = 0;
    let wormTop = 0;
    let wormBottom = 0;
    if (worm && state.worm >= 0) {
      worm.place(state.worm, state.direction);
      wormOn = true;
      wormLeft = Infinity;
      wormTop = Infinity;
      wormRight = -Infinity;
      wormBottom = -Infinity;
      const reach = worm.radius * 1.2;
      for (let j = 0; j < WORM_SEGMENTS; j += 1) {
        const sx = worm.x[j];
        const sy = worm.y[j];
        wormVelX[j] = wormPlaced ? Math.min(40, Math.max(-40, sx - wormPrevX[j])) : 0;
        wormVelY[j] = wormPlaced ? Math.min(40, Math.max(-40, sy - wormPrevY[j])) : 0;
        wormPrevX[j] = sx;
        wormPrevY[j] = sy;
        if (sx - reach < wormLeft) wormLeft = sx - reach;
        if (sx + reach > wormRight) wormRight = sx + reach;
        if (sy - reach < wormTop) wormTop = sy - reach;
        if (sy + reach > wormBottom) wormBottom = sy + reach;
      }
      wormPlaced = true;
    } else {
      wormPlaced = false;
    }

    // Grains are drawn a little smaller than the gap between them, so a settled
    // shape reads as sand poured on black and not as solid fill.
    const wantSize = Math.min(3, Math.max(1.4, (target?.spacing ?? 2.2) * 0.85));
    grainSize += (wantSize - grainSize) * 0.08;
    const size = grainSize * dpr;
    const pointerSq = POINTER_RADIUS * POINTER_RADIUS;
    const homeX = target?.x;
    const homeY = target?.y;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let i = 0;
    for (const tone of TONES) {
      const until = Math.floor(count * tone.until);
      ctx.fillStyle = tone.fill;
      for (; i < until; i += 1) {
        const s = seed[i];
        let px = posX[i];
        let py = posY[i];
        let ax = 0;
        let ay = 0;

        if (homeX && homeY) {
          // Each grain has its own stiffness, so a shape gathers over a moment.
          const hold = grip * HOLD * (0.55 + s * 0.9);
          ax = (homeX[i] - px) * hold;
          ay = (homeY[i] - py) * hold;
        }
        if (loose > 0) {
          // Light wind the way the worm travels, with a slow swell per grain.
          ax += wind * (0.02 + s * 0.06);
          ay +=
            loose *
            (Math.sin(now * 0.0013 + s * 40) * 0.07 + Math.sin(now * 0.0007 + px * 0.012) * 0.03);
        }

        const dx = px - pointerX;
        const dy = py - pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq < pointerSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const push = (1 - dist / POINTER_RADIUS) * 2.4;
          ax += (dx / dist) * push;
          ay += (dy / dist) * push;
        }

        if (worm && wormOn && px > wormLeft && px < wormRight && py > wormTop && py < wormBottom) {
          // Every other segment is plenty: they overlap by more than half.
          for (let j = 0; j < WORM_SEGMENTS; j += 2) {
            const reach = worm.r[j] * 1.2;
            const wx = px - worm.x[j];
            const wy = py - worm.y[j];
            const wSq = wx * wx + wy * wy;
            if (wSq < reach * reach) {
              const dist = Math.sqrt(wSq) + 0.01;
              const push = 1 - dist / reach;
              // Shouldered aside, and dragged a little the way the body is moving.
              ax += (wx / dist) * push * 1.3 + wormVelX[j] * push * 0.12;
              ay += (wy / dist) * push * 1.3 + wormVelY[j] * push * 0.12;
            }
          }
        }

        const vx = (velX[i] + ax) * drag;
        const vy = (velY[i] + ay) * drag;
        px += vx;
        py += vy;

        if (grip === 0) {
          // Loose sand that blows off one side comes back on the other.
          if (px > width + 30) px -= width + 60;
          else if (px < -30) px += width + 60;
          if (py < -30) py = -30;
          else if (py > height + 30) py = height + 30;
        }

        velX[i] = vx;
        velY[i] = vy;
        posX[i] = px;
        posY[i] = py;
        ctx.fillRect(px * dpr, py * dpr, size, size);
      }
    }

    if (worm && wormOn) worm.draw(ctx);
  }

  function start() {
    if (running || !active || !onScreen || document.hidden || disposed) return;
    running = true;
    frame = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(frame);
  }

  /** Back to three ordinary stacked sections. */
  function standDown() {
    active = false;
    stop();
    delete root.dataset.stage;
    for (const panel of panels) delete panel.dataset.active;
    shownPanel = -2;
    layoutKey = "";
  }

  function refresh() {
    if (disposed) return;
    if (build()) {
      active = true;
      start();
    } else {
      standDown();
    }
  }

  function onPointer(event: PointerEvent) {
    // A finger is busy scrolling; only a mouse gets to play with the sand.
    if (event.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    pointerX = event.clientX - box.left;
    pointerY = event.clientY - box.top;
  }
  function onLeave() {
    pointerX = -9999;
    pointerY = -9999;
  }

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[0]?.isIntersecting ?? true;
    if (onScreen) start();
    else stop();
  });
  observer.observe(root);

  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  let resizeTimer = 0;
  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(refresh, 200);
  }

  // The numeral is sampled from the display face, so wait for it.
  const face = `400 48px ${window.getComputedStyle(canvas).fontFamily}`;
  void document.fonts.ready
    .then(() => document.fonts.load(face, "III"))
    .catch(() => undefined)
    .then(refresh);

  window.addEventListener("pointermove", onPointer, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    window.clearTimeout(resizeTimer);
    observer.disconnect();
    window.removeEventListener("pointermove", onPointer);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    standDown();
  };
}

/**
 * The sand stage: a pinned stretch of scroll where one cloud of sand settles
 * into a shape per stop, and a sandworm crosses between stops.
 *
 * Progressive enhancement over its children, which are ordinary server-rendered
 * sections marked `data-stop`. Until this component has a canvas running it
 * leaves them stacked and readable; with reduced motion or no 2D canvas it
 * never starts. Once running it sets `data-stage="on"` on the section (the CSS
 * pins the stage only then) and `data-active` on the stop that is on show.
 */
export function SandStage({ label, children }: { label: string; children: ReactNode }) {
  const rootRef = useRef<HTMLElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const shapeBox = shapeRef.current;
    const canvas = canvasRef.current;
    if (!root || !shapeBox || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    return runStage({ root, shapeBox, canvas, ctx });
  }, []);

  return (
    <section
      ref={rootRef}
      aria-label={label}
      className={styles.stage}
      style={{ "--stops": STOP_COUNT } as CSSProperties}
    >
      <div className={styles.stagePin}>
        <canvas ref={canvasRef} className={styles.stageCanvas} aria-hidden="true" />
        <div ref={shapeRef} className={styles.stageShape} aria-hidden="true" />
        {children}
      </div>
    </section>
  );
}
