/**
 * Canvas particle engine for the title "atmosphere" layer.
 *
 * Each particle has a depth z (0 far .. 1 near) fixed per slot; size, speed,
 * focus and brightness follow it, and slots are drawn far to near, so the
 * scene reads in 3D. Kinds live in ./kinds and only describe spawn / step /
 * draw; this file owns sizing, the frame loop and scrolling. The text and
 * navbar zones are protected by one CSS mask on the effects box
 * (title-fx.module.css), so kinds only bias placement toward the picture.
 *
 * Cheap by construction: sprites are baked once into small offscreen
 * canvases (no shadowBlur or filter per frame), counts scale with the area
 * and are clamped, the device pixel ratio is capped at 1.5, and the loop
 * stops when the canvas is off screen or the tab is hidden. Reduced motion
 * draws a single still frame.
 */

import type { Atmosphere } from "../catalog";
import { KINDS } from "./kinds";
import { pumpLazy } from "./sprites";
import { applySettings, blankParticle, buildParticles, resolveSettings, sceneAlpha, seededRandom, settingsColors, windVector } from "./settings";
import type { Env, ExitMode, FxColors, P, Rgb3, StartOptions } from "./types";
import { clamp, master, withRandom } from "./util";

function resetKeepDepth(p: P) {
  const seed = p.seed;
  Object.assign(p, blankParticle(p.z));
  p.seed = seed;
}

/**
 * Where a particle is drawn while the hero scrolls out: a pure function of
 * the exit progress (0..1), so scrolling back reverses it exactly.
 */
const off = { x: 0, y: 0 };
function exitOffset(mode: ExitMode, p: P, e: number, env: Env) {
  const z = p.z;
  const s = p.seed;
  off.x = 0;
  off.y = 0;
  if (mode === "sweep") {
    // a gust carries it off to the side
    const k = Math.pow(e, 1.3);
    off.x = k * (220 + 520 * z) * (0.6 + 0.8 * s);
    off.y = -k * (30 + 140 * z * s);
  } else if (mode === "rise") {
    const k = Math.pow(e, 1.2);
    off.y = -k * (110 + 260 * z) * (0.7 + 0.6 * s);
    off.x = Math.sin(s * 40) * k * (30 + 50 * z);
  } else if (mode === "draft") {
    // an updraft that swirls as it lifts
    const a = s * 6.283 + e * 5;
    off.y = -Math.pow(e, 1.1) * (140 + 260 * z);
    off.x = Math.cos(a) * e * (50 + 90 * z);
  } else if (mode === "part") {
    // parts around the title and drifts out sideways
    const cx = env.zone === "stage" && env.desktop ? env.w * 0.3 : env.w * 0.5;
    const dir = p.x < cx ? -1 : 1;
    off.x = dir * Math.pow(e, 1.2) * env.w * (0.25 + 0.35 * z) * (0.7 + 0.6 * s);
    off.y = -e * 20;
  }
}

/** Frame cost of the particle step + draw, for test harnesses. */
const stats = { frames: 0, total: 0, max: 0, bake: 0 };
export function atmosphereStats() {
  return { frames: stats.frames, avgMs: stats.frames ? stats.total / stats.frames : 0, maxMs: stats.max, bakeMaxMs: stats.bake };
}
export function resetAtmosphereStats() {
  stats.frames = 0;
  stats.total = 0;
  stats.max = 0;
}

function cssRgb(el: Element, name: string, fallback: Rgb3): Rgb3 {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const parts = raw.split(/[\s,]+/).map(Number);
  return parts.length === 3 && parts.every((n) => Number.isFinite(n)) ? [parts[0], parts[1], parts[2]] : fallback;
}

/** Colors from the title's CSS variables (set by TitleTheme on the page). */
export function readFxColors(el: Element): FxColors {
  return {
    accent: cssRgb(el, "--brand-rgb", [234, 36, 52]),
    secondary: cssRgb(el, "--title-secondary-rgb", [120, 170, 240]),
  };
}

export function atmosphereBlend(kind: Atmosphere): "screen" | "normal" {
  return KINDS[kind].blend;
}

/**
 * Run an atmosphere on a canvas. Returns a stop function. The canvas is sized
 * to its own CSS box (it should be absolutely positioned over the hero).
 */
