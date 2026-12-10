/**
 * Breaking Bad: tumbleweeds blowing across the New Mexico scrub of the hero.
 *
 * A crossing every 8-20 s (sometimes two at once, at different depths); each
 * rolls, hops and bounces with the gusts, kicks up dust where it lands and
 * sheds loose bits. The wind is a field (`wind.ts`): gusts travel across the
 * floor as fronts, each with a rolling wall of dust at its edge, and the floor's
 * haze, grit and veil (`dust.ts`) thicken as they pass; a tumbleweed the front
 * reaches speeds up and is thrown into a bounce. The visitor plays with it:
 * - a pointer (or finger) swipe is a gust that way: it raises dust under the
 *   pointer, bats nearby tumbleweeds, and calls one in if none is out;
 * - a click or tap on one kicks it up into the air; on the empty floor it
 *   raises a burst of dust and a little gust;
 * - scrolling makes the wind pick up and blow it off screen (with dust);
 * - on phones, tilting the phone tips the ground.
 *
 * Cost model: the frame loop runs only while something is moving (a tumbleweed,
 * dust, or strong wind) and the hero is on screen in a visible tab; between
 * crossings a timer waits with nothing running. At most 60 frames a second on
 * a canvas band only as tall as the ground strip plus a kick's height. Nothing
 * in the loop or the input handlers reads layout. Governor level 2: lighter
 * models, ratio 1, no wind streaks; level 3 and reduced motion: a still frame.
 */

import { addBits, addPuffs, clearDust, createDust, driftOnly, dustBusy, raiseDust, stepDust, type Floor } from "./dust";
import {
  bodyCentre,
  createBallCache,
  drawBits,
  drawBodyCached,
  drawGrit,
  drawHaze,
  drawPuffs,
  drawShadow,
  drawStreaks,
  drawVeil,
  makeSprites,
  type BallCache,
} from "./draw";
import { measureLayout, type TumbleweedLayout } from "./layout";
import { MODEL_FULL, MODEL_LITE, buildTumbleweed, rng, type TumbleweedModel } from "./model";
import type { TumbleweedParams } from "./params";
import { createBody, gravity, kickBody, pushBody, pxPerMetre, stepBody, type Body } from "./physics";
import { addFront, createWind, scrollWind, stepWind, swipeWind, windAt } from "./wind";

const FRAME_MS = 1000 / 60;
/** Only the between-gust drift is moving: half the frame rate is plenty for it. */
const DRIFT_FRAME_MS = 1000 / 30;
const MAX_BODIES = 3;
/** Front speed: gusts cross the floor at this many m/s. */
const FRONT_MS = 5;
const MODEL_SEEDS = [1396, 2008, 505] as const;
/** First crossing: soon after the page settles, so the prop is seen. */
const FIRST_SPAWN_MS = 900;
/** The quiet spell between crossings on a phone, as a share of the desktop one. */
const PHONE_GAP = 0.35;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [contenteditable='true']";

export interface TumbleweedParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The soft dust layer, under the main canvas (null: drawn on the main one). */
  dustCanvas?: HTMLCanvasElement | null;
  dustCtx?: CanvasRenderingContext2D | null;
  skin: HTMLElement;
  hero: HTMLElement;
  params: TumbleweedParams;
  reducedMotion: boolean;
}

