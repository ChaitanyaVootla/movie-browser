/**
 * The paint can over the Home Alone hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor, reduced
 * motion), all from the shared kit.
 *
 * Cost model: the rope and the can are painted once; a frame is a pendulum step
 * (a few lines of arithmetic) and two CSS transforms (the rope's swing, the
 * can's lag on its handle), plus up to seven drops' transforms for under a
 * second after a big swing. It stops when the can hangs still and a timer wakes
 * it for the next draught. Nothing in the frame loop reads layout.
 */

import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, styleWriter } from "../kit/canvas";
import { between, createRng, randomSeed } from "../kit/rng";
import { clamp, smoothstep } from "../kit/geometry";

import { canCentre, measurePaintCanScene, type PaintCanScene } from "./layout";
import { paintCan, paintRope, type Sprite } from "./paint";
import type { PaintCanParams } from "./params";
import { amplitudeOf, atRest, createSwing, dropAlpha, nudge, rateForAmplitude, release, spill, stepDrops, stepSwing, type Drop } from "./swing";

export const DROP_COUNT = 7;

export interface PaintCanParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  swing: HTMLElement;
  hang: HTMLElement;
  rope: HTMLCanvasElement;
  can: HTMLCanvasElement;
  drops: HTMLElement[];
  params: PaintCanParams;
  reducedMotion: boolean;
  seed?: number;
}

interface PaintCanDebug {
  frames: number;
  workMs: number;
  theta: number;
  amplitude: number;
  swings: number;
  spills: number;
  scene: () => PaintCanScene | null;
  /** Shoot scripts: let it go; jump to an angle (degrees) and hold a frame there. */
  release: (dir?: number) => void;
  pose: (deg: number) => void;
}

const DEG = Math.PI / 180;
const ZETA = 0.04;

