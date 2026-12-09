/**
 * The Joker's card over The Dark Knight's hero: the loop, the input, the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * Cost model: each side of the card is painted ONCE into a small canvas; a
 * falling frame is the plate model's arithmetic and one CSS transform (3D,
 * compositor) plus two opacities. The canvas is drawn per frame only while the
 * card burns (1.6 s, one pass over its pixels) and the small smoke canvas only
 * while there is smoke. While the card lies there and between cards, the loop
 * sleeps on a timer. Nothing in the frame loop or input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on a
 * control stays the control's (no flick).
 */

import { aeroFor, createRng, lerp } from "./aero";
import { paintBack, paintFace } from "./art";
import { burnField, burnFront, renderBurn, type BurnField } from "./burn";
import {
  bat,
  createCard,
  poseOf,
  restingCard,
  scrollWind,
  spawn,
  stepCard,
  type CardScene,
  type CardTraits,
  type JokerCard,
  type Mode,
} from "./card";
import { flickPose, idleFlick, stepFlick, throwFlick } from "./flick";
import { createFx, drawFx, emit, fxAlive, smokeSprite, type Fx } from "./fx";
import { measureCardScene } from "./layout";
import type { JokerCardParams } from "./params";
import { cssTransform, lightFor, project, rotation, type Pose } from "./pose";

export interface JokerCardParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  main: HTMLElement;
  flick: HTMLElement;
  shadow: HTMLElement;
  fx: HTMLCanvasElement;
  params: JokerCardParams;
  reducedMotion: boolean;
  /** Development: a fixed seed. */
  seed?: number;
}

interface CardView {
  root: HTMLElement;
  face: HTMLCanvasElement;
  back: HTMLCanvasElement;
  shade: [HTMLElement, HTMLElement];
  glint: [HTMLElement, HTMLElement];
  edges: HTMLElement[];
  last: { transform: string; shade: string; glint: string; edge: string; visible: boolean; side: number };
}

/** Development counters and jumps for the perf and render scripts (`window.__jokerCard`). */
interface JokerCardDebug {
  frames: number;
  workMs: number;
  mode: Mode;
  x: number;
  y: number;
  bats: number;
  flicks: number;
  scene: () => CardScene | null;
  fall: () => void;
  rest: () => void;
  burn: () => void;
  flick: (x: number, y: number) => void;
  /** End the current wait or rest now (a landed card starts burning). */
  hurry: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
const SMOKE_MS = 1500;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function viewOf(root: HTMLElement): CardView | null {
  const sides = root.querySelectorAll<HTMLElement>("[data-side]");
  const face = sides[0]?.querySelector("canvas");
  const back = sides[1]?.querySelector("canvas");
  const shade = [sides[0]?.querySelector<HTMLElement>("[data-shade]"), sides[1]?.querySelector<HTMLElement>("[data-shade]")];
  const glint = [sides[0]?.querySelector<HTMLElement>("[data-glint]"), sides[1]?.querySelector<HTMLElement>("[data-glint]")];
  const edges = Array.from(root.querySelectorAll<HTMLElement>("[data-edge]"));
  if (!face || !back || !shade[0] || !shade[1] || !glint[0] || !glint[1] || edges.length !== 2) return null;
  return {
    root,
    face,
    back,
    shade: [shade[0], shade[1]],
    glint: [glint[0], glint[1]],
    edges,
    last: { transform: "", shade: "", glint: "", edge: "", visible: false, side: -1 },
  };
}

export function runJokerCard(parts: JokerCardParts): () => void {
  const { layer, section, article, shadow, fx: fxCanvas, params, reducedMotion } = parts;
  const mainView = viewOf(parts.main);
  const flickView = viewOf(parts.flick);
  if (!mainView || !flickView) return () => {};
  const main = mainView;
  const thrown = flickView;
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const traits: CardTraits = {
    restMs: params.rest * 1000,
    burnMs: params.burn * 1000,
    smokeMs: SMOKE_MS,
    gapMinMs: params.gapMin * 1000,
    gapMaxMs: params.gapMax * 1000,
  };

  let scene: CardScene | null = null;
  let aero = aeroFor(60);
  let card: JokerCard | null = null;
  const flick = idleFlick();
  let fx: Fx = createFx(rng);
  const sprite = smokeSprite();
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
  let mode: Mode | null = null;
  let firstSpawn = true;
  let pageLeft = 0;
  let pageTop = 0;
  let lastScrollY = window.scrollY;
  let scrollDelta = 0;
  let lastTouch = -1e9;
  let pointer: { x: number; y: number; vx: number; vy: number; at: number } | null = null;

  // The art, painted once per size and resolution; card canvases are copies.
  const faceArt = document.createElement("canvas");
  const backArt = document.createElement("canvas");
  let artKey = "";
  let artDpr = 1;
  let artPixels: Uint8ClampedArray | null = null;
  // The burn in flight.
  let burn: { field: BurnField; out: ImageData; ctx: CanvasRenderingContext2D; startedAt: number; front: number } | null = null;
  let glowAt: { x: number; y: number } | null = null;
  // Where the smoke rises from: the glow, smoothed, so the column does not zigzag with the fire.
  let smokeAt: { x: number; y: number } | null = null;
  let fxBox = { left: 0, top: 0, w: 0, h: 0 };
  let fxShown = false;

  const debug: JokerCardDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "wait",
          x: 0,
          y: 0,
          bats: 0,
          flicks: 0,
          scene: () => scene,
          fall: () => {
            if (!card || !scene) return;
            spawn(card, scene, rng, performance.now());
            start();
          },
          rest: () => {
            if (!scene) return;
            const now = performance.now();
            card = restingCard(scene, rng, now);
            card.until = now + traits.restMs;
            start();
            render(now);
          },
          burn: () => {
            if (!scene) return;
            const now = performance.now();
            card = restingCard(scene, rng, now);
            card.mode = "burn";
            card.until = now + traits.burnMs;
            card.burnCorner = rng() < 0.5 ? -1 : 1;
            start();
          },
          hurry: () => {
            if (card && Number.isFinite(card.until)) card.until = performance.now();
            start();
          },
          flick: (x: number, y: number) => {
            if (!scene) return;
            throwFlick(flick, x, y, scene.width, rng, performance.now());
            dress(thrown);
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __jokerCard?: JokerCardDebug }).__jokerCard = debug;


