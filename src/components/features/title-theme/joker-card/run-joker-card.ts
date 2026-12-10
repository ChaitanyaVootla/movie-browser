/**
 * The Joker's cards over The Dark Knight's hero: the loop, the input, the
 * page's rules (pause off screen and in hidden tabs, the frame-time governor,
 * reduced motion).
 *
 * A few cards are in play at once (3 on desktop, 2 on a phone), each in its
 * own slot with its own life (`card.ts`): it falls, lands, lies there, does
 * the trick (`trick.ts`), burns where it stuck and smokes; the first falls
 * at once and the others follow a couple of seconds apart, so they never move
 * in step.
 *
 * Cost model: each side of a card is painted ONCE (the art is shared and copied
 * onto each card); a falling frame is the plate model's arithmetic and one CSS
 * transform (3D, compositor) plus two opacities per card. A canvas is drawn per
 * frame only while its card burns (only the pixels near the line) and a slot's
 * small fx canvas only while it has dust or smoke. While every card lies still
 * or waits, the loop sleeps on a timer. Nothing in the loop or input reads layout.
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
import { dress, hideView, showPose, sizeView, viewOf, type CardView } from "./card-view";
import { flickPose, idleFlick, stepFlick, throwFlick } from "./flick";
import { createFx, drawFx, emit, fxAlive, kickDust, smokeSprite, type Fx } from "./fx";
import { measureCardScene } from "./layout";
import type { JokerCardParams } from "./params";
import { project, rotation, type Pose } from "./pose";
import { IMPACT_MS, trickFlash } from "./trick";

export interface JokerCardSlotParts {
  card: HTMLElement;
  shadow: HTMLElement;
  fx: HTMLCanvasElement;
}

export interface JokerCardParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  slots: JokerCardSlotParts[];
  flick: HTMLElement;
  params: JokerCardParams;
  reducedMotion: boolean;
  /** Development: a fixed seed. */
  seed?: number;
}

/** One card in play and everything on the page that belongs to it. */
interface Slot {
  card: JokerCard | null;
  view: CardView;
  shadow: HTMLElement;
  fxCanvas: HTMLCanvasElement;
  mode: Mode | null;
  burn: { field: BurnField; out: ImageData; ctx: CanvasRenderingContext2D; startedAt: number; front: number } | null;
  fx: Fx;
  glowAt: { x: number; y: number } | null;
  /** Where the smoke rises from: the glow, smoothed, so the column does not zigzag with the fire. */
  smokeAt: { x: number; y: number } | null;
  fxBox: { left: number; top: number; w: number; h: number };
  fxShown: boolean;
  dusted: boolean;
  lastShadow: string;
}

