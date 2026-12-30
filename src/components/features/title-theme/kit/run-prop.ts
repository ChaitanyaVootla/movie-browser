/**
 * The runner most props can use whole: measuring, the logo ledge, first paint,
 * pointer / click / scroll in layer space, the frame loop with its rules, reduced
 * motion, the governor's repaint and the review hook. A prop passes its scene
 * (pure layout), how to paint it, and one `frame`. See `locket/run-locket.ts`.
 */
import { canvasSize, propDpr } from "./canvas";
import { exposeProp } from "./dev-hook";
import { createGrab, type PropCursor } from "./grab";
import type { Point, Rect } from "./geometry";
import { heroOf, isInteractiveTarget, prefersReducedMotion, watchHeroLayout } from "./hero-dom";
import { listenPassive, trackPointer, type PointerSample } from "./input";
import { watchLogoLedge, type LogoLedge } from "./ledge";
import { createPropLoop } from "./loop";

export interface PropApi<S> {
  /** The current scene (null before the first layout). */
  scene: () => S | null;
  /** The visitor's pointer in layer space with a smoothed velocity; null before the first move and after it leaves. */
  pointer: () => PointerSample | null;
  /** Start (or keep) the frames running. */
  wake: () => void;
  /** Start frames after `ms` of rest (the next drip, the next blink). Replaces the last request. */
  wakeIn: (ms: number) => void;
  /** Whether frames may run now (on screen, tab visible, governor below 3, motion allowed). */
  running: () => boolean;
  reducedMotion: boolean;
}

export interface PropDef<S> {
  id: string;
  /** Pure layout from the measured hero. Null = do not show the prop here. `section` is for extra measuring (measureBackdrop, faceKeepOut, titleColumnBox). */
  place: (ledge: LogoLedge, section: HTMLElement, origin: DOMRect) => S | null;
  /** (Re)paint what is drawn once: after a resize, when the logo's letters arrive, when the governor drops to 1x. */
  paint: (scene: S, dpr: number) => void;
  /** One step. Write transforms / draw; return true while anything moves, false at rest. */
  frame: (now: number, dt: number) => boolean;
  /** Reduced motion: place the composed still (called after paint, instead of frames). */
  still: (scene: S) => void;
  /** The body's box now, in layer space. */
  box: () => Rect | null;
  /** Pointer moved (layer space). Return false when it does not concern the prop, so it stays asleep. */
  onPointer?: (p: PointerSample) => boolean | void;
  /** A click or tap outside the page's own controls (layer space). Return true when it was the prop's. */
  onClick?: (x: number, y: number) => boolean | void;
  /** The hand over the prop: "pointer" for a click, "grab" for a drag, "crosshair" to aim; null off it. Give every prop one, it is how people see they can play. */
  cursor?: (x: number, y: number) => PropCursor | null;
  /** Pressed (mouse or finger). Return true to hold it: moves then come to onDrag until onRelease, and the click that ends a real drag is not sent. */
  onPress?: (x: number, y: number) => boolean | void;
  /** Moved while held; `vx`, `vy` at the last move are the throw. */
  onDrag?: (p: PointerSample) => void;
  /** Let go (or the finger started to scroll the page). */
  onRelease?: (p: PointerSample | null) => void;
  /** Scrolled by `dy` px. Return false to stay asleep. */
  onScroll?: (dy: number, y: number) => boolean | void;
  /** Where a review should click; default: the middle of `box`. Layer space. */
  clickAt?: () => Point | null;
  /** States a review can jump to. */
  force?: Record<string, () => void>;
  /** Highest pixel ratio to paint at [2]. */
  maxDpr?: number;
  dispose?: () => void;
}

