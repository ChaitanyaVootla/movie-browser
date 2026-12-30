/** The runner of a surface: loads, shows, draws only while something moves, and gives the page back what it took. See README.md. */
import { endWithHero } from "../canvas";
import { devQuery } from "../hero-dom";
import { clamp, type Point, type Rect } from "../geometry";
import { fadeIn, whenLinked } from "../link";
import { loadReadableCopy, readAlpha } from "../logo-pixels";
import { createRng, randomSeed, type Rng } from "../rng";
import { runProp, sizeGlCanvas, type PropApi, type PropDef } from "../run-prop";
import { bakeRoom, boxDistance, cutLetters, letterDistance, outlineDistance, piecemeal, reliefTile, type Cut } from "./bake";
import { Bits } from "./bits";
import { listenToHand, type Controls } from "./controls";
import { Alone, goOf, Timeline, type Go } from "./events";
import { Field, HEAL_STEP } from "./field";
import type { StrokeStep } from "./hand";
import { bitmapOf, heroContent, heroLogo, lightOf, readScene, sunOf, type SurfaceScene } from "./measure";
import { createRenderer, type Pictures, type Renderer, type UniformType, type UniformValues } from "./renderer";
import { BITS_FRAGMENT, BITS_VERTEX, SCREEN_VERTEX, surfaceFragment } from "./surface.glsl";
import styles from "./surface.module.css";

const MOST_PIXELS = 2_600_000;

/** What a prop plays with. Lives as long as the hero keeps its size; a new size begins a new one. */
export interface Stage {
  readonly scene: SurfaceScene;
  /** The hand's marks: `press` and `stroke` leave them, `at` reads the height. */
  readonly field: Field;
  readonly bits: Bits;
  readonly time: Timeline;
  readonly rng: Rng;
  /** Seconds on the surface's own clock (`uTime`). */
  now(): number;
  /** Css px to the letters, negative inside. */
  toLetters(x: number, y: number): number;
  /** Css px to the people, negative on them. */
  toPeople(x: number, y: number): number;
}

export interface Play {
  click(go: Go, x: number, y: number): void;
  stroke(step: StrokeStep): void;
  /** By itself; `turn` counts from 1. */
  alone(turn: number): void;
  /** Own movement; true = draw on. */
  step?(dt: number): boolean;
  values?(): UniformValues;
}

export interface SurfaceSpec {
  id: string;
  /** Part of the still's file name: with another still the prop stays away. */
  picture: string;
  /** Outline of the people in the still, in shares of it. */
  people: readonly (readonly [number, number])[];
  /** GLSL with `vec4 material(Surface s)`: linear colour and how much of it covers the picture. */
  material: string;
  uniforms?: Readonly<Record<string, UniformType>>;
  /** "mine": the material draws the letters, the page's logo goes away. "page": the logo stays. */
  letters: "mine" | "page";
  /** Over the title and the texts instead of under them. */
  over?: boolean;
  /** Seconds until a mark is gone (0 = never), and the lip beside it as a share of its depth. */
  heal: number;
  rim: number;
  /** Seconds to the first thing by itself, then the least and the most between two. */
  alone: readonly [first: number, least: number, most: number];
  /** The part of the hero the material can reach; a smaller one is cheaper. All of it when left out. */
  area?(s: SurfaceScene): Rect;
  /** `uHand` glides after the pointer and it is drawn while it does. */
  follow?: boolean;
  play(stage: Stage): Play;
}

export function runSurface(layer: HTMLElement, spec: SurfaceSpec): () => void {
  const section = layer.closest("section");
  if (!section) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = styles.canvas;
  canvas.style.visibility = "hidden";
  (spec.over ? layer : heroContent(section))?.append(canvas);
  const stop = runProp<SurfaceScene>(layer, (api) => createSurface(api, { section, layer, canvas }, spec));
  return () => {
    stop();
    canvas.remove();
  };
}

