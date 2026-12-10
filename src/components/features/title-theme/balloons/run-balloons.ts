/**
 * The bunch of balloons over Up's hero: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model: each balloon is painted once into its own small sprite; a frame
 * is ~16 bodies of physics, 16 curves and 16 drawImage calls into one canvas,
 * clearing only the region that changed. The sway never stops, so the loop
 * runs while the hero is on screen (30 fps at governor level 2, stopped at 3).
 * Nothing in the frame loop or the input handlers reads layout: the hero is
 * measured on resize and while its content streams in.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a press on
 * a control stays the control's.
 */

import {
  balloonScene,
  loadLogoProfile,
  measureFaces,
  measureLogo,
  PHONE_WIDTH,
  type BalloonScene,
  type Profile,
} from "./layout";
import type { BalloonsParams } from "./params";
import { createRng, createWorld, escape, hitTest, isBusy, pop, refit, settle, stepWorld, tiedCount, type BalloonWorld, type Hand, type WorldTraits } from "./sim";
import { createPainter, drawWorld, sizePainter } from "./draw";

export interface BalloonsParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  params: BalloonsParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters for the perf and render checks (`window.__balloons`). */
interface BalloonsDebug {
  frames: number;
  workMs: number;
  count: () => number;
  pops: () => number;
  escapes: () => number;
  scene: () => BalloonScene | null;
  world: () => BalloonWorld | null;
  escape: () => void;
  /** Pops the balloon nearest the bunch's centre (or the one at x, y). */
  pop: (x?: number, y?: number) => boolean;
  /** Where balloon i is, in viewport px (for shoot scripts). */
  at: (i: number) => { x: number; y: number } | null;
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

export function runBalloons(parts: BalloonsParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  // On a phone the picture above the logo is all faces: no balloon slips away across it (pops still refill).
  const traits: WorldTraits = { sway: params.sway, escapeMin: params.escapeMin, escapeMax: params.escapeMax, autoEscape: window.innerWidth >= PHONE_WIDTH };
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const made = createPainter(canvas);
  if (!made) return () => undefined;
  const painter = made;

  let scene: BalloonScene | null = null;
  let world: BalloonWorld | null = null;
  let profile: Profile | null = null;
  let profileTried = false;
  let profileReady = false;
  let profileBox: { left: number; top: number; width: number; height: number } | null = null;
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let hand: Hand | null = null;
  let handAt = 0;
  let lastScrollY = window.scrollY;
  let lastScrollT = performance.now();
  let scrollV = 0;
  let lastTouch = -1e9;
  let press: { id: number; x: number; y: number; t: number; dragging: boolean } | null = null;

  const debug: BalloonsDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          count: () => (world ? tiedCount(world) : 0),
          pops: () => world?.pops ?? 0,
          escapes: () => world?.escapes ?? 0,
          scene: () => scene,
          world: () => world,
          escape: () => {
            if (world && scene) escape(world, scene);
            start();
          },
          pop: (x?: number, y?: number) => {
            if (!world || !scene) return false;
            const b =
              x !== undefined && y !== undefined
                ? hitTest(world, x + window.scrollX - pageLeft, y + window.scrollY - pageTop)
                : world.balloons.filter((q) => q.state === "tied").sort((a, c) => c.z - a.z)[0];
            const ok = b ? pop(world, b.id, scene, rng) : false;
            start();
            return ok;
          },
          at: (i: number) => {
            const b = world?.balloons[i];
            return b ? { x: b.x + pageLeft - window.scrollX, y: b.y + pageTop - window.scrollY } : null;
          },
        }
      : null;
  if (debug) (window as unknown as { __balloons?: BalloonsDebug }).__balloons = debug;

  const holdStyle = document.createElement("style");
  holdStyle.textContent = "html[data-balloon-hold],html[data-balloon-hold] *{user-select:none;-webkit-user-select:none;-webkit-user-drag:none}";
  document.head.appendChild(holdStyle);

