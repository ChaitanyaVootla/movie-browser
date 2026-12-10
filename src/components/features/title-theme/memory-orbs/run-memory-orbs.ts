/**
 * The memory orbs over Inside Out's hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion), on the shared kit.
 *
 * Cost model: each orb is painted ONCE into a few small canvases (body,
 * drifting patches, glass, glow); a frame is a little 1D physics and two CSS
 * transforms per orb (position, turn). The drift of the inner patches and the
 * spreading blue are CSS on the compositor. When every orb rests the loop
 * sleeps until the next roll (6 to 9 s) or the visitor's input. Nothing in the
 * frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, nothing calls preventDefault, a click on a control
 * stays the control's.
 */

import { styleWriter, propDpr } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout, heroLogoElement } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { letterTops, loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";
import { EMOTION_ORDER, type Emotion } from "./colours";
import { measureOrbLogo, orbScene, PHONE_WIDTH, type LogoTops, type OrbScene } from "./layout";
import { dropOrb, layoutWorld, nudge, orbAt, scrollKick, settle, startRoll, stepWorld, type Orb, type OrbWorld } from "./motion";
import { BLUE_SPAN, GLOW_SPAN, paintBall, paintBlueDisc, paintGlass, paintGlow, paintShimmer } from "./paint";
import type { OrbsParams } from "./params";

export interface OrbsParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  params: OrbsParams;
  reducedMotion: boolean;
  seed?: number;
  /** CSS module class names. */
  classes: Readonly<Record<string, string>>;
}

interface View {
  root: HTMLDivElement;
  spin: HTMLDivElement;
  glow: HTMLCanvasElement;
  glowBlue: HTMLCanvasElement;
  ball: HTMLDivElement;
  base: HTMLCanvasElement;
  disc: HTMLCanvasElement;
  shimmer: HTMLCanvasElement;
  glass: HTMLCanvasElement;
  key: string;
  blue: boolean;
  pos: (v: string) => void;
  turn: (v: string) => void;
  fade: (v: string) => void;
}

interface OrbsDebug {
  frames: number;
  workMs: number;
  scene: () => OrbScene | null;
  orbs: () => { id: number; emotion: Emotion; x: number; y: number; s: number; mode: string; seat: number; blue: boolean; angle: number }[];
  roll: () => number;
  drop: (x: number) => void;
  blue: (index: number) => void;
}

const BLUE_REST_MS = 800;

