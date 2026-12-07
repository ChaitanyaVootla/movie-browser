/**
 * The Dune hero: the title logo as loose sand, and a sandworm breaching in the
 * empty sand beside it.
 *
 * Reuses the Dune guide's assets as they are: the springs, wind and hand push of
 * `sand-title.tsx`, the worm (`createWorm`, its plate sprites and mouth) and the
 * grain/worm collision of `sand-stage.tsx`, and `rasterise` / `homesFromMask`
 * from `sand-shapes.ts` for the logo mask and the drift the worm rises through.
 *
 * Everything that moves lives in this closure; React never re-renders for it.
 */

import { homesFromMask, rasterise } from "@/components/features/universe/guide/sand-shapes";
import { WORM_SEGMENTS, createWorm, type Worm } from "@/components/features/universe/guide/sand-worm";
import { PHONE_WIDTH, relativeBox, wormRegion, type WormRegion } from "./hero-layout";
import { loadReadableLogo, logoGrains, type Box, type LogoGrains } from "./logo-sand";

const MAX_GRAINS = 10000;
const MAX_GRAINS_PHONE = 6000;
const MAX_DPR = 1.5;
/** Spring that holds a grain to its home, per frame (sand-title.tsx). */
const HOLD = 0.05;
const DRIFT_HOLD = 0.035;
/** Radius, in CSS pixels, of the push around a mouse pointer. */
const POINTER_RADIUS = 110;
/** After the logo has loaded, before the sand takes over from the image. */
const TAKEOVER_MS = 900;
/** The image fades out over this long once the sand is drawn underneath it. */
const HANDOFF_MS = 450;
/** The one slow ambient pass of the worm on desktop, after the takeover. */
const AMBIENT_DELAY_MS = 1600;
const AMBIENT_MS = 9000;
const LOGO_WAIT_MS = 20000;
/** Fastest a grain moves, CSS px per frame. */
const MAX_SPEED = 22;

const BONE: readonly [number, number, number] = [241, 233, 218];
const SAND: readonly [number, number, number] = [227, 192, 141];
/** Coverage steps; a settled grain is drawn at its cell's coverage. */
const ALPHA_STEPS = [0.2, 0.42, 0.66, 0.86, 1] as const;
/**
 * The drift, brightest along its crest and fading into the dark at its ends and
 * its foot. The stage's two sand tones, quieter: it is scenery.
 */
const DRIFT_FILLS = [
  `rgba(${mixRgb(BONE, SAND, 0.35)}, 0.55)`,
  `rgba(${mixRgb(BONE, SAND, 0.6)}, 0.38)`,
  `rgba(${mixRgb(BONE, SAND, 0.85)}, 0.24)`,
  `rgba(${mixRgb(BONE, SAND, 1)}, 0.13)`,
  `rgba(${mixRgb(BONE, SAND, 1)}, 0.06)`,
] as const;

export interface DuneSandParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The skin's own wrapper (skipped when measuring the content). */
  skin: HTMLElement;
  /** The hero's content column. */
  container: HTMLElement;
  /** The hero (`[data-hero-root]`): pointer moves are read here. */
  hero: HTMLElement;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function mixRgb(a: readonly number[], b: readonly number[], t: number): string {
  const c = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `${c(0)}, ${c(1)}, ${c(2)}`;
}

/** Where the worm's path meets the sand, as a share of its patch height (sand-worm.ts: 0.9). */
const SAND_LINE = 0.9;

/** The drift's crest above the sand line at `x` (patch space), 0 outside every span. */
function crestAt(x: number, width: number, height: number, spans: WormRegion["drifts"]) {
  for (const [from, to] of spans) {
    const x0 = from * width;
    const span = (to - from) * width;
    if (span < 8 || x < x0 || x > x0 + span) continue;
    const envelope = Math.pow(Math.sin((Math.PI * (x - x0)) / span), 0.8);
    const crest = height * 0.07 * envelope * (0.7 + 0.3 * Math.sin(x * 0.021 + from * 9));
    return { envelope, crest };
  }
  return { envelope: 0, crest: 0 };
}