/** Development counters and jumps for the perf and render scripts (`window.__jokerCard`). */
interface JokerCardDebug {
  frames: number;
  workMs: number;
  /** Slot 0, for the scripts that follow one card. */
  mode: Mode;
  x: number;
  y: number;
  modes: () => string[];
  bats: number;
  flicks: number;
  scene: () => CardScene | null;
  /** Every card in play starts falling now, a little apart. */
  fall: () => void;
  /** Slot 0 lies at the foot of the hero (the others keep going). */
  rest: () => void;
  /** Slot 0 lies there and burns now, no trick (the cost script). */
  burn: () => void;
  /** End slot 0's current wait or rest now (a lying card does its trick). */
  hurry: () => void;
  flick: (x: number, y: number) => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
const SMOKE_MS = 1500;
/** The first card falls at once, the next ones this far apart (plus a little chance). */
const STAGGER_MS = 2300;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runJokerCard(parts: JokerCardParts): () => void {
  const { layer, section, article, params, reducedMotion } = parts;
  const thrownView = viewOf(parts.flick);
  const allSlots: Slot[] = [];
  for (const p of parts.slots) {
    const view = viewOf(p.card);
    if (!view) continue;
    allSlots.push({
      card: null,
      view,
      shadow: p.shadow,
      fxCanvas: p.fx,
      mode: null,
      burn: null,
      fx: createFx(() => 0.5),
      glowAt: null,
      smokeAt: null,
      fxBox: { left: 0, top: 0, w: 0, h: 0 },
      fxShown: false,
      dusted: false,
      lastShadow: "",
    });
  }
  if (!thrownView || !allSlots.length) return () => {};
  const thrown = thrownView;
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
  /** The slots in use: 3 on a desktop, 2 on a phone. */
  let slots: Slot[] = [];
  const flick = idleFlick();
  const sprite = smokeSprite();
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let disposed = false;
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

  const cards = () => slots.map((s) => s.card).filter((c): c is JokerCard => c !== null);

  const debug: JokerCardDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "wait",
          x: 0,
          y: 0,
          modes: () => slots.map((s) => s.card?.mode ?? "-"),
          bats: 0,
          flicks: 0,
          scene: () => scene,
          fall: () => {
            if (!scene) return;
            const now = performance.now();
            slots.forEach((s, i) => {
              if (!s.card || !scene) return;
              spawn(s.card, scene, rng, now, cards());
              s.card.y = lerp(scene.spawnY, scene.groundY, 0.28 - i * 0.13);
            });
            start();
          },
          rest: () => {
            const s = slots[0];
            if (!scene || !s) return;
            const now = performance.now();
            s.card = restingCard(scene, rng, now, 0);
            s.card.until = now + traits.restMs;
            start();
            render(now);
          },
          burn: () => {
            const s = slots[0];
            if (!scene || !s) return;
            const now = performance.now();
            s.card = restingCard(scene, rng, now, 0);
            s.card.mode = "burn";
            s.card.until = now + traits.burnMs;
            start();
          },
          hurry: () => {
            const c = slots[0]?.card;
            if (c && Number.isFinite(c.until)) c.until = performance.now();
            start();
          },
          flick: (x: number, y: number) => {
            if (!scene) return;
            throwFlick(flick, x, y, scene.width, rng, performance.now());
            dressView(thrown);
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __jokerCard?: JokerCardDebug }).__jokerCard = debug;

  function dressView(v: CardView): void {
    if (scene) dress(v, faceArt, backArt, scene.W, scene.L);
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
    for (const v of [...allSlots.map((s) => s.view), thrown]) {
      sizeView(v, scene.W, scene.L);
      dressView(v);
    }
    for (const s of allSlots) s.burn = null;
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
    const want = Math.min(allSlots.length, next.phone ? 2 : 3);
    const resized = old !== null && (old.width !== next.width || old.height !== next.height);
    if (slots.length !== want || (reducedMotion && resized)) {
      for (const s of allSlots.slice(want)) retire(s);
      slots = allSlots.slice(0, want);
      slots.forEach((s, i) => {
        if (s.card && !reducedMotion) return;
        s.card = reducedMotion
          ? restingCard(next, rng, now, i)
          : createCard(next, rng, now, i === 0 ? 250 : 250 + i * STAGGER_MS + rng() * 900, i);
      });
    } else if (resized && old) {
      const kx = next.width / old.width;
      for (const c of cards()) {
        c.x *= kx;
        if (c.to) c.to.x *= kx;
        if (c.trick) c.trick.tx *= kx;
      }
    }
    for (const s of allSlots) {
      s.shadow.style.width = `${Math.round(next.W * 1.5)}px`;
      s.shadow.style.height = `${Math.round(next.L * 0.2)}px`;
    }
    render(now);
  }

  function retire(s: Slot): void {
    s.card = null;
    s.mode = null;
    hideView(s.view);
    setShadow(s, 0, 0);
    hideFx(s);
  }

  function setShadow(s: Slot, opacity: number, x: number): void {
    if (!scene) return;
    const o = opacity.toFixed(2);
    if (o !== s.lastShadow) s.shadow.style.opacity = s.lastShadow = o;
    if (opacity > 0) {
      s.shadow.style.transform = `translate3d(${(x - scene.W * 0.75).toFixed(1)}px, ${(scene.groundY - scene.L * 0.1).toFixed(1)}px, 0)`;
    }
  }