  function sizeView(v: CardView): void {
    if (!scene) return;
    v.root.style.width = `${scene.W}px`;
    v.root.style.height = `${scene.L}px`;
    v.edges[0].style.top = "0px";
    v.edges[1].style.top = `${scene.L}px`;
  }

  /** Copies the art onto a card's two canvases (a fresh, unburnt card). */
  function dress(v: CardView): void {
    if (!scene) return;
    for (const [dst, src] of [
      [v.face, faceArt],
      [v.back, backArt],
    ] as const) {
      dst.width = src.width;
      dst.height = src.height;
      dst.style.width = `${scene.W}px`;
      dst.style.height = `${scene.L}px`;
      const ctx = dst.getContext("2d");
      ctx?.clearRect(0, 0, dst.width, dst.height);
      ctx?.drawImage(src, 0, 0);
    }
  }

  function paint(): void {
    if (!scene) return;
    const dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const key = `${scene.W}x${scene.L}@${dpr}`;
    if (key === artKey) return;
    artKey = key;
    artDpr = dpr;
    paintFace(faceArt, scene.W, scene.L, dpr);
    paintBack(backArt, scene.W, scene.L, dpr);
    artPixels = faceArt.getContext("2d")?.getImageData(0, 0, faceArt.width, faceArt.height).data ?? null;
    sizeView(main);
    sizeView(thrown);
    dress(main);
    dress(thrown);
    burn = null;
  }

  function measure(): void {
    if (disposed) return;
    const next = measureCardScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    const old = scene;
    scene = next;
    aero = aeroFor(next.L);
    paint();
    const now = performance.now();
    if (!card) {
      card = reducedMotion ? restingCard(next, rng, now) : createCard(next, rng, now, 250);
    } else if (old && (old.width !== next.width || old.height !== next.height)) {
      const kx = next.width / old.width;
      card.x *= kx;
      if (card.to) card.to.x *= kx;
      if (reducedMotion) card = restingCard(next, rng, now);
    }
    shadow.style.width = `${Math.round(next.W * 1.5)}px`;
    shadow.style.height = `${Math.round(next.L * 0.2)}px`;
    render(now);
  }

