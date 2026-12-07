/**
 * The Dune hero: the title logo as loose sand, and a sandworm breaching in the
 * empty sand beside it.
 *
 * Reuses the Dune guide's assets as they are: the springs, wind and hand push of
 * `sand-title.tsx`, the worm (`createWorm`, its plate sprites and mouth) and the
 * grain/worm collision of `sand-stage.tsx`, and `rasterise` / `homesFromMask`
 * from `sand-shapes.ts` for the logo mask and the drift the worm rises through.
 *
 * Cost model (it shares the page with the title's own air effects):
 * - at rest nothing runs: the real logo image is shown, the drift is a cached
 *   layer, and the frame loop is stopped. Scroll, a mouse near the sand, or the
 *   worm wakes it; it stops again once every grain is still;
 * - at most 60 frames a second, on a canvas at device-pixel ratio 1;
 * - each frame steps only the sand that can move, and draws each tone as one
 *   path;
 * - nothing in the frame loop, the scroll handler or the pointer handler reads
 *   layout: positions are measured when the layout changes, and cached.
 *
 * Everything that moves lives in this closure; React never re-renders for it.
 */

import { homesFromMask, rasterise } from "@/components/features/universe/guide/sand-shapes";
import {
  WORM_SEGMENTS,
  createWorm,
  type Worm,
} from "@/components/features/universe/guide/sand-worm";
import { BONE, DRIFT_FILLS, SAND, clamp01, driftFill, mixRgb, paintDrifts } from "./drift";
import {
  EMPTY_SET,
  POINTER_RADIUS,
  drawSet,
  grainSet,
  shiftSet,
  stepSet,
  type Forces,
  type GrainSet,
  type WormBody,
} from "./grains";
import { PHONE_WIDTH, relativeBox, wormRegion, type WormRegion } from "./hero-layout";
import { loadReadableLogo, logoGrains, type Box } from "./logo-sand";

const MAX_GRAINS = 10000;
const MAX_GRAINS_PHONE = 6000;
const DRIFT_CAP = 2600;
/** Spring that holds a grain to its home, per frame (sand-title.tsx). */
const HOLD = 0.05;
const DRIFT_HOLD = 0.035;
/** After the logo has loaded, before the sand is ready to take over. */
const TAKEOVER_MS = 900;
/** The one slow ambient pass of the worm on desktop, after the takeover. */
const AMBIENT_DELAY_MS = 1600;
const AMBIENT_MS = 9000;
const LOGO_WAIT_MS = 20000;
/** 60 fps at most, whatever the display's refresh rate. */
const FRAME_MS = 1000 / 60;
/** Once the scroll stops, the wind's sway dies down over this long, and the sand comes to rest. */
const SWAY_HOLD_MS = 300;
const SWAY_FADE_MS = 1200;
/** Coverage steps; a settled grain is drawn at its cell's coverage. */
const ALPHA_STEPS = [0.2, 0.42, 0.66, 0.86, 1] as const;

export interface DuneSandParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The skin's own wrapper (skipped when measuring the content). */
  skin: HTMLElement;
  /** The hero's content column. */
  container: HTMLElement;
  /** The hero (`[data-hero-root]`): pointer moves are read here. */
  hero: HTMLElement;
  /** Authored desktop grain cap (phones get 60% of it); omitted = today's cap. */
  grainCap?: number;
}

/** Development counters, read by the perf checks (`window.__dune`). */
interface DuneDebug {
  frames: number;
  workMs: number;
  refreshes: number;
  logoBuilds: number;
  sceneBuilds: number;
}

function near(box: Box | null, x: number, y: number, margin: number): boolean {
  return (
    !!box &&
    x > box.left - margin &&
    x < box.left + box.width + margin &&
    y > box.top - margin &&
    y < box.top + box.height + margin
  );
}

