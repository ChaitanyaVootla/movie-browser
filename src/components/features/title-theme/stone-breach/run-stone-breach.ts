/** Runs the wall: its canvas under the title's text, what a hand does, and how often it is worth drawing. */
import { createRng, devQuery, endWithHero, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { sceneOf, type Scene } from "./layout";
import { buildWall, meshOf, type Wall } from "./masonry";
import { measureHero, textLayer } from "./measure";
import type { StoneBreachParams } from "./params";
import { piecemeal } from "./piecemeal";
import { Play } from "./play";
import { createRenderer, PROGRAMS, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };
const MOST_PIXELS = 2_400_000;
const MOST_PIXELS_PHONE = 900_000;

function* wallOf(s: Scene, size: number): Generator<void, { wall: Wall; mesh: Float32Array }, void> {
  const wall = yield* buildWall(s, size);
  return { wall, mesh: yield* meshOf(s, wall.pieces) };
}

export function runStoneBreach(layer: HTMLElement, look: string, params: StoneBreachParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && textLayer(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("breachSeed")) || randomSeed();
  // It lies in the page's own text layer, under the text: only so do the tagline and the buttons stay in front of the wall.
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  home.append(canvas);

  const end = runProp<Scene>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let copy: HTMLImageElement | null = null;
    let make: (() => void) | null = null;
    let scene: Scene | null = null;
    let still: HTMLImageElement | null = null;
    let moved = 0;
    let asked = "";
    let laid = "";
    let logo: { el: HTMLImageElement; opacity: string; transition: string } | null = null;
    let shown = false;
    let gone = false;
    let last = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let hiding = 0;
    let stopWall = () => {};
    let from = { x: 0, y: 0, far: 0 };

    /** The still moves to the right, so that he stands in the hole and not behind the title. */
    const aside = (img: HTMLImageElement | null, shift: number) => {
      if (still && still !== img) Object.assign(still.style, { transform: "", maskImage: "" });
      if (img && shift && !moved && !api.reducedMotion) fadeIn(img);
      still = img;
      moved = img ? shift : 0;
      if (!img) return;
      Object.assign(img.style, { transform: shift ? `translateX(${shift}px)` : "", maskImage: shift ? "linear-gradient(90deg, transparent, #000 90px)" : "" });
    };

    /** The wall is broken up in slices, then the first picture is drawn. */
    const lay = () => {
      const s = scene;
      if (!s || !renderer || !copy || gone) return;
      const key = JSON.stringify([s, dpr]);
      if (key === laid) return;
      laid = key;
      stopWall();
      stopWall = piecemeal(wallOf(s, params.size), ({ wall, mesh }) => {
        if (!renderer || gone || key !== laid) return;
        const used = sizeGlCanvas(canvas, s.width, s.height, dpr, s.phone ? MOST_PIXELS_PHONE : MOST_PIXELS);
        endWithHero(canvas, s.height);
        canvas.style.left = `${corner.x}px`;
        canvas.style.top = `${corner.y}px`;
        const old = play;
        play = new Play(s, wall, params, createRng(seed));
        if (old) play.follow(old);
        renderer.place(s, wall, mesh, params.size, used);
        if (api.reducedMotion) stand();
        else api.wake();
      });
    };
    const build = () => {
      if (!renderer) make?.();
      if (renderer) lay();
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
      renderer = null;
      make = null;
      play = null;
    };
    canvas.addEventListener("webglcontextlost", onLost);
    /** Reduced motion: the first stone is out, its light lies on the title. */
    const stand = () => {
      if (!play || !renderer) return;
      play.settle();
      renderer.draw(play.moment());
      show();
    };

    const unlink = whenLinked(canvas, GL, PROGRAMS, "stone-breach", (gl, ...programs) => {
      make = () => {
        if (!copy) return;
        renderer = createRenderer(gl, programs);
        renderer.letters(copy);
      };
      build();
      return () => {
        renderer?.dispose();
        renderer = null;
        make = null;
      };
    });
    const fetchLogo = (title: HTMLImageElement) => {
      const src = title.currentSrc || title.src;
      if (src === asked) return;
      asked = src;
      void loadReadableCopy(title, "stone-breach").then((c) => {
        if (gone || !c) return;
        copy = c;
        renderer?.letters(c);
        build();
      });
    };
    const force = (run: (p: Play) => void) => () => {
      if (play) run(play);
      api.wake();
    };
    const spot = () => scene?.spot ?? { x: 0, y: 0 };

    return {
      id: "stone-breach",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = ledge.settled ? measureHero(sec, origin, ledge, moved) : null;
        scene = m && sceneOf(m.hero);
        if (!m || !scene) {
          aside(null, 0);
          return null;
        }
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        aside(m.still, scene.shift);
        fetchLogo(m.title);
        return scene;
      },
      paint: (_, d) => {
        dpr = d;
        build();
      },
      still: stand,
      frame: (t, dt) => {
        const p = play;
        if (!p || !renderer) return false;
        const real = last ? (t - last) / 1000 : 0;
        last = t;
        if (real > dt + 0.1) p.skip(real - dt);
        const step = Math.min(dt, 0.05);
        const n = step > 0.021 ? 2 : 1;
        for (let i = 0; i < n; i++) p.step(step / n);
        renderer.draw(p.moment());
        show();
        if (p.lively) return true;
        api.wakeIn(Math.min(p.quietFor * 1000 + 20, 60_000));
        return false;
      },
      box: () => {
        const s = scene;
        if (!s || !shown) return null;
        return { left: 0, top: 0, width: s.width, height: s.logo.top + s.logo.height };
      },
      clickAt: spot,
      cursor: (x, y) => (play?.over(x, y) ? "grab" : null),
      onPointer: (p) => play?.point(p.x, p.y) ?? false,
      onPress: (x, y) => {
        from = { x, y, far: 0 };
        return play?.press(x, y) ?? false;
      },
      onDrag: (p) => {
        from.far = Math.max(from.far, Math.hypot(p.x - from.x, p.y - from.y));
        play?.drag(p.x, p.y);
      },
      onRelease: () => play?.release(),
      // A press that went somewhere was a stroke, not a blow.
      onClick: (x, y) => (from.far > 10 && Math.hypot(x - from.x, y - from.y) > 10 ? false : (play?.click(x, y) ?? false)),
      force: {
        strike: force((p) => p.click(spot().x, spot().y)),
        second: force((p) => (p.goes = 1)),
        third: force((p) => (p.goes = 2)),
        fall: force((p) => p.bringDown(spot().x, spot().y)),
        idle: force((p) => p.crumble()),
        settle: force((p) => p.settle()),
      },
      dispose: () => {
        gone = true;
        canvas.removeEventListener("webglcontextlost", onLost);
        stopWall();
        unlink();
        giveBack();
        aside(null, 0);
      },
    };
  });
  return () => {
    end();
    canvas.remove();
  };
}