/** Sand drifts along the bottom of the worm's patch, one per span: a low dune on the floor. */
function paintDrifts(spans: WormRegion["drifts"]) {
  return (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const line = height * SAND_LINE;
    for (const [from, to] of spans) {
      const x0 = from * width;
      const x1 = to * width;
      if (x1 - x0 < 8) continue;
      ctx.beginPath();
      ctx.moveTo(x0, height);
      for (let x = x0; x <= x1; x += 3) {
        ctx.lineTo(x, line - crestAt(Math.min(x, x1 - 0.01), width, height, spans).crest);
      }
      ctx.lineTo(x1, height);
      ctx.closePath();
      ctx.fill();
    }
  };
}

/**
 * Which of `DRIFT_FILLS` a drift grain gets: bright on the crest, fading at the
 * drift's ends and down toward its foot, with a little noise.
 */
function driftFill(x: number, y: number, width: number, height: number, spans: WormRegion["drifts"]) {
  const { envelope, crest } = crestAt(x, width, height, spans);
  const top = height * SAND_LINE - crest;
  const depth = clamp01((y - top) / Math.max(1, height - top));
  const weight = envelope * (1 - 0.65 * depth) * (0.75 + Math.random() * 0.5);
  return Math.min(DRIFT_FILLS.length - 1, Math.max(0, Math.floor((1 - weight) * DRIFT_FILLS.length)));
}

