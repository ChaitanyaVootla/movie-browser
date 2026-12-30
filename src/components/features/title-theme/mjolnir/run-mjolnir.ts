/**
 * Mjolnir on Thor's title: the loop, the input and the page's rules.
 *
 * At rest it does nothing (the loop sleeps; a timer wakes it every 10 to 16 s for a half-second thread of light over
 * the head). Press and drag on it and it will not come: it tips a degree or two toward the pull, strains, sparks run
 * on the head (more with a harder pull, never more movement), and on release it settles back with one small rock.
 * Click or tap on empty hero space and it is called: it lifts, turns head first, flies one eased arc to the point,
 * hangs a beat, flies one eased arc back and lands on the letter with weight (the logo dips 2px, light and dust run
 * along the letter tops). Scrolling sways the strap.
 *
 * The hammer is one small WebGL2 canvas (`shaders.ts`: a ray-marched block of worn metal, handle, pommel and strap),
 * moved with a transform and redrawn only on a frame where something about it changed. The pointer near it turns it
 * a few degrees to be looked at, on a heavy spring. The two small 2D light canvases (the head's, the logo's) repaint
 * only while light is on them.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners are passive on window, nothing calls
 * preventDefault, a click on a control stays the control's, and on a phone a finger that moves is a scroll.
 */

import { heroLogoElement, isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { createRng, randomSeed } from "../kit/rng";
import { firstInkLine, letterTops, loadReadableCopy, logoInkBox, readAlpha } from "../kit/logo-pixels";
import type { Rect } from "../kit/geometry";

import { measureMjolnirScene, type MjolnirScene } from "./layout";
import type { MjolnirParams } from "./params";
import {
  callTarget,
  clearOfNav,
  dipAt,
  flightPose,
  leanCentre,
  leanFor,
  planFlight,
  pullStrength,
  stepFlight,
  stepLean,
  stepStrap,
  strapAtRest,
  type Flight,
  type Lean,
  type Strap,
} from "./motion";
import { BOLT_S, drawHeadLight, makeBolt, makeSpark, type Bolt, type Spark } from "./fx";
import { ringLight, sourceLight, type LightSource } from "./edges";
import { buildEdgeMasks, drawLogoLight, stepMotes, type EdgeMasks, type Mote } from "./logo-light";
import { hammerView, headLight, type MjolnirDebug } from "./hammer-frame";
import { lookAtRest, lookTarget, spinAt, stepLook, type Look } from "./pose3d";
import { createHammerRenderer, type HammerRenderer } from "./renderer";
import { onHammer, spriteBounds, strapAnchor } from "./shape";

/** The GL canvas is a square of this many head widths (the hammer turns freely inside it, strap and all). */
const CANVAS_HEADS = 3.16;

export interface MjolnirParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  hammer: HTMLCanvasElement;
  fx: HTMLCanvasElement;
  light: HTMLCanvasElement;
  shadow: HTMLElement;
  streak: HTMLElement;
  params: MjolnirParams;
  reducedMotion: boolean;
  seed?: number;
}

const RING_S = 0.95;

export function runMjolnir(parts: MjolnirParts): () => void {
  // No WebGL2: no hammer (the layer stays hidden, nothing listens). It fades in by itself, see reveal().
  return createHammerRenderer(parts.hammer, (gl) => stand(parts, gl));
}

