/**
 * The feather over Forrest Gump's hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model: the feather is drawn ONCE into two small canvases (its two
 * faces); a frame is a few lines of arithmetic and one CSS transform per
 * element, so the compositor does the rest. While it lies on the ground, or
 * after it has been blown or scrolled out of the hero, the loop stops (a timer
 * or the visitor's input wakes it). Nothing in the frame loop or the input
 * handlers reads layout: the hero is measured on resize and while its content
 * streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's (no puff).
 */

import { measureFeatherScene, PHONE_WIDTH } from "./layout";
import type { FeatherParams } from "./params";
import {
  createFeather,
  createRng,
  featherPose,
  isIdle,
  puff,
  reenter,
  restingFeather,
  scrollWind,
  stepFeather,
  type Feather,
  type FeatherScene,
  type FeatherTraits,
  type PointerAir,
} from "./physics";
import { paintFeather, type FeatherSprite } from "./sprite";

export interface FeatherParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  top: HTMLCanvasElement;
  under: HTMLCanvasElement;
  shadow: HTMLElement;
  params: FeatherParams;
  reducedMotion: boolean;
  /** Development: a fixed seed, and start already coming down to land. */
  seed?: number;
  landNow?: boolean;
}

/** Development counters for the perf and render checks (`window.__feather`). */
interface FeatherDebug {
  frames: number;
  workMs: number;
  mode: string;
  x: number;
  y: number;
  puffs: number;
  scene: () => FeatherScene | null;
  /** Shoot scripts: jump to a state. */
  land: () => void;
  rest: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runFeather(parts: FeatherParts): () => void {
  const { layer, section, article, top, under, shadow, params, reducedMotion } = parts;
  const traits: FeatherTraits = { landEveryMs: params.landEvery * 1000, gusts: params.gusts };
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const debug: FeatherDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "fly",
          x: 0,
          y: 0,
          puffs: 0,
          scene: () => scene,
          land: () => {
            if (f) f.landAt = 0;
            start();
          },
          rest: () => {
            if (!scene) return;
            f = restingFeather(scene, traits, rng, performance.now());
            f.restUntil = performance.now() + 4000;
            apply();
          },
        }
      : null;
  if (debug) (window as unknown as { __feather?: FeatherDebug }).__feather = debug;

  let scene: FeatherScene | null = null;
  let f: Feather | null = null;
  let sprite: FeatherSprite | null = null;
  let spriteKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
  let pointer: PointerAir | null = null;
  let lastScrollY = window.scrollY;
  let scrollDelta = 0;
  let lastTouch = -1e9;
  let shownFace: "top" | "under" | null = null;

  const phone = () => window.innerWidth < PHONE_WIDTH;

  function paint(): void {
    if (!scene) return;
    const dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const key = `${scene.length}@${dpr}`;
    if (key === spriteKey) return;
    spriteKey = key;
    sprite = paintFeather(top, "top", scene.length, dpr);
    paintFeather(under, "under", scene.length, dpr);
    if (!sprite) return;
    const origin = `${sprite.pivotX}px ${sprite.pivotY}px`;
    top.style.transformOrigin = origin;
    under.style.transformOrigin = origin;
    const L = scene.length;
    shadow.style.width = `${Math.round(L * 1.05)}px`;
    shadow.style.height = `${Math.round(L * 0.26)}px`;
  }

  function measure(): void {
    if (disposed) return;
    const next = measureFeatherScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    const old = scene;
    scene = next;
    paint();
    if (!f) {
      const now = performance.now();
      f = reducedMotion ? restingFeather(next, traits, rng, now) : createFeather(next, traits, rng, now);
      if (parts.landNow && !reducedMotion) f.landAt = 0;
    } else if (old && (old.width !== next.width || old.height !== next.height)) {
      // Keep it where it was, as a share of the hero.
      const kx = next.width / old.width;
      const ky = next.height / old.height;
      f.cx *= kx;
      f.x *= kx;
      f.cy = Math.min(next.groundY, f.cy * ky);
      f.y = Math.min(next.groundY, f.y * ky);
      if (f.mode !== "fly" && f.mode !== "away") {
        f.cy = f.y = next.groundY;
      }
      if (reducedMotion) f = restingFeather(next, traits, rng, performance.now());
    }
    apply();
  }

  // Last values written, so a frame writes only what changed (no needless style invalidation).
  let lastTransform = "";
  let lastOpacity = "";
  let lastShadowOpacity = "";
  let lastShadowTransform = "";

