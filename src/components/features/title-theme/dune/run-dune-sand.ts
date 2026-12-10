/**
 * The Dune hero: the title logo as loose sand, and a sandworm breaching in the
 * empty sand beside it, throwing the sand it comes through.
 *
 * The worm and the sand (`breach.ts`): three thumps shiver the floor, a mound
 * runs in under the surface, the head bursts out in a fan of sand, the body
 * comes up pouring sand off its rings, the dive throws a crown to both sides,
 * dust hangs and goes downwind, and the floor keeps the crater and the heaps.
 * Each burst sends a ring through all the sand, the logo's too.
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

import { WORM_SEGMENTS } from "@/components/features/universe/guide/sand-worm";
import {
  HEAP,
  createBreach,
  forgetWorm,
  settleWave,
  stepRings,
  thump,
  wormHitsSand,
  type BreachScene,
} from "./breach";
import { DRIFT_CAP, SAND_LINE, buildDrift, clamp01 } from "./drift";
import { composeSurface, fadeLift, groundAt, relaxFloor, type Floor } from "./floor";
import {
  EMPTY_SET,
  POINTER_RADIUS,
  drawSet,
  shiftSet,
  stepSet,
  type Blast,
  type Forces,
  type GrainSet,
  type Quake,
} from "./grains";
import { PHONE_WIDTH, relativeBox, wormRegion, type WormRegion } from "./hero-layout";
import { loadReadableLogo, logoGrains, logoSandSet, type Box } from "./logo-sand";
import { fxLevel, near, reaches } from "./reach";
import { clearSpray, createSpray, drawSpray, stepSpray, type Spray, type SprayEnv } from "./spray";
import { THUMP_POWER, passAt } from "./thumper";
import { createWormPatch, emptyBody, type WormPatch } from "./worm-patch";

const MAX_GRAINS = 10000;
const MAX_GRAINS_PHONE = 6000;
/** Thrown sand in the air at once, at most. */
const SPRAY_CAP = 4800;
const SPRAY_CAP_PHONE = 1800;
/** Heavy sand: px a frame, each frame. */
const GRAVITY = 0.26;
/** The air always moves a little downwind (the way the scroll's wind blows). */
const BREEZE = 0.7;
/** How hard the worm's body shoves the floor's sand, against the guide's push. */
const DRIFT_WORM_PUSH = 2.4;
/** A ring weaker than this passes the logo by. */
const LOGO_FEELS = 0.3;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button'], [role='link']";
/** Spring that holds a grain to its home, per frame (sand-title.tsx). */
const HOLD = 0.05;
const DRIFT_HOLD = 0.035;
/** After the logo has loaded, before the sand is ready to take over. */
const TAKEOVER_MS = 900;
/** The worm's own pass on desktop (`thumper.ts`), this long after the takeover. */
const AMBIENT_DELAY_MS = 1600;
const LOGO_WAIT_MS = 20000;
/** 60 fps at most, whatever the display's refresh rate. */
const FRAME_MS = 1000 / 60;
/** Once the scroll stops, the wind's sway dies down over this long, and the sand comes to rest. */
const SWAY_HOLD_MS = 300;
const SWAY_FADE_MS = 1200;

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
  /** Shoot scripts: start the worm's pass now; where things are. */
  pass: () => void;
  state: () => { wormT: number; from: number; spray: number; passing: boolean; level: number };
}