/** Mounts a prop on its layer element; `build` gets the api and returns the definition. Returns the cleanup. */
export function runProp<S>(layer: HTMLElement, build: (api: PropApi<S>) => PropDef<S>): () => void {
  const hero = heroOf(layer);
  if (!hero) return () => undefined;
  const { section, article } = hero;
  const reducedMotion = prefersReducedMotion();
  const stats = process.env.NODE_ENV !== "production" ? { frames: 0, workMs: 0 } : null;
  let scene: S | null = null;
  let origin: Point = { x: 0, y: 0 };
  let scrollY = window.scrollY;
  let pointer: PointerSample | null = null;
  let painted = "";
  let shown = false;
  let gaveUpWaiting = false;

  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    stats,
    ready: () => scene !== null && shown,
    frame: (now, dt) => def.frame(now, dt),
    onLevel: (level, previous) => {
      if (level >= 2 !== previous >= 2) measure();
    },
  });
  const api: PropApi<S> = {
    scene: () => scene,
    pointer: () => pointer,
    wake: () => loop.start(),
    wakeIn: (ms) => loop.sleepFor(ms),
    running: () => loop.running(),
    reducedMotion,
  };
  const def = build(api);
  layer.style.visibility = "hidden";
  const ledge = watchLogoLedge(layer, section, () => measure(), { bust: def.id });

  function measure(): void {
    const l = ledge.read();
    const r = layer.getBoundingClientRect();
    scrollY = window.scrollY;
    origin = { x: r.left + window.scrollX, y: r.top + scrollY };
    if (!l.settled && !gaveUpWaiting) return;
    scene = def.place(l, section, r);
    if (!scene) {
      layer.style.visibility = "hidden";
      return;
    }
    const dpr = propDpr(loop.level(), def.maxDpr ?? 2);
    // An element in the scene (a logo image) says nothing here, and in the app it carries React's circular tree.
    const key = JSON.stringify([scene, dpr], (_, v: unknown) => (v instanceof Element ? null : v));
    if (key !== painted) {
      painted = key;
      def.paint(scene, dpr);
    }
    layer.style.visibility = "visible";
    shown = true;
    if (reducedMotion) def.still(scene);
    else {
      def.frame(performance.now(), 0);
      loop.start();
    }
  }

  const here = (clientX: number, clientY: number): Point => ({ x: clientX + window.scrollX - origin.x, y: clientY + scrollY - origin.y });
  const grab = createGrab({
    surface: section,
    enabled: () => scene !== null && shown && loop.running(),
    toLocal: here,
    cursor: def.cursor,
    press: def.onPress && ((x, y) => {
      pointer = trackPointer(pointer, x, y, performance.now());
      if (!def.onPress?.(x, y)) return false;
      loop.start();
      return true;
    }),
    release: () => {
      def.onRelease?.(pointer);
      loop.start();
    },
  });
  const move = (clientX: number, clientY: number, target: EventTarget | null) => {
    grab.moved(clientX, clientY, target);
    if (!scene || !loop.running()) return;
    const p = here(clientX, clientY);
    pointer = trackPointer(pointer, p.x, p.y, performance.now());
    if (grab.held()) {
      def.onDrag?.(pointer);
      loop.start();
    }
    if (def.onPointer && def.onPointer(pointer) !== false) loop.start();
  };
  const unlisten = listenPassive({
    pointermove: (e) => {
      if (e.pointerType !== "touch") move(e.clientX, e.clientY, e.target);
    },
    touchmove: (e) => {
      if (e.touches[0]) move(e.touches[0].clientX, e.touches[0].clientY, e.target);
    },
    touchend: () => {
      pointer = null;
    },
    click: (e) => {
      if (grab.swallowsClick(performance.now())) return;
      if (!scene || !loop.running() || isInteractiveTarget(e.target)) return;
      const p = here(e.clientX, e.clientY);
      if (def.onClick?.(p.x, p.y)) loop.start();
    },
    scroll: () => {
      const y = window.scrollY;
      const dy = y - scrollY;
      scrollY = y;
      if (scene && dy && def.onScroll && def.onScroll(dy, y) !== false) loop.start();
    },
  });
  const unwatch = watchHeroLayout(section, measure);
  const patience = window.setTimeout(() => {
    gaveUpWaiting = true;
    if (!shown) measure();
  }, 1800);
  measure();

  const toClient = (p: Point): Point => ({ x: p.x + origin.x - window.scrollX, y: p.y + origin.y - window.scrollY });
  const unhook = exposeProp({
    id: def.id,
    box: () => {
      const b = shown ? def.box() : null;
      return b && { ...b, left: toClient({ x: b.left, y: b.top }).x, top: toClient({ x: b.left, y: b.top }).y };
    },
    click: () => {
      const b = def.box();
      const p = def.clickAt?.() ?? (b && { x: b.left + b.width / 2, y: b.top + b.height / 2 });
      return p && toClient(p);
    },
    stats: stats ?? undefined,
    force: def.force,
  });
  return () => {
    unhook();
    window.clearTimeout(patience);
    unlisten();
    grab.dispose();
    unwatch();
    ledge.dispose();
    loop.dispose();
    def.dispose?.();
  };
}

/** Sizes a canvas's backing store and CSS box without touching its context (WebGL canvases). Returns the ratio used. */
export function sizeGlCanvas(canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number, maxPixels = 700_000): number {
  const s = canvasSize(cssW, cssH, dpr, maxPixels);
  if (canvas.width !== s.width) canvas.width = s.width;
  if (canvas.height !== s.height) canvas.height = s.height;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  return s.dpr;
}