export function runDuneSand({ canvas, ctx, skin, container, hero, grainCap }: DuneSandParts): () => void {
  let disposed = false;
  const debug: DuneDebug | null =
    process.env.NODE_ENV !== "production"
      ? { frames: 0, workMs: 0, refreshes: 0, logoBuilds: 0, sceneBuilds: 0 }
      : null;
  if (debug) (window as Window & { __dune?: DuneDebug }).__dune = debug;

  // The hero's logo image, and the readable copy of the same file.
  let logoImg: HTMLImageElement | null = null;
  let copy: HTMLImageElement | null = null;
  /** The shown file (URL and size) the copy was made for. */
  let copySrc = "";
  let restoreOpacity = "";
  let restoreTransition = "";
  let handedOff = false;
  /** The real image is showing (the sand is at rest and not drawn). */
  let imageShown = true;

  // Cached geometry, canvas space (CSS px; the canvas is drawn at ratio 1).
  let width = 0;
  let height = 0;
  let pageX = 0;
  let pageY = 0;
  let logoBox: Box | null = null;
  let windRange = 300;
  let region: WormRegion | null = null;

  let logo: GrainSet = EMPTY_SET;
  let logoCell = 1;
  let drift: GrainSet = EMPTY_SET;
  /** The drift at rest, drawn once. */
  let driftLayer: HTMLCanvasElement | null = null;

  // The worm, drawn into its own patch and copied over.
  let worm: Worm | null = null;
  let wormKey = "";
  let wormCanvas: HTMLCanvasElement | null = null;
  let wormCtx: CanvasRenderingContext2D | null = null;
  let wormUnder: CanvasGradient | null = null;
  let wormSides: CanvasGradient | null = null;
  const body: WormBody = {
    count: WORM_SEGMENTS,
    x: new Float32Array(WORM_SEGMENTS),
    y: new Float32Array(WORM_SEGMENTS),
    r: new Float32Array(WORM_SEGMENTS),
    velX: new Float32Array(WORM_SEGMENTS),
    velY: new Float32Array(WORM_SEGMENTS),
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  };
  let wormPlaced = false;
  let wormT = 0;
  let ambientStart = -1;
  let ambientTimer = 0;

  let pointerX = -9999;
  let pointerY = -9999;
  let pointerNearLogo = false;
  let pointerNearDrift = false;
  let frame = 0;
  let lastFrame = -Infinity;
  let lastScroll = -1;
  let lastScrollChange = 0;
  let running = false;
  let built = false;
  let onScreen = true;

  const forces: Forces = {
    hold: 0,
    gust: 0,
    sway: 0,
    now: 0,
    pointerX: -9999,
    pointerY: -9999,
    worm: null,
    wall: 0,
    ceiling: -120,
    floor: 0,
  };

  function phone(): boolean {
    return width < PHONE_WIDTH;
  }

  /** The worm's position (0 to 1 across its patch) that the page scroll asks for. */
  function scrollT(scroll: number): number {
    if (phone()) return (scroll - windRange * 0.25) / windRange;
    return scroll / Math.max(200, height * 0.7);
  }

  function showImage(show: boolean) {
    if (!logoImg || show === imageShown) return;
    imageShown = show;
    logoImg.style.opacity = show ? restoreOpacity : "0";
  }

  /** The logo's grains, for the logo at `box`. Heavy: only when its size changes. */
  function buildLogo(image: HTMLImageElement, box: Box, cap: number): boolean {
    const grains = logoGrains(image, box, 1, cap);
    if (!grains) return false;
    if (debug) debug.logoBuilds += 1;
    // A light logo becomes bone-white sand flecked with gold; a coloured one
    // keeps its colour. Close to the logo's own colour, so the hand-over from
    // the image to the sand is not seen.
    const [r, g, b] = grains.rgb;
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62;
    const main = light ? mixRgb(grains.rgb, BONE, 0.3) : mixRgb(grains.rgb, BONE, 0.12);
    const fleck = light ? mixRgb(SAND, BONE, 0.3) : mixRgb(grains.rgb, SAND, 0.35);
    const fills = [
      ...ALPHA_STEPS.map((a) => `rgba(${main}, ${a})`),
      ...ALPHA_STEPS.map((a) => `rgba(${fleck}, ${a})`),
    ];
    const seeds = new Float32Array(grains.count);
    const groupOf = new Uint8Array(grains.count);
    for (let i = 0; i < grains.count; i += 1) {
      const s = Math.random();
      seeds[i] = s;
      const alpha = grains.coverage[i] * (0.9 + 0.1 * s);
      let step = 0;
      while (
        step < ALPHA_STEPS.length - 1 &&
        alpha > (ALPHA_STEPS[step] + ALPHA_STEPS[step + 1]) / 2
      ) {
        step += 1;
      }
      groupOf[i] = (s < 0.74 ? 0 : ALPHA_STEPS.length) + step;
    }
    logo = grainSet(grains.x, grains.y, seeds, groupOf, fills);
    logoCell = grains.cell;
    logoBox = grains.box;
    return true;
  }

  /** The worm's patch, its drift (and the drift's resting layer), and the worm. */
  function buildScene(next: WormRegion | null) {
    if (debug) debug.sceneBuilds += 1;
    region = next
      ? {
          ...next,
          left: Math.round(next.left),
          top: Math.round(next.top),
          width: Math.round(next.width),
          height: Math.round(next.height),
        }
      : null;
    drift = EMPTY_SET;
    driftLayer = null;
    worm = null;
    wormPlaced = false;
    if (!region) return;

    const mask = rasterise(paintDrifts(region.drifts), region.width, region.height, "sans-serif");
    const count = mask ? Math.min(DRIFT_CAP, Math.round(mask.area / (2.7 * 2.7))) : 0;
    if (mask && count > 0) {
      const homes = homesFromMask(mask, count, region.left, region.top);
      const groupOf = new Uint8Array(count);
      const seeds = new Float32Array(count);
      for (let i = 0; i < count; i += 1) {
        seeds[i] = Math.random();
        groupOf[i] = driftFill(
          homes.x[i] - region.left,
          homes.y[i] - region.top,
          region.width,
          region.height,
          region.drifts
        );
      }
      drift = grainSet(homes.x, homes.y, seeds, groupOf, DRIFT_FILLS);
      // Rounded homes, so the layer and the live grains land on the same pixels.
      for (let i = 0; i < drift.count; i += 1) {
        drift.homeX[i] = Math.round(drift.homeX[i]);
        drift.homeY[i] = Math.round(drift.homeY[i]);
      }
      drift.posX.set(drift.homeX);
      drift.posY.set(drift.homeY);
      driftLayer = document.createElement("canvas");
      driftLayer.width = region.width;
      driftLayer.height = region.height;
      const layerCtx = driftLayer.getContext("2d");
      if (layerCtx) {
        layerCtx.translate(-region.left, -region.top);
        drawSet(layerCtx, drift, 1, 1, Infinity);
      } else {
        driftLayer = null;
      }
    }

    // Sprites are painted for the worm's radius: keep them while the patch keeps its size.
    const key = `${region.width}x${region.height}`;
    if (key !== wormKey || !worm) {
      worm = createWorm(region.width, region.height, 1);
      wormKey = key;
      wormCanvas = document.createElement("canvas");
      wormCanvas.width = region.width;
      wormCanvas.height = region.height;
      wormCtx = wormCanvas.getContext("2d");
      if (wormCtx) {
        const h = region.height;
        wormUnder = wormCtx.createLinearGradient(0, h * 0.84, 0, h * 0.93);
        wormUnder.addColorStop(0, "rgba(0, 0, 0, 0)");
        wormUnder.addColorStop(1, "rgba(0, 0, 0, 1)");
        wormSides = wormCtx.createLinearGradient(0, 0, region.width, 0);
        wormSides.addColorStop(0, "rgba(0, 0, 0, 1)");
        wormSides.addColorStop(0.035, "rgba(0, 0, 0, 0)");
        wormSides.addColorStop(0.965, "rgba(0, 0, 0, 0)");
        wormSides.addColorStop(1, "rgba(0, 0, 0, 1)");
      }
    }
  }

  function sameRegion(a: WormRegion | null, b: WormRegion | null): boolean {
    if (!a || !b) return a === b;
    return (
      Math.abs(a.left - b.left) <= 2 &&
      Math.abs(a.top - b.top) <= 2 &&
      Math.abs(a.width - b.width) <= 2 &&
      Math.abs(a.height - b.height) <= 2
    );
  }

  /**
   * Measure (the only place that reads layout) and bring the sand, drift and
   * worm in line with it, rebuilding only what changed.
   */
  function layout(): boolean {
    if (!logoImg || !copy) return false;
    const origin = canvas.getBoundingClientRect();
    const logoRect = logoImg.getBoundingClientRect();
    const nextWidth = Math.round(origin.width);
    const nextHeight = Math.round(origin.height);
    if (nextWidth < 1 || nextHeight < 1 || logoRect.width < 4 || logoRect.height < 4) return false;
    const resized = nextWidth !== width || nextHeight !== height;
    if (resized) {
      width = nextWidth;
      height = nextHeight;
      canvas.width = width;
      canvas.height = height;
    }
    pageX = origin.left + window.scrollX;
    pageY = origin.top + window.scrollY;
    windRange = Math.min(420, Math.max(180, (logoRect.bottom + window.scrollY) * 0.95));
    const box = relativeBox(logoRect, origin);

    const next = wormRegion(width, height, box, container, hero, [skin, logoImg], origin);
    const sceneChanged = resized || !built || !sameRegion(next, region);
    const driftCount = next ? DRIFT_CAP : 0;
    const desktopCap = grainCap ?? MAX_GRAINS;
    const phoneCap = Math.round(desktopCap * (MAX_GRAINS_PHONE / MAX_GRAINS));
    // The drift takes its share first; the logo always keeps a few hundred grains.
    const cap = Math.max(500, (width < PHONE_WIDTH ? phoneCap : desktopCap) - driftCount);

    const logoResized =
      !built ||
      !logoBox ||
      Math.abs(box.width - logoBox.width) >= 0.5 ||
      Math.abs(box.height - logoBox.height) >= 0.5;
    if (logoResized) {
      if (!buildLogo(copy, box, cap)) return false;
    } else if (logoBox) {
      // Only moved (content streamed in under it): carry the sand along.
      const dx = Math.round(box.left - logoBox.left);
      const dy = Math.round(box.top - logoBox.top);
      if (dx !== 0 || dy !== 0) {
        shiftSet(logo, dx, dy);
        logoBox = { ...logoBox, left: logoBox.left + dx, top: logoBox.top + dy };
      }
    }
    if (sceneChanged) buildScene(next);

    built = true;
    if (debug) canvas.dataset.stats = `${logo.count}+${drift.count} grains, cell ${logoCell}`;
    return true;
  }

  function placeWorm(): boolean {
    if (!worm || !region) return false;
    worm.place(wormT, region.direction);
    const reach = worm.radius * 1.2;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (let j = 0; j < WORM_SEGMENTS; j += 1) {
      const sx = worm.x[j] + region.left;
      const sy = worm.y[j] + region.top;
      body.velX[j] = wormPlaced ? Math.min(40, Math.max(-40, sx - body.x[j])) : 0;
      body.velY[j] = wormPlaced ? Math.min(40, Math.max(-40, sy - body.y[j])) : 0;
      body.x[j] = sx;
      body.y[j] = sy;
      body.r[j] = worm.r[j];
      left = Math.min(left, sx - reach);
      right = Math.max(right, sx + reach);
      top = Math.min(top, sy - reach);
      bottom = Math.max(bottom, sy + reach);
    }
    body.left = left;
    body.top = top;
    body.right = right;
    body.bottom = bottom;
    wormPlaced = true;
    return true;
  }

  function drawWorm() {
    if (!worm || !region || !wormCanvas || !wormCtx) return;
    const w = wormCanvas.width;
    const h = wormCanvas.height;
    wormCtx.setTransform(1, 0, 0, 1, 0, 0);
    wormCtx.globalCompositeOperation = "source-over";
    wormCtx.clearRect(0, 0, w, h);
    worm.draw(wormCtx);
    // Into the sand: the body fades out under the drift line and at the patch ends.
    wormCtx.globalCompositeOperation = "destination-out";
    if (wormUnder) {
      wormCtx.fillStyle = wormUnder;
      wormCtx.fillRect(0, 0, w, h);
    }
    if (wormSides) {
      wormCtx.fillStyle = wormSides;
      wormCtx.fillRect(0, 0, w, h);
    }
    wormCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(wormCanvas, region.left, region.top);
  }

  function tick(now: number) {
    if (!running) return;
    frame = window.requestAnimationFrame(tick);
    // 60 fps at most: on a faster display, skip the frames in between.
    if (now - lastFrame < FRAME_MS - 2) return;
    lastFrame = now;
    const started = debug ? performance.now() : 0;

    const scroll = window.scrollY;
    if (scroll !== lastScroll) {
      lastScroll = scroll;
      lastScrollChange = now;
    }
    const wind = clamp01(scroll / windRange);
    const sway = clamp01(1 - (now - lastScrollChange - SWAY_HOLD_MS) / SWAY_FADE_MS);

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
    const before = wormT;
    const outside = wormT <= 0.001 || wormT >= 0.999;
    if (outside && (target <= 0.001 || target >= 0.999)) wormT = target;
    else wormT += (target - wormT) * 0.12;
    if (Math.abs(target - wormT) < 1e-4) wormT = target;
    const wormMoving = wormT !== before;
    const wormOn = wormT > 0 && wormT < 1 && placeWorm();
    if (!wormOn) wormPlaced = false;

    // What can move this frame.
    const wormNearLogo =
      wormOn &&
      !!logoBox &&
      body.right > logoBox.left &&
      body.left < logoBox.left + logoBox.width &&
      body.bottom > logoBox.top &&
      body.top < logoBox.top + logoBox.height;
    const logoActive = logo.unsettled > 0 || wind > 0 || pointerNearLogo || wormNearLogo;
    const driftActive =
      drift.count > 0 && (drift.unsettled > 0 || wind > 0 || pointerNearDrift || wormOn);

    forces.now = now;
    forces.pointerX = pointerX;
    forces.pointerY = pointerY;
    forces.worm = wormOn ? body : null;
    forces.wall = width + 60;
    forces.floor = height + 120;
    let moving = 0;
    if (logoActive) {
      forces.hold = HOLD * (1 - wind) * (1 - wind);
      forces.gust = wind;
      forces.sway = 0.45 * sway;
      moving += stepSet(logo, forces);
    }
    if (driftActive) {
      forces.hold = DRIFT_HOLD * (1 - 0.5 * wind);
      forces.gust = wind * 0.3;
      forces.sway = 0.3 * sway;
      moving += stepSet(drift, forces);
    }

    ctx.clearRect(0, 0, width, height);
    if (wormOn) drawWorm();
    if (drift.unsettled > 0) drawSet(ctx, drift, 1, 1, width);
    else if (driftLayer && region) ctx.drawImage(driftLayer, region.left, region.top);
    // The logo: the real image while the sand is at rest, the grains otherwise.
    // Both change in this same frame, so the hand-over is not seen.
    if (logoActive) drawSet(ctx, logo, logoCell, 2, width);
    showImage(!logoActive);

    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - started;
    }

    // Nothing left to move: stop until the scroll, the pointer or the worm wakes it.
    // (While the wind sways, partly scrolled sand keeps moving until the sway dies down.)
    if (moving === 0 && !wormMoving && ambientStart < 0 && (sway === 0 || wind === 0)) stop();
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
    imageShown = true;
    canvas.dataset.ready = "true";
    restoreOpacity = logoImg.style.opacity;
    restoreTransition = logoImg.style.transition;
    // The image and the sand swap within one frame: no fade.
    logoImg.style.transition = "none";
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
    imageShown = true;
    delete canvas.dataset.ready;
  }

  function currentLogo(): HTMLImageElement | null {
    const img = hero.querySelector<HTMLImageElement>('[data-testid="hero-logo"] img');
    return img && img.complete && img.naturalWidth > 0 && img.currentSrc ? img : null;
  }

  function shownKey(img: HTMLImageElement): string {
    return `${img.currentSrc}|${img.naturalWidth}x${img.naturalHeight}`;
  }

  /** Show the page as it is: the image back, the canvas empty. */
  function standDown() {
    giveBack();
    stop();
    built = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /** Find the logo, load a readable copy, lay out, and get ready. */
  async function refresh() {
    if (disposed) return;
    if (debug) debug.refreshes += 1;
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
    if (shownKey(img) !== copySrc) {
      copySrc = shownKey(img);
      copy = await loadReadableLogo(img);
      if (disposed) return;
      built = false;
    }
    if (!copy || !layout()) {
      standDown();
      return;
    }
    handOff();
    // One frame for the new layout (the drift layer, a worm on show).
    stop();
    start();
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
    if (performance.now() - waitStarted < LOGO_WAIT_MS)
      waitTimer = window.setTimeout(waitForLogo, 300);
  }
  waitForLogo();

  function onPointer(event: PointerEvent) {
    // A finger is busy scrolling; only a mouse gets to play with the sand.
    if (event.pointerType !== "mouse" || !built) return;
    pointerX = event.clientX + window.scrollX - pageX;
    pointerY = event.clientY + window.scrollY - pageY;
    const was = pointerNearLogo || pointerNearDrift;
    pointerNearLogo = near(logoBox, pointerX, pointerY, POINTER_RADIUS);
    pointerNearDrift = drift.count > 0 && near(region, pointerX, pointerY, POINTER_RADIUS);
    if (pointerNearLogo || pointerNearDrift || was) start();
  }
  function onLeave() {
    pointerX = -9999;
    pointerY = -9999;
    if (pointerNearLogo || pointerNearDrift) {
      pointerNearLogo = false;
      pointerNearDrift = false;
      start();
    }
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

  // Content streaming in under the logo moves it: lay out again when the
  // column really changes size.
  let columnSize = "";
  const ro = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    const size = rect ? `${Math.round(rect.width)}x${Math.round(rect.height)}` : "";
    if (size === columnSize) return;
    columnSize = size;
    if (built || handedOff) scheduleRefresh();
  });
  ro.observe(container);
  // The logo element is replaced as it moves from its skeleton to the CDN
  // file, or on to TMDB's when the CDN has none. Only that counts.
  const mo = new MutationObserver(() => {
    if (!built && !handedOff) return;
    const img = currentLogo();
    if (img !== logoImg || (img && shownKey(img) !== copySrc)) scheduleRefresh();
  });
  mo.observe(container, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src"],
  });

  let lastViewport = `${window.innerWidth}`;
  function onResize() {
    // Phone toolbars resize the viewport height as they slide; only a width
    // change can move the hero's layout.
    const viewport = `${window.innerWidth}`;
    if (viewport === lastViewport) return;
    lastViewport = viewport;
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