export function runDuneSand({ canvas, ctx, skin, container, hero }: DuneSandParts): () => void {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  let disposed = false;

  // The hero's logo image, and the readable copy of the same file.
  let logoImg: HTMLImageElement | null = null;
  let copy: HTMLImageElement | null = null;
  /** The shown file (URL and size) the copy was made for. */
  let copySrc = "";
  let restoreOpacity = "";
  let restoreTransition = "";
  let handedOff = false;

  // Layout.
  let width = 0;
  let height = 0;
  let logoBox: Box | null = null;
  let windRange = 300;
  let region: WormRegion | null = null;

  // Grains: [0, logoCount) are the logo, [logoCount, count) the drift.
  let count = 0;
  let logoCount = 0;
  let homeX = new Float32Array(0);
  let homeY = new Float32Array(0);
  let posX = new Float32Array(0);
  let posY = new Float32Array(0);
  let velX = new Float32Array(0);
  let velY = new Float32Array(0);
  let seed = new Float32Array(0);
  /** Logo grains are stored grouped by fill; `buckets` holds each group's end. */
  let buckets: { end: number; fill: string }[] = [];
  /** The same for the drift (absolute indices). */
  let driftBuckets: { end: number; fill: string }[] = [];
  let logoCell = 1;
  let driftSize = 2;

  // The worm, drawn into its own patch and copied over.
  let worm: Worm | null = null;
  let wormCanvas: HTMLCanvasElement | null = null;
  let wormCtx: CanvasRenderingContext2D | null = null;
  const wormPrevX = new Float32Array(WORM_SEGMENTS);
  const wormPrevY = new Float32Array(WORM_SEGMENTS);
  const wormVelX = new Float32Array(WORM_SEGMENTS);
  const wormVelY = new Float32Array(WORM_SEGMENTS);
  let wormPlaced = false;
  let wormT = 0;
  let ambientStart = -1;
  let ambientTimer = 0;

  let pointerX = -9999;
  let pointerY = -9999;
  let frame = 0;
  let running = false;
  let built = false;
  let onScreen = true;
  let frameMs = 0;
  let frames = 0;

  function phone(): boolean {
    return window.innerWidth < PHONE_WIDTH;
  }

  /** The worm's position (0 to 1 across its patch) that the page scroll asks for. */
  function scrollT(scroll: number): number {
    if (phone()) return (scroll - windRange * 0.25) / windRange;
    return scroll / Math.max(200, height * 0.7);
  }

  /** Measure, and lay out grains, drift and worm for this size. */
  function layout(): boolean {
    if (!logoImg || !copy) return false;
    const origin = canvas.getBoundingClientRect();
    const logoRect = logoImg.getBoundingClientRect();
    const nextWidth = Math.round(origin.width);
    const nextHeight = Math.round(origin.height);
    if (nextWidth < 1 || nextHeight < 1 || logoRect.width < 4 || logoRect.height < 4) return false;
    const box = relativeBox(logoRect, origin);

    // Only the logo moved (content streamed in under it): carry the sand along.
    if (
      built &&
      logoBox &&
      nextWidth === width &&
      nextHeight === height &&
      Math.abs(box.width - logoBox.width) < 0.5 &&
      Math.abs(box.height - logoBox.height) < 0.5
    ) {
      const dx = box.left - logoBox.left;
      const dy = box.top - logoBox.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return true;
      const snapX = Math.round(dx * dpr) / dpr;
      const snapY = Math.round(dy * dpr) / dpr;
      for (let i = 0; i < logoCount; i += 1) {
        homeX[i] += snapX;
        homeY[i] += snapY;
        posX[i] += snapX;
        posY[i] += snapY;
      }
      logoBox = { ...box, left: logoBox.left + snapX, top: logoBox.top + snapY };
      placeWorm(origin);
      return true;
    }

    const cap = nextWidth < PHONE_WIDTH ? MAX_GRAINS_PHONE : MAX_GRAINS;
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    windRange = Math.min(420, Math.max(180, (logoRect.bottom + window.scrollY) * 0.95));

    // The worm's patch and the drift it rises through.
    region = wormRegion(width, height, box, container, hero, [skin, logoImg], origin);
    let drift: { x: Float32Array; y: Float32Array; spacing: number } | null = null;
    if (region) {
      const mask = rasterise(
        paintDrifts(region.drifts),
        Math.round(region.width),
        Math.round(region.height),
        "sans-serif"
      );
      const driftCap = width < PHONE_WIDTH ? 900 : 2600;
      const driftCount = mask ? Math.min(driftCap, Math.round(mask.area / (2.7 * 2.7))) : 0;
      if (mask && driftCount > 0) drift = homesFromMask(mask, driftCount, region.left, region.top);
    }
    const driftCount = drift ? drift.x.length : 0;

    const logo: LogoGrains | null = logoGrains(copy, box, dpr, cap - driftCount);
    if (!logo) return false;
    logoBox = logo.box;
    logoCell = logo.cell;
    logoCount = logo.count;
    count = logoCount + driftCount;
    driftSize = Math.max(1, Math.round(1.3 * dpr));

    // A light logo becomes bone-white sand flecked with gold; a coloured one keeps its colour.
    const [r, g, b] = logo.rgb;
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62;
    const main = light ? mixRgb(BONE, logo.rgb, 0.25) : mixRgb(logo.rgb, BONE, 0.12);
    const fleck = light ? mixRgb(SAND, BONE, 0.3) : mixRgb(logo.rgb, SAND, 0.35);

    homeX = new Float32Array(count);
    homeY = new Float32Array(count);
    posX = new Float32Array(count);
    posY = new Float32Array(count);
    velX = new Float32Array(count);
    velY = new Float32Array(count);
    seed = new Float32Array(count);

    // Group the logo's grains by fill (tone x coverage step), so a frame sets
    // each fill once.
    const groups = ALPHA_STEPS.length * 2;
    const groupOf = new Uint8Array(logoCount);
    const sizes = new Uint32Array(groups);
    const seeds = new Float32Array(logoCount);
    for (let i = 0; i < logoCount; i += 1) {
      const s = Math.random();
      seeds[i] = s;
      const alpha = logo.coverage[i] * (0.9 + 0.1 * s);
      let step = 0;
      while (step < ALPHA_STEPS.length - 1 && alpha > (ALPHA_STEPS[step] + ALPHA_STEPS[step + 1]) / 2) step += 1;
      const tone = s < 0.74 ? 0 : 1;
      const group = tone * ALPHA_STEPS.length + step;
      groupOf[i] = group;
      sizes[group] += 1;
    }
    const cursor = new Uint32Array(groups);
    buckets = [];
    let end = 0;
    for (let group = 0; group < groups; group += 1) {
      cursor[group] = end;
      end += sizes[group];
      const tone = group < ALPHA_STEPS.length ? main : fleck;
      const alpha = ALPHA_STEPS[group % ALPHA_STEPS.length];
      buckets.push({ end, fill: `rgba(${tone}, ${alpha})` });
    }
    for (let i = 0; i < logoCount; i += 1) {
      const slot = cursor[groupOf[i]]++;
      homeX[slot] = logo.x[i];
      homeY[slot] = logo.y[i];
      seed[slot] = seeds[i];
    }
    // The drift, grouped by fill the same way.
    driftBuckets = [];
    if (drift && region) {
      const fills = new Uint8Array(driftCount);
      const per = new Uint32Array(DRIFT_FILLS.length);
      for (let i = 0; i < driftCount; i += 1) {
        const fill = driftFill(
          drift.x[i] - region.left,
          drift.y[i] - region.top,
          region.width,
          region.height,
          region.drifts
        );
        fills[i] = fill;
        per[fill] += 1;
      }
      const at = new Uint32Array(DRIFT_FILLS.length);
      let next = logoCount;
      DRIFT_FILLS.forEach((fill, k) => {
        at[k] = next;
        next += per[k];
        driftBuckets.push({ end: next, fill });
      });
      for (let i = 0; i < driftCount; i += 1) {
        const slot = at[fills[i]]++;
        homeX[slot] = drift.x[i];
        homeY[slot] = drift.y[i];
        seed[slot] = Math.random();
      }
    }
    // Start at home: the swap from the image to sand is invisible.
    posX.set(homeX);
    posY.set(homeY);

    worm = region ? createWorm(Math.round(region.width), Math.round(region.height), dpr) : null;
    if (worm && region) {
      wormCanvas = wormCanvas ?? document.createElement("canvas");
      wormCanvas.width = Math.round(region.width * dpr);
      wormCanvas.height = Math.round(region.height * dpr);
      wormCtx = wormCanvas.getContext("2d");
    }
    wormPlaced = false;
    built = true;
    if (process.env.NODE_ENV !== "production") {
      canvas.dataset.stats = `${logoCount}+${driftCount} grains, cell ${logoCell}`;
    }
    return true;
  }

  /**
   * The worm's patch follows the logo and the content column. When it moved,
   * lay everything out again (the drift sits on the patch).
   */
  function placeWorm(origin: DOMRect) {
    if (!logoImg || !logoBox) return;
    const next = wormRegion(width, height, logoBox, container, hero, [skin, logoImg], origin);
    const moved =
      !next ||
      !region ||
      Math.abs(next.left - region.left) > 2 ||
      Math.abs(next.top - region.top) > 2 ||
      Math.abs(next.width - region.width) > 2 ||
      Math.abs(next.height - region.height) > 2;
    if (moved && (next || region)) built = false;
  }

  function tick(now: number) {
    if (!running) return;
    frame = window.requestAnimationFrame(tick);
    const started = performance.now();

    const scroll = window.scrollY;
    const wind = clamp01(scroll / windRange);
    const hold = HOLD * (1 - wind) * (1 - wind);
    const driftHold = DRIFT_HOLD * (1 - 0.5 * wind);

    // The worm: an ambient pass after load, otherwise wherever the scroll puts it.
    let target = scrollT(scroll);
    if (ambientStart >= 0) {
      if (scroll > 4) {
        ambientStart = -1;
      } else {
        const t = (now - ambientStart) / AMBIENT_MS;
        if (t >= 1) {
          ambientStart = -1;
          wormT = target; // both ends are off the patch: no jump
        } else {
          target = t;
        }
      }
    }
    const outside = (t: number) => t <= 0.001 || t >= 0.999;
    if (outside(wormT) && outside(target)) wormT = target;
    else wormT += (target - wormT) * 0.12;
    if (Math.abs(target - wormT) < 1e-4) wormT = target;

    let wormOn = false;
    let wormLeft = 0;
    let wormRight = 0;
    let wormTop = 0;
    let wormBottom = 0;
    if (worm && region && wormT > 0 && wormT < 1) {
      worm.place(wormT, region.direction);
      wormOn = true;
      wormLeft = Infinity;
      wormTop = Infinity;
      wormRight = -Infinity;
      wormBottom = -Infinity;
      const reach = worm.radius * 1.2;
      for (let j = 0; j < WORM_SEGMENTS; j += 1) {
        const sx = worm.x[j] + region.left;
        const sy = worm.y[j] + region.top;
        wormVelX[j] = wormPlaced ? Math.min(40, Math.max(-40, sx - wormPrevX[j])) : 0;
        wormVelY[j] = wormPlaced ? Math.min(40, Math.max(-40, sy - wormPrevY[j])) : 0;
        wormPrevX[j] = sx;
        wormPrevY[j] = sy;
        wormLeft = Math.min(wormLeft, sx - reach);
        wormRight = Math.max(wormRight, sx + reach);
        wormTop = Math.min(wormTop, sy - reach);
        wormBottom = Math.max(wormBottom, sy + reach);
      }
      wormPlaced = true;
    } else {
      wormPlaced = false;
    }

    const pointerSq = POINTER_RADIUS * POINTER_RADIUS;
    const offRight = width + 60;
    let moving = 0;

    // One grain: spring home, wind, the hand, the worm.
    const step = (i: number, k: number, gust: number, sway: number): boolean => {
      const s = seed[i];
      let px = posX[i];
      let py = posY[i];
      // Each grain has its own stiffness, so the sand gathers over a moment.
      const grip = k * (0.6 + s * 0.8);
      let ax = (homeX[i] - px) * grip;
      let ay = (homeY[i] - py) * grip;
      if (gust > 0) {
        ax += gust * (0.5 + s * 1.3);
        ay += gust * (Math.sin(now * 0.0016 + s * 40) * sway - 0.12);
      }

      const dx = px - pointerX;
      const dy = py - pointerY;
      const distSq = dx * dx + dy * dy;
      if (distSq < pointerSq && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        const push = (1 - dist / POINTER_RADIUS) * 2.6;
        ax += (dx / dist) * push;
        ay += (dy / dist) * push;
      }

      if (worm && wormOn && region && px > wormLeft && px < wormRight && py > wormTop && py < wormBottom) {
        for (let j = 0; j < WORM_SEGMENTS; j += 2) {
          const reach = worm.r[j] * 1.2;
          const wx = px - (worm.x[j] + region.left);
          const wy = py - (worm.y[j] + region.top);
          const wSq = wx * wx + wy * wy;
          if (wSq < reach * reach) {
            const dist = Math.sqrt(wSq) + 0.01;
            const push = 1 - dist / reach;
            ax += (wx / dist) * push * 1.3 + wormVelX[j] * push * 0.12;
            ay += (wy / dist) * push * 1.3 + wormVelY[j] * push * 0.12;
          }
        }
      }

      // Close to home the sand stops quickly instead of trembling there.
      const near = k > 0 && Math.abs(homeX[i] - px) + Math.abs(homeY[i] - py) < 4;
      const drag = near ? 0.72 : 0.86;
      let vx = (velX[i] + ax) * drag;
      let vy = (velY[i] + ay) * drag;
      // Sand blown back in streams home; it never jumps the gap in one frame.
      if (vx > MAX_SPEED) vx = MAX_SPEED;
      else if (vx < -MAX_SPEED) vx = -MAX_SPEED;
      if (vy > MAX_SPEED) vy = MAX_SPEED;
      else if (vy < -MAX_SPEED) vy = -MAX_SPEED;
      px += vx;
      py += vy;
      // Sand the wind has carried off the right edge waits there, spread out.
      const wall = offRight + s * 160;
      if (px > wall) {
        px = wall;
        vx = 0;
      }
      if (py < -120) py = -120;
      else if (py > height + 120) py = height + 120;

      // Settled: snap to the cell so the logo stays pixel-sharp.
      const settled =
        k > 0 &&
        Math.abs(homeX[i] - px) < 0.25 &&
        Math.abs(homeY[i] - py) < 0.25 &&
        Math.abs(vx) < 0.08 &&
        Math.abs(vy) < 0.08;
      if (settled) {
        px = homeX[i];
        py = homeY[i];
        vx = 0;
        vy = 0;
      } else if (Math.abs(vx) + Math.abs(vy) > 0.02) {
        moving += 1;
      }
      velX[i] = vx;
      velY[i] = vy;
      posX[i] = px;
      posY[i] = py;
      return Math.abs(homeX[i] - px) < 0.35 && Math.abs(homeY[i] - py) < 0.35;
    };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // The worm first: the drift and the logo sit in front of it.
    if (worm && wormOn && region && wormCanvas && wormCtx) {
      const w = wormCanvas.width;
      const h = wormCanvas.height;
      wormCtx.setTransform(1, 0, 0, 1, 0, 0);
      wormCtx.globalCompositeOperation = "source-over";
      wormCtx.clearRect(0, 0, w, h);
      worm.draw(wormCtx);
      // Into the sand: the body fades out under the drift line and at the patch ends.
      wormCtx.globalCompositeOperation = "destination-out";
      const under = wormCtx.createLinearGradient(0, h * 0.84, 0, h * 0.93);
      under.addColorStop(0, "rgba(0, 0, 0, 0)");
      under.addColorStop(1, "rgba(0, 0, 0, 1)");
      wormCtx.fillStyle = under;
      wormCtx.fillRect(0, 0, w, h);
      const sides = wormCtx.createLinearGradient(0, 0, w, 0);
      sides.addColorStop(0, "rgba(0, 0, 0, 1)");
      sides.addColorStop(0.035, "rgba(0, 0, 0, 0)");
      sides.addColorStop(0.965, "rgba(0, 0, 0, 0)");
      sides.addColorStop(1, "rgba(0, 0, 0, 1)");
      wormCtx.fillStyle = sides;
      wormCtx.fillRect(0, 0, w, h);
      wormCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(wormCanvas, Math.round(region.left * dpr), Math.round(region.top * dpr));
    }

    // The drift.
    let i = logoCount;
    for (const bucket of driftBuckets) {
      ctx.fillStyle = bucket.fill;
      for (; i < bucket.end; i += 1) {
        step(i, driftHold, wind * 0.3, 0.3);
        ctx.fillRect(posX[i] * dpr, posY[i] * dpr, driftSize, driftSize);
      }
    }

    // The logo.
    const loose = Math.max(logoCell, Math.round(1.5 * dpr));
    i = 0;
    for (const bucket of buckets) {
      ctx.fillStyle = bucket.fill;
      for (; i < bucket.end; i += 1) {
        if (step(i, hold, wind, 0.45)) {
          ctx.fillRect(Math.round(posX[i] * dpr), Math.round(posY[i] * dpr), logoCell, logoCell);
        } else {
          ctx.fillRect(posX[i] * dpr, posY[i] * dpr, loose, loose);
        }
      }
    }

    frameMs = frameMs * 0.95 + (performance.now() - started) * 0.05;
    frames += 1;
    if (process.env.NODE_ENV !== "production" && frames % 60 === 0) {
      canvas.dataset.stats = `${logoCount}+${count - logoCount} grains, cell ${logoCell}, ${frameMs.toFixed(2)} ms/frame`;
    }

    // Nothing left to move: stop until the pointer, the scroll or the worm wakes it.
    if (moving === 0 && wind === 0 && !wormOn && ambientStart < 0) stop();
  }

  function start() {
    if (running || !built || !onScreen || document.hidden || disposed) return;
    running = true;
    frame = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(frame);
  }

  function handOff() {
    if (handedOff || !logoImg) return;
    handedOff = true;
    canvas.dataset.ready = "true";
    restoreOpacity = logoImg.style.opacity;
    restoreTransition = logoImg.style.transition;
    // Still in the DOM (and the accessibility tree), just not painted.
    logoImg.style.transition = `opacity ${HANDOFF_MS}ms ease`;
    logoImg.style.opacity = "0";
    if (!phone() && window.scrollY < 4) {
      ambientTimer = window.setTimeout(() => {
        if (disposed || window.scrollY > 4) return;
        ambientStart = performance.now();
        start();
      }, AMBIENT_DELAY_MS);
    }
  }

  function giveBack() {
    if (!handedOff || !logoImg) return;
    logoImg.style.opacity = restoreOpacity;
    logoImg.style.transition = restoreTransition;
    handedOff = false;
    delete canvas.dataset.ready;
  }

  function currentLogo(): HTMLImageElement | null {
    const img = hero.querySelector<HTMLImageElement>('[data-testid="hero-logo"] img');
    return img && img.complete && img.naturalWidth > 0 && img.currentSrc ? img : null;
  }

  /** Find the logo, load a readable copy, lay out, and take over. */
  /** Show the page as it is: the image back, the canvas empty. */
  function standDown() {
    giveBack();
    stop();
    built = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function refresh() {
    if (disposed) return;
    const img = currentLogo();
    if (!img) {
      // The logo changed to text, or is gone.
      standDown();
      return;
    }
    if (img !== logoImg) {
      giveBack();
      logoImg = img;
      built = false;
    }
    // A different file, or the same URL now showing a different image. Asked
    // once per file shown: a copy of another version is kept, not re-fetched
    // on every layout change (that made the sand flip between versions).
    const shownKey = `${img.currentSrc}|${img.naturalWidth}x${img.naturalHeight}`;
    if (shownKey !== copySrc) {
      copySrc = shownKey;
      copy = await loadReadableLogo(img);
      if (disposed) return;
      built = false;
    }
    if (!copy || !layout() || (!built && !layout())) {
      standDown();
      return;
    }
    // Draw under the image, then let the image go. Off screen or in a hidden
    // tab the first frame waits until it can be seen, and so does the reader.
    stop();
    start();
    handOff();
  }

  let refreshTimer = 0;
  let refreshing = false;
  let refreshAgain = false;
  function scheduleRefresh(delay = 160) {
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      // One at a time: the logo copy loads asynchronously.
      if (refreshing) {
        refreshAgain = true;
        return;
      }
      refreshing = true;
      void refresh().finally(() => {
        refreshing = false;
        if (refreshAgain && !disposed) {
          refreshAgain = false;
          scheduleRefresh(0);
        }
      });
    }, delay);
  }

  // Wait for the logo image, then give the page a moment to settle.
  const waitStarted = performance.now();
  let waitTimer = 0;
  function waitForLogo() {
    if (disposed) return;
    if (currentLogo()) {
      scheduleRefresh(TAKEOVER_MS);
      return;
    }
    if (performance.now() - waitStarted < LOGO_WAIT_MS) waitTimer = window.setTimeout(waitForLogo, 300);
  }
  waitForLogo();

  function onPointer(event: PointerEvent) {
    // A finger is busy scrolling; only a mouse gets to play with the sand.
    if (event.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    pointerX = event.clientX - box.left;
    pointerY = event.clientY - box.top;
    start();
  }
  function onLeave() {
    pointerX = -9999;
    pointerY = -9999;
    start();
  }
  function onScroll() {
    start();
  }
  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0]?.isIntersecting ?? true;
    if (onScreen) start();
    else stop();
  });
  io.observe(canvas);

  // Content streaming in under the logo moves it; a new logo file replaces it.
  const ro = new ResizeObserver(() => {
    if (built || handedOff) scheduleRefresh();
  });
  ro.observe(container);
  const mo = new MutationObserver(() => {
    if (built || handedOff) scheduleRefresh();
  });
  // The whole column: the logo element is replaced as it moves from its
  // skeleton to the CDN file, or on to TMDB's when the CDN has none.
  mo.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });

  function onResize() {
    built = false;
    scheduleRefresh(220);
  }

  hero.addEventListener("pointermove", onPointer, { passive: true });
  hero.addEventListener("pointerleave", onLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(refreshTimer);
    window.clearTimeout(waitTimer);
    window.clearTimeout(ambientTimer);
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    hero.removeEventListener("pointermove", onPointer);
    hero.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    giveBack();
  };
}
