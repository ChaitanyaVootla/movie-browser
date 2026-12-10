/**
 * The egg beside Alien's logo: the loop, the input and the page's rules.
 *
 * Cost model: the shell is painted once into a sprite. A frame blits it and
 * draws the mouth, the lips and the light inside (a few gradients) on one
 * small canvas, and only while the lips or the light are moving; otherwise
 * the loop sleeps and a timer wakes it for the next twitch. The mist is two
 * sheets painted once; they slide past each other only on frames the egg is
 * already awake for (the mist stirs when it does). Nothing in the frame loop
 * or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { drawTop, EGG_BOX, MIST_BOX, paintBody, paintMist, type EggPose } from "./draw";
import { measureEggScene, openFor, stepOpen, type EggScene } from "./layout";
import type { AlienEggParams } from "./params";

export interface AlienEggParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  egg: HTMLCanvasElement;
  mistBack: HTMLCanvasElement;
  mistFront: HTMLCanvasElement;
  params: AlienEggParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__alienEgg`). */
interface EggDebug {
  frames: number;
  workMs: number;
  open: number;
  lit: number;
  scene: () => EggScene | null;
  /** Hold the lips at `v` (stills); a negative value lets go. */
  openTo: (v: number) => void;
  /** Hold the light inside at `v` with the thing turned by `stir`. */
  light: (v: number, stir?: number) => void;
}

/** The light behind the shell after a click: up fast, held, then a long fall. */
export function litAt(ms: number): number {
  if (ms < 0 || ms > 2600) return 0;
  if (ms < 260) return ms / 260;
  if (ms < 1100) return 1 - 0.12 * Math.sin(((ms - 260) / 840) * Math.PI * 3);
  return Math.max(0, 1 - (ms - 1100) / 1500) ** 1.6;
}

const STILL_OPEN = 0.34;

