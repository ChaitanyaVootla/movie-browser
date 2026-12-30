/** Runs the velvet curtain: its canvases, the night behind it, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, endWithHero, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { VELVET_FRAGMENT, VELVET_VERTEX } from "./cloth.glsl";
import { AIR_FRAGMENT, BRUSH_FRAGMENT, BRUSH_VERTEX, DUST_FRAGMENT, DUST_VERTEX, FRINGE_FRAGMENT, FRINGE_VERTEX, FULL_VERTEX, PILE_FRAGMENT, SILK_FRAGMENT, SILK_VERTEX } from "./extras.glsl";
import { foldsFor } from "./folds";
import { heroContent, heroLogo, measureStage } from "./measure";
import type { VelvetParams } from "./params";
import { Play } from "./play";
import { createRenderer, lettersBox, type Renderer } from "./renderer";
import { NIGHT_FRAGMENT, NIGHT_VERTEX, SKY_FRAGMENT } from "./sky.glsl";
import type { Stage } from "./stage";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };
const PROGRAMS = [
  [FULL_VERTEX, SKY_FRAGMENT],
  [FULL_VERTEX, PILE_FRAGMENT],
  [VELVET_VERTEX, VELVET_FRAGMENT],
  [BRUSH_VERTEX, BRUSH_FRAGMENT],
  [FULL_VERTEX, AIR_FRAGMENT],
  [FRINGE_VERTEX, FRINGE_FRAGMENT],
  [SILK_VERTEX, SILK_FRAGMENT],
  [DUST_VERTEX, DUST_FRAGMENT],
  [NIGHT_VERTEX, NIGHT_FRAGMENT],
] as const;
const MOST_PIXELS = 2_600_000;

/** What the page itself shows and we put aside for a while. */
function aside() {
  const kept = new Map<HTMLElement, string>();
  return {
    set: (el: HTMLElement | null, css: Partial<CSSStyleDeclaration>) => {
      if (!el) return;
      if (!kept.has(el)) kept.set(el, el.style.cssText);
      Object.assign(el.style, css);
    },
    undo: () => {
      kept.forEach((css, el) => (el.style.cssText = css));
      kept.clear();
    },
  };
}
/** The title's letters as large as the screen shows them, on its own pixels. */
function lettersOf(img: HTMLImageElement, s: Stage, dpr: number): HTMLCanvasElement {
  const box = lettersBox(s, dpr);
  const c = document.createElement("canvas");
  c.width = Math.round(box.width * dpr);
  c.height = Math.round(box.height * dpr);
  c.getContext("2d")?.drawImage(img, (s.logo.left - box.left) * dpr, (s.logo.top - box.top) * dpr, s.logo.width * dpr, s.logo.height * dpr);
  return c;
}

