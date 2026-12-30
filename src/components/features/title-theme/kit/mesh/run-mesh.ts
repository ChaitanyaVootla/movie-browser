/** Runs a prop on the mesh stage: loads the pictures, listens to the hand, keeps the clock, sleeps at rest. */
import type { Point, Rect } from "../geometry";
import { devQuery, heroOf } from "../hero-dom";
import type { PointerSample } from "../input";
import { fadeIn } from "../link";
import { letterTops, loadReadableCopy, readAlpha } from "../logo-pixels";
import { createRng, randomSeed, type Rng } from "../rng";
import { runProp } from "../run-prop";
import type { Go, StrokeStep, SurfaceScene } from "../surface";
import { piecemeal, reliefTile } from "../surface/bake";
import { listenToHand } from "../surface/controls";
import { Alone, goOf, Timeline } from "../surface/events";
import { bitmapOf, heroContent, heroLogo, readScene } from "../surface/measure";
import styles from "../surface/surface.module.css";
import { CORNER, type Mesh } from "./mesh";
import { BIT, createMeshStage, type StageSpec, type Values } from "./mesh-stage";

export interface Tools {
  scene: SurfaceScene;
  time: Timeline;
  rng: Rng;
  now(): number;
  /** Where the letters begin, per css px of the title's width, from its upper edge; null until the picture is there. */
  tops: Float32Array | null;
}

export interface MeshPlay {
  click(go: Go, x: number, y: number): void;
  stroke(step: StrokeStep): void;
  alone(turn: number): void;
  /** True while something moves. */
  step(dt: number): boolean;
  values(): Values;
  bones(): readonly number[];
  /** What of the hero the shadow map has to hold, css px. */
  shade(): Rect;
  /** New corners, or null when they are as before. */
  points?(): Float32Array<ArrayBuffer> | null;
  /** Loose bits: x, y, z, size, three turns, kind, tint, how much; returns how many. */
  bits?(out: Float32Array): number;
  pointer?(p: PointerSample): boolean;
  /** Where a review should click. */
  middle(): Point;
}

export interface MeshSpec extends StageSpec {
  picture: string;
  people: readonly (readonly [number, number])[];
  alone: readonly [first: number, least: number, most: number];
  mesh: () => Mesh;
  play(tools: Tools): MeshPlay;
}