function stand(parts: MjolnirParts, first: HammerRenderer): () => void {
  const { layer, section, article, hammer, fx, light, shadow, streak, params, reducedMotion } = parts;
  let gl = first;
  let endRestored = (): void => undefined;
  const rng = createRng(parts.seed ?? randomSeed());
  let scene: MjolnirScene | null = null;
  let disposed = false;
  let revealed = false;
  let pixelsDone = false;
  let hasBackdrop = false;

  // Logo pixels (read once per logo source and size).
  let logoImg: HTMLImageElement | null = null;
  let copy: HTMLImageElement | null = null;
  let copyFor = "";
  let ink: Rect | null = null;
  let tops: Float32Array | null = null;
  let masks: EdgeMasks | null = null;
  let pixelsKey = "";
  let logoTransform = "";

  // Sprites.
  let hs: { width: number; height: number; pivotX: number; pivotY: number } | null = null;
  let spriteKey = "";
  let glSide = 0;
  let glDpr = 1;
  let lightCtx: CanvasRenderingContext2D | null = null;
  let fxCtx: CanvasRenderingContext2D | null = null;
  let lightKey = "";
  let lightBox: Rect | null = null;

  // State.
  let simT = 0;
  let flight: Flight = { phase: "rest", t: 0, liftFrom: { x: 0, y: 0 }, liftTo: { x: 0, y: 0 }, out: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], back: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], backLengths: [0] };
  const lean: Lean = { angle: 0, vel: 0 };
  const strapState: Strap = { phi: 0, vel: 0 };
  let pose = { x: 0, y: 0, angle: 0 };
  const look: Look = { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0 };
  let pointer: { x: number; y: number } | null = null;
  let spin = 0;
  let flash = 0;
  let prevAnchor: { x: number; y: number } | null = null;
  let prevAnchorV = { x: 0, y: 0 };
  let prevCentre: { x: number; y: number } | null = null;
  let pressed: { touch: boolean; grabX: number; grabY: number; x: number; y: number; since: number } | null = null;
  let pressClickGuard = false;
  let sparkDebt = 0;
  let sparks: Spark[] = [];
  let bolt: Bolt | null = null;
  let boltStart = -1;
  let nextBoltAt = 0;
  let ringStart = -10;
  let landedAt = -10;
  let motes: Mote[] = [];
  let lastCallAt = -1e9;
  let lastTouch = -1e9;
  let touchStart: { x: number; y: number } | null = null;
  let pageLeft = 0;
  let pageTop = 0;
  let scrollY = window.scrollY;
  let lastDragAt = 0;
  let fxDirty = false;
  let navTip = 0;
  let lightDirty = false;
  let glDirty = true;
  let glKey = "";

  const debug: MjolnirDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "rest",
          calls: 0,
          bolts: 0,
          draws: 0,
          scene: () => scene,
          call: (x, y) => callTo(x, y, true),
          press: (dx, dy) => {
            if (!scene) return;
            pressed = { touch: false, grabX: pose.x, grabY: pose.y, x: pose.x + dx, y: pose.y + dy, since: simT };
            loop.start();
          },
          release: () => release(),
          bolt: () => {
            startBolt();
            loop.start();
          },
          look: (dx, dy = 0) => {
            pointer = dx === null ? null : { x: pose.x + dx, y: pose.y + dy };
            loop.start();
          },
          pose: () => ({ ...pose, navTip, yaw: look.yaw, pitch: look.pitch, spin }),
          tops: () => (tops ? Array.from(tops) : []),
        }
      : null;
  if (debug) (window as unknown as { __mjolnir?: MjolnirDebug }).__mjolnir = debug;

  const writeHammer = styleWriter(hammer, "transform");
  const writeFx = styleWriter(fx, "transform");
  const writeShadowT = styleWriter(shadow, "transform");
  const writeShadowO = styleWriter(shadow, "opacity");
  const writeStreakT = styleWriter(streak, "transform");
  const writeStreakO = styleWriter(streak, "opacity");

  function scheduleBolt(): void {
    nextBoltAt = performance.now() + (params.boltMin + rng() * (params.boltMax - params.boltMin)) * 1000;
  }

  function startBolt(): void {
    if (!scene) return;
    bolt = makeBolt(rng, scene.dims);
    boltStart = simT;
    if (debug) debug.bolts++;
    scheduleBolt();
  }

  // ---- painting ---------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const dpr = propDpr(loop.level());
    const key = `${scene.dims.headW}@${dpr}`;
    if (key !== spriteKey) {
      spriteKey = key;
      const b = spriteBounds(scene.dims);
      hs = { width: b.width, height: b.height, pivotX: -b.left, pivotY: -b.top };
      fx.style.transformOrigin = `${hs.pivotX}px ${hs.pivotY}px`;
      const sized = sizeCanvas(fx, hs.width, hs.height, dpr, 1_200_000);
      fxCtx = sized?.ctx ?? null;
      // The GL canvas: a square the hammer turns freely in, at most 1.5x on a big hammer.
      glSide = Math.ceil(scene.dims.headW * CANVAS_HEADS);
      glDpr = Math.min(dpr, Math.max(1, 760 / glSide));
      const px = Math.round(glSide * glDpr);
      if (hammer.width !== px) hammer.width = hammer.height = px;
      hammer.style.width = hammer.style.height = `${glSide}px`;
      const W = scene.dims.headW;
      shadow.style.width = `${Math.round(W * 1.2)}px`;
      shadow.style.height = `${Math.round(Math.max(7, scene.dims.headH * 0.2))}px`;
      streak.style.height = `${Math.round(scene.dims.headH * 0.62)}px`;
      streak.style.width = "100px";
      fxDirty = true;
      glDirty = true;
    }
    if (masks && lightBox) {
      const lk = `${masks.width}x${masks.height}@${dpr}`;
      if (lk !== lightKey) {
        lightKey = lk;
        const sized = sizeCanvas(light, masks.width, masks.height, dpr);
        lightCtx = sized?.ctx ?? null;
        light.style.transform = `translate3d(${lightBox.left.toFixed(1)}px, ${lightBox.top.toFixed(1)}px, 0)`;
        lightDirty = true;
      }
    }
  }

  // ---- measuring --------------------------------------------------------------------
  async function readPixels(img: HTMLImageElement, box: Rect): Promise<void> {
    const src = img.currentSrc || img.src;
    if (copyFor !== src) {
      copyFor = src;
      copy = await loadReadableCopy(img, "mjolnir");
      if (disposed) return;
    }
    const inkBox = logoInkBox(img, box);
    const w = Math.max(1, Math.round(inkBox.width));
    const h = Math.max(1, Math.round(inkBox.height));
    const key = `${src}@${w}x${h}`;
    if (key === pixelsKey && tops) {
      ink = inkBox;
      return;
    }
    pixelsKey = key;
    const alpha = copy ? readAlpha(copy, w, h) : null;
    if (!alpha) {
      ink = null;
      tops = null;
      masks = null;
      return;
    }
    const lineBand = firstInkLine(alpha, w, h);
    ink = inkBox;
    tops = letterTops(alpha, w, h, { from: lineBand?.top ?? 0, to: lineBand?.bottom ?? h, depth: Math.max(3, Math.round(h * 0.03)) });
    const padX = Math.round(Math.max(40, inkBox.height * 0.9));
    masks = buildEdgeMasks(alpha, w, h, padX, 26);
  }

  function measure(): void {
    if (disposed) return;
    const origin = layer.getBoundingClientRect();
    const el = heroLogoElement(section);
    const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
    if (img !== logoImg) {
      if (logoImg && logoTransform !== "") logoImg.style.transform = "";
      logoImg = img;
      logoTransform = "";
    }
    if (img && !pixelsDone) {
      const r = img.getBoundingClientRect();
      const box = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
      void readPixels(img, box).then(() => {
        pixelsDone = true;
        if (!disposed) measure();
      });
      return;
    }
    if (img && pixelsDone) {
      const r = img.getBoundingClientRect();
      const box = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
      const before = pixelsKey;
      const inkBox = logoInkBox(img, box);
      if (`${copyFor}@${Math.round(inkBox.width)}x${Math.round(inkBox.height)}` !== before) {
        void readPixels(img, box).then(() => !disposed && place());
        return;
      }
      ink = inkBox;
    } else if (!img) {
      pixelsDone = true;
      ink = null;
      tops = null;
      masks = null;
    }
    place();
  }

  function place(): void {
    const measured = measureMjolnirScene(layer, section, params, ink, tops);
    hasBackdrop = measured.hasBackdrop;
    scene = measured.scene;
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    lightBox = ink && masks ? { left: ink.left - masks.padX, top: ink.top - masks.padY, width: masks.width, height: masks.height } : null;
    paint();
    if (flight.phase === "rest") pose = restPose();
    apply();
    if (!revealed && (hasBackdrop || performance.now() > revealDeadline)) reveal();
    // Reduced motion: the still is composed again whenever the layout (and so its canvases) changed.
    else if (revealed && reducedMotion) composeStill();
  }

  const revealDeadline = performance.now() + 3000;
  const revealTimer = window.setTimeout(() => {
    if (!revealed && scene && pixelsDone) reveal();
  }, 3100);

  function reveal(): void {
    revealed = true;
    layer.dataset.ready = "";
    if (reducedMotion) composeStill();
    else {
      scheduleBolt();
      loop.start();
    }
  }

  // ---- pose + writing ---------------------------------------------------------------
  function restPose(): { x: number; y: number; angle: number } {
    if (!scene) return pose;
    const c = leanCentre(scene.rest, lean.angle, scene.dims.headW / 2, scene.dims.headH / 2);
    let dx = 0;
    if (pressed) {
      const s = strength();
      dx = s * (0.35 * Math.sin(simT * 83) + 0.25 * Math.sin(simT * 131));
    }
    const dip = dipAt(simT - landedAt);
    return { x: c.x + dx, y: c.y + dip, angle: lean.angle };
  }

  function reachOf(sc: MjolnirScene): number {
    return sc.dims.headH / 2 + sc.dims.topD + sc.dims.handleLen;
  }

  function strength(): number {
    if (!pressed) return 0;
    if (pressed.touch) return Math.min(0.85, ((simT - pressed.since) / 0.6) * 0.85);
    return Math.max(0.15, pullStrength(pressed.x - pressed.grabX, pressed.y - pressed.grabY));
  }

  function drawHammer(airborne: number): void {
    if (!scene || !gl || !glSide) return;
    const view = hammerView(scene.dims, {
      pose,
      lookYaw: look.yaw,
      lookPitch: look.pitch,
      spin,
      strapPhi: strapState.phi,
      airborne,
      light: headLight(scene.dims.headW, flight.phase === "rest" ? bolt : null, simT - boltStart, pressed && sparks.length ? strength() : -1, simT - landedAt, flash),
      size: hammer.width,
      dpr: glDpr,
      fast: loop.level() >= 2,
    });
    writeHammer(`translate3d(${(view.cx - glSide / 2).toFixed(2)}px, ${(view.cy - glSide / 2).toFixed(2)}px, 0)`);
    if (view.key === glKey && !glDirty) return;
    glKey = view.key;
    glDirty = false;
    gl.draw(view.frame);
    if (debug) debug.draws++;
  }

  function apply(): void {
    if (!scene || !hs) return;
    writeFx(`translate3d(${(pose.x - hs.pivotX).toFixed(2)}px, ${(pose.y - hs.pivotY).toFixed(2)}px, 0) rotate(${pose.angle.toFixed(4)}rad)`);
    const W = scene.dims.headW;
    const airborne = flight.phase === "rest" ? 0 : (flightPose(flight)?.air ?? 0);
    const sx = scene.rest.x + scene.dims.endD * 0.4 - W * 0.6;
    const sy = scene.footY + 1 - Math.max(7, scene.dims.headH * 0.2) * 0.5 + dipAt(simT - landedAt);
    writeShadowT(`translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) scale(${(1 + airborne * 0.6).toFixed(3)}, 1)`);
    writeShadowO((0.9 * (1 - airborne)).toFixed(3));
    drawHammer(airborne);
  }

  function writeStreak(vx: number, vy: number): void {
    const speed = Math.hypot(vx, vy);
    if (!scene || speed < 260 || flight.phase === "rest") {
      writeStreakO("0");
      return;
    }
    const len = Math.min(scene.dims.headW * 3.2, speed * 0.11);
    const ang = Math.atan2(-vy, -vx);
    const h = scene.dims.headH * 0.62;
    writeStreakT(`translate3d(${pose.x.toFixed(1)}px, ${(pose.y - h / 2).toFixed(1)}px, 0) rotate(${ang.toFixed(4)}rad) scale(${(len / 100).toFixed(3)}, 1)`);
    writeStreakO(Math.min(0.55, (speed - 260) / 2200).toFixed(3));
  }

  function writeLogoDip(dip: number): void {
    if (!logoImg) return;
    const v = dip > 0.02 ? `translate3d(0, ${dip.toFixed(2)}px, 0)` : "";
    if (v !== logoTransform) logoImg.style.transform = logoTransform = v;
  }

  // ---- light ------------------------------------------------------------------------
  function paintFx(): void {
    if (!fxCtx || !scene || !hs) return;
    const live = (bolt && simT - boltStart <= BOLT_S) || sparks.length > 0;
    if (!live && !fxDirty) return;
    fxCtx.clearRect(0, 0, hs.width, hs.height);
    fxDirty = !!live;
    if (!live) return;
    fxCtx.save();
    fxCtx.translate(hs.pivotX, hs.pivotY);
    drawHeadLight(fxCtx, scene.dims, bolt, simT - boltStart, sparks, simT, flash);
    fxCtx.restore();
  }

  function paintLight(): void {
    if (!lightCtx || !masks || !lightBox || !scene) return;
    const ringT = simT - ringStart;
    const boltT = simT - boltStart;
    const sources: LightSource[] = [];
    const hx = pose.x - lightBox.left;
    if (bolt && boltT >= 0 && boltT <= BOLT_S && flight.phase === "rest") {
      sources.push({ x: hx, spread: scene.dims.headW * 0.9, amount: Math.sin((Math.PI * boltT) / BOLT_S) * (0.75 + rng() * 0.25) });
    }
    if (pressed && sparks.length) sources.push({ x: hx, spread: scene.dims.headW * 0.6, amount: 0.15 + 0.45 * strength() * (0.7 + rng() * 0.3) });
    const ringOn = ringT >= 0 && ringT <= RING_S;
    const live = sources.length > 0 || ringOn || motes.length > 0;
    if (!live && !lightDirty) return;
    lightDirty = live;
    const x0 = scene.rest.x - lightBox.left;
    const reach = Math.max(x0, masks.width - x0);
    drawLogoLight(lightCtx, masks, (x) => Math.max(ringOn ? ringLight(x, x0, ringT, reach, RING_S) : 0, sourceLight(x, sources)), motes, simT);
  }

  // ---- the loop ---------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene && revealed,
    stats: debug,
    onLevel: (next, previous) => {
      if (next >= 3) {
        settle();
        return;
      }
      if ((next >= 2) !== (previous >= 2)) {
        spriteKey = "";
        lightKey = "";
        glDirty = true;
        paint();
        apply();
      }
    },
    frame: (now, dt) => {
      if (!scene) return false;
      simT += dt;
      // The flight.
      if (flight.phase !== "rest") {
        if (stepFlight(flight, dt)) land();
      }
      // The lean (only on the letter).
      const target = pressed && !pressed.touch && flight.phase === "rest" ? leanFor(pressed.x - pressed.grabX, pressed.y - pressed.grabY) : 0;
      stepLean(lean, target, dt);
      const fp = flightPose(flight);
      spin = spinAt(flight);
      flash = 0.78 + rng() * 0.22;
      stepLook(look, lookWanted(), dt);
      if (fp) {
        // Tipped off the navbar's items: the limit holds at once (its turn simply stops there,
        // continuously), and lets go eased (~45 ms) so it never snaps back.
        const need = clearOfNav(fp.x, fp.y, fp.angle, reachOf(scene), scene.navItems) - fp.angle;
        navTip = need !== 0 && (Math.abs(need) >= Math.abs(navTip) || Math.sign(need) !== Math.sign(navTip)) ? need : navTip + (need - navTip) * (1 - Math.exp(-dt * 22));
        pose = { x: fp.x, y: fp.y, angle: fp.angle + navTip };
      } else {
        navTip = 0;
        pose = restPose();
      }
      // Velocity (streak) and the strap's anchor acceleration.
      const vx = prevCentre ? (pose.x - prevCentre.x) / dt : 0;
      const vy = prevCentre ? (pose.y - prevCentre.y) / dt : 0;
      prevCentre = { x: pose.x, y: pose.y };
      const a = strapAnchor(scene.dims);
      const cos = Math.cos(pose.angle);
      const sin = Math.sin(pose.angle);
      const anchor = { x: pose.x + a.x * cos - a.y * sin, y: pose.y + a.x * sin + a.y * cos };
      const av = prevAnchor ? { x: (anchor.x - prevAnchor.x) / dt, y: (anchor.y - prevAnchor.y) / dt } : { x: 0, y: 0 };
      const acc = prevAnchor ? { x: (av.x - prevAnchorV.x) / dt, y: (av.y - prevAnchorV.y) / dt } : { x: 0, y: 0 };
      prevAnchor = anchor;
      prevAnchorV = av;
      const cap = 9000;
      stepStrap(strapState, Math.max(-cap, Math.min(cap, acc.x)), Math.max(-cap, Math.min(cap, acc.y)), scene.dims.strapLen, dt);
      if (pressed) strapState.vel += (rng() - 0.5) * strength() * 0.5;
      // In flight the air drags the strap out behind it.
      const fast = Math.hypot(vx, vy);
      if (flight.phase !== "rest" && fast > 200) {
        let want = Math.atan2(-vx, -vy) - strapState.phi;
        want = Math.atan2(Math.sin(want), Math.cos(want));
        strapState.vel += want * 70 * Math.min(1, fast / 1400) * dt;
      }
      // Sparks while someone strains at it.
      if (pressed && flight.phase === "rest") {
        sparkDebt += (4 + 30 * strength()) * dt;
        while (sparkDebt >= 1) {
          sparks.push(makeSpark(rng, scene.dims, simT));
          sparkDebt -= 1;
        }
      }
      sparks = sparks.filter((s) => simT - s.born < s.life);
      if (now >= nextBoltAt && flight.phase === "rest" && !(bolt && simT - boltStart <= BOLT_S)) startBolt();
      motes = stepMotes(motes, dt, simT);
      writeLogoDip(dipAt(simT - landedAt));
      paintFx();
      apply();
      writeStreak(vx, vy);
      paintLight();
      if (debug) debug.mode = pressed ? "strain" : flight.phase === "rest" ? (simT - landedAt < RING_S ? "land" : "rest") : flight.phase;
      if (idle()) {
        settle();
        loop.sleepFor(Math.max(50, nextBoltAt - performance.now()), () => {
          if (!scene || flight.phase !== "rest") return;
          startBolt();
        });
        return false;
      }
      return true;
    },
  });

  /** Where the pointer asks it to turn (nothing in flight, under a pull or with the pointer away). */
  function lookWanted(): { yaw: number; pitch: number } {
    if (!scene || !pointer || pressed || flight.phase !== "rest") return { yaw: 0, pitch: 0 };
    return lookTarget(pointer.x - scene.rest.x, pointer.y - scene.rest.y, scene.dims.headW * 2.6);
  }

  function idle(): boolean {
    return (
      flight.phase === "rest" &&
      !pressed &&
      Math.abs(lean.angle) < 0.0004 &&
      Math.abs(lean.vel) < 0.004 &&
      lookAtRest(look, lookWanted()) &&
      strapAtRest(strapState) &&
      sparks.length === 0 &&
      motes.length === 0 &&
      !(bolt && simT - boltStart <= BOLT_S) &&
      simT - ringStart > RING_S &&
      dipAt(simT - landedAt) === 0
    );
  }

  /** Back to exactly still on the letter (at rest, or when the governor stops it). */
  function settle(): void {
    flight.phase = "rest";
    pressed = null;
    lean.angle = 0;
    lean.vel = 0;
    strapState.phi = 0;
    strapState.vel = 0;
    sparks = [];
    motes = [];
    ringStart = -10;
    landedAt = -10;
    bolt = null;
    prevAnchor = null;
    prevCentre = null;
    spin = 0;
    pose = restPose();
    writeLogoDip(0);
    apply();
    writeStreakO("0");
    if (fxCtx && hs) fxCtx.clearRect(0, 0, hs.width, hs.height);
    if (lightCtx && masks) lightCtx.clearRect(0, 0, masks.width, masks.height);
    fxDirty = false;
    lightDirty = false;
  }

  function land(): void {
    if (!scene) return;
    landedAt = simT;
    ringStart = simT;
    // A small rock from the impact, and dust off the letter top.
    lean.vel += (rng() < 0.5 ? -1 : 1) * 0.12;
    if (lightBox) {
      const x0 = scene.rest.x - lightBox.left;
      const y0 = scene.footY - lightBox.top;
      for (let i = 0; i < 26; i++) {
        const side = rng() < 0.5 ? -1 : 1;
        motes.push({
          x: x0 + side * scene.dims.headW * (0.2 + rng() * 0.35),
          y: y0 - rng() * 3,
          vx: side * (40 + rng() * 170),
          vy: -(20 + rng() * 80),
          born: simT,
          life: 0.55 + rng() * 0.55,
          r: 0.8 + rng() * 1.6,
        });
      }
    }
  }

  function composeStill(): void {
    if (!scene) return;
    pose = restPose();
    apply();
    bolt = makeBolt(createRng(5), scene.dims);
    boltStart = 0;
    simT = BOLT_S * 0.42;
    flash = 1;
    paintFx();
    paintLight();
    apply();
  }

  // ---- input ------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + scrollY - pageTop };
  }

  function hitsHammer(x: number, y: number): boolean {
    if (!scene) return false;
    const dx = x - pose.x;
    const dy = y - pose.y;
    const cos = Math.cos(-pose.angle);
    const sin = Math.sin(-pose.angle);
    return onHammer(scene.dims, dx * cos - dy * sin, dx * sin + dy * cos, 8);
  }

  function callTo(x: number, y: number, force = false): void {
    if (!scene || !revealed || flight.phase !== "rest") return;
    const now = performance.now();
    if (!force && now - lastCallAt < params.cooldown * 1000) return;
    if (x < 0 || y < 0 || x > scene.width || y > scene.height) return;
    // On a phone a tap on a face does not call it (it would hang over the face).
    if (scene.phone && scene.faces.some((f) => Math.hypot(x - f.x, y - f.y) < f.r)) return;
    const target = callTarget({ x, y }, scene.fly, scene.faces, scene.dims.headW * 0.6, scene.keepOut);
    if (Math.hypot(target.x - scene.rest.x, target.y - scene.rest.y) < scene.dims.headW * 0.8) return;
    pressed = null;
    lastCallAt = now;
    // On a phone (no navbar) the fall may start from above the flying box; on desktop the navbar's items are up there.
    const reach = scene.dims.headH / 2 + scene.dims.topD + scene.dims.handleLen;
    flight = planFlight(scene.rest, target, scene.fly, scene.dims.headH * 0.55, scene.phone ? reach + 4 : scene.fly.top);
    bolt = null;
    if (debug) debug.calls++;
    loop.start();
  }

  function release(): void {
    if (!pressed) return;
    pressed = null;
    loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    pressClickGuard = false;
    if (e.pointerType === "touch" || e.button !== 0 || !scene || !revealed || !loop.running()) return;
    const p = toLayer(e.clientX, e.clientY);
    if (flight.phase === "rest" && hitsHammer(p.x, p.y)) {
      pressed = { touch: false, grabX: p.x, grabY: p.y, x: p.x, y: p.y, since: simT };
      pressClickGuard = true;
      loop.start();
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !scene || !revealed) return;
    const p = toLayer(e.clientX, e.clientY);
    const near = Math.hypot(p.x - scene.rest.x, p.y - scene.rest.y) < scene.dims.headW * 2.6;
    if (near || pointer) {
      pointer = near ? p : null;
      loop.start();
    }
    if (!pressed || pressed.touch) return;
    pressed.x = p.x;
    pressed.y = p.y;
  }

  function onDrag(e: DragEvent): void {
    // A press that started a native drag (an image under it): keep following the pull.
    lastDragAt = performance.now();
    if (!pressed || pressed.touch || (e.clientX === 0 && e.clientY === 0)) return;
    const p = toLayer(e.clientX, e.clientY);
    pressed.x = p.x;
    pressed.y = p.y;
  }

  function onPointerCancel(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    const at = performance.now();
    window.setTimeout(() => {
      if (lastDragAt < at) release();
    }, 200);
  }

  function onClick(e: MouseEvent): void {
    if (pressClickGuard) {
      pressClickGuard = false;
      return;
    }
    const tap = isTapClick(lastTouch, performance.now());
    if (!tap && e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;
    const p = toLayer(e.clientX, e.clientY);
    if (hitsHammer(p.x, p.y)) return;
    callTo(p.x, p.y);
  }

  function onTouchStart(e: TouchEvent): void {
    lastTouch = performance.now();
    pressClickGuard = false;
    const t = e.touches[0];
    if (!t || !scene || !revealed || !loop.running()) return;
    touchStart = { x: t.clientX, y: t.clientY };
    const p = toLayer(t.clientX, t.clientY);
    if (flight.phase === "rest" && hitsHammer(p.x, p.y)) {
      pressed = { touch: true, grabX: p.x, grabY: p.y, x: p.x, y: p.y, since: simT };
      pressClickGuard = true;
      loop.start();
    }
  }

  function onTouchMove(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t || !touchStart || !pressed?.touch) return;
    // A finger that travels is a scroll: let go.
    if (Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y) > 12) release();
  }

  function onTouchEnd(): void {
    touchStart = null;
    if (pressed?.touch) release();
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - scrollY;
    scrollY = y;
    if (!scene || !revealed || !loop.running()) return;
    strapState.vel += Math.max(-1.4, Math.min(1.4, d * 0.012));
    loop.start();
  }

  // ---- lifecycle --------------------------------------------------------------------
  const onRestored = (): void => {
    endRestored();
    endRestored = createHammerRenderer(hammer, (next) => {
      gl = next;
      glDirty = true;
      apply();
      return () => undefined;
    });
  };
  const onLost = (e: Event): void => e.preventDefault();
  hammer.addEventListener("webglcontextlost", onLost);
  hammer.addEventListener("webglcontextrestored", onRestored);
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointerdown: onPointerDown,
        pointermove: onPointerMove,
        pointerup: () => release(),
        pointercancel: onPointerCancel,
        drag: onDrag,
        dragend: () => release(),
        blur: () => {
          pointer = null;
          release();
        },
        click: onClick,
        touchstart: onTouchStart,
        touchmove: onTouchMove,
        touchend: onTouchEnd,
        touchcancel: onTouchEnd,
        scroll: onScroll,
      });

  return () => {
    disposed = true;
    window.clearTimeout(revealTimer);
    loop.dispose();
    unwatch();
    unlisten();
    hammer.removeEventListener("webglcontextlost", onLost);
    hammer.removeEventListener("webglcontextrestored", onRestored);
    gl.dispose();
    endRestored();
    if (logoImg && logoTransform !== "") logoImg.style.transform = "";
    if (debug) delete (window as unknown as { __mjolnir?: MjolnirDebug }).__mjolnir;
  };
}