export function runVelvet(layer: HTMLElement, looks: { cloth: string; night: string }, params: VelvetParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const rng = createRng(Number(devQuery()?.get("velvetSeed")) || randomSeed());
  const canvas = document.createElement("canvas");
  const night = document.createElement("canvas");
  [canvas.className, night.className] = [looks.cloth, looks.night];
  for (const c of [canvas, night]) c.setAttribute("aria-hidden", "true");
  home.append(canvas);
  const page = aside();

  const end = runProp<Stage>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let make: (() => void) | null = null;
    let photo: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null = null;
    let copies: { still: HTMLImageElement; title: HTMLImageElement } | null = null;
    /** The scene and sharpness that were last laid, and the page they were laid for. */
    let known: Stage | null = null;
    let sharp = 0;
    let laid = "";
    /** The night of this page is painted: the cloth waits a frame for it, so that opening is no single long frame. */
    let dark = "";
    let shown = false;
    let gone = false;
    let hiding = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let move = "";
    let mask = "";
    /** When the cloth does the next thing by itself (ms on the frame clock), and how many it has done. */
    let due = 0;
    let done = 0;
    let last = 0;

    const build = () => {
      if (renderer || !make || !copies || gone) return;
      make();
      if (!renderer) return;
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Paints the night and sizes the cloth's sheet; only when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !copies || !photo) return null;
      if (play && s === known && dpr === sharp) return play;
      const key = JSON.stringify([s, dpr]);
      if (key === laid && play) {
        [known, sharp] = [s, dpr];
        return play;
      }
      if (dark !== key) {
        dark = key;
        if (photo.previousElementSibling !== night) photo.before(night);
        if (!shown) night.style.opacity = "0";
        const art = photo.parentElement?.getBoundingClientRect();
        const l = layer.getBoundingClientRect();
        if (art) Object.assign(night.style, { left: `${l.left - art.left}px`, top: `${l.top - art.top}px`, width: `${s.width}px`, height: `${s.height}px` });
        const painted = renderer.sky(s, Math.min(dpr, 1.5, Math.sqrt(1_800_000 / (s.width * s.height))), copies.still);
        [night.width, night.height] = [painted.width, painted.height];
        night.getContext("2d")?.drawImage(painted, 0, 0);
        endWithHero(night, s.height);
        if (!play && !api.reducedMotion) return null;
      }
      [laid, known, sharp] = [key, s, dpr];
      const used = sizeGlCanvas(canvas, s.sheet.width, s.sheet.height, dpr, MOST_PIXELS);
      canvas.style.left = `${corner.x + s.sheet.left}px`;
      canvas.style.top = `${corner.y + s.sheet.top}px`;
      endWithHero(canvas, s.height, s.height - s.sheet.top - s.sheet.height);
      renderer.setView(s, foldsFor(s), used, lettersOf(copies.title, s, used));
      play = new Play(s, rng, params.keep);
      if (shown) dress(s);
      return play;
    };
    /** The page's own shades over the still, and the still's place: part of our picture now. */
    const dress = (s: Stage) => {
      if (!photo) return;
      page.set(photo, { transform: move, transformOrigin: "0 0", maskImage: mask || "none", maskComposite: "intersect" });
      const art = photo.closest<HTMLElement>("[data-hero-art]");
      // Only once the curtain hangs before it: the page is dark there until then.
      const ease = api.reducedMotion ? "" : "opacity .5s ease-out .36s";
      page.set(art?.querySelector<HTMLElement>(".hero-left-fade") ?? null, { transition: ease, opacity: "0" });
      if (s.phone) {
        page.set(art?.querySelector<HTMLElement>(".hero-bottom-fade") ?? null, { transition: ease, opacity: "0" });
        page.set(home, { backgroundColor: "transparent" });
        page.set(art, { overflow: "visible" });
      }
    };
    const show = () => {
      const s = api.scene();
      if (shown || !photo || !s) return;
      shown = true;
      canvas.style.visibility = "visible";
      Object.assign(night.style, { transition: api.reducedMotion ? "" : "opacity .5s ease-out .36s", opacity: "1" });
      dress(s);
      const logo = heroLogo(section);
      if (!logo) return;
      if (api.reducedMotion) {
        page.set(logo, { opacity: "0" });
        return;
      }
      fadeIn(canvas);
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .25s linear", opacity: "0" }), 160);
    };
    const giveBack = () => {
      window.clearTimeout(hiding);
      page.undo();
      night.remove();
    };
    const onLost = () => {
      giveBack();
      canvas.style.visibility = "hidden";
      [renderer, make, play] = [null, null, null];
      laid = dark = "";
      shown = false;
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stand = () => {
      const p = ready();
      if (!p || !renderer) return;
      renderer.draw(p);
      show();
    };

    const unlink = whenLinked(canvas, GL, PROGRAMS, "velvet", (gl, ...programs) => {
      make = () => {
        renderer = createRenderer(gl, programs);
      };
      build();
      return () => {
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });
    /** The still and the title in copies that may be read. */
    const fetchPictures = () => {
      const title = heroLogo(section);
      if (!photo || !title || asked) return;
      asked = photo;
      void Promise.all([loadReadableCopy(photo, "velvet"), loadReadableCopy(title, "velvet")]).then(([still, letters]) => {
        if (gone || !still || !letters) return;
        copies = { still, title: letters };
        window.setTimeout(build, 0);
      });
    };

    const now = () => (shown && !api.reducedMotion ? play : null);
    const middle = () => {
      const s = api.scene();
      return s && (s.rail ? { x: s.width * 0.5, y: s.top + (s.hem - s.top) * 0.62 } : { x: s.right * 0.62, y: s.logo.top * 0.6 });
    };
    const go = (n: number) => () => {
      const at = middle();
      if (play && at) {
        play.go = n;
        play.click(at.x, at.y);
      }
      api.wake();
    };

    return {
      id: "velvet",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        // Another window has another <img>: the old one gets back what was changed on it.
        if (photo && photo !== m.img) {
          giveBack();
          shown = false;
          laid = dark = "";
        }
        photo = m.img;
        [move, mask] = [m.move, m.mask];
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        fetchPictures();
        return m.stage;
      },
      paint: (_, d) => {
        dpr = d;
      },
      still: stand,
      frame: (t, dt) => {
        const p = ready();
        if (!p || !renderer) return dark !== "" && laid === "";
        if (!due) due = t + 900;
        // The first breaths come close together, then rarer: a page that is only read stays quiet.
        if (t >= due) {
          if (done === 0) p.wave();
          else if (done === 1) p.stroke();
          else p.stir();
          due = t + (done === 0 ? 1100 : params.every * (0.7 + rng() * 0.7) * Math.min(3, 1 + (done - 1) * 0.25) * 1000);
          done++;
        }
        // Asleep no frame has counted the time: what was drawn in the pile grows older all the same.
        if (last && !p.lively) p.t += Math.max(0, (t - last) / 1000 - dt);
        last = t;
        p.step(dt);
        renderer.draw(p);
        show();
        if (p.lively) return true;
        // (A timer longer than 24 days would go off at once.)
        api.wakeIn(Math.max(30, Math.min(due - t, p.next * 1000, 600_000)));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: Math.max(0, s.left), top: Math.max(0, s.top), width: Math.min(s.width, s.right) - Math.max(0, s.left), height: s.hem + s.fringe - Math.max(0, s.top) };
      },
      clickAt: middle,
      cursor: (x, y) => (now()?.on(x, y) ? "grab" : null),
      onPointer: (p) => now()?.hover(p.x, p.y, p.vx, p.vy) ?? false,
      onPress: (x, y) => now()?.press(x, y) ?? false,
      onDrag: (p) => now()?.drag(p.x, p.y, p.vx, p.vy),
      onRelease: () => now()?.release(),
      onClick: (x, y) => now()?.click(x, y) ?? false,
      force: {
        punch: go(0),
        behind: go(1),
        rise: go(2),
        wave: () => (play?.wave(), api.wake()),
        stroke: () => (play?.stroke(), api.wake()),
        calm: () => void ([due, done] = [1e12, 2]),
      },
      dispose: () => {
        gone = true;
        canvas.removeEventListener("webglcontextlost", onLost);
        unlink();
        giveBack();
      },
    };
  });
  return () => {
    end();
    canvas.remove();
  };
}