export function runPaintCan(parts: PaintCanParts): () => void {
  const { layer, section, article, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  const s = createSwing(0);
  let scene: PaintCanScene | null = null;
  let ropeSprite: Sprite | null = null;
  let canSprite: Sprite | null = null;
  let paintedKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let pointer: PointerSample | null = null;
  let lastBrush = -1e9;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let drops: Drop[] = [];
  let armed = false; // a big swing is on its way to its first top
  let lastSign = 0;
  let posed = false;

  const debug: PaintCanDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          theta: 0,
          amplitude: 0,
          swings: 0,
          spills: 0,
          scene: () => scene,
          release: (dir = 1) => letGo(dir >= 0 ? 1 : -1),
          pose: (deg: number) => {
            posed = true;
            s.theta = deg * DEG;
            s.omega = 0;
            s.phi = -deg * DEG * 0.12;
            s.phiV = 0;
            apply();
          },
        }
      : null;
  if (debug) (window as unknown as { __paintCan?: PaintCanDebug }).__paintCan = debug;

  const writeSwing = styleWriter(parts.swing, "transform");
  const writeHang = styleWriter(parts.hang, "transform");
  const dropWriters = parts.drops.map((el) => ({ t: styleWriter(el, "transform"), o: styleWriter(el, "opacity") }));

  function paint(): void {
    const sc = scene;
    if (!sc) return;
    const dpr = propDpr(loop.level());
    const key = `${sc.W}|${Math.round(sc.rope)}@${dpr}`;
    if (key === paintedKey) return;
    paintedKey = key;
    ropeSprite = paintRope(parts.rope, sc.W, sc.rope, dpr);
    canSprite = paintCan(parts.can, sc.W, dpr);
    if (ropeSprite) parts.rope.style.transform = `translate(${-ropeSprite.ox}px, ${-ropeSprite.oy}px)`;
    if (canSprite) parts.can.style.transform = `translate(${-canSprite.ox}px, ${-canSprite.oy}px)`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measurePaintCanScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    if (reducedMotion && !posed) {
      // One composed still: hanging a touch off plumb, as if just stopped.
      s.theta = 3.5 * DEG;
      s.phi = -0.6 * DEG;
    }
    apply();
  }

  function apply(): void {
    const sc = scene;
    if (!sc) return;
    // CSS turns clockwise for positive angles; the rope's positive is to the right.
    writeSwing(`translate3d(${sc.pivotX.toFixed(1)}px, ${sc.pivotY.toFixed(1)}px, 0) rotate(${(-s.theta).toFixed(5)}rad)`);
    writeHang(`translate(0px, ${sc.rope.toFixed(1)}px) rotate(${(-s.phi).toFixed(5)}rad)`);
    for (let i = 0; i < dropWriters.length; i++) {
      const d = drops[i];
      const a = d ? dropAlpha(d) : 0;
      dropWriters[i].o(a.toFixed(2));
      if (d && a > 0) dropWriters[i].t(`translate3d(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px, 0) scale(${(d.r / 8).toFixed(3)})`);
    }
    if (debug) {
      debug.theta = s.theta;
      debug.amplitude = amplitudeOf(s, params.period);
    }
  }

  /** The big swing. */
  function letGo(dir: 1 | -1): void {
    const sc = scene;
    if (!sc || !loop.running()) return;
    posed = false;
    release(s, sc.maxSwing, params.period, dir);
    armed = true;
    lastSign = Math.sign(s.omega);
    if (debug) debug.swings++;
    loop.cancelSleep();
    loop.start();
  }

  /** A draught through the house: the can starts to sway again. */
  function draught(): void {
    const sc = scene;
    if (!sc) return;
    const amp = between(rng, 2.2, 4.2) * DEG * (sc.phone ? 1.25 : 1);
    nudge(s, (rng() < 0.5 ? -1 : 1) * rateForAmplitude(amp, params.period), rateForAmplitude(6 * DEG, params.period));
  }

  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene,
    stats: debug,
    onLevel: () => paint(),
    frame: (_now, dt) => {
      const sc = scene;
      if (!sc || posed) return false;
      // A small sway dies sooner than a big one (rope friction), so it comes to rest.
      const amp = amplitudeOf(s, params.period);
      const zeta = ZETA * (1 + 3 * (1 - smoothstep(0.5 * DEG, 2.5 * DEG, amp)));
      stepSwing(s, dt, { period: params.period, zeta });
      // The top of the big swing: the paint keeps going.
      const sign = Math.sign(s.omega);
      if (armed && lastSign !== 0 && sign !== 0 && sign !== lastSign) {
        armed = false;
        if (Math.abs(s.theta) > sc.maxSwing * 0.55) {
          const dir = lastSign > 0 ? 1 : -1;
          // The rim of the can, on the side it was moving to.
          const rim = sc.rope + sc.W * 0.52;
          const a = s.theta + s.phi;
          drops = spill(rng, DROP_COUNT, sc.pivotX + Math.sin(s.theta) * sc.rope + Math.sin(a) * sc.W * 0.52 + dir * sc.W * 0.3, sc.pivotY + Math.cos(s.theta) * rim, dir, sc.W);
          if (debug) debug.spills++;
        }
      }
      if (sign !== 0) lastSign = sign;
      const alive = drops.length ? stepDrops(drops, dt, 1500 * (sc.W / 100)) : 0;
      if (drops.length && !alive) drops = [];
      apply();
      if (alive || armed || !atRest(s)) return true;
      // Hanging still: a rest, then the next draught.
      loop.sleepFor(between(rng, 1800, 4200), () => draught());
      return false;
    },
  });

  // ---- input --------------------------------------------------------------------------
  const toLayer = (clientX: number, clientY: number) => ({ x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop });

  function onCan(x: number, y: number, slack: number): boolean {
    const sc = scene;
    if (!sc) return false;
    const c = canCentre(sc, s.theta);
    return Math.hypot(x - c.x, y - c.y) < sc.W * slack;
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !scene || !loop.running()) return;
    const now = performance.now();
    const p = toLayer(e.clientX, e.clientY);
    pointer = trackPointer(pointer, p.x, p.y, now);
    // Brushing past the can pushes it the way the pointer is going.
    if (now - lastBrush < 260 || Math.abs(pointer.vx) < 60 || !onCan(p.x, p.y, 0.7)) return;
    lastBrush = now;
    posed = false;
    nudge(s, clamp(pointer.vx, -1400, 1400) * 0.00042, rateForAmplitude(Math.min(scene.maxSwing * 0.6, 11 * DEG), params.period));
    loop.cancelSleep();
    loop.start();
  }

  function hit(clientX: number, clientY: number, target: EventTarget | null): void {
    const sc = scene;
    if (!sc || !loop.running() || isInteractiveTarget(target)) return;
    const p = toLayer(clientX, clientY);
    if (!onCan(p.x, p.y, sc.phone ? 1.15 : 0.95)) return;
    // Pushed from the side it was touched on; dead centre goes away from the logo.
    const c = canCentre(sc, s.theta);
    letGo(p.x > c.x + sc.W * 0.12 ? -1 : 1);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    hit(e.clientX, e.clientY, e.target);
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return; // a tap (mouse clicks act on pointerdown)
    hit(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!loop.running() || !scene || d === 0 || posed) return;
    // The page moves, the can lags: it sways.
    nudge(s, clamp(d, -90, 90) * 0.0028, rateForAmplitude(Math.min(scene.maxSwing * 0.6, 9 * DEG), params.period));
    loop.cancelSleep();
    loop.start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({ pointermove: onPointerMove, pointerdown: onPointerDown, touchstart: onTouchStart, click: onClick, scroll: onScroll });
  // It arrives swaying, as if just hung.
  if (!reducedMotion) {
    nudge(s, rateForAmplitude(5.5 * DEG, params.period), 10);
    loop.start();
  }

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __paintCan?: PaintCanDebug }).__paintCan;
  };
}
