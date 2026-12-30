/** Runs the maze: its canvas under the title's text, what a hand does, and how often it is worth drawing. */
import { createRng, devQuery, endWithHero, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { growIvy } from "./ivy";
import { NEAR, sceneOf, type Scene } from "./layout";
import { measureMaze, standAside, standBack, textLayer } from "./measure";
import type { IvyWallsParams } from "./params";
import { piecemeal } from "./piecemeal";
import { Play } from "./play";
import { createRenderer, PROGRAMS, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const MOST_PIXELS = 2_400_000;

/** Changes that lie close together, as one. */
function joined(list: [number, number][]): [number, number][] {
  if (list.length < 2) return list;
  const out: [number, number][] = [];
  for (const [from, n] of [...list].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && from <= last[0] + last[1] + 200) last[1] = Math.max(last[1], from + n - last[0]);
    else out.push([from, n]);
  }
  return out;
}

export function runIvyWalls(layer: HTMLElement, look: string, params: IvyWallsParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && textLayer(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("ivySeed")) || randomSeed();
  // It lies in the page's own text layer, under the text: only so do the tagline and the buttons stay in front of the walls.
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  home.append(canvas);

  const end = runProp<Scene>(layer, (api) => {
    let renderer: Renderer | null = null;
    let baked = false;
    let play: Play | null = null;
    let copy: HTMLImageElement | null = null;
    let make: (() => void) | null = null;
    let still: HTMLImageElement | null = null;
    let logo: { el: HTMLImageElement; opacity: string; transition: string } | null = null;
    let asked = "";
    let laid = "";
    let opened = false;
    let shown = false;
    let gone = false;
    let hiding = 0;
    let last = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let stopBake = () => {};

    const draw = (p: Play) => {
      if (!renderer) return;
      // Neighbours that changed together go up together.
      for (const [from, n] of joined(p.freshLeaves)) renderer.relive(p.life, from, n);
      for (const [from, n] of p.freshGrains) renderer.strew(p.grains, from, n);
      p.freshLeaves.length = 0;
      p.freshGrains.length = 0;
      renderer.draw({ time: p.time, move: p.move, touches: p.touches, season: p.season, gust: p.gust, open: p.open, hits: p.hits, slit: p.slit, lush: p.season[2] < 1e8 });
    };
    const lay = () => {
      const l = api.scene();
      if (!l || !renderer || !baked || gone) return;
      const key = JSON.stringify([l, dpr]);
      if (key === laid) return;
      laid = key;
      sizeGlCanvas(canvas, l.width, l.height, dpr, MOST_PIXELS);
      endWithHero(canvas, l.height);
      canvas.style.left = `${corner.x}px`;
      canvas.style.top = `${corner.y}px`;
      const ivy = growIvy(l, params.growth);
      const old = play;
      play = new Play(l, ivy, createRng(seed), params.every);
      if (old) play.goes = old.goes;
      renderer.place(l, ivy, play.life);
      if (api.reducedMotion) stand();
      else {
        if (!opened) play.opening();
        opened = true;
        api.wake();
      }
    };
    const build = () => {
      if (!renderer) make?.();
      lay();
    };
    const show = () => {
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      const el = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
      if (!el) return;
      logo = { el, opacity: el.style.opacity, transition: el.style.transition };
      if (api.reducedMotion) {
        el.style.opacity = "0";
        return;
      }
      // Our letters lie exactly under the page's own: once they are there, the page's go.
      fadeIn(canvas);
      hiding = window.setTimeout(() => {
        el.style.transition = "opacity .25s linear";
        el.style.opacity = "0";
      }, 400);
    };
    /** The page's own title comes back: at the end, and when the graphics card drops our picture. */
    const giveBack = () => {
      window.clearTimeout(hiding);
      if (logo) [logo.el.style.opacity, logo.el.style.transition] = [logo.opacity, logo.transition];
      logo = null;
    };
    const onLost = () => {
      giveBack();
      canvas.style.visibility = "hidden";
      [renderer, make, play] = [null, null, null];
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stand = () => {
      if (!play) return;
      play.step(0.001);
      draw(play);
      show();
    };
    const unlink = whenLinked(canvas, GL, PROGRAMS, "ivy-walls", (gl, ...programs) => {
      make = () => {
        if (!copy) return;
        const sharp = Math.min(2, window.devicePixelRatio || 1) * (section.clientHeight / 540) > 1.2 && section.clientWidth >= 768;
        renderer = createRenderer(gl, programs, copy, sharp ? 2048 : 1024);
        stopBake = piecemeal(renderer.bake(), () => {
          baked = true;
          lay();
        }, 3);
      };
      build();
      return () => {
        stopBake();
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });
    const fetchLogo = (title: HTMLImageElement) => {
      const src = title.currentSrc || title.src;
      if (src === asked) return;
      asked = src;
      void loadReadableCopy(title, "ivy-walls").then((c) => {
        if (gone || !c) return;
        copy = c;
        build();
      });
    };
    const force = (run: (p: Play) => void) => () => {
      if (play) run(play);
      api.wake();
    };
    const spot = () => {
      const l = api.scene();
      if (!l) return null;
      return l.phone ? { x: l.width * 0.86, y: l.photo.height * 0.55 } : { x: l.cam.x + (l.hasDoor ? (l.joint + l.door) / 2 : l.other + 40) * NEAR, y: l.height * 0.55 };
    };

    return {
      id: "ivy-walls",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureMaze(sec, origin, ledge);
        if (still && still !== m?.still) standBack(still);
        still = m?.still ?? null;
        if (!m) return null;
        standAside(m.still, m.seen);
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        fetchLogo(m.logo);
        return sceneOf(m.seen);
      },
      paint: (_, d) => {
        dpr = d;
        queueMicrotask(build);
      },
      still: () => stand(),
      frame: (now, dt) => {
        const p = play;
        if (!p || !renderer) return false;
        const real = last ? (now - last) / 1000 : 0;
        last = now;
        if (real > dt + 0.1) p.skip(real - dt);
        const steps = Math.max(1, Math.ceil(dt / 0.026));
        for (let i = 0; i < steps; i++) p.step(dt / steps);
        draw(p);
        show();
        if (p.moving) return true;
        api.wakeIn(Math.min(p.quietFor * 1000 + 20, 60_000));
        return false;
      },
      box: () => {
        const l = api.scene();
        if (!l || !shown) return null;
        if (l.phone) return { left: l.cam.x + l.other * NEAR, top: 8, width: l.width - l.cam.x - l.other * NEAR, height: l.logo.top - 16 };
        const left = l.hasDoor ? Math.max(l.cam.x + l.joint * NEAR, l.text.left + l.text.width + 6) : l.cam.x + l.other * NEAR;
        return { left, top: 0.2 * l.height, width: Math.min(l.width - left, 180 * l.s), height: 0.6 * l.height };
      },
      clickAt: spot,
      cursor: (x, y) => {
        const l = api.scene();
        return l && y > 0 && y < l.height ? "grab" : null;
      },
      onPointer: (s) => play?.point(s.x, s.y, s.vx, s.vy) ?? false,
      onPress: (x, y) => play?.press(x, y) ?? false,
      onRelease: (s) => play?.release(s?.vx ?? 0),
      onClick: (x, y) => play?.click(x, y) ?? false,
      force: {
        knock: force((p) => (p.goes = 0)),
        passage: force((p) => (p.goes = 1)),
        year: force((p) => (p.goes = 2)),
        calm: force((p) => p.home(400)),
      },
      dispose: () => {
        gone = true;
        canvas.removeEventListener("webglcontextlost", onLost);
        stopBake();
        unlink();
        giveBack();
        standBack(still);
      },
    };
  });
  return () => {
    end();
    canvas.remove();
  };
}
