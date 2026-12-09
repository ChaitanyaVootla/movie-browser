/**
 * Breaking Bad: tumbleweeds blowing across the New Mexico scrub of the hero.
 *
 * A crossing every 8-20 s (sometimes two at once, at different depths); each
 * rolls, hops and bounces with the gusts, kicks up dust where it lands and
 * sheds loose bits. The visitor plays with it:
 * - a pointer (or finger) swipe pushes a gust that way and bats nearby ones,
 *   and calls a tumbleweed in if none is out;
 * - a click or tap on one kicks it up into the air;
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

import { bodyCentre, drawBits, drawBody, drawPuffs, drawShadow, drawStreaks, makeSprites, type Bit, type Puff, type Streak } from "./draw";
import { measureLayout, type TumbleweedLayout } from "./layout";
import { MODEL_FULL, MODEL_LITE, buildTumbleweed, rng, type TumbleweedModel } from "./model";
import type { TumbleweedParams } from "./params";
import {
  createBody,
  createWind,
  gravity,
  kickBody,
  pushBody,
  pxPerMetre,
  scrollWind,
  STRONG_WIND,
  stepBody,
  stepWind,
  swipeWind,
  type Body,
} from "./physics";

const FRAME_MS = 1000 / 60;
const MAX_BODIES = 3;
const MAX_PUFFS = 90;
const MAX_BITS = 40;
const MAX_STREAKS = 12;
const MODEL_SEEDS = [1396, 2008, 505] as const;
/** First crossing: soon after the page settles, so the prop is seen. */
const FIRST_SPAWN_MS = 900;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [contenteditable='true']";

export interface TumbleweedParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  skin: HTMLElement;
  hero: HTMLElement;
  params: TumbleweedParams;
  reducedMotion: boolean;
}

interface TumbleweedDebug {
  frames: number;
  workMs: number;
  /** Bodies in page coordinates (CSS px): for scripted checks. */
  bodies: () => { x: number; y: number; r: number; layer: number }[];
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function runTumbleweed({ canvas, ctx, skin, hero, params, reducedMotion }: TumbleweedParts): () => void {
  const rand = rng((Date.now() ^ 0x5bd1e995) >>> 0);
  const sprites = makeSprites();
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
  let pairTimer = 0;
  let lastSpawnAt = -1e9;
  let crossings = 0;
  let slope = 0;
  let lastScrollY = window.scrollY;

  const bodies: Body[] = [];
  const puffs: Puff[] = [];
  const bits: Bit[] = [];
  const streaks: Streak[] = [];
  const wind = createWind(params.wind, params.strength, rand);
  let windNow = params.wind * 1.25 * params.strength;

  const debug: TumbleweedDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          bodies: () =>
            layout
              ? bodies.map((b) => {
                  const c = bodyCentre(b);
                  return { x: c.x + (layout?.pageX ?? 0), y: c.y + (layout?.pageY ?? 0), r: b.r, layer: b.layer };
                })
              : [],
        }
      : null;
  if (debug) (window as Window & { __tumbleweed?: TumbleweedDebug }).__tumbleweed = debug;