interface TumbleweedDebug {
  frames: number;
  workMs: number;
  /** Of which the simulation (the rest is drawing). */
  stepMs: number;
  /** Of the drawing: the tumbleweeds, and the soft dust. */
  ballMs: number;
  softMs: number;
  clearMs: number;
  gritMs: number;
  /** Bodies in page coordinates (CSS px): for scripted checks. */
  bodies: () => { x: number; y: number; r: number; layer: number }[];
  /** Dust counts and the fronts' leading edges (page x). */
  dust: () => { haze: number; grit: number; puffs: number; streaks: number; veil: number; fronts: number[] };
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function runTumbleweed({ canvas, ctx, dustCanvas, dustCtx, skin, hero, params, reducedMotion }: TumbleweedParts): () => void {
  const rand = rng((Date.now() ^ 0x5bd1e995) >>> 0);
  const sprites = makeSprites(params.tint);
  const fullModels: TumbleweedModel[] = MODEL_SEEDS.map((s) => buildTumbleweed(s, MODEL_FULL));
  let liteModels: TumbleweedModel[] | null = null;
  const article = hero.closest<HTMLElement>("[data-title-theme]");

  let layout: TumbleweedLayout | null = null;
  let dpr = 1;
  let quality = 0;
  let visible = true;
  let disposed = false;
  let raf = 0;
  let last = 0;
  let spawnTimer = 0;
  /** A crossing is scheduled and not yet started. */
  let spawnPending = false;
  let pairTimer = 0;
  let lastSpawnAt = -1e9;
  let crossings = 0;
  let slope = 0;
  let lastScrollY = window.scrollY;

  const bodies: Body[] = [];
  const dust = createDust();
  const caches = new WeakMap<Body, BallCache>();
  let frameNo = 0;
  const wind = createWind(params.wind, params.strength, rand);
  let floor: Floor | null = null;
  let lastGustAt = -1e9;

  const debug: TumbleweedDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          stepMs: 0,
          ballMs: 0,
          softMs: 0,
          clearMs: 0,
          gritMs: 0,
          bodies: () =>
            layout
              ? bodies.map((b) => {
                  const c = bodyCentre(b);
                  return { x: c.x + (layout?.pageX ?? 0), y: c.y + (layout?.pageY ?? 0), r: b.r, layer: b.layer };
                })
              : [],
          dust: () => ({
            haze: dust.haze.length,
            grit: dust.grit.length,
            puffs: dust.puffs.length,
            streaks: dust.streaks.length,
            veil: +dust.veil.toFixed(2),
            fronts: wind.fronts.map((f) => Math.round(f.x0 + f.speed * f.t + (layout?.pageX ?? 0))),
          }),
        }
      : null;
  if (debug) (window as Window & { __tumbleweed?: TumbleweedDebug }).__tumbleweed = debug;

  const models = () => (quality >= 2 ? (liteModels ??= MODEL_SEEDS.map((s) => buildTumbleweed(s, MODEL_LITE))) : fullModels);
  const still = () => reducedMotion || quality >= 3;
  const lite = () => quality >= 2;
  const active = () => !disposed && visible && !document.hidden && !still() && layout !== null;