export function runAlienEgg(parts: AlienEggParts): () => void {
  const { layer, section, article, egg, mistBack, mistFront, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  const setEgg = styleWriter(egg, "transform");
  const setBack = styleWriter(mistBack, "transform");
  const setFront = styleWriter(mistFront, "transform");
  // How far the mist has stirred (it only moves while the egg is awake).
  let stirred = 0;

  let scene: EggScene | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let sprite: HTMLCanvasElement | null = null;
  let paintKey = "";
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let ready = false;

  const pose: EggPose = { open: reducedMotion ? STILL_OPEN : 0, lit: 0, stir: 0 };
  let drawn = "";
  // Pointer in layer px (null = no pointer over the page), a finger's hold, a tease, a forced close.
  let pointer: { x: number; y: number } | null = null;
  let touchUntil = 0;
  let teaseUntil = 0;
  let teaseTo = 0;
  let shutUntil = 0;
  let litAtMs = -1e9;
  let stirFrom = 0;
  let held: number | null = null;
  let heldLit: number | null = null;
  let lastTouch = -1e9;

  const debug: EggDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          open: 0,
          lit: 0,
          scene: () => scene,
          openTo: (v) => {
            held = v < 0 ? null : v;
            if (held !== null) pose.open = held;
            render();
            if (held === null) loop.start();
          },
          light: (v, stir = 0.4) => {
            heldLit = v;
            pose.lit = v;
            pose.stir = stir;
            render();
          },
        }
      : null;
  if (debug) (window as unknown as { __alienEgg?: EggDebug }).__alienEgg = debug;

  // ---- drawing -----------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    dpr = propDpr(loop.level());
    const key = `${scene.H}@${dpr}`;
    if (key === paintKey) return;
    paintKey = key;
    const H = scene.H;
    const cw = Math.ceil(EGG_BOX.w * H);
    const ch = Math.ceil(EGG_BOX.h * H);
    const sized = sizeCanvas(egg, cw, ch, dpr);
    ctx = sized?.ctx ?? null;
    dpr = sized?.size.dpr ?? dpr;
    sprite = document.createElement("canvas");
    const s = sizeCanvas(sprite, cw, ch, dpr);
    if (s) {
      s.ctx.translate(EGG_BOX.ox * H, EGG_BOX.oy * H);
      s.ctx.scale(H, H);
      paintBody(s.ctx);
    }
    [mistBack, mistFront].forEach((m, i) => {
      m.style.display = params.mist <= 0 ? "none" : "";
      if (params.mist <= 0) return;
      const sm = sizeCanvas(m, Math.ceil(MIST_BOX.w * H), Math.ceil(MIST_BOX.h * H), Math.min(dpr, 1.5));
      if (!sm) return;
      sm.ctx.translate(MIST_BOX.ox * H, MIST_BOX.oy * H);
      sm.ctx.scale(H, H);
      sm.ctx.globalAlpha = Math.min(1, params.mist);
      paintMist(sm.ctx, i === 1);
    });
    drawn = "";
  }

  function render(): void {
    if (!scene || !ctx || !sprite) return;
    const key = `${pose.open.toFixed(4)}|${pose.lit.toFixed(3)}|${pose.stir.toFixed(3)}`;
    if (key === drawn) return;
    drawn = key;
    const H = scene.H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, EGG_BOX.w * H + 1, EGG_BOX.h * H + 1);
    ctx.drawImage(sprite, 0, 0, Math.ceil(EGG_BOX.w * H), Math.ceil(EGG_BOX.h * H));
    ctx.translate(EGG_BOX.ox * H, EGG_BOX.oy * H);
    ctx.scale(H, H);
    drawTop(ctx, pose);
    if (debug) {
      debug.open = pose.open;
      debug.lit = pose.lit;
    }
  }

  function place(): void {
    if (!scene) return;
    const H = scene.H;
    setEgg(`translate3d(${(scene.x - EGG_BOX.ox * H).toFixed(1)}px, ${(scene.y - EGG_BOX.oy * H).toFixed(1)}px, 0)`);
    const mx = scene.x - MIST_BOX.ox * H;
    const my = scene.y - MIST_BOX.oy * H;
    const d = H * 0.09;
    setBack(`translate3d(${(mx + Math.sin(stirred * 0.23) * d).toFixed(1)}px, ${my.toFixed(1)}px, 0)`);
    setFront(`translate3d(${(mx - Math.sin(stirred * 0.17 + 1) * d * 1.3).toFixed(1)}px, ${(my + Math.cos(stirred * 0.21) * d * 0.12).toFixed(1)}px, 0)`);
  }

  // ---- behaviour ------------------------------------------------------------------------
  function target(now: number): number {
    if (held !== null) return held;
    if (now < shutUntil) return 0;
    let t = now < teaseUntil ? teaseTo : 0;
    if (pointer && scene && (now < touchUntil || touchUntil === 0)) {
      t = Math.max(t, openFor(Math.hypot(pointer.x - scene.x, pointer.y - (scene.y - scene.H * 0.55)), scene.H));
    }
    return t;
  }

  /** On its own, now and then: the lips part a little, and close. */
  function tease(): void {
    const now = performance.now();
    teaseTo = 0.14 + rng() * 0.16;
    teaseUntil = now + 1500 + rng() * 1400;
  }

  function scheduleTease(): void {
    loop.sleepFor(9000 + rng() * 9000, () => {
      tease();
    });
  }

  // ---- layout --------------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    scene = measureEggScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    place();
    render();
    if (!ready) {
      ready = true;
      layer.dataset.on = "1";
      if (!reducedMotion) scheduleTease();
    }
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
        render();
      }
    },
    frame: (now, dt) => {
      const want = target(now);
      pose.open = stepOpen(pose.open, want, dt);
      const since = now - litAtMs;
      if (heldLit === null) {
        pose.lit = litAt(since);
        pose.stir = pose.lit > 0 ? stirFrom + Math.sin(since / 330) * 0.5 * Math.min(1, since / 400) : pose.stir;
      }
      render();
      stirred += dt;
      place();
      const moving = Math.abs(pose.open - want) > 0.0005 || (heldLit === null && pose.lit > 0) || now < teaseUntil || now < shutUntil;
      if (!moving) {
        if (pointer && touchUntil !== 0 && now < touchUntil) loop.sleepFor(touchUntil - now + 20);
        else scheduleTease();
      }
      return moving;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function wake(): void {
    if (ready && !loop.queued()) loop.start();
  }

  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    pointer = toLayer(e.clientX, e.clientY);
    touchUntil = 0;
    wake();
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    pointer = toLayer(t.clientX, t.clientY);
    // A finger has no hover: the egg stays aware of it for a few seconds.
    touchUntil = performance.now() + 4200;
    wake();
  }

  function press(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !ready || !loop.running() || isInteractiveTarget(to)) return;
    const p = toLayer(clientX, clientY);
    if (Math.hypot(p.x - scene.x, p.y - (scene.y - scene.H * 0.5)) > scene.H * 1.15) return;
    const now = performance.now();
    if (now - litAtMs < 2600) return;
    litAtMs = now;
    stirFrom = (rng() - 0.5) * 0.8;
    wake();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    press(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    press(e.clientX, e.clientY, e.target);
  }

  let lastScrollY = window.scrollY;
  function onScroll(): void {
    const y = window.scrollY;
    const d = Math.abs(y - lastScrollY);
    lastScrollY = y;
    if (d < 4 || !ready) return;
    // The page moving past it: the lips draw shut (only worth waking for if they are apart).
    shutUntil = performance.now() + 1100;
    if (pose.open > 0.001) wake();

  }

  function onLeave(): void {
    pointer = null;
    wake();
  }

  /** The mouse left the page. (A finger lifting also fires this: the egg forgets a finger by time, not here.) */
  function onPointerLeave(e: PointerEvent): void {
    if (e.pointerType !== "touch") onLeave();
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
        blur: onLeave,
      });
  if (!reducedMotion) document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();

    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    if (debug) delete (window as unknown as { __alienEgg?: EggDebug }).__alienEgg;
  };
}
