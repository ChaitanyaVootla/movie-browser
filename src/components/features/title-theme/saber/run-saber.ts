/**
 * The saber over Star Wars's hero: the loop, the input and the page's rules
 * (pause off screen and in hidden tabs, the frame-time governor, reduced motion).
 *
 * Cost model: every drawing (hilt, core, glow, the logo's light) is painted
 * once per layout into a small canvas; a frame is a few lines of arithmetic and
 * a handful of transform / opacity writes (only when the value changed), so the
 * compositor does the rest. The one canvas drawn per frame is the afterglow
 * fan, and only for its 300 ms. Dark, the loop sleeps; lit and undisturbed,
 * only the hum runs, at a film's frame rate (30 fps). Nothing in the frame loop
 * or the input handlers reads layout: the hero is measured on resize and while
 * its content streams in.
 *
 * Input never blocks the page: the layers are `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on a
 * control stays the control's (no toggle).
 */

import { bladeBox, bladeColors, drawTrail, hiltBox, paintCore, paintGlow, paintHilt, paintHiltLight, paintLogoLight, sizeTrail, type TrailBox } from "./art";
import { findLogoImage, measureSaberScene, swellCap, type SaberScene } from "./layout";
import {
  bladeNearness,
  createRng,
  createSaber,
  isDark,
  isSteady,
  litSaber,
  saberPose,
  stepSaber,
  swish,
  toggle,
  type SaberPose,
  type SaberState,
} from "./motion";
import type { SaberParams } from "./params";

export interface SaberElements {
  ground: HTMLElement;
  trail: HTMLCanvasElement;
  glowClip: HTMLElement;
  glow: HTMLCanvasElement;
  shadow: HTMLElement;
  logo: HTMLCanvasElement;
  coreClip: HTMLElement;
  core: HTMLCanvasElement;
  hilt: HTMLCanvasElement;
  hiltLight: HTMLCanvasElement;
}

export interface SaberRunParts {
  /** The solid layer (its box is the hero section's). */
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  parts: SaberElements;
  params: SaberParams;
  reducedMotion: boolean;
  /** Development: a fixed seed for the hum. */
  seed?: number;
}

