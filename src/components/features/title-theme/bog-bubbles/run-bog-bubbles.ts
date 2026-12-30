/** Runs the bog: its canvas under the title's text, what a hand does, and how often it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { BOX_VERTEX } from "./common.glsl";
import type { Bog } from "./layout";
import { cutLetters, type Cut } from "./letters";
import { heroContent, measureBog, shiftPhoto } from "./measure";
import { DOME_FRAGMENT, MUD_FRAGMENT } from "./mud.glsl";
import { paintAll, type Paintings } from "./paint";
import type { BogBubblesParams } from "./params";
import { Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";
import { CARD_FRAGMENT, CARD_VERTEX, LETTER_FRAGMENT, LETTER_VERTEX, LUMP_FRAGMENT, LUMP_VERTEX } from "./things.glsl";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const PROGRAMS = [[BOX_VERTEX, MUD_FRAGMENT], [BOX_VERTEX, DOME_FRAGMENT], [LETTER_VERTEX, LETTER_FRAGMENT], [LUMP_VERTEX, LUMP_FRAGMENT], [CARD_VERTEX, CARD_FRAGMENT]] as const;
const MOST_PIXELS = 1_300_000;

export function runBogBubbles(layer: HTMLElement, look: string, params: BogBubblesParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const unshift = shiftPhoto(section);
  const seed = Number(devQuery()?.get("bogSeed")) || randomSeed();
  // It lies in the page's own text layer, under the text: only so do the tagline and the buttons stay in front of the mud.
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  home.append(canvas);

  const end = runProp<Bog>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let photo: HTMLImageElement | null = null;
    let art: Paintings | null = null;
    let cut: Cut | null = null;
    let make: (() => void) | null = null;
    let asked: HTMLImageElement | null = null;
    let logo: { el: HTMLImageElement; opacity: string; transition: string } | null = null;
    let laid = "";
    let shown = false;
    let gone = false;
    let last = 0;
    let odd = false;
    let owed = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let copied: HTMLImageElement | null = null;
    let hiding = 0;

    const build = () => {
      if (renderer || !make) return;
      make();
      if (renderer) api.wake();
      if (api.reducedMotion) stand();
    };
    let seen: { bog: unknown; dpr: number } = { bog: null, dpr: 0 };
    const ready = (): Play | null => {
      const bog = api.scene();
      if (!bog || !renderer || !cut) return null;
      if (bog === seen.bog && dpr === seen.dpr && play) return play;
      seen = { bog, dpr };
      const key = JSON.stringify([bog, dpr]);
      if (key !== laid || !play) {
        laid = key;
        const { area, unit } = bog;
        const used = sizeGlCanvas(canvas, area.width * unit, area.height * unit, dpr, MOST_PIXELS);
        canvas.style.left = `${corner.x + area.left * unit}px`;
        canvas.style.top = `${corner.y + area.top * unit}px`;
        renderer.setView({ bog, scale: used * unit, width: canvas.width, height: canvas.height });
        play = new Play(bog, cut.letters.map((l) => l.box), cut.letters.map((l) => l.tops), params, createRng(seed));
      }
      return play;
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
    /** Reduced motion: one quiet moment, a dome half grown. */
    const stand = () => {
      const p = ready();
      if (!p || !renderer) return;
      for (let i = 0; i < 100; i++) p.step(1 / 60, 0.2);
      renderer.draw(p);
      show();
    };

    const stopPainting = paintAll((p) => {
      art = p;
      build();
    });
    const unlink = whenLinked(canvas, GL, PROGRAMS, "bog-bubbles", (gl, ...programs) => {
      make = () => {
        if (!art || !copied || !cut) return;
        renderer = createRenderer(gl, programs, art, copied, cut);
      };
      build();
      return () => {
        renderer?.dispose();
        renderer = null;
        make = null;
      };
    });

    const fetchPictures = () => {
      const title = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
      if (!photo || !title || asked === photo) return;
      asked = photo;
      void Promise.all([loadReadableCopy(photo, "bog-bubbles"), loadReadableCopy(title, "bog-bubbles")]).then(([a, b]) => {
        if (gone || !a || !b) return;
        copied = a;
        cut = cutLetters(b);
        build();
      });
    };

    const at = (x: number, y: number): [number, number] => {
      const u = api.scene()?.unit ?? 1;
      return [x / u, y / u];
    };
    const now = () => play;

    return {
      id: "bog-bubbles",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureBog(sec, origin, ledge);
        if (!m) return null;
        photo = m.img;
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        fetchPictures();
        return m.bog;
      },
      paint: (_, d) => {
        dpr = d;
      },
      still: stand,
      frame: (t, dt) => {
        const p = ready();
        if (!p || !renderer) return false;
        const real = last ? (t - last) / 1000 : 0;
        last = t;
        if (real > dt + 0.1) p.skip(real - dt);
        owed += dt;
        const lively = p.lively;
        // Slow things are drawn every other time.
        odd = !odd;
        if (!lively && p.creeping && odd && shown) return true;
        // On a machine that cannot keep up the bog slows down a little, it does not jump.
        const step = Math.min(owed, 0.05);
        owed = 0;
        const n = step > 0.026 ? 2 : 1;
        for (let i = 0; i < n; i++) p.step(step / n, null);
        renderer.draw(p);
        show();
        if (p.lively || p.creeping) return true;
        api.wakeIn(Math.min(p.quietFor + 20, 60_000));
        return false;
      },
      box: () => {
        const b = api.scene();
        if (!b) return null;
        const { unit: u, logo: l, foot } = b;
        return { left: l.left * u, top: l.top * u, width: l.width * u, height: (foot + 60 - l.top) * u };
      },
      clickAt: () => {
        const b = api.scene();
        if (!b) return null;
        const x = b.kind === "phone" ? b.width * 0.9 : b.logo.left + b.logo.width + 45;
        return { x: x * b.unit, y: (b.foot + (b.kind === "phone" ? 4 : 90)) * b.unit };
      },
      cursor: (x, y) => {
        const p = now();
        if (!p) return null;
        const [a, b] = at(x, y);
        return p.letterAt(a, b) ? "grab" : p.over(a, b) ? "pointer" : null;
      },
      onPointer: (s) => {
        const p = now();
        if (!p) return false;
        const u = api.scene()?.unit ?? 1;
        p.touch({ x: s.x / u, y: s.y / u, vx: s.vx / u, vy: s.vy / u });
        return p.over(s.x / u, s.y / u);
      },
      onPress: (x, y) => now()?.press(...at(x, y)) ?? false,
      onDrag: (s) => now()?.drag(...at(s.x, s.y)),
      onRelease: () => now()?.release(),
      onClick: (x, y) => now()?.over(...at(x, y)) ?? false,
      force: {
        breathe: () => {
          now()?.breathe();
          api.wake();
        },
        swap: () => {
          now()?.swapFlies();
          api.wake();
        },
        calm: () => now()?.hush(),
        sink: () => {
          now()?.sink(3);
          api.wake();
        },
      },
      dispose: () => {
        gone = true;
        canvas.removeEventListener("webglcontextlost", onLost);
        stopPainting();
        unlink();
        giveBack();
      },
    };
  });
  return () => {
    end();
    unshift();
    canvas.remove();
  };
}
