/**
 * Runs a prop that draws its own meshes on one WebGL2 canvas over the whole hero, under the texts: loads still and logo, listens to
 * the hand, keeps the clock, sleeps at rest and gives the page back what it took. Shared by corn-rows, wet-moss and hatch-light.
 */
import { createRng, devQuery, endWithHero, heroOf, randomSeed, runProp, sizeGlCanvas, type Point, type PointerSample, type Rect, type Rng } from "../kit";
import { stepAside } from "../cave-drip/step-aside";
import { fadeIn, whenLinked } from "../kit/link";
import { loadReadableCopy } from "../kit/logo-pixels";
import { piecemeal, reliefTile } from "../kit/surface/bake";
import { listenToHand } from "../kit/surface/controls";
import { Alone, goOf, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import { bitmapOf, heroContent, heroLogo, readScene, type SurfaceScene } from "../kit/surface/measure";

const MOST_PIXELS = 2_300_000;

export interface OwnPictures {
  still: ImageBitmap;
  logo: ImageBitmap;
  relief: Uint8Array<ArrayBuffer>;
}

/** What moves. A new hero size makes a new one. */
export interface Player {
  click(go: Go, x: number, y: number): void;
  stroke(step: StrokeStep): void;
  /** The pointer passes without a button. False = nothing to do. */
  hover(p: PointerSample): boolean;
  /** By itself; `turn` counts from 1. */
  alone(turn: number): void;
  /** One step; false at rest. */
  step(dt: number, clock: number): boolean;
}

/** What draws it. */
export interface View<S, P> {
  pictures(p: OwnPictures): void;
  scene(s: S, px: number, player: P): void;
  draw(player: P, clock: number): void;
  dispose(): void;
}

export interface OwnSpec<S extends SurfaceScene, P extends Player> {
  id: string;
  /** Part of the still's file name: with another still the prop stays away. */
  picture: string;
  /** Outline of the people in the still, in shares of it. */
  people: readonly (readonly [number, number])[];
  /** Tablet: the share of the still that has to stand right of the title, and how far (css px). */
  aside?: readonly [u: number, gap: number];
  alone: readonly [first: number, least: number, most: number];
  programs: readonly (readonly [vertex: string, fragment: string])[];
  /** Layout from the measured hero. Pure. */
  place(s: SurfaceScene): S;
  play(s: S, rng: Rng): P;
  view(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<S, P>;
  /** Where a review clicks. */
  clickAt?(s: S): Point;
}

export function runOwn<S extends SurfaceScene, P extends Player>(layer: HTMLElement, look: string, spec: OwnSpec<S, P>): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const back = spec.aside ? stepAside(hero, spec.picture, spec.aside[0], spec.aside[1]) : () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.visibility = "hidden";
  home.append(canvas);
  const stop = runProp<S>(layer, (api) => {
    const seed = Number(devQuery()?.get("seed")) || randomSeed();
    const alone = new Alone(createRng(seed), spec.alone);
    let view: View<S, P> | null = null;
    let player: P | null = null;
    let pictures: OwnPictures | null = null;
    let [shown, clicks, clock, last, px] = [false, 0, 0, 0, 1];
    let picturesOf = "";
    let stopWork = () => {};
    let hidden: HTMLImageElement | null = null;
    let hideTimer = 0;

    const giveBack = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      shown = false;
    };
    const draw = () => {
      if (!player || !view || !pictures) return;
      view.draw(player, clock);
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      const logo = heroLogo(hero);
      const hide = () => {
        if (!logo) return;
        hidden = logo;
        if (!api.reducedMotion) logo.style.transition = "opacity .25s";
        logo.style.opacity = "0";
      };
      if (api.reducedMotion) hide();
      else {
        fadeIn(canvas);
        // Not before the prop is there: the title is never away.
        hideTimer = window.setTimeout(hide, 240);
        alone.restart(clock);
      }
    };
    const ready = () => {
      const s = api.scene();
      if (!view || !pictures || !s || !player) return;
      view.pictures(pictures);
      view.scene(s, px, player);
      draw();
      api.wake();
    };
    const unlink = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" }, spec.programs, spec.id, (gl, ...programs) => {
      const v = (view = spec.view(gl, programs, canvas));
      ready();
      return () => {
        view = null;
        v.dispose();
      };
    });
    const lost = () => {
      view = null;
      giveBack();
    };
    canvas.addEventListener("webglcontextlost", lost);

    const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
      const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
      if (key === picturesOf) return;
      picturesOf = key;
      pictures = null;
      stopWork();
      void (async () => {
        const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
        if (!a || !b || picturesOf !== key) return;
        const [stillMap, logoMap] = await Promise.all([bitmapOf(a, 1600, false), bitmapOf(b, 1400, true)]);
        if (!stillMap || !logoMap || picturesOf !== key) return;
        stopWork = piecemeal(reliefTile(), (relief) => {
          pictures = { still: stillMap, logo: logoMap, relief };
          ready();
        });
      })();
    };
    /** Before a hand's doing: what was slept is not taken off it. */
    const catchUp = () => {
      const now = performance.now();
      if (last) clock += Math.max(0, now - last) / 1000;
      last = now;
      // Its own timeline slept too: without this every wait of the doing would already be over.
      player?.step(0, clock);
    };
    const controls = listenToHand(hero, layer, () => player !== null && api.running(), (steps) => {
      catchUp();
      for (const step of steps) player?.stroke(step);
      alone.touched(clock);
      api.wake();
    });
    const click = (go: Go, x: number, y: number) => {
      catchUp();
      player?.click(go, x, y);
      alone.touched(clock);
      api.wake();
    };
    const middle = (): Point | null => {
      const s = api.scene();
      return s && (spec.clickAt?.(s) ?? { x: s.ink.left + s.ink.width / 2, y: s.ink.top + s.ink.height + 20 });
    };
    const force = (go: Go) => () => {
      const p = middle();
      if (p) click(go, p.x, p.y);
    };
    return {
      id: spec.id,
      maxDpr: 2,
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
        return spec.place(read.scene);
      },
      paint(s, dpr) {
        px = sizeGlCanvas(canvas, s.width, s.height, dpr, MOST_PIXELS);
        endWithHero(canvas, s.height);
        player = spec.play(s, createRng(seed));
        view?.scene(s, px, player);
        draw();
      },
      still: draw,
      frame(now, dt) {
        if (!player || !view || !pictures) return false;
        if (dt > 0) {
          if (last) clock += Math.max(0, now - last) / 1000;
          last = now;
          if (alone.ready(clock)) {
            player.step(0, clock);
            player.alone(alone.turn);
          }
        }
        const moves = player.step(Math.min(dt, 0.05), clock);
        draw();
        if (moves || controls.stroking()) return true;
        const wait = alone.in(clock);
        if (wait < 1e6) api.wakeIn(wait * 1000);
        return false;
      },
      box: (): Rect | null => (shown ? (api.scene()?.ink ?? null) : null),
      onPointer: (p) => player?.hover(p) ?? false,
      onClick(x, y) {
        if (!controls.justStroked()) click(goOf(++clicks), x, y);
        return true;
      },
      clickAt: middle,
      force: { calm: () => alone.calm(), alone: () => { catchUp(); player?.alone(2); api.wake(); }, click1: force(1), click2: force(2), click3: force(3) },
      dispose: () => {
        picturesOf = "";
        stopWork();
        controls.dispose();
        canvas.removeEventListener("webglcontextlost", lost);
        unlink();
        giveBack();
      },
    };
  });
  return () => {
    stop();
    back();
    canvas.remove();
  };
}
