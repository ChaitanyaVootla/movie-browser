/**
 * The wheat under Gladiator's title: the loop, the input and the page's rules
 * (pause off screen and in hidden tabs, the frame-time governor, reduced motion).
 *
 * Cost model: ears are sprites painted once; a frame is ~60 springs, one stroke
 * per stem and one drawImage per ear on one canvas the size of the band. The
 * under-field and the dimming mask are painted once per layout. Between waves of
 * wind, once every stalk has settled, the loop sleeps until the next wave (a
 * timer) or the visitor's hand (input) wakes it. Nothing in the frame loop or the
 * input handlers reads layout: the hero is measured on resize and while its
 * content streams in, and the scroll position is cached by the scroll listener.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on a
 * control stays the control's (no gust).
 */

import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive, trackPointer, type PointerSample } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, sizeCanvas } from "../kit/canvas";
import { createRng, randomSeed } from "../kit/rng";
import { rectContains, inflateRect } from "../kit/geometry";

import { measureWheatScene, sceneKey, type WheatScene } from "./layout";
import type { WheatParams } from "./params";
import {
  addGust,
  composeStill,
  createField,
  isCalm,
  scrollPush,
  settle,
  startWave,
  stepField,
  type Field,
  type FieldTraits,
  type Hand,
} from "./field";
import { drawField, paintEars, paintMask, paintUnder, type EarSprite } from "./draw";

export interface WheatParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  front: HTMLCanvasElement;
  under: HTMLCanvasElement;
  params: WheatParams;
  reducedMotion: boolean;
  /** Development: a fixed seed (same field, same waves). */
  seed?: number;
}

/** Development counters and shoot hooks (`window.__wheat`). */
interface WheatDebug {
  frames: number;
  workMs: number;
  waves: number;
  gusts: number;
  scene: () => WheatScene | null;
  /** Largest bend in the field now (rad). */
  maxBend: () => number;
  calm: () => boolean;
  wave: () => void;
  gust: (x: number, y: number) => void;
}

/** A hand counts as moving for this long after its last move (ms). */
const FRESH_MS = 90;