function createSurface(api: PropApi<SurfaceScene>, { section, layer, canvas }: { section: HTMLElement; layer: HTMLElement; canvas: HTMLCanvasElement }, spec: SurfaceSpec): PropDef<SurfaceScene> {
  const rng = createRng(Number(devQuery()?.get("seed")) || randomSeed());
  const alone = new Alone(rng, spec.alone);
  let scene: SurfaceScene | null = null;
  let img: HTMLImageElement | null = null;
  let dpr = 1;
  let ratio = 1;
  let area: Rect = { left: 0, top: 0, width: 1, height: 1 };
  let renderer: Renderer | null = null;
  let pictures: Pictures | null = null;
  let picturesOf = "";
  let stage: Stage | null = null;
  let play: Play | null = null;
  let stopWork = () => {};
  let hidden: HTMLImageElement | null = null;
  let hideTimer = 0;
  let disposed = false;

  let clock = 0;
  let last = 0;
  let clicks = 0;
  const hand = { x: 0, y: 0, tx: 0, ty: 0, speed: 0 };

  const showLogo = () => {
    window.clearTimeout(hideTimer);
    if (hidden) hidden.style.opacity = hidden.style.transition = "";
    hidden = null;
  };
  const hideLogo = () => {
    const logo = heroLogo(section);
    if (spec.letters === "page" || !logo) return;
    hidden = logo;
    if (!api.reducedMotion) logo.style.transition = "opacity .25s";
    logo.style.opacity = "0";
  };
  /** The hero as it is without the prop. */
  const leave = () => {
    showLogo();
    canvas.style.visibility = "hidden";
    stage = play = null;
  };

  /** Loads and works out what belongs to these two pictures. */
  const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
    const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
    if (key === picturesOf) return;
    picturesOf = key;
    pictures = null;
    leave();
    stopWork();
    const gone = () => disposed || picturesOf !== key;
    void (async () => {
      const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
      if (!a || !b || gone()) return;
      const [stillMap, logoMap] = await Promise.all([bitmapOf(a, 1280, false), bitmapOf(b, 1000, true)]);
      const w = 640;
      const h = Math.max(1, Math.round((w * b.naturalHeight) / b.naturalWidth));
      const alpha = readAlpha(b, w, h);
      if (!stillMap || !logoMap || !alpha || gone()) return;
      const light = lightOf(stillMap);
      const both = function* (): Generator<void, { cut: Cut; relief: Uint8Array<ArrayBuffer> }, void> {
        return { cut: yield* cutLetters(alpha, w, h), relief: yield* reliefTile() };
      };
      stopWork = piecemeal(both(), (made) => {
        pictures = { ...made, still: stillMap, logo: logoMap, light };
        renderer?.pictures(pictures);
        begin();
      });
    })();
  };

  const people = (s: SurfaceScene) => (x: number, y: number) => (s.people.length > 2 ? outlineDistance(s.people, x, y) : 1e3);

  /** All is there: a fresh stage for this size, drawn before it is shown. */
  const begin = () => {
    if (!renderer || !pictures || !scene) return;
    const s = scene;
    const { cut, light } = pictures;
    renderer.scene(s, area, sunOf(s, light), light, bakeRoom(s.width, s.height, s.texts, s.people));
    const bits = new Bits(rng);
    // What falls comes to lie on the texts under the title.
    bits.floor = (x) => s.texts.reduce((m, r) => (r.top > s.ink.top && boxDistance(r, x, r.top) < 1 ? Math.min(m, r.top) : m), Infinity);
    stage = {
      scene: s, bits, rng, field: new Field(s.width, s.height, spec.heal, spec.rim), time: new Timeline(), now: () => clock,
      toLetters: (x, y) => letterDistance(cut, s.ink, x, y), toPeople: people(s),
    };
    stage.time.step(clock);
    play = spec.play(stage);
    const first = canvas.style.visibility === "hidden";
    draw();
    if (first) {
      canvas.style.visibility = "visible";
      if (api.reducedMotion) hideLogo();
      else {
        fadeIn(canvas);
        // Not before the material is there: the title is never away.
        hideTimer = window.setTimeout(hideLogo, 240);
        alone.restart(clock);
      }
    }
    api.wake();
  };

  const draw = () => {
    if (!renderer || !stage) return;
    renderer.draw({
      time: clock, field: stage.field, bits: stage.bits.list, values: play?.values?.() ?? {},
      hand: [hand.x, hand.y, clamp(hand.speed / 1600, 0, 1), controls.stroking() ? 1 : 0],
    }, ratio);
  };

  /**
   * Brings clock, marks and timeline up to `now`. Also before anything a hand does: after a sleep the time slept would
   * else be taken off what it just did (marks half healed, a click's movement already over). True while marks heal.
   */
  const pass = (now: number, dt: number): boolean => {
    if (!stage) return false;
    const gap = last ? Math.max(0, now - last) / 1000 : dt;
    last = Math.max(last, now);
    clock += gap;
    stage.bits.skip(Math.max(0, gap - dt));
    stage.time.step(clock);
    return stage.field.step(gap);
  };

  const controls: Controls = listenToHand(section, layer, () => stage !== null && api.running(), (steps) => {
    pass(performance.now(), 0);
    for (const step of steps) play?.stroke(step);
    alone.touched(clock);
    api.wake();
  });

  const unlink = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" },
    [[SCREEN_VERTEX, surfaceFragment(spec.material, spec.uniforms ?? {})], [BITS_VERTEX, BITS_FRAGMENT]],
    spec.id,
    (gl, surface, bits) => {
      const r = (renderer = createRenderer(gl, surface, bits, spec.uniforms ?? {}));
      if (pictures) r.pictures(pictures);
      begin();
      return () => {
        renderer = null;
        r.dispose();
      };
    },
  );
  const lost = () => {
    renderer = null;
    leave();
  };
  canvas.addEventListener("webglcontextlost", lost);

  const click = (x: number, y: number) => {
    if (!play || controls.justStroked()) return;
    pass(performance.now(), 0);
    clicks++;
    alone.touched(clock);
    play.click(goOf(clicks), x, y);
  };
  const force = (run: () => void) => () => {
    pass(performance.now(), 0);
    run();
    api.wake();
  };
  const middle = (): Point | null => scene && { x: scene.ink.left + scene.ink.width * 0.5, y: scene.ink.top + scene.ink.height * 0.5 };

  return {
    id: spec.id,
    place: (ledge, sec, origin) => {
      const found = readScene(sec, origin, ledge, spec.picture, spec.people);
      const logo = heroLogo(sec);
      if (!found || !logo) {
        leave();
        return null;
      }
      img = found.img;
      load(img, logo);
      return found.scene;
    },
    paint: (s, level) => {
      const same = scene !== null && JSON.stringify(scene) === JSON.stringify(s);
      dpr = level;
      scene = s;
      const a = spec.area?.(s) ?? { left: 0, top: 0, width: s.width, height: s.height };
      const [left, top] = [Math.max(0, Math.floor(a.left)), Math.max(0, Math.floor(a.top))];
      area = { left, top, width: Math.min(s.width, a.left + a.width) - left, height: Math.min(s.height, a.top + a.height) - top };
      ratio = sizeGlCanvas(canvas, area.width, area.height, dpr, MOST_PIXELS);
      const corner = spec.over ? { x: 0, y: 0 } : s.corner;
      canvas.style.left = `${corner.x + left}px`;
      canvas.style.top = `${corner.y + top}px`;
      endWithHero(canvas, s.height, Math.max(0, s.height - top - area.height));
      if (same && stage) draw();
      else begin();
    },
    frame: (now, dt) => {
      if (!stage || !play) return false;
      if (dt === 0) {
        draw();
        return true;
      }
      const healing = pass(now, dt);
      if (alone.ready(clock)) play.alone(alone.turn);
      let moving = controls.stroking();
      if (play.step?.(dt)) moving = true;
      stage.bits.step(dt, stage.scene.height);
      if (spec.follow) {
        const k = 1 - Math.exp(-dt * 7);
        hand.x += (hand.tx - hand.x) * k;
        hand.y += (hand.ty - hand.y) * k;
        if (Math.hypot(hand.tx - hand.x, hand.ty - hand.y) > 0.6) moving = true;
      }
      hand.speed *= Math.exp(-dt * 6);
      draw();
      const next = Math.min(stage.time.next(), stage.bits.next());
      if (moving || next === 0) return true;
      // Healing alone is slow: 16 pictures a second are enough.
      const wait = Math.min(next, alone.in(clock), healing ? HEAL_STEP : Infinity);
      if (wait < 1e6) api.wakeIn(wait * 1000);
      return false;
    },
    still: draw,
    box: () => scene && stage && scene.ink,
    onPointer: (p) => {
      [hand.tx, hand.ty, hand.speed] = [p.x, p.y, Math.hypot(p.vx, p.vy)];
      if (!spec.follow) [hand.x, hand.y] = [p.x, p.y];
      return spec.follow === true;
    },
    onClick: (x, y) => {
      click(x, y);
      return true;
    },
    clickAt: middle,
    force: {
      calm: () => alone.calm(),
      alone: force(() => play?.alone(++alone.turn)),
      ...Object.fromEntries(([1, 2, 3] as const).map((go) => [`click${go}`, force(() => {
        const p = middle();
        if (p) play?.click(go, p.x, p.y);
      })])),
    },
    dispose: () => {
      disposed = true;
      stopWork();
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      unlink();
      leave();
    },
  };
}