export function runMemoryOrbs(parts: OrbsParts): () => void {
  const { layer, section, article, params, reducedMotion, classes: cls } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  let scene: OrbScene | null = null;
  let world: OrbWorld | null = null;
  const views = new Map<number, View>();
  let disposed = false;
  let pageLeft = 0;
  let pageTop = 0;
  let lastScrollY = window.scrollY;
  let pointer: PointerSample | null = null;
  let lastTouch = -1e9;
  let hoverId = -1;
  let hoverTimer = 0;
  let holdTimer = 0;
  let touchStart: { x: number; y: number } | null = null;
  let dropCount = 0;
  // The readable copy of the logo (requested once per src) and the letter tops read from it.
  let copySrc = "";
  let copy: HTMLImageElement | null | "pending" = null;
  let topsKey = "";
  let tops: LogoTops | null = null;

  const debug: OrbsDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          scene: () => scene,
          orbs: () => (world?.orbs ?? []).map((o) => ({ id: o.id, emotion: o.emotion, x: o.x, y: o.y, s: o.s, mode: o.mode, seat: o.seat, blue: o.blue, angle: o.angle })),
          roll: () => {
            const id = world ? startRoll(world, rng) : -1;
            loop.start();
            return id;
          },
          drop: (x: number) => drop(x, scene ? scene.dropTop : 0),
          blue: (index: number) => {
            const o = world?.orbs[index];
            if (o) turnBlue(o, o.x - (world?.r ?? 0) * 0.5, o.y - (world?.r ?? 0) * 0.3);
          },
        }
      : null;
  if (debug) (window as unknown as { __orbs?: OrbsDebug }).__orbs = debug;

  // ---- views --------------------------------------------------------------------------
  function canvas(className: string): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.className = className;
    return c;
  }

  function viewFor(o: Orb): View {
    const existing = views.get(o.id);
    if (existing) return existing;
    const root = document.createElement("div");
    root.className = cls.orb + (o.core ? ` ${cls.core}` : "");
    const glow = canvas(cls.glow);
    const glowBlue = canvas(cls.glowBlue);
    const ball = document.createElement("div");
    ball.className = cls.ball;
    const spin = document.createElement("div");
    spin.className = cls.spin;
    const base = canvas("");
    const disc = canvas(cls.blueDisc);
    spin.append(base, disc);
    const shimmer = canvas(cls.shimmer);
    ball.append(spin, shimmer);
    const glass = canvas(cls.glass);
    root.append(glow, glowBlue, ball, glass);
    layer.append(root);
    const v: View = {
      root, spin, glow, glowBlue, ball, base, disc, shimmer, glass, key: "", blue: false,
      pos: styleWriter(root, "transform"),
      turn: styleWriter(spin, "transform"),
      fade: styleWriter(root, "opacity"),
    };
    views.set(o.id, v);
    return v;
  }

  function paintView(v: View, o: Orb, d: number): void {
    const dpr = propDpr(loop.level());
    const key = `${o.emotion}|${d.toFixed(2)}|${dpr}`;
    if (key === v.key) return;
    v.key = key;
    const seed = o.id * 7919 + 17;
    paintBall(v.base, o.emotion, d, dpr, seed, o.core);
    paintShimmer(v.shimmer, d, dpr, seed + 1);
    paintGlass(v.glass, d, dpr);
    paintGlow(v.glow, o.emotion, d, dpr, o.core);
    paintGlow(v.glowBlue, "sadness", d, dpr, o.core);
    paintBlueDisc(v.disc, d, dpr, seed + 2);
    const g = (-(GLOW_SPAN - 1) * d) / 2;
    for (const el of [v.glow, v.glowBlue]) {
      el.style.left = `${g}px`;
      el.style.top = `${g}px`;
    }
    v.ball.style.width = v.ball.style.height = `${d}px`;
    if (!v.blue) placeDisc(v, d, 0, 0);
  }

  function placeDisc(v: View, d: number, lx: number, ly: number): void {
    const S = d * BLUE_SPAN;
    v.disc.style.left = `${d / 2 + lx - S / 2}px`;
    v.disc.style.top = `${d / 2 + ly - S / 2}px`;
  }

  function apply(): void {
    if (!world) return;
    const R = world.r;
    const live = new Set<number>();
    for (const o of world.orbs) {
      live.add(o.id);
      const v = viewFor(o);
      paintView(v, o, world.d);
      if (o.blue && !v.blue) {
        v.blue = true;
        v.root.classList.add(cls.blue);
      }
      v.pos(`translate3d(${(o.x - R).toFixed(1)}px, ${(o.y - R).toFixed(1)}px, 0)`);
      v.turn(`rotate(${o.angle.toFixed(3)}rad)`);
      v.fade(o.opacity >= 0.995 ? "1" : o.opacity.toFixed(2));
    }
    for (const [id, v] of views) {
      if (live.has(id)) continue;
      v.root.remove();
      views.delete(id);
    }
  }

  // ---- reactions ---------------------------------------------------------------------
  function turnBlue(o: Orb, px: number, py: number): void {
    if (o.blue || o.emotion === "sadness" || !world) return;
    const v = views.get(o.id);
    if (v) {
      // The touch point in the turning ball's own frame, so the blue spreads from it and turns with it.
      const dx = px - o.x;
      const dy = py - o.y;
      const c = Math.cos(o.angle);
      const s = Math.sin(o.angle);
      const lim = world.r * 0.8;
      const clampL = (n: number) => Math.max(-lim, Math.min(lim, n));
      placeDisc(v, world.d, clampL(dx * c + dy * s), clampL(-dx * s + dy * c));
      // Next frame, so the disc's new place is laid out at scale 0 before it grows.
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        v.blue = true;
        v.root.classList.add(cls.blue);
      }));
    }
    o.blue = true;
  }

  function drop(x: number, y: number): void {
    if (!world || !scene) return;
    const emotion: Emotion = EMOTION_ORDER[(dropCount++ + Math.floor(rng() * 5)) % 5];
    if (dropOrb(world, x, Math.max(scene.dropTop, y), emotion)) loop.start();
  }

  // ---- measure ------------------------------------------------------------------------
  function readTops(img: HTMLImageElement, ink: { left: number; top: number; width: number; height: number }): LogoTops | null {
    if (!copy || copy === "pending") return null;
    const w = Math.round(ink.width);
    const h = Math.round(ink.height);
    const key = `${copySrc}|${w}x${h}|${Math.round(ink.left)},${Math.round(ink.top)}`;
    if (key === topsKey) return tops;
    topsKey = key;
    const alpha = readAlpha(copy, w, h);
    if (!alpha) return (tops = null);
    const t = letterTops(alpha, w, h, { depth: Math.max(2, Math.round(h * 0.025)) });
    const top = ink.top;
    for (let i = 0; i < t.length; i++) if (Number.isFinite(t[i])) t[i] += top;
    void img;
    return (tops = { left: ink.left, tops: t });
  }

  function measure(): void {
    if (disposed) return;
    const origin = layer.getBoundingClientRect();
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    const phone = window.innerWidth < PHONE_WIDTH;
    const { img, box, ink } = measureOrbLogo(section, origin);
    if (img && ink) {
      const src = img.currentSrc || img.src;
      if (src !== copySrc) {
        copySrc = src;
        copy = "pending";
        topsKey = "";
        void loadReadableCopy(img, "orbs").then((c) => {
          if (disposed || copySrc !== src) return;
          copy = c;
          measure();
        });
      }
      // Wait for the letters (a moment) rather than land on the box and jump.
      if (copy === "pending") return;
    } else if (img && !ink) {
      img.addEventListener("load", measure, { once: true });
      return;
    }
    const lt = img && ink ? readTops(img, ink) : null;
    const next = orbScene(Math.max(1, origin.width), Math.max(1, origin.height), phone, params, lt, ink ?? box);
    if (!next) return;
    const changed = !scene || scene.d !== next.d || scene.n !== next.n || scene.track.length !== next.track.length || scene.track.x0 !== next.track.x0 || scene.seats[0] !== next.seats[0];
    scene = next;
    if (changed || !world) world = layoutWorld(world, next.track, next.seats, next.d, next.n, rng);
    apply();
    if (!reducedMotion && !loop.queued()) scheduleRoll();
  }

  // ---- loop ---------------------------------------------------------------------------
  function scheduleRoll(): void {
    const wait = params.every * 1000 * (0.8 + 0.4 * rng());
    loop.sleepFor(wait, () => {
      if (!world) return false;
      startRoll(world, rng);
    });
  }

  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!world,
    stats: debug,
    onLevel: (next) => {
      if (next >= 2) layer.setAttribute("data-cheap", "");
      apply();
    },
    frame: (_now, dt) => {
      if (!world) return false;
      stepWorld(world, dt);
      const resting = settle(world);
      apply();
      if (resting) {
        scheduleRoll();
        return false;
      }
      return true;
    },
  });
  if (loop.level() >= 2) layer.setAttribute("data-cheap", "");

  // ---- input --------------------------------------------------------------------------
  const local = (clientX: number, clientY: number) => ({ x: clientX + window.scrollX - pageLeft, y: clientY + lastScrollY - pageTop });

  function clearHover(): void {
    window.clearTimeout(hoverTimer);
    hoverTimer = 0;
    hoverId = -1;
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !world || !loop.running()) return;
    const p = local(e.clientX, e.clientY);
    pointer = trackPointer(pointer, p.x, p.y, performance.now());
    if (nudge(world, p.x, p.y, pointer.vx, pointer.vy)) loop.start();
    const o = orbAt(world, p.x, p.y);
    if (!o || o.blue) {
      if (hoverId !== -1) clearHover();
      return;
    }
    if (o.id === hoverId) return;
    clearHover();
    hoverId = o.id;
    hoverTimer = window.setTimeout(() => {
      hoverTimer = 0;
      const still = world?.orbs.find((q) => q.id === hoverId);
      if (still && pointer && Math.hypot(pointer.x - still.x, pointer.y - still.y) <= (world?.r ?? 0) * 1.15) turnBlue(still, pointer.x, pointer.y);
      hoverId = -1;
    }, BLUE_REST_MS);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    tapAt(e.clientX, e.clientY, e.target);
  }

  function tapAt(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!world || !scene || !loop.running() || isInteractiveTarget(target)) return;
    const p = local(clientX, clientY);
    if (p.x < 0 || p.y < 0 || p.x > scene.width || p.y > scene.height) return;
    if (orbAt(world, p.x, p.y, 1.3)) return; // on an orb: that is the touch, not a drop
    drop(p.x, p.y);
  }

  function onTouchStart(e: TouchEvent): void {
    lastTouch = performance.now();
    const t = e.touches[0];
    window.clearTimeout(holdTimer);
    if (!t || !world || !loop.running()) return;
    const p = local(t.clientX, t.clientY);
    touchStart = p;
    const o = orbAt(world, p.x, p.y, 1.4);
    if (!o) return;
    holdTimer = window.setTimeout(() => {
      if (touchStart) turnBlue(o, touchStart.x, touchStart.y);
    }, BLUE_REST_MS);
  }

  function onTouchMove(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t || !touchStart) return;
    const p = local(t.clientX, t.clientY);
    if (Math.hypot(p.x - touchStart.x, p.y - touchStart.y) > 12) {
      window.clearTimeout(holdTimer);
      touchStart = null;
    }
  }

  function onTouchEnd(): void {
    window.clearTimeout(holdTimer);
    touchStart = null;
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    tapAt(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const delta = y - lastScrollY;
    lastScrollY = y;
    if (!world || !loop.running() || y > 700) return;
    scrollKick(world, delta);
    loop.start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  const logoEl = heroLogoElement(section);
  if (logoEl instanceof HTMLImageElement) logoEl.addEventListener("load", measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointermove: onPointerMove,
        pointerdown: onPointerDown,
        click: onClick,
        touchstart: onTouchStart,
        touchmove: onTouchMove,
        touchend: onTouchEnd,
        touchcancel: onTouchEnd,
        scroll: onScroll,
      });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (logoEl instanceof HTMLImageElement) logoEl.removeEventListener("load", measure);
    clearHover();
    window.clearTimeout(holdTimer);
    for (const v of views.values()) v.root.remove();
    views.clear();
    if (debug) delete (window as unknown as { __orbs?: OrbsDebug }).__orbs;
  };
}