  /** Writes the pose to the DOM: transforms only (compositor). */
  function apply(): void {
    if (!f || !scene || !sprite) return;
    const p = featherPose(f, scene);
    const face = p.sy >= 0 ? "top" : "under";
    if (face !== shownFace) {
      top.style.visibility = face === "top" ? "visible" : "hidden";
      under.style.visibility = face === "under" ? "visible" : "hidden";
      shownFace = face;
      lastTransform = "";
      lastOpacity = "";
    }
    const el = face === "top" ? top : under;
    const hidden = f.mode === "away";
    const transform = `translate3d(${(p.x - sprite.pivotX).toFixed(1)}px, ${(p.y - sprite.pivotY).toFixed(1)}px, 0) rotate(${p.angle.toFixed(3)}rad) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})`;
    if (transform !== lastTransform) el.style.transform = lastTransform = transform;
    const opacity = hidden ? "0" : "1";
    if (opacity !== lastOpacity) el.style.opacity = lastOpacity = opacity;
    const L = scene.length;
    const sh = hidden ? 0 : p.shadow;
    const shadowOpacity = sh.toFixed(2);
    if (shadowOpacity !== lastShadowOpacity) shadow.style.opacity = lastShadowOpacity = shadowOpacity;
    if (sh > 0.01) {
      const spread = 1.5 - 0.5 * sh;
      const t = `translate3d(${(p.x - L * 0.475).toFixed(1)}px, ${(scene.groundY - L * 0.06).toFixed(1)}px, 0) scale(${spread.toFixed(3)})`;
      if (t !== lastShadowTransform) shadow.style.transform = lastShadowTransform = t;
    }
    if (debug) {
      debug.mode = f.mode;
      debug.x = p.x;
      debug.y = p.y;
    }
  }

  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
  }

  function start(): void {
    if (frame || !running()) return;
    window.clearTimeout(wake);
    wake = 0;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function sleepUntil(ms: number): void {
    window.clearTimeout(wake);
    wake = window.setTimeout(() => {
      wake = 0;
      if (f?.mode === "away" && scene) {
        if (window.scrollY > 150) return; // comes back when the visitor scrolls back up
        reenter(f, performance.now(), scene, rng);
      }
      start();
    }, Math.max(50, ms));
  }

  function tick(now: number): void {
    frame = 0;
    if (!running() || !f || !scene) return;
    const budget = level >= 2 ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (scrollDelta !== 0) {
      scrollWind(f, now, scrollDelta, scene, traits, rng);
      scrollDelta = 0;
    }
    stepFeather(f, dt, now, scene, traits, rng, pointer, phone());
    apply();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    if (isIdle(f)) {
      if (f.mode === "rest") sleepUntil(f.restUntil - now);
      else if (window.scrollY <= 150) sleepUntil(1400);
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    const now = performance.now();
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (pointer) {
      const dt = (now - pointer.movedAt) / 1000;
      if (dt > 0.004) {
        const k = dt > 0.25 ? 1 : 0.5;
        pointer.vx += ((x - pointer.x) / dt - pointer.vx) * k;
        pointer.vy += ((y - pointer.y) / dt - pointer.vy) * k;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.movedAt = now;
    } else pointer = { x, y, vx: 0, vy: 0, movedAt: now };
    // Lying on the ground or between frames: wake up if the wind comes near.
    if (!frame && f && f.mode === "rest" && Math.hypot(x - f.x, y - f.y) < 280) start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers are tracked by touch events (they scroll)
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") {
      lastTouch = performance.now();
      pointer = null; // a new finger: no velocity carried over from the last one
    }
    track(t.clientX, t.clientY);
  }

  function puffAt(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!f || !scene || reducedMotion || !running()) return;
    // A click meant for a control stays the control's.
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    const s = puff(f, performance.now(), x, y, scene, traits, rng, phone());
    if (s > 0) {
      if (debug) debug.puffs++;
      start();
    }
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    puffAt(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    // A tap (not a scroll: a scroll gesture fires no click).
    if (performance.now() - lastTouch > 700) return;
    puffAt(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    scrollDelta += y - lastScrollY;
    lastScrollY = y;
    if (!f || !running()) return;
    if (f.mode === "away") {
      if (y <= 150 && !wake) sleepUntil(700);
      return;
    }
    if (!frame && (f.mode === "fly" || (scrollDelta > 6 && f.mode === "rest"))) start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const dprChanged = (next >= 2) !== (level >= 2);
    level = next;
    if (level >= 3) {
      stop();
      return;
    }
    if (dprChanged) paint();
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [700, 2000, 4500].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(wake);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __feather?: FeatherDebug }).__feather;
  };
}
