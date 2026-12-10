/**
 * The cowboy hat on Toy Story's logo: the loop, the input and the page's rules.
 *
 * Cost model: the hat is painted once into one small canvas. A frame only
 * writes that canvas's CSS transform (the compositor's work), and only while
 * the hat swings or flies; hanging still it has no frames. Nothing in the
 * frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { watchLogoLedge } from "../kit/ledge";
import { createPropLoop } from "../kit/loop";

import { hatScene, type HatScene } from "./layout";
import { blow, createHat, hatPose, stepHat, targetPerch, toss, type Hat } from "./motion";
import { HAT_BOX, paintHat } from "./paint";
import type { HatParams } from "./params";

export interface HatParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  params: HatParams;
  reducedMotion: boolean;
}

/** Development counters and shoot hooks (`window["__cowboy-hat"]`). */
interface HatDebug {
  frames: number;
  workMs: number;
  mode: string;
  scene: () => HatScene | null;
  /** Toss it to perch `to` and stop `share` of the way (stills of the flight). */
  flyAt: (to: number, share: number) => void;
  /** Hang it on perch `at`, swung by `swing` radians and lifted `hop` hat widths. */
  hang: (at: number, swing?: number, hop?: number) => void;
}

const SEED = 862;

export function runHat(parts: HatParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  let hat: Hat = createHat(params.start);

  let scene: HatScene | null = null;
  let paintKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let frozen = false;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let pointer: PointerSample | null = null;
  const write = styleWriter(canvas, "transform");

  const debug: HatDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "hang",
          scene: () => scene,
          flyAt: (to, share) => {
            if (!scene) return;
            hat = createHat(to === 0 ? 1 : 0);
            toss(hat, to, scene.perches, arcHeight(to));
            if (hat.flight) hat.flight.k = share;
            frozen = true;
            apply();
          },
          hang: (at, swing = 0, hop = 0) => {
            hat = createHat(at);
            hat.swing = swing;
            hat.hop = hop;
            frozen = true;
            apply();
          },
        }
      : null;
  if (debug) (window as unknown as Record<string, unknown>)["__cowboy-hat"] = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const key = `${scene.S}@${want}`;
    if (key === paintKey) return;
    paintKey = key;
    const S = scene.S;
    const sized = sizeCanvas(canvas, Math.ceil(HAT_BOX.width * S), Math.ceil(HAT_BOX.height * S), want);
    if (sized) {
      sized.ctx.translate(-HAT_BOX.left * S, -HAT_BOX.top * S);
      paintHat(sized.ctx, S, SEED);
    }
    // It turns about its hook point.
    canvas.style.transformOrigin = `${(-HAT_BOX.left * S).toFixed(1)}px ${(-HAT_BOX.top * S).toFixed(1)}px`;
  }

  function apply(): void {
    if (!scene) return;
    const S = scene.S;
    const pose = hatPose(hat, scene.perches, S);
    // The hook point sits a little inside the crown, so the corner is hidden in it.
    const y = Math.max(scene.ceiling + S * 0.3, pose.y);
    const sq = pose.squash;
    write(
      `translate3d(${(pose.x + HAT_BOX.left * S).toFixed(2)}px, ${(y + HAT_BOX.top * S).toFixed(2)}px, 0) rotate(${pose.angle.toFixed(4)}rad) scale(${(1 + sq * 0.05).toFixed(3)}, ${(pose.face * (1 - sq * 0.1)).toFixed(3)})`
    );
    if (debug) debug.mode = hat.flight ? "fly" : "hang";
  }

  /** How high the toss rises (hat widths): as much as the room above allows. */
  function arcHeight(to: number): number {
    if (!scene) return 0.5;
    const from = scene.perches[hat.at];
    const dest = scene.perches[to] ?? from;
    const room = Math.min(from.y, dest.y) - scene.ceiling - scene.S * 0.55;
    return Math.max(0.12, Math.min(0.62, room / scene.S));
  }

  // ---- layout --------------------------------------------------------------------------
  const ledge = watchLogoLedge(layer, section, () => measure(), { bust: "cowboy-hat", depth: 5 });

  function measure(): void {
    const read = ledge.read();
    scene = hatScene(read, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    apply();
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
      const moving = stepHat(hat, dt);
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
    if (hat.flight) return;
    const S = scene.S;
    const at = scene.perches[hat.at];
    const d = Math.hypot(x - at.x, y - (at.y - S * 0.05));
    const reach = S * 2.2;
    if (d > reach) return;
    const speed = Math.hypot(pointer.vx, pointer.vy);
    if (speed < 90) return;
    // The pointer's wind: stronger the nearer and the faster it passes.
    const k = (1 - d / reach) * params.wind * 0.06;
    blow(hat, (pointer.vx / S) * k, (pointer.vy / S) * k);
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

  function flip(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running() || frozen) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    const target = targetPerch(hat, scene.perches, x);
    if (target >= 0 && toss(hat, target, scene.perches, arcHeight(target))) loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    flip(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    flip(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 3 || y > scene.height) return;
    // The page rushing past is a draught from below (or above).
    blow(hat, (d > 0 ? 1 : -1) * Math.min(2.4, Math.abs(d) * 0.05), -Math.min(3, Math.abs(d) * 0.08));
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
    if (debug) delete (window as unknown as Record<string, unknown>)["__cowboy-hat"];
  };
}