/** Development counters and controls for the perf and render checks (`window.__saber`). */
interface SaberDebug {
  frames: number;
  workMs: number;
  phase: string;
  toggles: number;
  swishes: number;
  scene: () => SaberScene | null;
  pose: () => SaberPose | null;
  toggle: () => void;
  swish: (dir: 1 | -1) => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const FILM_FRAME_MS = 1000 / 30;
/** A pass across the blade faster than this (px/s) leaves the afterglow fan. */
const SWISH_SPEED = 650;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

interface PointerTrack {
  x: number;
  y: number;
  vx: number;
  vy: number;
  at: number;
  /** The last velocity sample (position and time). */
  sx: number;
  sy: number;
  sat: number;
}

export function runSaber(run: SaberRunParts): () => void {
  const { layer, section, article, parts, params, reducedMotion } = run;
  const { ground, trail, glowClip, glow, shadow, logo, coreClip, core, hilt, hiltLight } = parts;
  const rng = createRng(run.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const debug: SaberDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          phase: "off",
          toggles: 0,
          swishes: 0,
          scene: () => scene,
          pose: () => (s ? saberPose(s, performance.now()) : null),
          toggle: () => {
            if (s && toggle(s, performance.now())) start();
          },
          swish: (dir) => {
            if (!s) return;
            swish(s, performance.now(), dir, 2200, 0.5);
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __saber?: SaberDebug }).__saber = debug;

  let scene: SaberScene | null = null;
  let s: SaberState | null = null;
  let paintedKey = "";
  let groundBase = "";
  let trailBox: TrailBox | null = null;
  let trailDrawn = false;
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let heroH = 1;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
  let pointer: PointerTrack | null = null;
  let lastTouch = -1e9;

  const scrollTarget = () => Math.min(1, Math.max(0, 1 - window.scrollY / Math.max(1, heroH * 0.5)));

  function paint(): void {
    if (!scene) return;
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const img = findLogoImage(section);
    const lb = scene.logo;
    const key = [
      scene.L,
      scene.bladeLen,
      scene.emitterX,
      scene.y,
      dpr,
      params.hue,
      img?.currentSrc ?? "",
      img?.complete ? 1 : 0,
      lb ? `${lb.left.toFixed(1)},${lb.top.toFixed(1)},${lb.width.toFixed(1)},${lb.height.toFixed(1)}` : "",
    ].join("|");
    if (key === paintedKey) return;
    paintedKey = key;

    const hb = hiltBox(scene);
    paintHilt(hilt, scene, dpr);
    paintHiltLight(hiltLight, scene, dpr, params.hue);
    const hiltT = `translate3d(${(scene.hiltX - hb.originX).toFixed(1)}px, ${(scene.y - hb.originY).toFixed(1)}px, 0)`;
    hilt.style.transform = hiltT;
    hiltLight.style.transform = hiltT;

    // The contact shadow under the hilt.
    shadow.style.width = `${Math.round(scene.L * 1.2)}px`;
    shadow.style.height = `${Math.round(scene.D * 1.5)}px`;
    shadow.style.transform = `translate3d(${(scene.hiltX - scene.L * 0.08).toFixed(1)}px, ${(scene.y - scene.D * 0.3).toFixed(1)}px, 0)`;

    const gb = bladeBox(scene, "glow");
    const cb = bladeBox(scene, "core");
    paintGlow(glow, scene, dpr, params.hue);
    paintCore(core, scene, dpr, params.hue);
    Object.assign(glowClip.style, {
      left: `${scene.emitterX}px`,
      top: `${(scene.y - gb.height / 2).toFixed(1)}px`,
      width: `${gb.width}px`,
      height: `${gb.height}px`,
    });
    Object.assign(coreClip.style, {
      left: `${scene.emitterX - 1}px`,
      top: `${(scene.y - cb.height / 2).toFixed(1)}px`,
      width: `${cb.width + 1}px`,
      height: `${cb.height}px`,
    });
    core.style.left = "1px";
    glow.style.transformOrigin = "0 50%";
    core.style.transformOrigin = "0 50%";

    // The light on the ground: an ellipse round the blade, from just behind the emitter to past the tip.
    const c = bladeColors(params.hue).rgb;
    const gl = scene.emitterX - scene.L * 0.3;
    const gw = scene.bladeLen + scene.L * 0.5;
    const gh = scene.glow * (scene.phone ? 3.6 : 4.4);
    Object.assign(ground.style, {
      width: `${Math.round(gw)}px`,
      height: `${Math.round(gh)}px`,
      background: `radial-gradient(closest-side, rgba(${c.mid.join(", ")}, 0.5), rgba(${c.deep.join(", ")}, 0.22) 55%, rgba(${c.deep.join(", ")}, 0))`,
      transformOrigin: `${Math.round(scene.emitterX - gl)}px 50%`,
    });
    groundBase = `translate3d(${gl.toFixed(1)}px, ${(scene.y - gh / 2).toFixed(1)}px, 0)`;

    // Our logo, lit from below (or from above, when the saber lies over it).
    if (img && lb && paintLogoLight(logo, img, scene, dpr, params.hue)) {
      logo.style.transform = `translate3d(${(lb.left - 2).toFixed(1)}px, ${(lb.top - 2).toFixed(1)}px, 0)`;
      logo.style.visibility = "visible";
    } else {
      logo.style.visibility = "hidden";
    }

    trailBox = sizeTrail(trail, scene, dpr);
    trail.style.transform = `translate3d(${scene.emitterX}px, ${(scene.y - trailBox.originY).toFixed(1)}px, 0)`;
    trailDrawn = false;
    resetWrites();
  }

  function measure(): void {
    if (disposed) return;
    scene = measureSaberScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    heroH = scene.phone ? Math.max(1, rect.height) : Math.max(1, Math.min(rect.height, scene.height));
    paint();
    if (!s) {
      const now = performance.now();
      s = reducedMotion || level >= 3 ? litSaber(now, rng, params.unstable) : createSaber(now, params.igniteDelay, rng, params.unstable);
      s.scroll = scrollTarget();
    }
    s.len = scene.bladeLen;
    s.swellCap = swellCap(scene);
    apply(saberPose(s, performance.now()));
    if (!frame && running() && !isDark(s)) start();
  }

  // Last values written, so a frame writes only what changed (no needless style invalidation).
  const written = new Map<HTMLElement, { transform?: string; opacity?: string }>();
  function resetWrites(): void {
    written.clear();
  }
  function write(el: HTMLElement, prop: "transform" | "opacity", value: string): void {
    let w = written.get(el);
    if (!w) written.set(el, (w = {}));
    if (w[prop] === value) return;
    w[prop] = value;
    el.style[prop] = value;
  }

  function apply(p: SaberPose): void {
    if (!scene) return;
    const len = scene.bladeLen;
    write(glow, "transform", `translate3d(${(-(1 - p.glowExt) * len).toFixed(1)}px, 0, 0) scaleY(${p.glowW.toFixed(3)})`);
    write(glow, "opacity", p.glow.toFixed(3));
    write(core, "transform", `translate3d(${(-(1 - p.ext) * len).toFixed(1)}px, 0, 0) scaleY(${p.coreW.toFixed(3)})`);
    write(core, "opacity", p.ext > 0.004 ? p.core.toFixed(3) : "0");
    const light = Math.min(1, p.light);
    write(hiltLight, "opacity", (light * 0.95).toFixed(3));
    write(logo, "opacity", Math.min(1, p.light * 1.05).toFixed(3));
    write(ground, "opacity", (Math.min(1, p.groundLight) * 0.9).toFixed(3));
    write(ground, "transform", `${groundBase} scaleX(${Math.max(0.02, p.glowExt).toFixed(3)})`);
    if (trailBox && (p.trail || trailDrawn)) {
      if (p.trail && level < 2) {
        drawTrail(trail, trailBox, dpr, scene, params.hue, p.trail.alpha, p.trail.angle, p.ext);
        trailDrawn = true;
      } else {
        drawTrail(trail, trailBox, dpr, scene, params.hue, 0, 0, 0);
        trailDrawn = false;
      }
    }
    if (debug && s) debug.phase = s.phase;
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
      start();
    }, Math.max(30, ms));
  }

  function proxTarget(now: number): number {
    if (!pointer || !scene || !s) return 0;
    // A finger that lifted, or a mouse that went still a while ago, stops counting.
    if (now - pointer.at > (now - lastTouch < 1500 ? 600 : 4000)) return 0;
    const litLen = scene.bladeLen * saberPose(s, now).ext;
    return bladeNearness(pointer.x, pointer.y, scene.emitterX, scene.y, litLen, scene.phone ? 90 : 150);
  }

  function tick(now: number): void {
    frame = 0;
    if (!running() || !s || !scene) return;
    const target = scrollTarget();
    const steady = isSteady(s, target);
    const budget = level >= 2 || steady ? FILM_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stepSaber(s, dt, now, proxTarget(now), target);
    apply(saberPose(s, now));
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    if (isDark(s)) {
      // Dark and still: sleep, until it is due to ignite by itself (or the visitor wakes it).
      if (s.wantLit && s.igniteAt > now) sleepUntil(s.igniteAt - now);
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    const now = performance.now();
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (!pointer || !scene || !s) {
      pointer = { x, y, vx: 0, vy: 0, at: now, sx: x, sy: y, sat: now };
      return;
    }
    // Velocity over at least 8 ms (a 1000 Hz mouse sends events 1 ms apart), reset after a pause.
    const sdt = (now - pointer.sat) / 1000;
    const vy = (y - pointer.sy) / Math.max(0.008, sdt);
    const vx = (x - pointer.sx) / Math.max(0.008, sdt);
    if (sdt > 0.25) {
      pointer.vx = 0;
      pointer.vy = 0;
      pointer.sx = x;
      pointer.sy = y;
      pointer.sat = now;
    } else if (sdt >= 0.008) {
      pointer.vx += (vx - pointer.vx) * 0.6;
      pointer.vy += (vy - pointer.vy) * 0.6;
      pointer.sx = x;
      pointer.sy = y;
      pointer.sat = now;
    }
    // Across the lit blade, fast: the afterglow fan.
    const was = pointer.y - scene.y;
    const is = y - scene.y;
    const crossed = (was < 0 && is >= 0) || (was > 0 && is <= 0);
    if (crossed && sdt <= 0.25) {
      const litLen = scene.bladeLen * saberPose(s, now).ext;
      const midX = (pointer.x + x) / 2;
      const speed = Math.hypot(vx, vy);
      if (midX > scene.emitterX && midX < scene.emitterX + litLen && Math.abs(vy) > SWISH_SPEED) {
        swish(s, now, is > was ? 1 : -1, speed, (midX - scene.emitterX) / Math.max(1, litLen));
        if (debug) debug.swishes++;
      }
    }
    pointer.x = x;
    pointer.y = y;
    pointer.at = now;
    if (!frame && !isDark(s)) start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers are tracked by touch events (they scroll)
    track(e.clientX, e.clientY);
  }

  function onPointerOut(e: PointerEvent): void {
    if (e.pointerType !== "touch" && e.relatedTarget === null) pointer = null;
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

  function onClick(e: MouseEvent): void {
    if (!s || !scene || reducedMotion || !running()) return;
    // A click meant for a control stays the control's; so does selecting text.
    if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
    if (e.button !== 0 || (window.getSelection()?.toString() ?? "") !== "") return;
    const x = e.clientX + window.scrollX - pageLeft;
    const y = e.clientY + window.scrollY - pageTop;
    if (x < 0 || x > scene.width || y < 0 || y > heroH) return;
    if (toggle(s, performance.now())) {
      if (debug) debug.toggles++;
      start();
    }
  }

  function onScroll(): void {
    if (!s || !running()) return;
    if (!frame && s.wantLit && s.phase !== "off") start();
    else if (!frame && Math.abs(s.scroll - scrollTarget()) > 0.002) start();
  }

  /** The state as it is now (a function, so the compiler does not narrow it across calls). */
  function current(): SaberState | null {
    return s;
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

  function still(): void {
    // The governor's last step, or reduced motion: the composed still (lit unless the visitor turned it off).
    if (!s) return;
    const now = performance.now();
    if (s.wantLit) {
      const lit = litSaber(now, rng, params.unstable);
      lit.scroll = scrollTarget();
      lit.len = s.len;
      lit.swellCap = s.swellCap;
      s = lit;
    }
    apply(saberPose(s, now));
  }

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const dprChanged = (next >= 2) !== (level >= 2);
    level = next;
    if (level >= 3) {
      stop();
      still();
      return;
    }
    if (dprChanged) {
      paintedKey = "";
      paint();
    }
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // The hero's content streams in after first paint, and the logo may swap its source: measure again.
  const remeasure = [400, 1200, 2500, 5000].map((ms) => window.setTimeout(measure, ms));
  const onLoad = (e: Event) => {
    if (e.target instanceof HTMLImageElement) measure();
  };
  section.addEventListener("load", onLoad, true);

  measure();
  window.addEventListener("scroll", onScroll, { passive: true });
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    // Dark at first: wake when it is due to ignite by itself.
    const first = current();
    if (first && first.wantLit && first.phase === "off") sleepUntil(first.igniteAt - performance.now());
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(wake);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    section.removeEventListener("load", onLoad, true);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __saber?: SaberDebug }).__saber;
  };
}