  // ---- layout -------------------------------------------------------------------------
  function sizeCanvas(): void {
    if (!layout) return;
    dpr = quality >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const h = Math.max(1, layout.bandBottom - layout.bandTop);
    canvas.style.top = `${layout.bandTop}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.max(1, Math.round(layout.width * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    if (dustCanvas) {
      // Soft dust has no edges to keep sharp: one canvas pixel per CSS pixel.
      dustCanvas.style.top = `${layout.bandTop}px`;
      dustCanvas.style.height = `${h}px`;
      dustCanvas.width = Math.max(1, Math.round(layout.width));
      dustCanvas.height = Math.max(1, Math.round(h));
    }
  }

  function relayout(): void {
    if (disposed) return;
    const next = measureLayout(skin, hero, params);
    const changed = !layout || !next || Math.abs(next.width - layout.width) > 1 || Math.abs(next.layers[0].ground - layout.layers[0].ground) > 1;
    layout = next;
    if (!layout) return;
    const near = layout.layers[0];
    // Desktop: the wind starts at the page's left edge and crosses the dark title
    // area (at half strength, see fadeAt) before it reaches the picture.
    const left = 0;
    floor = {
      left,
      right: layout.width,
      horizon: layout.horizon,
      ground: near.ground,
      nearR: near.r,
      ppm: pxPerMetre(near),
      hazeScale: layout.phone ? 0.9 : 1,
      drift: quality < 2,
    };
    wind.frontSpeed = FRONT_MS * floor.ppm;
    wind.upwindX = wind.dir > 0 ? left - 40 : layout.width + 40;
    wind.span = layout.width - left + 80;
    if (changed) {
      bodies.length = 0;
      clearDust(dust);
      sizeCanvas();
    }
    if (still()) drawStill();
    else if (bodies.length === 0) scheduleSpawn(crossings === 0 ? FIRST_SPAWN_MS : 1500);
  }

  // ---- spawning -----------------------------------------------------------------------
  function upwindX(r: number, dir: number): number {
    if (!layout) return 0;
    if (dir > 0) return (layout.phone ? 0 : layout.fadeFrom) - r * 2;
    return layout.width + r * 2;
  }

  function spawn(layerIdx: number, dir: number, fast = false): void {
    if (!layout || bodies.length >= MAX_BODIES) return;
    const layer = layout.layers[Math.min(layerIdx, layout.layers.length - 1)];
    const r = layer.r * (0.85 + rand() * 0.3);
    const ground = layer.ground + (rand() - 0.5) * layer.r * 0.2;
    const ppm = pxPerMetre({ r });
    const b = createBody({
      x: upwindX(r, dir),
      r,
      ground,
      layer: Math.min(layerIdx, layout.layers.length - 1),
      model: Math.floor(rand() * MODEL_SEEDS.length),
      vx: dir * ppm * (fast ? 4.5 : 2 + rand()),
      rand,
    });
    // Enter mid-hop, as if it bounced in from off screen.
    b.vh = Math.sqrt(2 * gravity(b) * r * (0.3 + rand() * 0.6));
    b.h = r * 0.3;
    b.grounded = false;
    bodies.push(b);
    lastSpawnAt = performance.now();
    crossings++;
    wake();
  }

  function pickLayer(): number {
    if (!layout) return 0;
    if (crossings === 0) return 0;
    const u = rand();
    if (layout.layers.length < 3) return u < 0.7 ? 0 : 1;
    return u < 0.55 ? 0 : u < 0.85 ? 1 : 2;
  }

  function crossing(): void {
    // One crossing at a time (plus its occasional pair): the next is timed from when this one leaves.
    spawnPending = false;
    if (!active() || bodies.length > 0) return;
    const first = pickLayer();
    spawn(first, wind.dir);
    // The first gust follows it in, so it is seen to arrive and throw the ball.
    wind.nextGust = Math.min(wind.nextGust, 1.4 + rand() * 1.4);
    // Sometimes a second one, at another depth, a beat later.
    if (crossings > 1 && rand() < 0.3) {
      window.clearTimeout(pairTimer);
      pairTimer = window.setTimeout(() => {
        if (!active() || !layout) return;
        const n = layout.layers.length;
        spawn((first + 1 + Math.floor(rand() * (n - 1))) % n, wind.dir);
      }, 700 + rand() * 1800);
    }
  }

  function scheduleSpawn(ms: number): void {
    window.clearTimeout(spawnTimer);
    if (!active()) return;
    spawnPending = true;
    spawnTimer = window.setTimeout(crossing, ms);
  }

  /**
   * The quiet spell once the floor is calm again (the last tumbleweed and its
   * dust gone, the loop stopped): 0.6 of the authored gap, so with ~9 s of
   * crossing and settling dust one starts every 14-21 s, and the frame loop
   * (and its cost) rests in between.
   */
  function nextGap(): number {
    // A phone's picture is small and seen briefly: shorter quiet spells, so a
    // tumbleweed or its dust is on the floor most of the time.
    const k = layout?.phone ? PHONE_GAP : 1;
    return (params.minGap + rand() * (params.maxGap - params.minGap)) * 600 * k;
  }

  // ---- particles ----------------------------------------------------------------------
  function dustAt(b: Body, strength: number, count: number): void {
    addPuffs(dust, { x: b.x, ground: b.ground, r: b.r, vx: b.vx, layer: b.layer, ppm: pxPerMetre(b) }, strength, count, rand);
  }

  function shed(b: Body, count: number, burst: number): void {
    const c = bodyCentre(b);
    addBits(dust, { cx: c.x, cy: c.y, ground: b.ground, r: b.r, vx: b.vx, layer: b.layer, ppm: pxPerMetre(b) }, count, burst, rand);
  }

  /** A gust from x0 (a swipe or a click): a front that way and dust raised under it. */
  function gustFrom(x0: number, y: number, sign: number, amp: number, dustAmount: number): void {
    if (!layout || !floor) return;
    const onFloor = x0 >= floor.left - 20 && y > floor.horizon - floor.nearR * 3 && y < layout.bandBottom + floor.nearR;
    const now = performance.now();
    if (now - lastGustAt > 280) {
      addFront(wind, x0, sign, amp, 1.1);
      lastGustAt = now;
      if (onFloor) raiseDust(dust, wind, floor, x0, dustAmount, lite(), rand);
    }
  }

  // ---- simulation ---------------------------------------------------------------------
  function step(dt: number): void {
    if (!layout || !floor) return;
    stepWind(wind, dt, rand, bodies.length > 0);
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      const ev = stepBody(b, windAt(wind, b.x), slope, dt, rand);
      const ppm = pxPerMetre(b);
      if (ev.landed > ppm * 0.6) {
        const m = ev.landed / ppm;
        dustAt(b, ev.landed, Math.round((lite() ? 1 : 2) + m * (lite() ? 1 : 2.2)));
        if (m > 2.2 && rand() < 0.55) shed(b, 1 + Math.floor(rand() * 2), 0.3);
      }
      // A gust front hits it: it is thrown up in a spray of dust and bits.
      if (ev.gustHit) {
        dustAt(b, Math.abs(b.vx) * 0.8 + ppm * 2, lite() ? 2 : 4);
        shed(b, 1 + Math.floor(rand() * 2), 0.5);
      }
      const speed = Math.abs(b.vx) / ppm;
      if (b.grounded && speed > 1 && rand() < speed * 0.9 * dt) dustAt(b, Math.abs(b.vx) * 0.4, 1);
      if (speed > 1.6 && rand() < 0.7 * dt) shed(b, 1, 0.1);
      const gone = b.x > layout.width + b.r * 3 || b.x < upwindX(b.r, 1) - b.r * 2;
      if (gone) bodies.splice(i, 1);
    }
    stepDust(dust, wind, floor, dt, lite(), rand);
  }

  function fadeAt(x: number, y: number): number {
    if (!layout) return 0;
    let a = 1 - smooth(layout.bottomFadeFrom, layout.bottomFadeTo, y);
    // Desktop: full strength over the picture, a faint 15% over the dark title
    // area (the owner found half too much on black), fading out before the page's left edge.
    if (!layout.phone) a *= Math.max(smooth(layout.fadeFrom, layout.fadeTo, x), 0.15 * smooth(8, 170, x));
    // Thin around the figure: from his shoes up the dust fades over his legs, so
    // it swirls past them instead of hiding them.
    const r = layout.layers[0].r;
    const above = smooth(layout.subjectFoot + r * 0.2, layout.subjectFoot - r * 0.6, y);
    if (above > 0) {
      const inside = Math.min(
        smooth(layout.subjectLeft - r * 0.4, layout.subjectLeft + r * 0.4, x),
        1 - smooth(layout.subjectRight - r * 0.4, layout.subjectRight + r * 0.4, x)
      );
      a *= 1 - 0.6 * above * inside;
    }
    return a;
  }

  function bodyAlpha(b: Body): number {
    if (!layout) return 0;
    let a = Math.min(1, b.age / 0.3);
    if (!layout.phone) a *= smooth(layout.fadeFrom, layout.fadeTo, b.x);
    // A far one (farther than the figure's feet) passes behind him; the near one rolls in front.
    if (b.layer > 0 && b.ground < layout.subjectFoot - 2) {
      const inside = Math.min(
        smooth(layout.subjectLeft - b.r * 0.6, layout.subjectLeft + b.r * 0.9, b.x),
        1 - smooth(layout.subjectRight - b.r * 0.9, layout.subjectRight + b.r * 0.6, b.x)
      );
      a *= 1 - inside;
    }
    return a;
  }

  /** The soft dust: veil, haze and wisps (its own canvas, every other frame). */
  function drawSoftDust(g: CanvasRenderingContext2D, scale: number, clear: boolean, fade: number): void {
    if (!layout || !floor) return;
    if (clear) {
      g.setTransform(scale, 0, 0, scale, 0, -layout.bandTop * scale);
      g.clearRect(0, layout.bandTop, layout.width, layout.bandBottom - layout.bandTop);
    }
    const depth = floor.ground - floor.horizon;
    drawVeil(g, sprites, dust.veil, fade, {
      left: layout.phone ? -layout.width * 0.25 : layout.fadeFrom,
      right: floor.right,
      top: floor.horizon - depth * 0.6,
      bottom: floor.ground + floor.nearR * 0.25,
    });
    drawHaze(g, sprites, dust.haze, fade, fadeAt);
    if (dust.streaks.length) drawStreaks(g, sprites, dust.streaks, fade, fadeAt);
    g.globalAlpha = 1;
  }

  function draw(force = false): void {
    if (!layout) return;
    const h = layout.bandBottom - layout.bandTop;
    const fade = Math.max(0.15, 1 - Math.max(0, window.scrollY) / 900);
    const s0 = debug ? performance.now() : 0;
    if (dustCtx && (force || frameNo % 2 === 0)) drawSoftDust(dustCtx, 1, true, fade);
    if (debug) debug.softMs += performance.now() - s0;
    const c0 = debug ? performance.now() : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, -layout.bandTop * dpr);
    ctx.clearRect(0, layout.bandTop, layout.width, h);
    ctx.lineCap = "round";
    if (!dustCtx) drawSoftDust(ctx, dpr, false, fade);
    const c1 = debug ? performance.now() : 0;
    drawGrit(ctx, dust.grit, fade, fadeAt);
    if (debug) {
      debug.clearMs += c1 - c0;
      debug.gritMs += performance.now() - c1;
    }
    const set = models();
    for (let layer = 2; layer >= 0; layer--) {
      for (const b of bodies) if (b.layer === layer) drawShadow(ctx, sprites, b, bodyAlpha(b) * fade);
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.layer !== layer) continue;
        const a = bodyAlpha(b) * fade;
        if (a <= 0.01) continue;
        let cache = caches.get(b);
        if (!cache) caches.set(b, (cache = createBallCache()));
        // Stems re-drawn every other frame, staggered between tumbleweeds.
        const b0 = debug ? performance.now() : 0;
        drawBodyCached(ctx, sprites, set[b.model % set.length], b, a, cache, (frameNo + i) % 2 === 0, dpr);
        if (debug) debug.ballMs += performance.now() - b0;
      }
      drawPuffs(ctx, sprites, dust.puffs, layer, fade, fadeAt);
      drawBits(ctx, dust.bits, layer, fade, fadeAt);
    }
    ctx.globalAlpha = 1;
    frameNo++;
  }

  /** Reduced motion / governor level 3: one composed frame, nothing moving. */
  function drawStill(): void {
    if (!layout) return;
    bodies.length = 0;
    clearDust(dust);
    const near = layout.layers[0];
    // A light haze on the floor, as on a breezy afternoon.
    if (floor) {
      const r0 = rng(1396);
      dust.veil = 0.45;
      for (let i = 0; i < 7; i++) {
        raiseDust(dust, wind, floor, floor.left + (0.15 + r0() * 0.8) * (floor.right - floor.left), 0.3, true, r0);
      }
      for (const p of dust.haze) p.life = p.max * 0.35;
    }
    const restX = layout.phone ? layout.width * 0.24 : layout.fadeTo + (layout.subjectLeft - layout.fadeTo) * 0.45;
    const b = createBody({ x: restX, r: near.r, ground: near.ground, layer: 0, model: 0, vx: 0, rand: rng(7) });
    b.age = 1;
    b.theta = 0.6;
    b.yaw = 0.9;
    bodies.push(b);
    draw(true);
    bodies.length = 0;
    clearDust(dust);
  }

  // ---- loop ---------------------------------------------------------------------------
  function frame(now: number): void {
    raf = 0;
    if (!active()) return;
    const drifting =
      bodies.length === 0 && wind.fronts.length === 0 && wind.scroll < 0.2 && Math.abs(wind.push) < 0.2 && driftOnly(dust);
    if (now - last < (drifting ? DRIFT_FRAME_MS : FRAME_MS) - 1) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    const t0 = debug ? performance.now() : 0;
    step(dt);
    const t1 = debug ? performance.now() : 0;
    // Drifting runs at 30 fps already: the soft dust then updates every frame.
    draw(drifting);
    if (debug) {
      debug.frames++;
      debug.stepMs += t1 - t0;
      debug.workMs += performance.now() - t0;
    }
    // Calm (the tumbleweeds and their gusts gone): the next crossing is timed from here.
    if (bodies.length === 0 && wind.fronts.length === 0 && !spawnPending) scheduleSpawn(nextGap());
    const busy =
      (floor?.drift ?? false) ||
      bodies.length > 0 ||
      dustBusy(dust) ||
      wind.fronts.length > 0 ||
      wind.scroll > 0.2 ||
      Math.abs(wind.push) > 0.2;
    if (busy) raf = requestAnimationFrame(frame);
    else draw(true);
  }

  function wake(): void {
    if (raf || !active()) return;
    last = performance.now() - FRAME_MS;
    raf = requestAnimationFrame(frame);
  }

  function sleep(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.clearTimeout(spawnTimer);
    window.clearTimeout(pairTimer);
    spawnPending = false;
  }

  function resume(): void {
    if (!active()) return;
    wake();
    if (bodies.length === 0) scheduleSpawn(crossings === 0 ? FIRST_SPAWN_MS : 1200);
  }

  // ---- input --------------------------------------------------------------------------
  let lastPX = 0;
  let lastPT = 0;
  let pointerVx = 0;

  function track(clientX: number, clientY: number, now: number): void {
    if (!layout || !active()) {
      lastPT = 0;
      return;
    }
    const x = clientX + window.scrollX - layout.pageX;
    const y = clientY + window.scrollY - layout.pageY;
    const dtp = (now - lastPT) / 1000;
    if (lastPT > 0 && dtp > 0.004 && dtp < 0.15) {
      const v = (x - lastPX) / dtp;
      pointerVx += (v - pointerVx) * 0.5;
      const overHero = y > layout.heroTop && y < layout.heroBottom;
      if (overHero && Math.abs(pointerVx) > 350) {
        swipeWind(wind, pointerVx);
        gustFrom(x, y, pointerVx, Math.min(3.8, (Math.abs(pointerVx) - 350) / 300), Math.min(1.5, Math.abs(pointerVx) / 1200));
        for (const b of bodies) {
          const c = bodyCentre(b);
          const reach = b.r * 2.4 + 60;
          const d = Math.hypot(c.x - x, (c.y - y) * 0.8);
          const falloff = 1 - d / reach;
          if (falloff > 0) pushBody(b, pointerVx, falloff, rand);
        }
        // A hard swipe with nothing out calls one in, blowing the swipe's way.
        if (!bodies.length && Math.abs(pointerVx) > 650 && now - lastSpawnAt > 2500) {
          spawn(layout.layers.length > 2 && rand() < 0.3 ? 1 : 0, pointerVx > 0 ? 1 : -1);
        }
        wake();
      }
    } else {
      pointerVx = 0;
    }
    lastPX = x;
    lastPT = now;
  }

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // touch: the touch events below
    track(e.clientX, e.clientY, e.timeStamp || performance.now());
  };
  const onTouchMove = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) track(t.clientX, t.clientY, e.timeStamp || performance.now());
  };
  const onTouchEnd = () => {
    lastPT = 0;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!layout || !active()) return;
    const target = e.target;
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const x = e.clientX + window.scrollX - layout.pageX;
    const y = e.clientY + window.scrollY - layout.pageY;
    const slack = e.pointerType === "touch" ? 14 : 4;
    let hit: Body | null = null;
    let best = Infinity;
    for (const b of bodies) {
      const c = bodyCentre(b);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < b.r * 1.25 + slack && d < best && bodyAlpha(b) > 0.3) {
        best = d;
        hit = b;
      }
    }
    if (!hit) {
      // The empty floor: a burst of dust and a little gust downwind.
      gustFrom(x, y, wind.dir, 2.6, 1.2);
      wake();
      return;
    }
    const scale = hit.r / layout.layers[0].r;
    kickBody(hit, x, layout.maxRise * scale, rand);
    dustAt(hit, pxPerMetre(hit) * 3, lite() ? 3 : 6);
    shed(hit, lite() ? 3 : 7, 1.6);
    if (floor) raiseDust(dust, wind, floor, hit.x, 0.8, lite(), rand);
    wake();
  };

  const onScroll = () => {
    const y = window.scrollY;
    const dy = y - lastScrollY;
    lastScrollY = y;
    if (!layout || !active() || dy === 0) return;
    scrollWind(wind, dy);
    // The wind picks up: if nothing is out, one blows straight through.
    if (!bodies.length && y < 400 && Math.abs(dy) > 2 && performance.now() - lastSpawnAt > 4000) spawn(0, wind.dir, true);
    wake();
  };

  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null) return;
    // Tip the phone and the ground tips with it.
    slope = Math.max(-1, Math.min(1, e.gamma / 45)) * 0.22;
  };

  const onVisibility = () => {
    if (document.hidden) sleep();
    else resume();
  };

  // ---- wiring -------------------------------------------------------------------------
  const io = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) resume();
    else sleep();
  });
  io.observe(hero);

  let relayoutRaf = 0;
  const ro = new ResizeObserver(() => {
    if (relayoutRaf) return;
    relayoutRaf = requestAnimationFrame(() => {
      relayoutRaf = 0;
      relayout();
    });
  });
  ro.observe(hero);

  // The picture may still be loading (or swap to the pinned file): measure on load.
  const onImageLoad = (e: Event) => {
    if (e.target instanceof HTMLImageElement && e.target.hasAttribute("data-hero-backdrop")) relayout();
  };
  hero.addEventListener("load", onImageLoad, true);

  const readQuality = () => Number(article?.dataset.fxQuality ?? 0) || 0;
  quality = readQuality();
  const mo = article
    ? new MutationObserver(() => {
        const q = readQuality();
        if (q === quality) return;
        const wasStill = still();
        quality = q;
        if (floor) floor.drift = q < 2;
        sizeCanvas();
        if (still()) {
          sleep();
          drawStill();
        } else if (wasStill) resume();
      })
    : null;
  mo?.observe(article as HTMLElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    if (coarse) window.addEventListener("deviceorientation", onTilt, { passive: true });
  }
  document.addEventListener("visibilitychange", onVisibility);

  relayout();

  return () => {
    disposed = true;
    sleep();
    if (relayoutRaf) cancelAnimationFrame(relayoutRaf);
    io.disconnect();
    ro.disconnect();
    mo?.disconnect();
    hero.removeEventListener("load", onImageLoad, true);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown, { capture: true });
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("deviceorientation", onTilt);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as Window & { __tumbleweed?: TumbleweedDebug }).__tumbleweed;
  };
}