  function showPose(v: CardView, pose: Pose, warm: number, unlit = false): void {
    if (!scene) return;
    if (!v.last.visible) {
      v.root.style.visibility = "visible";
      v.last.visible = true;
    }
    const edge = unlit ? "0" : "1";
    if (edge !== v.last.edge) {
      v.last.edge = edge;
      for (const e of v.edges) e.style.opacity = edge;
    }
    const transform = cssTransform(pose, scene.W, scene.L);
    if (transform !== v.last.transform) v.root.style.transform = v.last.transform = transform;
    const light = lightFor(rotation(pose));
    const side = light.face ? 0 : 1;
    if (side !== v.last.side) {
      v.shade[1 - side].style.opacity = "0";
      v.glint[1 - side].style.opacity = "0";
      v.last.side = side;
      v.last.shade = v.last.glint = "";
    }
    // While it burns, the overlays would cover the holes: the fire lights it instead.
    const shade = unlit ? "0" : Math.max(0, light.shade - warm * 0.25).toFixed(2);
    if (shade !== v.last.shade) v.shade[side].style.opacity = v.last.shade = shade;
    const glint = unlit ? "0" : Math.min(1, light.glint + warm * 0.35).toFixed(2);
    if (glint !== v.last.glint) v.glint[side].style.opacity = v.last.glint = glint;
  }

  function hideView(v: CardView): void {
    if (!v.last.visible) return;
    v.root.style.visibility = "hidden";
    v.last.visible = false;
  }

  let lastShadow = "";
  function setShadow(opacity: number, x: number): void {
    if (!scene) return;
    const o = opacity.toFixed(2);
    if (o !== lastShadow) shadow.style.opacity = lastShadow = o;
    if (opacity > 0) {
      shadow.style.transform = `translate3d(${(x - scene.W * 0.75).toFixed(1)}px, ${(scene.groundY - scene.L * 0.1).toFixed(1)}px, 0)`;
    }
  }

  function placeFx(pose: Pose): void {
    if (!scene) return;
    const L = scene.L;
    const w = Math.round(L * 4);
    const h = Math.round(L * 5.2);
    const dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    fxBox = { left: pose.x - w / 2, top: scene.groundY + L * 0.4 - h, w, h };
    fxCanvas.width = Math.round(w * dpr);
    fxCanvas.height = Math.round(h * dpr);
    fxCanvas.style.width = `${w}px`;
    fxCanvas.style.height = `${h}px`;
    fxCanvas.style.transform = `translate3d(${fxBox.left.toFixed(1)}px, ${fxBox.top.toFixed(1)}px, 0)`;
    fxCanvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCanvas.style.visibility = "visible";
    fxShown = true;
    fx = createFx(rng);
    smokeAt = null;
  }

  function hideFx(): void {
    if (!fxShown) return;
    fxCanvas.getContext("2d")?.clearRect(0, 0, fxBox.w, fxBox.h);
    fxCanvas.style.visibility = "hidden";
    fxShown = false;
  }

  /** The card's mode changed: set up or tear down what the new one needs. */
  function enter(next: Mode, prev: Mode | null, pose: Pose, now: number): void {
    if (!scene || !card) return;
    if (next === "rest" && prev !== "settle") dress(main);
    if (next === "fall") {
      if (firstSpawn) {
        // The first card is already on its way when the page opens.
        card.y = lerp(scene.spawnY, scene.groundY, 0.14);
        firstSpawn = false;
      }
      dress(main);
      burn = null;
    } else if (next === "burn") {
      const ctx = main.face.getContext("2d");
      if (ctx && artPixels && main.face.width > 0) {
        const field = burnField(main.face.width, main.face.height, card.burnCorner, rng);
        const out = ctx.createImageData(main.face.width, main.face.height);
        out.data.set(artPixels.subarray(0, out.data.length));
        burn = { field, out, ctx, startedAt: now, front: -Infinity };
      }
      placeFx(pose);
    } else if (next === "smoke" || next === "wait") {
      hideView(main);
      setShadow(0, 0);
      if (next === "wait") hideFx();
    }
  }