  const phone = () => window.innerWidth < PHONE_WIDTH;
  const dprNow = () => (level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1));

  function draw(): void {
    if (!world || !scene) return;
    drawWorld(painter, world, scene);
  }

  function measure(): void {
    if (disposed) return;
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const isPhone = phone();
    const logo = measureLogo(layer, section);
    if (logo && !profileTried) {
      // The letters' real top edge: read once from the logo's alpha (a CORS copy), then measure again.
      profileTried = true;
      profileBox = logo.box;
      void loadLogoProfile(logo).then((p) => {
        if (disposed) return;
        profile = p;
        profileReady = true;
        measure();
      });
    }
    // Wait for the letters (or the fallback timer) rather than tie the knot to the logo's box.
    if (!profileReady) return;
    // The profile was read for the logo's box at that time: move it with the box.
    let prof = profile;
    if (prof && logo && profileBox) {
      const kx = logo.box.width / Math.max(1, profileBox.width);
      if (Math.abs(kx - 1) > 0.01 || Math.abs(logo.box.left - profileBox.left) > 0.5 || Math.abs(logo.box.top - profileBox.top) > 0.5) {
        const src = prof;
        const tops = new Float32Array(src.tops.length);
        for (let i = 0; i < tops.length; i++) tops[i] = logo.box.top + (src.tops[i] - profileBox.top) * kx;
        prof = { x0: logo.box.left, step: src.step * kx, tops };
      }
    }
    const faceDefs = [
      { x: params.faceX, y: params.faceY, r: params.faceR },
      { x: params.face2X, y: params.face2Y, r: params.face2R },
    ].filter((f) => f.r > 0);
    const next = balloonScene({
      width,
      height,
      phone: isPhone,
      size: params.size,
      side: params.side,
      count: Math.max(10, params.count - (isPhone ? 2 : 0)),
      logo: logo?.box ?? null,
      profile: prof,
      faces: measureFaces(layer, section, faceDefs),
    });
    sizePainter(painter, canvas, next.canvasWidth, height, dprNow());
    const old = scene;
    scene = next;
    traits.autoEscape = !isPhone;
    if (!world) {
      world = createWorld(next, next.count, traits, rng);
      settle(world, next, { ...traits, sway: reducedMotion ? 0 : traits.sway }, reducedMotion ? 6 : 3, rng);
    } else if (old && (Math.abs(old.knot.x - next.knot.x) > 0.5 || Math.abs(old.knot.y - next.knot.y) > 0.5 || Math.abs(old.r - next.r) > 0.2)) {
      refit(world, old, next);
    }
    draw();
    start();
  }
  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion && world !== null;
  }

  function start(): void {
    if (frame || !running()) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(now: number): void {
    frame = 0;
    if (!running() || !world || !scene) return;
    // The plain sway is slow (a few px a second): 30 fps draws it as smoothly at half the cost.
    // The hand, a drag, a scroll, a pop or an escape get 60.
    const handNear = hand !== null && now - handAt < 900;
    const busy = handNear || isBusy(world) || Math.abs(scrollV) > 20;
    const budget = level >= 2 || !busy ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    // Scroll speed decays when the page stops.
    if (now - lastScrollT > 120) scrollV *= Math.exp(-dt * 8);
    // A hand that stopped moving a while ago is no longer pushing through.
    const h = hand && now - handAt < 900 ? hand : null;
    stepWorld(world, scene, traits, { hand: h, scrollV }, dt, rng);
    if (hand) {
      hand.vx *= Math.exp(-dt * 10);
      hand.vy *= Math.exp(-dt * 10);
    }
    draw();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    frame = window.requestAnimationFrame(tick);
  }

  // ---- input --------------------------------------------------------------------------
  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    return { x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop };
  }

  function track(clientX: number, clientY: number): void {
    const now = performance.now();
    const { x, y } = toLayer(clientX, clientY);
    if (hand) {
      const dt = (now - handAt) / 1000;
      if (dt > 0.004) {
        const k = dt > 0.25 ? 1 : 0.5;
        hand.vx += ((x - hand.x) / dt - hand.vx) * k;
        hand.vy += ((y - hand.y) / dt - hand.vy) * k;
      }
      hand.x = x;
      hand.y = y;
    } else hand = { x, y, vx: 0, vy: 0 };
    handAt = now;
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers are tracked by touch events (they scroll)
    if (press && world) {
      const { x, y } = toLayer(e.clientX, e.clientY);
      if (!press.dragging && Math.hypot(x - press.x, y - press.y) > 6) {
        press.dragging = true;
        world.grab = { id: press.id, x, y };
      }
      if (press.dragging && world.grab) {
        world.grab.x = x;
        world.grab.y = y;
        hand = null; // the hand is holding a string now, not pushing
        return;
      }
    }
    track(e.clientX, e.clientY);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0 || !world || !running()) return;
    if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
    const { x, y } = toLayer(e.clientX, e.clientY);
    const b = hitTest(world, x, y);
    if (!b || b.state === "free") return;
    press = { id: b.id, x, y, t: performance.now(), dragging: false };
    // Holding a string must not select the logo: no selection while the press lasts (a style, not preventDefault).
    holdSelection(true, e.target);
  }

  // While a string is held, the press is the balloon's: no text selection and no native image
  // drag (which would cancel the pointer). Only for the length of a press that began ON a balloon;
  // nothing else on the page is blocked.
  function cancelDefault(e: Event): void {
    e.preventDefault();
  }
  let heldImg: HTMLImageElement | null = null;
  function holdSelection(on: boolean, target?: EventTarget | null): void {
    const root = document.documentElement;
    if (heldImg) {
      heldImg.removeAttribute("draggable");
      heldImg = null;
    }
    if (on && target instanceof HTMLImageElement && !target.hasAttribute("draggable")) {
      heldImg = target;
      target.setAttribute("draggable", "false");
    }
    if (on) {
      root.setAttribute("data-balloon-hold", "");
      document.addEventListener("selectstart", cancelDefault, true);
      document.addEventListener("dragstart", cancelDefault, true);
    } else {
      root.removeAttribute("data-balloon-hold");
      document.removeEventListener("selectstart", cancelDefault, true);
      document.removeEventListener("dragstart", cancelDefault, true);
    }
  }

  function endPress(e: PointerEvent): void {
    if (!press || !world || !scene) return;
    const p = press;
    press = null;
    holdSelection(false);
    if (p.dragging) {
      world.grab = null; // let go: it swings back on its string
      return;
    }
    if (e.type === "pointerup" && performance.now() - p.t < 600) {
      const { x, y } = toLayer(e.clientX, e.clientY);
      const b = hitTest(world, x, y);
      if (b && b.id === p.id) pop(world, b.id, scene, rng);
    }
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") {
      lastTouch = performance.now();
      hand = null; // a new finger: no velocity carried over from the last one
    }
    track(t.clientX, t.clientY);
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click) on a balloon pops it.
    if (performance.now() - lastTouch > 700 || !world || !scene || !running()) return;
    if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
    const { x, y } = toLayer(e.clientX, e.clientY);
    const b = hitTest(world, x, y);
    if (b && b.state !== "free") pop(world, b.id, scene, rng);
  }

  function onScroll(): void {
    const now = performance.now();
    const y = window.scrollY;
    const dt = Math.max(8, now - lastScrollT) / 1000;
    const v = (y - lastScrollY) / dt;
    scrollV += (v - scrollV) * Math.min(1, dt * 12);
    lastScrollY = y;
    lastScrollT = now;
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
    if (dprChanged && scene) {
      sizePainter(painter, canvas, scene.canvasWidth, scene.height, dprNow());
      draw();
    }
    if (level >= 3) stop();
    else start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [400, 1200, 2500, 4500].map((ms) =>
    window.setTimeout(() => {
      if (ms >= 2500) profileReady = true; // no alpha (or no logo image): tie to the logo's box
      measure();
    }, ms)
  );
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", endPress, { passive: true });
    window.addEventListener("pointercancel", endPress, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    if (press) holdSelection(false);
    holdStyle.remove();
    stop();
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", endPress);
    window.removeEventListener("pointercancel", endPress);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __balloons?: BalloonsDebug }).__balloons;
  };
}