export function runMesh(layer: HTMLElement, spec: MeshSpec): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = styles.canvas;
  canvas.style.visibility = "hidden";
  home.append(canvas);
  const mesh = spec.mesh();
  let points = new Float32Array(mesh.points);
  const bits = new Float32Array(260 * BIT);

  const stop = runProp<SurfaceScene>(layer, (api) => {
    const rng = createRng(Number(devQuery()?.get("seed")) || randomSeed());
    const alone = new Alone(rng, spec.alone);
    let time = new Timeline();
    let play: MeshPlay | null = null;
    let [linked, loaded, shown] = [false, false, false];
    let [clicks, clock, last] = [0, 0, 0];
    let picturesOf = "";
    let stopWork = () => {};
    let hidden: HTMLImageElement | null = null;
    let scene: SurfaceScene | null = null;
    let letters: HTMLImageElement | null = null;
    let hideTimer = 0;

    const giveBack = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      shown = false;
    };
    const draw = () => {
      if (!play || !linked || !loaded) return;
      const fresh = play.points?.() ?? null;
      if (fresh) points = fresh;
      const bitCount = play.bits?.(bits) ?? 0;
      if (!stage.draw({ points, fresh: fresh !== null, bones: play.bones(), shade: play.shade(), values: play.values(), bits, bitCount, time: clock }) || shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      const hide = () => {
        hidden = heroLogo(hero);
        if (!hidden) return;
        if (!api.reducedMotion) hidden.style.transition = "opacity .25s";
        hidden.style.opacity = "0";
      };
      if (api.reducedMotion) hide();
      else {
        fadeIn(canvas);
        hideTimer = window.setTimeout(hide, 240);
        alone.restart(clock);
      }
    };
    const stage = createMeshStage(canvas, spec, new Uint16Array(mesh.order), points.length / CORNER, () => {
      linked = true;
      draw();
      api.wake();
    });
    const lost = () => {
      linked = false;
      giveBack();
    };
    canvas.addEventListener("webglcontextlost", lost);

    const begin = (s: SurfaceScene) => {
      scene = s;
      const [w, h] = [Math.round(s.ink.width), Math.round(s.ink.height)];
      const alpha = letters && readAlpha(letters, w, h);
      time = new Timeline();
      time.step(clock);
      play = spec.play({ scene: s, time, rng, now: () => clock, tops: alpha ? letterTops(alpha, w, h) : null });
    };
    const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
      const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
      if (key === picturesOf) return;
      picturesOf = key;
      loaded = false;
      stopWork();
      void (async () => {
        const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
        if (!a || !b || picturesOf !== key) return;
        const [stillMap, logoMap] = await Promise.all([bitmapOf(a, 1920, false), bitmapOf(b, 1200, true)]);
        if (!stillMap || !logoMap || picturesOf !== key) return;
        stopWork = piecemeal(reliefTile(), (relief) => {
          stage.pictures({ still: stillMap, logo: logoMap, relief });
          loaded = true;
          letters = b;
          if (scene) begin(scene);
          draw();
          api.wake();
        });
      })();
    };
    /** Clock and timeline up to now, also before the hand does something after a sleep. */
    const pass = (now: number) => {
      if (last) clock += Math.max(0, now - last) / 1000;
      last = Math.max(last, now);
      time.step(clock);
    };
    const click = (go: Go, x: number, y: number) => {
      pass(performance.now());
      play?.click(go, x, y);
      alone.touched(clock);
      api.wake();
    };
    const controls = listenToHand(hero, layer, () => play !== null && api.running(), (steps) => {
      pass(performance.now());
      for (const step of steps) play?.stroke(step);
      alone.touched(clock);
      api.wake();
    });
    const force = (go: Go) => () => {
      const p = play?.middle();
      if (p) click(go, p.x, p.y);
    };
    return {
      id: spec.id,
      place(ledge, section, origin) {
        const read = readScene(section, origin, ledge, spec.picture, spec.people);
        const logo = heroLogo(section);
        if (!read || !logo) {
          giveBack();
          return null;
        }
        load(read.img, logo);
        canvas.style.left = `${read.scene.corner.x}px`;
        canvas.style.top = `${read.scene.corner.y}px`;
        return read.scene;
      },
      paint(s, dpr) {
        stage.resize(s, dpr);
        begin(s);
        draw();
      },
      still: draw,
      frame(now, dt) {
        if (!play || !linked || !loaded) return false;
        if (dt === 0) {
          draw();
          return true;
        }
        pass(now);
        if (alone.ready(clock)) play.alone(alone.turn);
        const moves = play.step(Math.min(dt, 0.05));
        draw();
        const next = time.next();
        if (moves || controls.stroking() || next === 0) return true;
        const wait = Math.min(next, alone.in(clock));
        if (wait < 1e6) api.wakeIn(wait * 1000);
        return false;
      },
      box: () => {
        const p = shown ? play?.middle() : null;
        return p ? { left: p.x - 100, top: p.y - 100, width: 200, height: 200 } : null;
      },
      onPointer: (p) => play?.pointer?.(p) ?? false,
      onClick(x, y) {
        if (!controls.justStroked()) click(goOf(++clicks), x, y);
        return true;
      },
      clickAt: () => play?.middle() ?? null,
      force: { calm: () => alone.calm(), alone: () => { pass(performance.now()); play?.alone(++alone.turn); api.wake(); }, click1: force(1), click2: force(2), click3: force(3) },
      dispose: () => {
        picturesOf = "";
        stopWork();
        controls.dispose();
        canvas.removeEventListener("webglcontextlost", lost);
        stage.dispose();
        giveBack();
      },
    };
  });
  return () => {
    stop();
    canvas.remove();
  };
}