  /** Writes the frame: card, flick, burn, smoke. */
  function render(now: number): void {
    if (!scene || !card) return;
    if (card.mode !== mode) {
      const prev = mode;
      mode = card.mode;
      if (prev !== null || card.mode === "fall") enter(card.mode, prev, poseOf(card, scene, now), now);
      if (prev === null && (card.mode === "wait" || card.mode === "smoke")) hideView(main);
    }
    const m = card.mode;
    let warm = 0;
    if (m === "fall" || m === "settle" || m === "rest" || m === "burn") {
      const pose = poseOf(card, scene, now);
      if (m === "burn" && burn && artPixels) {
        const p = Math.min(1, (now - burn.startedAt) / traits.burnMs);
        const front = burnFront(p, burn.field);
        const g = renderBurn(burn.out.data, artPixels, burn.field, front, now / 1000, burn.front);
        burn.front = front;
        const d = g.dirty;
        if (d.w > 0) burn.ctx.putImageData(burn.out, 0, 0, d.x, d.y, d.w, d.h);
        if (g.amount > 0) {
          const pt = project(pose, rotation(pose), g.x / artDpr - scene.W / 2, g.y / artDpr - scene.L / 2);
          glowAt = { x: pt.x - fxBox.left, y: pt.y - fxBox.top };
          warm = Math.min(1, g.amount / (burn.field.w * 0.25)) * (0.8 + 0.2 * Math.sin(now / 37));
        }
        setShadow(Math.max(0, 1 - p * 1.1), pose.x);
      } else if (m === "rest" || m === "settle") {
        setShadow(m === "rest" ? 1 : Math.min(1, (now - card.settleAt) / 300), pose.x);
      } else setShadow(0, 0);
      showPose(main, pose, warm, m === "burn");
      if (debug) {
        debug.x = pose.x;
        debug.y = pose.y;
      }
    }
    if (fxShown) {
      const ctx = fxCanvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, fxBox.w, fxBox.h);
        const burning = m === "burn" && warm > 0;
        if (glowAt && (burning || (m === "smoke" && now < card.until - SMOKE_MS + 350))) {
          smokeAt = smokeAt ?? { ...glowAt };
          smokeAt.x += (glowAt.x - smokeAt.x) * 0.06;
          smokeAt.y += (glowAt.y - smokeAt.y) * 0.06;
          emit(fx, smokeAt.x, smokeAt.y, now, scene.L, rng, false);
          if (burning && level < 2) emit(fx, glowAt.x, glowAt.y, now, scene.L, rng, true, false);
        }
        const glow = burning && glowAt ? { x: glowAt.x, y: glowAt.y, a: warm, groundY: scene.groundY - fxBox.top } : null;
        drawFx(ctx, fx, now, level >= 2 ? null : sprite, glow, scene.L);
      }
    }
    if (flick.active) {
      showPose(thrown, flickPose(flick, scene.cam), 0);
    } else hideView(thrown);
    if (debug) debug.mode = m;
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

  function tick(now: number): void {
    frame = 0;
    if (!running() || !card || !scene) return;
    const budget = level >= 2 ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (scrollDelta !== 0) {
      scrollWind(card, scrollDelta, scene);
      scrollDelta = 0;
    }
    stepCard(card, dt, now, scene, traits, rng, aero);
    stepFlick(flick, dt, scene.width, scene.height, scene.L);
    render(now);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    const m = card.mode;
    const smoking = fxShown && fxAlive(fx, now);
    if (m === "fall" || m === "settle" || m === "burn" || m === "smoke" || flick.active || smoking) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    if (fxShown && m === "wait") hideFx();
    // Lying there or between cards: sleep until the next thing happens.
    if (Number.isFinite(card.until)) sleepUntil(card.until - now);
  }

  // ---- input --------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    const now = performance.now();
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (pointer) {
      const dt = (now - pointer.at) / 1000;
      if (dt > 0.004) {
        const k = dt > 0.25 ? 1 : 0.5;
        pointer.vx += ((x - pointer.x) / dt - pointer.vx) * k;
        pointer.vy += ((y - pointer.y) / dt - pointer.vy) * k;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.at = now;
    } else pointer = { x, y, vx: 0, vy: 0, at: now };
    if (!card || !scene || !running()) return;
    if (bat(card, now, x, y, pointer.vx, pointer.vy, scene)) {
      if (debug) debug.bats++;
      start();
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers come through touch events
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

  function flickAt(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!scene || !running()) return;
    // A click meant for a control stays the control's.
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (x < 0 || x > scene.width || y < 0 || y > scene.groundY) return;
    throwFlick(flick, x, y, scene.width, rng, performance.now());
    dress(thrown);
    if (debug) debug.flicks++;
    start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    flickAt(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click).
    if (performance.now() - lastTouch > 700) return;
    flickAt(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    scrollDelta += y - lastScrollY;
    lastScrollY = y;
    if (card?.mode === "fall" && !frame) start();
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
    const dprChanged = next >= 2 !== level >= 2;
    level = next;
    if (level >= 3) {
      stop();
      return;
    }
    if (dprChanged && card?.mode !== "burn") paint();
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
    if (debug) delete (window as unknown as { __jokerCard?: JokerCardDebug }).__jokerCard;
  };
}