  const models = () => (quality >= 2 ? (liteModels ??= MODEL_SEEDS.map((s) => buildTumbleweed(s, MODEL_LITE))) : fullModels);
  const still = () => reducedMotion || quality >= 3;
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
  }

  function relayout(): void {
    if (disposed) return;
    const next = measureLayout(skin, hero, params);
    const changed = !layout || !next || Math.abs(next.width - layout.width) > 1 || Math.abs(next.layers[0].ground - layout.layers[0].ground) > 1;
    layout = next;
    if (!layout) return;
    if (changed) {
      bodies.length = puffs.length = bits.length = streaks.length = 0;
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
    if (!active()) return;
    const first = pickLayer();
    spawn(first, wind.dir);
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
    spawnTimer = window.setTimeout(() => {
      crossing();
      scheduleSpawn((params.minGap + rand() * (params.maxGap - params.minGap)) * 1000);
    }, ms);
  }

  // ---- particles ----------------------------------------------------------------------
  function dustAt(b: Body, strength: number, count: number): void {
    const ppm = pxPerMetre(b);
    const n = Math.min(count, MAX_PUFFS - puffs.length);
    for (let i = 0; i < n; i++) {
      const side = rand() < 0.5 ? -1 : 1;
      puffs.push({
        x: b.x + (rand() - 0.5) * b.r * 1.8,
        y: b.ground - b.r * (0.05 + rand() * 0.2),
        vx: side * (0.2 + rand() * 0.8) * strength * 0.22 + b.vx * 0.25,
        vy: -rand() * strength * 0.16,
        r: b.r * (0.3 + rand() * 0.3),
        grow: b.r * (0.7 + rand() * 0.9),
        life: 0,
        max: 0.6 + rand() * 0.8,
        alpha: Math.min(0.45, 0.2 + (strength / ppm) * 0.06),
        layer: b.layer,
        ppm,
      });
    }
  }

  function shed(b: Body, count: number, burst: number): void {
    const ppm = pxPerMetre(b);
    const c = bodyCentre(b);
    const n = Math.min(count, MAX_BITS - bits.length);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const len = b.r * (0.14 + rand() * 0.26);
      bits.push({
        x: c.x + Math.cos(a) * b.r * 0.85,
        y: c.y + Math.sin(a) * b.r * 0.85,
        vx: b.vx * 0.5 + Math.cos(a) * burst * b.r,
        vy: -rand() * b.r * 2 + Math.sin(a) * burst * b.r,
        a: rand() * Math.PI,
        va: (rand() - 0.5) * 12,
        len,
        bend: len * (rand() - 0.5) * 0.5,
        life: 0,
        max: 1.2 + rand() * 1.5,
        ground: b.ground,
        layer: b.layer,
        flutter: rand() * 6,
        ppm,
      });
    }
  }

  // ---- simulation ---------------------------------------------------------------------
  function step(dt: number): void {
    if (!layout) return;
    windNow = stepWind(wind, dt, rand);
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      const ev = stepBody(b, windNow, slope, dt, rand);
      const ppm = pxPerMetre(b);
      if (ev.landed > ppm * 0.6) {
        const m = ev.landed / ppm;
        dustAt(b, ev.landed, Math.round((quality >= 2 ? 1 : 2) + m * (quality >= 2 ? 1 : 2.2)));
        if (m > 2.2 && rand() < 0.55) shed(b, 1 + Math.floor(rand() * 2), 0.3);
      }
      const speed = Math.abs(b.vx) / ppm;
      if (b.grounded && speed > 1 && rand() < speed * 0.9 * dt) dustAt(b, Math.abs(b.vx) * 0.4, 1);
      if (speed > 1.6 && rand() < 0.7 * dt) shed(b, 1, 0.1);
      const gone = b.x > layout.width + b.r * 3 || b.x < upwindX(b.r, 1) - b.r * 2;
      if (gone) bodies.splice(i, 1);
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      if (p.life >= p.max) {
        puffs.splice(i, 1);
        continue;
      }
      p.vx += (windNow * p.ppm * 0.55 - p.vx) * Math.min(1, 1.4 * dt);
      p.vy *= 1 - Math.min(1, 2.2 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.grow * dt;
    }

    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      if (b.life >= b.max) {
        bits.splice(i, 1);
        continue;
      }
      const g = 9.8 * b.ppm;
      b.vx += (windNow * b.ppm - b.vx) * Math.min(1, 1.6 * dt);
      b.vy += (g * 0.3 + Math.sin(b.life * 9 + b.flutter) * g * 0.25) * dt;
      b.vy *= 1 - Math.min(1, 1.2 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      if (b.y > b.ground - 1) {
        b.y = b.ground - 1;
        b.vy = 0;
        b.vx *= 1 - Math.min(1, 3 * dt);
        b.va *= 1 - Math.min(1, 4 * dt);
      }
    }

    // Strong wind (gusts, scroll, a hard swipe): dust streaks low over the ground.
    const strong = Math.abs(windNow) - STRONG_WIND;
    if (quality < 2 && strong > 0 && streaks.length < MAX_STREAKS && rand() < strong * 3.2 * dt) {
      const near = layout.layers[0];
      const far = layout.layers[layout.layers.length - 1];
      const y = far.ground + (near.ground - far.ground) * rand() - near.r * rand() * 0.6;
      const ppm = pxPerMetre(near) * (0.45 + (y - far.ground) / Math.max(1, near.ground - far.ground) * 0.55);
      const vx = windNow * ppm * (1.4 + rand() * 0.5);
      streaks.push({
        x: vx > 0 ? (layout.phone ? 0 : layout.fadeFrom) - 120 : layout.width + 120,
        y,
        vx,
        len: near.r * (2.5 + rand() * 4),
        thick: near.r * (0.12 + rand() * 0.18),
        life: 0,
        max: 0.9 + rand() * 0.9,
        alpha: 0.1 + rand() * 0.12,
      });
    }
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i];
      s.life += dt;
      s.x += s.vx * dt;
      if (s.life >= s.max) streaks.splice(i, 1);
    }
  }

  function fadeAt(x: number, y: number): number {
    if (!layout) return 0;
    const bottom = 1 - smooth(layout.bottomFadeFrom, layout.bottomFadeTo, y);
    return layout.phone ? bottom : bottom * smooth(layout.fadeFrom, layout.fadeTo, x);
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

  function draw(): void {
    if (!layout) return;
    const h = layout.bandBottom - layout.bandTop;
    ctx.setTransform(dpr, 0, 0, dpr, 0, -layout.bandTop * dpr);
    ctx.clearRect(0, layout.bandTop, layout.width, h);
    ctx.lineCap = "round";
    const fade = Math.max(0.15, 1 - Math.max(0, window.scrollY) / 900);
    if (streaks.length) drawStreaks(ctx, sprites, streaks, fade, fadeAt);
    const set = models();
    for (let layer = 2; layer >= 0; layer--) {
      for (const b of bodies) if (b.layer === layer) drawShadow(ctx, sprites, b, bodyAlpha(b) * fade);
      for (const b of bodies) {
        if (b.layer !== layer) continue;
        const a = bodyAlpha(b) * fade;
        if (a > 0.01) drawBody(ctx, sprites, set[b.model % set.length], b, a);
      }
      drawPuffs(ctx, sprites, puffs, layer, fade, fadeAt);
      drawBits(ctx, bits, layer, fade, fadeAt);
    }
    ctx.globalAlpha = 1;
  }

  /** Reduced motion / governor level 3: one composed frame, nothing moving. */
  function drawStill(): void {
    if (!layout) return;
    bodies.length = puffs.length = bits.length = streaks.length = 0;
    const near = layout.layers[0];
    const restX = layout.phone ? layout.width * 0.24 : layout.fadeTo + (layout.subjectLeft - layout.fadeTo) * 0.45;
    const b = createBody({ x: restX, r: near.r, ground: near.ground, layer: 0, model: 0, vx: 0, rand: rng(7) });
    b.age = 1;
    b.theta = 0.6;
    b.yaw = 0.9;
    bodies.push(b);
    draw();
    bodies.length = 0;
  }

  // ---- loop ---------------------------------------------------------------------------
  function frame(now: number): void {
    raf = 0;
    if (!active()) return;
    if (now - last < FRAME_MS - 1) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    const t0 = debug ? performance.now() : 0;
    step(dt);
    draw();
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    const busy = bodies.length || puffs.length || bits.length || streaks.length || Math.abs(windNow) > STRONG_WIND;
    if (busy) raf = requestAnimationFrame(frame);
    else draw();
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
  }

  function resume(): void {
    if (!active()) return;
    wake();
    if (bodies.length === 0) scheduleSpawn(crossings === 0 ? FIRST_SPAWN_MS : 1200);
    else scheduleSpawn((params.minGap + rand() * (params.maxGap - params.minGap)) * 1000);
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
    if (!layout || !active() || bodies.length === 0) return;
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
    if (!hit) return;
    const scale = hit.r / layout.layers[0].r;
    kickBody(hit, x, layout.maxRise * scale, rand);
    dustAt(hit, pxPerMetre(hit) * 3, quality >= 2 ? 3 : 6);
    shed(hit, quality >= 2 ? 3 : 7, 1.6);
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
