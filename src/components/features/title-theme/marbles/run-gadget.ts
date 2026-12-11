/**
 * The Trinity gadget beside Oppenheimer's logo: the loop, the input and the
 * page's rules.
 *
 * Cost model: the frame and the sphere are painted once. A frame writes one
 * transform (the sphere's sway on its hoist) and, during the flash, two
 * opacities; the counter's small canvas is redrawn only when its digits or
 * its lamp change. At rest: no frames. Nothing in the frame loop or the input
 * handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { watchLogoLedge } from "../kit/ledge";
import { createPropLoop } from "../kit/loop";

import { arm, clockText, createGadget, push, stepGadget, type Gadget } from "./countdown";
import { CLOCK, FRAME, drawClock, paintFrame, paintSphere } from "./gadget-paint";
import { FRAME_H, FRAME_HALF, gadgetScene, type GadgetScene } from "./layout";
import type { GadgetParams } from "./params";

export interface GadgetParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  frame: HTMLCanvasElement;
  /** What hangs from the hoist (the sphere and its counter): it swings as one. */
  hung: HTMLElement;
  sphere: HTMLCanvasElement;
  clock: HTMLCanvasElement;
  flash: HTMLElement;
  bloom: HTMLElement;
  params: GadgetParams;
  reducedMotion: boolean;
}

/** Development counters and shoot hooks (`window.__marbles`). */
interface GadgetDebug {
  frames: number;
  workMs: number;
  mode: string;
  scene: () => GadgetScene | null;
  /** Start the countdown and stop `seconds` later (stills of the count and the flash). */
  at: (seconds: number) => void;
}

const SEED = 872585;

export function runGadget(parts: GadgetParts): () => void {
  const { layer, section, article, frame, hung, sphere, clock, flash, bloom, params, reducedMotion } = parts;
  let gadget: Gadget = createGadget();

  let scene: GadgetScene | null = null;
  let cctx: CanvasRenderingContext2D | null = null;
  let paintKey = "";
  let clockKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let frozen = false;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let pointer: PointerSample | null = null;
  const writeHung = styleWriter(hung, "transform");
  const writeFlash = styleWriter(flash, "opacity");
  const writeBloom = styleWriter(bloom, "opacity");

  const debug: GadgetDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "idle",
          scene: () => scene,
          at: (seconds) => {
            gadget = createGadget();
            arm(gadget);
            for (let t = 0; t < seconds; t += 1 / 60) stepGadget(gadget, 1 / 60);
            frozen = true;
            apply();
          },
        }
      : null;
  if (debug) (window as unknown as { __marbles?: GadgetDebug }).__marbles = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const R = scene.R;
    const key = `${R}@${want}`;
    if (key !== paintKey) {
      paintKey = key;
      const pad = Math.ceil(R * 0.1);
      // The frame: from above the hoist beam to under the floor.
      const fw = Math.ceil(FRAME_HALF * 2 * R) + pad * 2;
      const fh = Math.ceil(FRAME_H * R) + pad * 2;
      const f = sizeCanvas(frame, fw, fh, want);
      if (f) {
        f.ctx.translate(fw / 2, pad + (0.1 - FRAME.top) * R);
        paintFrame(f.ctx, R, SEED);
      }
      frame.dataset.ox = String(fw / 2);
      frame.dataset.oy = String(pad + (0.1 - FRAME.top) * R);
      // The sphere and its chain: from the hoist block down to under the ball.
      const sw = Math.ceil(R * 2.3);
      const sh = Math.ceil((1.2 - FRAME.top) * R);
      const s = sizeCanvas(sphere, sw, sh, want);
      if (s) {
        s.ctx.translate(sw / 2, -FRAME.top * R);
        paintSphere(s.ctx, R, SEED);
      }
      sphere.style.transform = `translate3d(${(-sw / 2).toFixed(1)}px, ${(FRAME.top * R).toFixed(1)}px, 0)`;
      const c = sizeCanvas(clock, Math.ceil(CLOCK.w * R), Math.ceil(CLOCK.h * R), want);
      cctx = c?.ctx ?? null;
      clock.style.transform = `translate3d(${((CLOCK.x - CLOCK.w / 2) * R).toFixed(1)}px, ${((CLOCK.y - CLOCK.h / 2) * R).toFixed(1)}px, 0)`;
      // It swings about the hoist block.
      hung.style.transformOrigin = `0px ${((FRAME.top + 0.2) * R).toFixed(1)}px`;
      clockKey = "";
    }
    frame.style.transform = `translate3d(${(scene.cx - Number(frame.dataset.ox ?? 0)).toFixed(1)}px, ${(scene.cy - Number(frame.dataset.oy ?? 0)).toFixed(1)}px, 0)`;
    // Where the bloom is centred: on the gadget.
    bloom.style.setProperty("--gx", `${((scene.cx / scene.width) * 100).toFixed(1)}%`);
    bloom.style.setProperty("--gy", `${((scene.cy / scene.height) * 100).toFixed(1)}%`);
    apply();
  }

  function apply(): void {
    if (!scene) return;
    const jx = gadget.tremble ? Math.sin(performance.now() * 0.11) * gadget.tremble * 0.7 : 0;
    const jy = gadget.tremble ? Math.cos(performance.now() * 0.17) * gadget.tremble * 0.5 : 0;
    writeHung(`translate3d(${(scene.cx + jx).toFixed(2)}px, ${(scene.cy + jy).toFixed(2)}px, 0) rotate(${gadget.swing.toFixed(4)}rad)`);
    const k = gadget.flash * params.flash;
    writeFlash(k > 0.002 ? k.toFixed(3) : "0");
    // The warm light lingers after the white has gone.
    writeBloom(k > 0.002 ? Math.min(1, Math.sqrt(k) * 0.9).toFixed(3) : "0");
    const lamp = Math.round(gadget.lamp * 6) / 6;
    const key = `${gadget.shown}|${lamp}`;
    if (cctx && key !== clockKey) {
      clockKey = key;
      drawClock(cctx, CLOCK.w * scene.R, CLOCK.h * scene.R, clockText(gadget.shown), lamp);
    }
    if (debug) debug.mode = gadget.phase;
  }

  // ---- layout --------------------------------------------------------------------------
  const ledge = watchLogoLedge(layer, section, () => measure(), { bust: "marbles" });

  function measure(): void {
    const read = ledge.read();
    scene = gadgetScene(read, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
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
      if (next < 3 && (next >= 2) !== (previous >= 2)) paint();
    },
    frame: (_now, dt) => {
      if (frozen) return false;
      const moving = stepGadget(gadget, dt);
      apply();
      return moving;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    pointer = trackPointer(pointer, x, y, performance.now());
    const d = Math.hypot(x - scene.cx, y - scene.cy);
    const reach = scene.R * 2.4;
    if (d > reach || Math.abs(pointer.vx) < 120) return;
    // A pass close by is a breath of wind on something very heavy.
    push(gadget, (pointer.vx / scene.R) * (1 - d / reach) * 0.0025);
    if (!loop.queued()) loop.start();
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

  function start(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running() || frozen) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    if (arm(gadget)) loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    start(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    start(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 3 || y > scene.height) return;
    push(gadget, Math.sign(d) * Math.min(0.12, Math.abs(d) * 0.002));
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
    if (debug) delete (window as unknown as { __marbles?: GadgetDebug }).__marbles;
  };
}
