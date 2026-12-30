/** Puts it on the hero: pictures, canvas, clock and the visitor's hand. The scene, the hand and the clock are the surfaces' own (kit/surface). */
import { createRng, devQuery, endWithHero, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, type Point } from "../kit";
import { fadeIn, whenLinked } from "../kit/link";
import type { SurfaceScene } from "../kit/surface";
import { listenToHand } from "../kit/surface/controls";
import { Alone, goOf, Timeline, type Go } from "../kit/surface/events";
import { bitmapOf, heroContent, heroLogo, readScene } from "../kit/surface/measure";
import styles from "../kit/surface/surface.module.css";
import { PICTURE, placeOf, THEM, type Letters, type Place } from "./layout";
import { SCREEN, SPRITE, SPRITE_VERTEX, THREAD, THREAD_VERTEX, WALL } from "./mycelium.glsl";
import { Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";

const MOST_PIXELS = 2_400_000;

export function runMycelium(layer: HTMLElement): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => {};
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = styles.canvas;
  canvas.style.visibility = "hidden";
  home.append(canvas);

  const stop = runProp<SurfaceScene>(layer, (api) => {
    const rng = createRng(Number(devQuery()?.get("seed")) || randomSeed());
    const alone = new Alone(rng, [0.5, 11, 21]);
    let time = new Timeline();
    let [clock, last, clicks, ratio] = [0, 0, 0, 1];
    let scene: SurfaceScene | null = null;
    let place: Place | null = null;
    let play: Play | null = null;
    let renderer: Renderer | null = null;
    let maps: { still: ImageBitmap; logo: ImageBitmap; letters: Letters } | null = null;
    let [mapsOf, made] = ["", ""];
    let hidden: HTMLImageElement | null = null;
    let hideTimer = 0;
    let gone = false;

    const leave = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      play = null;
      made = "";
    };
    const hideLogo = () => {
      hidden = heroLogo(section);
      if (!hidden) return;
      if (!api.reducedMotion) hidden.style.transition = "opacity .25s";
      hidden.style.opacity = "0";
    };

    const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
      const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
      if (key === mapsOf) return;
      mapsOf = key;
      maps = null;
      leave();
      void (async () => {
        const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
        if (!a || !b || gone || mapsOf !== key) return;
        const [s, l] = await Promise.all([bitmapOf(a, 1280, false), bitmapOf(b, 1000, true)]);
        const w = 500;
        const h = Math.max(1, Math.round((w * b.naturalHeight) / b.naturalWidth));
        const alpha = readAlpha(b, w, h);
        if (!s || !l || !alpha || gone || mapsOf !== key) return;
        maps = { still: s, logo: l, letters: { alpha, w, h } };
        renderer?.pictures(s, l);
        begin();
      })();
    };

    const draw = () => {
      if (!renderer || !play || !place) return;
      play.write();
      renderer.draw({ time: clock, bloom: play.glow, threads: play.threads, sprites: play.sprites, count: play.count }, ratio);
    };

    /** All is there: grown already, drawn before it is shown. */
    const begin = () => {
      if (!renderer || !maps || !scene) return;
      const key = JSON.stringify(scene);
      if (key !== made || !play) {
        made = key;
        place = placeOf(scene, maps.letters, rng);
        time = new Timeline();
        time.step(clock);
        play = new Play(scene, place, time, rng);
        if (!api.reducedMotion) play.open();
        renderer.scene(scene, place.k);
      }
      draw();
      if (canvas.style.visibility === "hidden") {
        canvas.style.visibility = "visible";
        if (api.reducedMotion) hideLogo();
        else {
          fadeIn(canvas);
          hideTimer = window.setTimeout(hideLogo, 240);
          alone.restart(clock);
        }
      }
      api.wake();
    };

    /** The clock also runs while nothing is drawn. */
    const pass = (now: number, dt: number) => {
      clock += last ? Math.max(0, now - last) / 1000 : dt;
      last = Math.max(last, now);
      time.step(clock);
    };
    const touched = () => {
      pass(performance.now(), 0);
      alone.touched(clock);
    };

    const controls = listenToHand(section, layer, () => play !== null && api.running(), (steps) => {
      touched();
      for (const step of steps) play?.stroke(step);
      api.wake();
    });

    const unlink = whenLinked(
      canvas,
      { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" },
      [[THREAD_VERTEX, THREAD], [SCREEN, WALL], [SPRITE_VERTEX, SPRITE]],
      "mycelium",
      (gl, thread, wall, sprite) => {
        const r = (renderer = createRenderer(gl, thread, wall, sprite));
        if (!r) return () => {};
        if (maps) r.pictures(maps.still, maps.logo);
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

    const middle = (): Point | null => scene && { x: scene.ink.left + scene.ink.width * 0.5, y: scene.ink.top + scene.ink.height * 0.5 };
    const force = (run: () => void) => () => {
      pass(performance.now(), 0);
      run();
      api.wake();
    };

    return {
      id: "mycelium",
      place: (ledge, sec, origin) => {
        const found = readScene(sec, origin, ledge, PICTURE, THEM);
        const logo = heroLogo(sec);
        if (!found || !logo) {
          leave();
          return null;
        }
        load(found.img, logo);
        return found.scene;
      },
      paint: (s, dpr) => {
        scene = s;
        ratio = sizeGlCanvas(canvas, s.width, s.height, dpr, MOST_PIXELS);
        endWithHero(canvas, s.height);
        canvas.style.left = `${s.corner.x}px`;
        canvas.style.top = `${s.corner.y}px`;
        begin();
      },
      frame: (now, dt) => {
        if (!play) return false;
        pass(now, dt);
        if (alone.ready(clock)) play.alone(alone.turn);
        const moving = dt === 0 || play.step(dt) || controls.stroking();
        draw();
        const next = Math.min(time.next(), alone.in(clock));
        if (moving || next <= 0) return true;
        if (next < 1e6) api.wakeIn(next * 1000);
        return false;
      },
      still: draw,
      box: () => scene && play && scene.ink,
      onClick: (x, y) => {
        if (!play || controls.justStroked()) return true;
        touched();
        play.click(goOf(++clicks), x, y);
        return true;
      },
      clickAt: middle,
      force: {
        calm: () => alone.calm(),
        alone: force(() => play?.alone(++alone.turn)),
        ...Object.fromEntries(([1, 2, 3] as const).map((go: Go) => [`click${go}`, force(() => {
          const p = middle();
          if (p) play?.click(go, p.x, p.y);
        })])),
      },
      dispose: () => {
        gone = true;
        controls.dispose();
        canvas.removeEventListener("webglcontextlost", lost);
        unlink();
        leave();
      },
    };
  });
  return () => {
    stop();
    canvas.remove();
  };
}