  /** Shows the slot's fx canvas around floor point x (dust, glow, sparks, smoke). */
  function placeFx(s: Slot, x: number): void {
    if (!scene) return;
    const L = scene.L;
    const w = Math.round(L * 4);
    const h = Math.round(L * 5.2);
    const dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    s.fxBox = { left: x - w / 2, top: scene.groundY + L * 0.4 - h, w, h };
    s.fxCanvas.width = Math.round(w * dpr);
    s.fxCanvas.height = Math.round(h * dpr);
    s.fxCanvas.style.width = `${w}px`;
    s.fxCanvas.style.height = `${h}px`;
    s.fxCanvas.style.transform = `translate3d(${s.fxBox.left.toFixed(1)}px, ${s.fxBox.top.toFixed(1)}px, 0)`;
    s.fxCanvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.fxCanvas.style.visibility = "visible";
    s.fxShown = true;
    s.fx = createFx(rng);
    s.smokeAt = null;
    s.glowAt = null;
  }

  function hideFx(s: Slot): void {
    if (!s.fxShown) return;
    s.fxCanvas.getContext("2d")?.clearRect(0, 0, s.fxBox.w, s.fxBox.h);
    s.fxCanvas.style.visibility = "hidden";
    s.fxShown = false;
  }

  /** A card's mode changed: set up or tear down what the new one needs. */
  function enter(s: Slot, c: JokerCard, next: Mode, prev: Mode | null, pose: Pose, now: number): void {
    if (!scene) return;
    if (next === "rest" && prev !== "settle") dressView(s.view);
    if (next === "fall") {
      if (firstSpawn) {
        // The first card is already on its way when the page opens.
        c.y = lerp(scene.spawnY, scene.groundY, 0.14);
        firstSpawn = false;
      }
      dressView(s.view);
      s.burn = null;
      hideFx(s);
    } else if (next === "trick") {
      s.dusted = false;
    } else if (next === "burn") {
      const ctx = s.view.face.getContext("2d");
      if (ctx && artPixels && s.view.face.width > 0) {
        const field = burnField(s.view.face.width, s.view.face.height, c.burnCorner, rng);
        const out = ctx.createImageData(s.view.face.width, s.view.face.height);
        out.data.set(artPixels.subarray(0, out.data.length));
        s.burn = { field, out, ctx, startedAt: now, front: -Infinity };
      }
      if (!s.fxShown) placeFx(s, pose.x);
    } else if (next === "smoke" || next === "wait") {
      hideView(s.view);
      setShadow(s, 0, 0);
      if (next === "wait") hideFx(s);
    }
  }