export function runDuneSand({ canvas, ctx, skin, container, hero, grainCap }: DuneSandParts): () => void {
  let disposed = false;
  const debug: DuneDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          refreshes: 0,
          logoBuilds: 0,
          sceneBuilds: 0,
          pass: () => startPass(),
          state: () => ({ wormT, from: wormFrom, spray: spray.live, passing: passStart >= 0, level }),
        }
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

  /** The drift at rest (or as the worm last left it), drawn once. */
  let floor: Floor | null = null;
  /** The floor has changed since the resting layer was drawn. */
  let layerStale = false;

  // The worm, and what it does to the sand.
  let patch: WormPatch | null = null;
  const body = emptyBody();
  const breach = createBreach(WORM_SEGMENTS);
  let spray: Spray = createSpray(0);
  let wormPlaced = false;
  /** The worm's place: `wormFrom` (under the sand before the patch) to 1. */
  let wormT = 0;
  let wormFrom = 0;
  /** The worm's own pass: when it started, and the thumps landed so far. */
  let passStart = -1;
  let thumped = 0;
  let ambientTimer = 0;
  /** The frame-time governor's level: 2 throws less sand, 3 stops. */
  const article = canvas.closest<HTMLElement>("article");
  let level = fxLevel(article);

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
    wormPush: 1,
    quake: null,
    blast: null,
    ground: null,
    wall: 0,
    ceiling: -120,
    floor: 0,
  };

  function phone(): boolean {
    return width < PHONE_WIDTH;
  }

  /** The worm's place (`wormFrom` to 1 across its patch) that the page scroll asks for. */
  function scrollT(scroll: number): number {
    const raw = phone()
      ? (scroll - windRange * 0.25) / windRange
      : scroll / Math.max(200, height * 0.7);
    return raw <= 0 ? wormFrom : raw >= 1 ? 1 : wormFrom + (1 - wormFrom) * raw;
  }

  function startPass() {
    if (!built || !patch || level >= 3 || passStart >= 0 || window.scrollY > 4) return;
    passStart = performance.now();
    thumped = 0;
    start();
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
    logo = logoSandSet(grains);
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
    floor = null;
    layerStale = false;
    wormPlaced = false;
    forgetWorm(breach);
    breach.rings.length = 0;
    if (!region) {
      patch = null;
      clearSpray(spray);
      return;
    }

    const scene = buildDrift(region);
    drift = scene.drift;
    floor = scene.floor;
    if (drift.count > 0) {
      driftLayer = document.createElement("canvas");
      driftLayer.width = region.floor.width;
      driftLayer.height = region.height;
      bakeDrift();
    }
    const cap = phone() ? SPRAY_CAP_PHONE : SPRAY_CAP;
    if (spray.cap !== cap) spray = createSpray(cap);
    else clearSpray(spray);

    // Sprites are painted for the worm's radius: keep them while the patch keeps its size.
    if (!patch || patch.key !== `${region.width}x${region.height}`) {
      patch = createWormPatch(region.width, region.height);
    }
    // Under the sand at the floor's near end, when there is floor before the patch.
    wormFrom = patch ? patch.placeBefore(region.left - region.floor.left - 6) : 0;
    if (wormT < wormFrom || passStart < 0) wormT = scrollT(window.scrollY);
  }

  /** Draw the drift as it lies now into its resting layer. */
  function bakeDrift() {
    const layerCtx = driftLayer?.getContext("2d");
    if (!layerCtx || !driftLayer || !region) return;
    layerCtx.setTransform(1, 0, 0, 1, 0, 0);
    layerCtx.clearRect(0, 0, driftLayer.width, driftLayer.height);
    layerCtx.translate(-region.floor.left, -region.top);
    drawSet(layerCtx, drift, 1, 1, Infinity);
    layerStale = false;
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

    // The worm: its own pass (thumps, then the crossing), otherwise wherever the scroll puts it.
    const target = scrollT(scroll);
    let quake: Quake | null = null;
    const before = wormT;
    let passing = false;
    if (passStart >= 0 && region) {
      const pass = scroll > 4 ? null : passAt(now - passStart, wormFrom);
      if (!pass || pass.done) {
        passStart = -1;
        if (pass) wormT = target; // both ends are under the sand: no jump
      } else {
        passing = true;
        wormT = pass.t;
        if (thumped < pass.thumps) {
          const power = THUMP_POWER[Math.min(thumped, THUMP_POWER.length - 1)];
          thumped += 1;
          const x = region.direction === 1 ? region.left : region.left + region.width;
          const y = floor ? groundAt(floor, x) : region.top + region.height * SAND_LINE;
          quake = { x, y, radius: 190 + 150 * power, kick: 4 * power };
          thump(breach, sandScene(), x, y, power);
        }
      }
    }
    if (!passing) {
      const outside = wormT <= wormFrom + 0.001 || wormT >= 0.999;
      if (outside && (target <= wormFrom + 0.001 || target >= 0.999)) wormT = target;
      else wormT += (target - wormT) * 0.12;
      if (Math.abs(target - wormT) < 1e-4) wormT = target;
    }
    const wormMoving = wormT !== before;
    const wormOn = wormT > wormFrom && wormT < 1 && !!patch && !!region;
    if (wormOn && patch && region) {
      patch.place(wormT, region.direction, region.left, region.top, body, wormPlaced);
      wormPlaced = true;
      wormHitsSand(breach, body, sandScene());
    } else if (wormPlaced) {
      wormPlaced = false;
      forgetWorm(breach);
      settleWave(floor);
    }
    const ring: Blast | null = stepRings(breach);
    let floorMoving = false;
    if (floor && (layerStale || wormOn || spray.sand > 0)) {
      floorMoving = relaxFloor(floor) > 0.02;
      // The wind takes the worm's marks back, slowly, so they never pile up.
      if (wormOn) fadeLift(floor, 0.9992);
      composeSurface(floor);
    }

    // What can move this frame.
    const wormNearLogo =
      wormOn &&
      !!logoBox &&
      body.right > logoBox.left &&
      body.left < logoBox.left + logoBox.width &&
      body.bottom > logoBox.top &&
      body.top < logoBox.top + logoBox.height;
    // Only a breach or a dive shakes the logo: the thumps stay on the floor.
    const shaken =
      !!ring &&
      !ring.low &&
      ring.power > LOGO_FEELS &&
      reaches(logoBox, ring.x, ring.y, ring.r - ring.band, ring.r + ring.band);
    const logoActive =
      logo.unsettled > 0 || wind > 0 || pointerNearLogo || wormNearLogo || shaken;
    // Dust alone leaves the floor at rest (it is drawn from its layer again).
    const floorBusy = wormOn || !!ring || !!quake || floorMoving || spray.sand > 0;
    const driftActive =
      drift.count > 0 && (drift.unsettled > 0 || wind > 0 || pointerNearDrift || floorBusy);

    forces.now = now;
    forces.pointerX = pointerX;
    forces.pointerY = pointerY;
    forces.worm = wormOn ? body : null;
    forces.quake = quake;
    forces.blast = ring;
    forces.ground = floor;
    forces.wall = width + 60;
    forces.floor = height + 120;
    let moving = 0;
    if (logoActive) {
      forces.hold = HOLD * (1 - wind) * (1 - wind);
      forces.gust = wind;
      forces.sway = 0.45 * sway;
      forces.wormPush = 1;
      forces.quake = null;
      forces.blast = shaken ? ring : null;
      moving += stepSet(logo, forces);
      forces.quake = quake;
      forces.blast = ring;
    }
    if (driftActive) {
      forces.hold = DRIFT_HOLD * (1 - 0.5 * wind);
      forces.gust = wind * 0.3;
      forces.sway = 0.3 * sway;
      forces.wormPush = DRIFT_WORM_PUSH;
      moving += stepSet(drift, forces);
      if (floorBusy) layerStale = true;
    }
    if (spray.live > 0 || wormOn || quake) {
      sprayEnv.wind = BREEZE + wind * 2.2;
      sprayEnv.floor = floor;
      sprayEnv.fadeY = region ? region.top + region.height * (SAND_LINE + 0.03) : height;
      sprayEnv.right = width + 20;
      sprayEnv.bottom = height + 20;
      stepSpray(spray, sprayEnv);
    }

    ctx.clearRect(0, 0, width, height);
    if (wormOn && patch && region) patch.draw(ctx, region.left, region.top);
    const resting = drift.unsettled === 0 && !floorBusy;
    if (resting && layerStale) bakeDrift();
    if (resting && driftLayer && region) ctx.drawImage(driftLayer, region.floor.left, region.top);
    else if (drift.count > 0) drawSet(ctx, drift, 1, 1, width);
    drawSpray(ctx, spray, level >= 2);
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
    if (
      moving === 0 &&
      !wormMoving &&
      passStart < 0 &&
      !floorBusy &&
      spray.live === 0 &&
      (sway === 0 || wind === 0)
    ) {
      stop();
    }
  }

  const sprayEnv: SprayEnv = {
    gravity: GRAVITY,
    wind: BREEZE,
    floor: null,
    heap: HEAP,
    fadeY: 0,
    left: -20,
    right: 0,
    bottom: 0,
  };
  const scene: BreachScene = { floor: null, lineY: 0, spray, radius: 1, amount: 1, dust: true };
  /** The sand as the worm meets it this frame. */
  function sandScene(): BreachScene {
    scene.floor = floor;
    scene.lineY = region ? region.top + region.height * SAND_LINE : height;
    scene.spray = spray;
    scene.radius = patch?.radius ?? 1;
    scene.amount = level >= 2 ? 0.45 : 1;
    scene.dust = level < 2;
    return scene;
  }

  function start() {
    if (running || !built || !onScreen || document.hidden || disposed || level >= 3) return;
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
    // The worm's own pass, on a phone too (its patch is the picture's desert there).
    if (window.scrollY < 4) {
      ambientTimer = window.setTimeout(() => {
        if (!disposed) startPass();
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
    pointerNearDrift = drift.count > 0 && near(floorBox(), pointerX, pointerY, POINTER_RADIUS);
    if (pointerNearLogo || pointerNearDrift || was) start();
  }
  function floorBox(): Box | null {
    return region
      ? { left: region.floor.left, top: region.top, width: region.floor.width, height: region.height }
      : null;
  }
  /** A press on the open sand is a thumper: the worm comes. */
  function onDown(event: PointerEvent) {
    if (!built || drift.count === 0) return;
    if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
    const x = event.clientX + window.scrollX - pageX;
    const y = event.clientY + window.scrollY - pageY;
    if (near(floorBox(), x, y, 0)) startPass();
  }
  /** The frame-time governor: level 2 throws less sand, level 3 stops the show. */
  function onLevel() {
    const next = fxLevel(article);
    if (next === level) return;
    level = next;
    if (level < 3) {
      start();
      return;
    }
    stop();
    passStart = -1;
    wormT = wormFrom;
    wormPlaced = false;
    forgetWorm(breach);
    breach.rings.length = 0;
    clearSpray(spray);
    if (!built) return;
    ctx.clearRect(0, 0, width, height);
    if (driftLayer && region) ctx.drawImage(driftLayer, region.floor.left, region.top);
    showImage(true);
  }
  const governor = new MutationObserver(onLevel);
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-fx-quality"],
  });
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
  hero.addEventListener("pointerdown", onDown, { passive: true });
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
    governor.disconnect();
    hero.removeEventListener("pointerdown", onDown);
    hero.removeEventListener("pointermove", onPointer);
    hero.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    giveBack();
  };
}