export function startAtmosphere(cv: HTMLCanvasElement, kindName: Atmosphere, colors: FxColors, opts: StartOptions = {}): () => void {
  // A title look's settings (undefined = today's tuning).
  const look = resolveSettings(opts.settings);
  // A look that turns the layer off costs nothing: no context, no loop.
  if (look.intensity <= 0 || look.density <= 0) return () => {};
  const g = cv.getContext("2d");
  if (!g) return () => {};
  const spec = applySettings(KINDS[kindName], opts.settings);
  const gen = seededRandom(look.seed);
  const wind = windVector(look.wind);
  const tint = settingsColors(colors, look.color);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Never above 1 backing pixel per CSS pixel (a 1.5x/2x/4K screen does not
  // need sharper weather), and soft kinds lower still.
  const dpr = Math.min(window.devicePixelRatio || 1, 1) * Math.min(1, spec.res ?? 1);
  const fps = spec.fps ?? 60;
  const env: Env = {
    w: 1,
    h: 1,
    dpr,
    t: Math.random() * 100,
    dt: 0,
    scrollVel: 0,
    lag: 0,
    desktop: true,
    artH: 1,
    zone: opts.zone ?? "full",
    bandTop: 0,
    exit: 0,
    companion: opts.companion ?? null,
    windX: wind.x,
    windY: wind.y,
  };
  const exitMode: ExitMode = spec.exit ?? "rise";
  // A 30 fps kind would step visibly if it moved against the scroll, so it
  // rides the page and leaves only through the (eased) exit.
  const scrollMode = fps < 60 ? "none" : (spec.scroll ?? "shift");
  const parallax = spec.parallax ?? 1;
  let rt: ReturnType<typeof spec.create> | null = null;
  let ps: P[] = [];
  let lastScrollY = window.scrollY;
  let lagVel = 0;
  // Wall-clock frame time (scroll easing) vs env.dt (simulation time, scaled by the look's speed).
  let realDt = 0;
  // The canvas's top in page coordinates: the exit reads scrollY against it,
  // so no layout is read per frame (refreshed every couple of seconds).
  let docTop = 0;
  let span = 1;
  let measured = 0;
  const measure = () => {
    const rect = cv.getBoundingClientRect();
    docTop = rect.top + window.scrollY;
    span = Math.max(1, Math.min(rect.height, window.innerHeight * 0.85));
    measured = performance.now();
  };

  const frame = (draw: boolean) => {
    if (!rt) return;
    const r = rt;
    const { w, h } = env;
    // Read the scroll inside the frame (not in a scroll event) so the shift
    // lands on the same frame the page moved: no jitter.
    const y = window.scrollY;
    const shift = y - lastScrollY;
    lastScrollY = y;
    if (realDt > 0) {
      const k = 1 - Math.exp(-realDt * 8);
      env.scrollVel += (shift / realDt - env.scrollVel) * k;
      // How far the hero has scrolled out, eased so it never jumps.
      if (draw) {
        const target = clamp((y - docTop) / span, 0, 1);
        env.exit += (target - env.exit) * (1 - Math.exp(-realDt * 7));
      }
      // Critically damped spring: the layer trails a scroll, then settles.
      if (scrollMode === "lag") {
        lagVel += (-90 * env.lag - 19 * lagVel) * realDt;
        env.lag = clamp(env.lag + lagVel * realDt + shift * 0.3, -70, 70);
      }
    }
    // By ~70% scrolled out the air is mostly gone; it comes back on the way up.
    master.alpha = sceneAlpha(env.exit, look.intensity);
    master.scale = look.scale;
    master.feature = look.density;
    if (draw) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
    }
    r.update?.(env);
    if (draw) r.before?.(g, env);
    const doShift = shift !== 0 && scrollMode === "shift";
    const hasWind = env.windX !== 0 || env.windY !== 0;
    const exiting = draw && env.exit > 0.002 && exitMode !== "lighten";
    for (const p of ps) {
      if (doShift) {
        p.y -= shift * (0.12 + 0.5 * p.z) * parallax;
        if (p.y < -140) p.y += h + 280;
        else if (p.y > h + 140) p.y -= h + 280;
      }
      if (!r.step(p, env)) {
        resetKeepDepth(p);
        if (gen) withRandom(gen, () => r.spawn(p, env, false));
        else r.spawn(p, env, false);
      }
      if (hasWind) {
        const k = (0.4 + 0.8 * p.z) * env.dt;
        p.x += env.windX * k;
        p.y += env.windY * k;
      }
      if (exiting) {
        exitOffset(exitMode, p, env.exit, env);
        p.x += off.x;
        p.y += off.y;
        r.draw(g, p, env);
        p.x -= off.x;
        p.y -= off.y;
      } else if (draw) r.draw(g, p, env);
    }
    if (draw) {
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      r.after?.(g, env);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  };

  const build = () => {
    if (!rt) return;
    const runtime = rt;
    ps = withRandom(gen, () => buildParticles(spec, runtime, env));
    // Emitter kinds start mid-flow instead of from an empty frame.
    const warm = spec.warm ?? 0;
    if (warm > 0) {
      // Coarse steps: this is slow drift, and it runs before the first paint.
      const saved = env.dt;
      realDt = 0;
      env.dt = 1 / 12;
      for (let s = 0; s < warm * 12; s++) {
        env.t += env.dt;
        frame(false);
      }
      env.dt = saved;
    }
  };

  const resize = () => {
    const rect = cv.getBoundingClientRect();
    // Hidden (display:none, e.g. the frame-time governor): keep the last
    // size; the IntersectionObserver has already paused the loop.
    if (rect.width < 2 || rect.height < 2) return;
    measure();
    const w = rect.width;
    const h = rect.height;
    if (rt && Math.abs(w - env.w) < 1 && Math.abs(h - env.h) < 1) return;
    env.w = w;
    env.h = h;
    env.desktop = w >= 700 && w / h > 1.45;
    // The stacked phone hero: a 16:9 image on top, the title block below it.
    // (The stage canvas starts a little below the image top, hence the trim.)
    const art = Math.round((w * 9) / 16) - 24;
    const stacked = !env.desktop && h > art * 1.25;
    env.bandTop = stacked && env.zone === "stage" ? art : 0;
    env.artH = stacked && env.zone === "full" ? art : h;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    if (!rt) rt = withRandom(gen, () => spec.create(tint, env));
    rt.resize?.(env);
    build();
    if (reduced) {
      env.dt = 0;
      pumpLazy(Infinity);
      frame(true);
    }
  };

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(cv);

  if (reduced) return () => ro.disconnect();

  let visible = true;
  let raf = 0;
  let last = performance.now();
  let cleared = false;
  let slow = 0;
  let halvings = 0;
  // Never faster than ~60 fps, even on 120/144 Hz screens (rAF follows the
  // display); slow kinds at 30. The slack keeps the cadence even.
  const minGap = fps < 60 ? 1000 / fps - 4 : 1000 / 60 - 3.5;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < minGap) return;
    realDt = Math.min(0.05, (now - last) / 1000);
    env.dt = realDt * look.speed;
    last = now;
    env.t += env.dt;
    if (now - measured > 2000) measure();
    // Scrolled out: nothing visible changes, so neither step nor draw.
    if (env.exit > 0.795) {
      const target = clamp((window.scrollY - docTop) / span, 0, 1);
      lastScrollY = window.scrollY;
      if (target > 0.8) {
        env.exit = target;
        if (!cleared) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.clearRect(0, 0, cv.width, cv.height);
          cleared = true;
        }
        return;
      }
    }
    cleared = false;
    // Bake queued noise textures in small slices (they are not counted
    // in the frame cost below, which is the particle step + draw only).
    const b0 = performance.now();
    pumpLazy(4);
    const t0 = performance.now();
    if (t0 - b0 > stats.bake) stats.bake = t0 - b0;
    frame(true);
    const ms = performance.now() - t0;
    stats.frames++;
    stats.total += ms;
    if (ms > stats.max) stats.max = ms;
    // Guard: a device that cannot keep up gets half the particles (twice at most).
    slow = ms > 4 ? slow + 1 : 0;
    if (slow >= 6 && halvings < 2 && ps.length > 8) {
      ps = ps.filter((_, i) => i % 2 === 0);
      halvings++;
      slow = 0;
    }
  };
  const play = () => {
    if (raf || !visible || document.hidden) return;
    last = performance.now();
    lastScrollY = window.scrollY;
    measure();
    raf = requestAnimationFrame(loop);
  };
  const pause = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) play();
    else pause();
  });
  io.observe(cv);
  const onVis = () => (document.hidden ? pause() : play());
  document.addEventListener("visibilitychange", onVis);
  play();

  return () => {
    pause();
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
  };
}