  function renderSlot(s: Slot, now: number): void {
    const c = s.card;
    if (!scene || !c) return;
    if (c.mode !== s.mode) {
      const prev = s.mode;
      s.mode = c.mode;
      if (prev !== null || c.mode === "fall") enter(s, c, c.mode, prev, poseOf(c, scene, now), now);
      if (prev === null && (c.mode === "wait" || c.mode === "smoke")) hideView(s.view);
    }
    const m = c.mode;
    let warm = 0;
    if (m === "fall" || m === "settle" || m === "rest" || m === "trick" || m === "burn") {
      const pose = poseOf(c, scene, now);
      let flash = 0;
      if (m === "trick" && c.trick) {
        flash = trickFlash(c.trick, now);
        const t = now - c.trick.at;
        if (t >= IMPACT_MS && !s.dusted) {
          // Thock: it sticks, and a little dust flies.
          s.dusted = true;
          placeFx(s, c.trick.tx);
          if (level < 2) kickDust(s.fx, c.trick.tx - s.fxBox.left, scene.height - 2 - s.fxBox.top, c.trick.dir, now, scene.L, rng);
        }
        setShadow(s, t >= IMPACT_MS ? 0.7 : Math.max(0, 1 - t / 250), t >= IMPACT_MS ? c.trick.tx : pose.x);
      } else if (m === "burn" && s.burn && artPixels) {
        const b = s.burn;
        const p = Math.min(1, (now - b.startedAt) / traits.burnMs);
        const front = burnFront(p, b.field);
        const g = renderBurn(b.out.data, artPixels, b.field, front, now / 1000, b.front);
        b.front = front;
        const d = g.dirty;
        if (d.w > 0) b.ctx.putImageData(b.out, 0, 0, d.x, d.y, d.w, d.h);
        if (g.amount > 0) {
          const pt = project(pose, rotation(pose), g.x / artDpr - scene.W / 2, g.y / artDpr - scene.L / 2);
          s.glowAt = { x: pt.x - s.fxBox.left, y: pt.y - s.fxBox.top };
          warm = Math.min(1, g.amount / (b.field.w * 0.25)) * (0.8 + 0.2 * Math.sin(now / 37));
        }
        setShadow(s, Math.max(0, 0.7 - p * 0.8), pose.x);
      } else if (m === "rest" || m === "settle") {
        setShadow(s, m === "rest" ? 1 : Math.min(1, (now - c.settleAt) / 300), pose.x);
      } else setShadow(s, 0, 0);
      showPose(s.view, pose, scene.W, scene.L, warm, m === "burn", flash);
      if (debug && s === slots[0]) {
        debug.x = pose.x;
        debug.y = pose.y;
      }
    }
    if (s.fxShown) {
      const ctx = s.fxCanvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, s.fxBox.w, s.fxBox.h);
        const burning = m === "burn" && warm > 0;
        if (s.glowAt && (burning || (m === "smoke" && now < c.until - SMOKE_MS + 350))) {
          s.smokeAt = s.smokeAt ?? { ...s.glowAt };
          s.smokeAt.x += (s.glowAt.x - s.smokeAt.x) * 0.06;
          s.smokeAt.y += (s.glowAt.y - s.smokeAt.y) * 0.06;
          emit(s.fx, s.smokeAt.x, s.smokeAt.y, now, scene.L, rng, false);
          if (burning && level < 2) emit(s.fx, s.glowAt.x, s.glowAt.y, now, scene.L, rng, true, false);
        }
        const glow = burning && s.glowAt ? { x: s.glowAt.x, y: s.glowAt.y, a: warm, groundY: scene.groundY - s.fxBox.top } : null;
        drawFx(ctx, s.fx, now, level >= 2 ? null : sprite, glow, scene.L);
      }
    }
    if (debug && s === slots[0]) debug.mode = m;
  }

  /** Writes the frame: every card, the flick, burns, dust and smoke. */
  function render(now: number): void {
    if (!scene) return;
    for (const s of slots) renderSlot(s, now);
    if (flick.active) showPose(thrown, flickPose(flick, scene.cam), scene.W, scene.L);
    else hideView(thrown);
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
    if (!running() || !scene) return;
    const budget = level >= 2 ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const all = cards();
    for (const c of all) {
      if (scrollDelta !== 0) scrollWind(c, scrollDelta, scene);
      stepCard(c, dt, now, scene, traits, rng, aero, all);
    }
    scrollDelta = 0;
    stepFlick(flick, dt, scene.width, scene.height, scene.L);
    render(now);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    let busy = flick.active;
    let next = Number.POSITIVE_INFINITY;
    for (const s of slots) {
      const m = s.card?.mode;
      if (!s.card || !m) continue;
      const smoking = s.fxShown && fxAlive(s.fx, now);
      if (m === "fall" || m === "settle" || m === "trick" || m === "burn" || m === "smoke" || smoking) busy = true;
      else {
        if (s.fxShown && m === "wait") hideFx(s);
        next = Math.min(next, s.card.until - now);
      }
    }
    if (busy) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    // Every card lies still or waits: sleep until the next thing happens.
    if (Number.isFinite(next)) sleepUntil(next);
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
    if (!scene || !running()) return;
    for (const c of cards()) {
      if (bat(c, now, x, y, pointer.vx, pointer.vy, scene)) {
        if (debug) debug.bats++;
        start();
      }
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
    dressView(thrown);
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
    if (!frame && cards().some((c) => c.mode === "fall")) start();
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
    if (dprChanged && !cards().some((c) => c.mode === "burn")) paint();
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