export function runWheat(parts: WheatParts): () => void {
  const { layer, section, article, front, under, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed ^ 0x9e3779b9);
  const traits: FieldTraits = { waveEvery: params.waveEvery, strength: params.strength };

  let scene: WheatScene | null = null;
  let field: Field | null = null;
  let sprites: EarSprite[][] = [];
  let spriteKey = "";
  let key = "";
  let maskKey = "";
  let ctx: CanvasRenderingContext2D | null = null;
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let scrollY = window.scrollY;
  let scrollDelta = 0;
  let pointer: PointerSample | null = null;
  let lastTouch = -1e9;
  let disposed = false;
  const hand: Hand = { x: 0, y: 0, vx: 0, fresh: false };

  const debug: WheatDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          waves: 0,
          gusts: 0,
          scene: () => scene,
          maxBend: () => (field ? field.stalks.reduce((m, s) => Math.max(m, Math.abs(s.theta)), 0) : 0),
          calm: () => (field ? isCalm(field) : true),
          wave: () => {
            if (!field || !scene) return;
            startWave(field, scene, traits, rng, performance.now());
            loop.start();
          },
          gust: (x, y) => {
            if (!field) return;
            addGust(field, x, y, performance.now());
            loop.start();
          },
        }
      : null;
  if (debug) (window as unknown as { __wheat?: WheatDebug }).__wheat = debug;

  function draw(): void {
    if (ctx && scene && field && sprites.length) drawField(ctx, scene, field, sprites, dpr);
  }

  /** Sizes both canvases, (re)paints the sprites, the under-field and the mask. */
  function paint(): void {
    if (!scene) return;
    const { band } = scene;
    dpr = propDpr(loop.level());
    const sk = `${Math.round(scene.ear)}@${dpr}`;
    if (sk !== spriteKey) {
      spriteKey = sk;
      sprites = paintEars(scene.ear, dpr, seed);
    }
    for (const c of [front, under]) {
      c.style.left = `${band.left}px`;
      c.style.top = `${band.top}px`;
    }
    const f = sizeCanvas(front, band.width, band.height, dpr);
    ctx = f?.ctx ?? null;
    if (f) dpr = f.size.dpr;
    const u = sizeCanvas(under, band.width, band.height, dpr);
    if (u && sprites.length) paintUnder(u.ctx, scene, sprites, seed);
    paintMaskIfChanged(true);
    draw();
  }

  function paintMaskIfChanged(force: boolean): void {
    if (!scene) return;
    const mk = JSON.stringify([scene.band, scene.boxes.map((b) => [b.left, b.top, b.width, b.height].map(Math.round))]);
    if (!force && mk === maskKey) return;
    maskKey = mk;
    const url = paintMask(scene);
    if (!url) return;
    for (const c of [front, under]) {
      c.style.maskImage = `url(${url})`;
      c.style.maskSize = "100% 100%";
      c.style.setProperty("-webkit-mask-image", `url(${url})`);
      c.style.setProperty("-webkit-mask-size", "100% 100%");
    }
  }

  function measure(): void {
    if (disposed) return;
    const next = measureWheatScene(layer, section, params, seed);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    scrollY = window.scrollY;
    const nk = sceneKey(next);
    scene = next;
    if (nk !== key || !field) {
      key = nk;
      const now = performance.now();
      const old = field;
      field = createField(next, now);
      if (old) field.nextWaveAt = old.nextWaveAt;
      if (reducedMotion) composeStill(field, next);
      paint();
    } else {
      // Only the text rows moved (content streaming in): the mask follows.
      paintMaskIfChanged(false);
    }
    if (!reducedMotion) loop.start();
  }

  // ---- the loop ----------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!field && !!scene,
    stats: debug,
    // Repaint at 1x from governor level 2; at 3 the field stays as it is, still.
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) paint();
    },
    frame: (now, dt) => {
      if (!field || !scene) return false;
      if (scrollDelta !== 0) {
        scrollPush(field, scrollDelta, traits);
        scrollDelta = 0;
      }
      hand.fresh = !!pointer && now - pointer.movedAt < FRESH_MS;
      if (pointer) {
        hand.x = pointer.x;
        hand.y = pointer.y;
        hand.vx = pointer.vx;
      }
      stepField(field, dt, now, scene, traits, rng, hand);
      draw();
      if (!hand.fresh && isCalm(field)) {
        settle(field);
        draw();
        const wait = field.nextWaveAt - now;
        loop.sleepFor(wait);
        return false;
      }
      return true;
    },
  });

  // ---- input --------------------------------------------------------------------------
  /** Client point -> layer space, with the cached scroll (no layout read). */
  function toLayer(clientX: number, clientY: number): { x: number; y: number } {
    return { x: clientX - pageLeft, y: clientY + scrollY - pageTop };
  }

  function nearBand(x: number, y: number): boolean {
    return !!scene && rectContains(inflateRect(scene.band, 40), x, y);
  }

  function track(clientX: number, clientY: number): void {
    const p = toLayer(clientX, clientY);
    pointer = trackPointer(pointer, p.x, p.y, performance.now());
    if (!loop.queued() && nearBand(p.x, p.y)) loop.start();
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
      pointer = null; // a new finger: no velocity carried over
    }
    track(t.clientX, t.clientY);
  }

  function gustAt(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!field || !scene || !loop.running()) return;
    if (isInteractiveTarget(target)) return; // a click meant for a control stays the control's
    const p = toLayer(clientX, clientY);
    if (p.y < 0 || p.y > scene.height || p.x < 0 || p.x > scene.width) return;
    addGust(field, p.x, p.y, performance.now());
    if (debug) debug.gusts++;
    loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    gustAt(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return; // a tap (a scroll gesture fires no click)
    gustAt(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    scrollDelta += y - scrollY;
    scrollY = y;
    if (scene && y < scene.height + 200 && !loop.queued()) loop.start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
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

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __wheat?: WheatDebug }).__wheat;
  };
}
