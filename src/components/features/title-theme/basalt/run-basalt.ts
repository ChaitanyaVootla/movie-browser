/** Runs the coast: its canvas under the title's text, what a hand does, and how often it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { cellsOf, centresOf, type Cell } from "./cells";
import { across, shoreOf, type Measured, type Shore } from "./layout";
import { cutLogo, type Cut } from "./letters";
import { measureShore, standBack, textLayer } from "./measure";
import { stoneTile } from "./noise";
import type { BasaltParams } from "./params";
import { piecemeal } from "./piecemeal";
import { Play } from "./play";
import { createRenderer, PROGRAMS, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };
const MOST_PIXELS = 1_300_000;
/** The same coast for everybody; only what happens on it differs. */
const COAST = 7;

export function runBasalt(layer: HTMLElement, look: string, params: BasaltParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && textLayer(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("basaltSeed")) || randomSeed();
  // It lies in the page's own text layer, under the text: only so do the tagline and the buttons stay in front of the stone.
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  home.append(canvas);

  const end = runProp<Shore>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let tile: Uint8Array | null = null;
    let copy: HTMLImageElement | null = null;
    let cut: Cut | null = null;
    let make: (() => void) | null = null;
    let seen: Measured | null = null;
    let shore: Shore | null = null;
    let asked = "";
    let laid = "";
    let logo: { el: HTMLImageElement; opacity: string; transition: string } | null = null;
    let shown = false;
    let gone = false;
    let last = 0;
    let odd = false;
    let owed = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let hiding = 0;
    let stopCells = () => {};

    /** The columns are worked out in slices, then the first picture is drawn. */
    const lay = () => {
      const s = shore;
      if (!s || !renderer || !cut || gone) return;
      const key = JSON.stringify([s, dpr]);
      if (key === laid) return;
      laid = key;
      stopCells();
      const rng = createRng(COAST);
      const centres = centresOf(rng, s.size, s.far, s.near, (z) => across(s, z));
      const letters = cut;
      stopCells = piecemeal(cellsOf(centres, s.size, 0.9), (cells: Cell[]) => {
        if (!renderer || gone || key !== laid) return;
        const near = cells.map((c, i) => ({ c, i })).filter(({ c }) => c.corners.length > 2).sort((a, b) => b.c.z - a.c.z);
        const place = new Map(near.map(({ i }, k) => [i, k]));
        const sorted = near.map(({ c }) => ({ ...c, beside: c.beside.map((j) => place.get(j) ?? -1) }));
        const { area, unit } = s;
        const used = sizeGlCanvas(canvas, area.width * unit, area.height * unit, dpr, MOST_PIXELS);
        canvas.style.left = `${corner.x + area.left * unit}px`;
        canvas.style.top = `${corner.y + area.top * unit}px`;
        play = new Play(s, sorted, letters.parts, params, createRng(seed));
        renderer.place(s, play.field, used * unit);
        if (api.reducedMotion) stand();
        else api.wake();
      });
    };
    const build = () => {
      if (!renderer) make?.();
      if (renderer) lay();
    };
    const draw = (p: Play) => renderer?.draw({ field: p.field, time: p.time, rides: p.rides, bits: p.spray.bits, hand: p.hand });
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
    /** Reduced motion: the coast at rest. */
    const stand = () => {
      if (!play) return;
      draw(play);
      show();
    };

    const stopTile = piecemeal(stoneTile(), (t) => {
      tile = t;
      build();
    });
    const unlink = whenLinked(canvas, GL, PROGRAMS, "basalt", (gl, ...programs) => {
      make = () => {
        if (tile && copy && cut) renderer = createRenderer(gl, programs, tile, cut, copy);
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
      void loadReadableCopy(title, "basalt").then((c) => {
        if (gone || !c) return;
        window.setTimeout(() => {
          if (gone) return;
          [copy, cut] = [c, cutLogo(c)];
          // Now it is known where the feet are.
          if (seen) shore = shoreOf(seen, cut?.sole ?? 1, params.size);
          build();
        }, 0);
      });
    };
    const at = (x: number, y: number): [number, number] => {
      const u = shore?.unit ?? 1;
      return [x / u, y / u];
    };
    const force = (run: (p: Play) => void) => () => {
      if (play) run(play);
      api.wake();
    };
    const spot = (): [number, number] => {
      const s = shore;
      if (!s) return [0, 0];
      return s.kind === "phone" ? [s.width * 0.93, s.foot + 6] : [s.logo.left + s.logo.width + 96, s.foot + 40];
    };
    const there = (p: Play) => Math.max(0, p.columnAt(...spot()));

    return {
      id: "basalt",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureShore(sec, origin, ledge);
        if (!m) return null;
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        seen = m.seen;
        shore = shoreOf(seen, cut?.sole ?? 1, params.size);
        fetchLogo(m.img);
        return shore;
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
        owed += dt;
        // Slow things are drawn every other time.
        odd = !odd;
        if (!p.lively && p.creeping && odd && shown) return true;
        const step = Math.min(owed, 0.05);
        owed = 0;
        const n = step > 0.026 ? 2 : 1;
        for (let i = 0; i < n; i++) p.step(step / n);
        draw(p);
        show();
        if (p.lively || p.creeping) return true;
        api.wakeIn(Math.min(p.quietFor * 1000 + 20, 60_000));
        return false;
      },
      box: () => {
        const s = shore;
        if (!s || !shown) return null;
        const { unit: u, logo: l } = s;
        return { left: l.left * u, top: l.top * u, width: l.width * u, height: (s.foot + 60 - l.top) * u };
      },
      clickAt: () => {
        const u = shore?.unit ?? 1;
        const [x, y] = spot();
        return { x: x * u, y: y * u };
      },
      cursor: (x, y) => (play?.over(...at(x, y)) ? "grab" : null),
      onPointer: (s) => play?.point(...at(s.x, s.y)) ?? false,
      onPress: (x, y) => play?.press(...at(x, y)) ?? false,
      onDrag: (s) => play?.drag(...at(s.x, s.y)),
      onRelease: () => play?.release(),
      onClick: (x, y) => play?.click(...at(x, y)) ?? false,
      force: {
        wave: force((p) => p.wave()),
        blow: force((p) => p.blow(there(p), 1)),
        crown: force((p) => p.crown(there(p))),
        throne: force((p) => p.throne(there(p))),
        single: force((p) => p.single()),
      },
      dispose: () => {
        gone = true;
        canvas.removeEventListener("webglcontextlost", onLost);
        stopTile();
        stopCells();
        unlink();
        giveBack();
        standBack(section);
      },
    };
  });
  return () => {
    end();
    canvas.remove();
  };
}
