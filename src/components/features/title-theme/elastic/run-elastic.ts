/** Runs the rubber title: its canvases, the still moved out of its way, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { groundedShapes, letterOf, skinOf, type Letter, type Skin } from "./letters";
import { heroContent, heroLogo, measureStage } from "./measure";
import { traceLetters } from "./outline";
import type { ElasticParams } from "./params";
import { Play } from "./play";
import { atlasOf, createRenderer, type Atlas, type Renderer } from "./renderer";
import { MOTE_FRAGMENT, MOTE_VERTEX, RUBBER_FRAGMENT, RUBBER_VERTEX } from "./rubber.glsl";
import { BOX_VERTEX, EARTH_FRAGMENT } from "./scene.glsl";
import { TITLE, type Stage } from "./stage";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, powerPreference: "low-power" };
const PROGRAMS = [[BOX_VERTEX, EARTH_FRAGMENT], [RUBBER_VERTEX, RUBBER_FRAGMENT], [MOTE_VERTEX, MOTE_FRAGMENT]] as const;
const MOST_PIXELS = 1_500_000;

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

export function runElastic(layer: HTMLElement, looks: { letters: string; earth: string }, params: ElasticParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("elasticSeed")) || randomSeed();
  const canvas = document.createElement("canvas");
  const ground = document.createElement("canvas");
  [canvas.className, ground.className] = [looks.letters, looks.earth];
  for (const c of [canvas, ground]) c.setAttribute("aria-hidden", "true");
  home.append(canvas);
  const page = aside();

  const end = runProp<Stage>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let letters: Letter[] | null = null;
    let skin: Skin | null = null;
    let atlas: Atlas | null = null;
    let make: (() => void) | null = null;
    let photo: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null = null;
    let copied: HTMLImageElement | null = null;
    let laid = "";
    /** The scene and sharpness that were last found to be laid. */
    let known: Stage | null = null;
    let sharp = 0;
    let shown = false;
    let gone = false;
    let hiding = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let move = "";
    /** When the trees drop the next thing (ms on the frame clock). */
    let due = 0;

    const build = () => {
      if (renderer || !make || gone) return;
      make();
      if (!renderer) return;
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Lays the earth under the letters and moves the still; only when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !letters || !photo) return null;
      if (play && s === known && dpr === sharp) return play;
      [known, sharp] = [s, dpr];
      const key = JSON.stringify([s, dpr, move]);
      if (key === laid && play) return play;
      laid = key;
      const art = photo.parentElement;
      if (art && ground.parentElement !== art) photo.after(ground);
      const fine = Math.min(dpr, Math.sqrt(2_400_000 / (s.width * s.height)));
      const painted = renderer.earth(s, fine, [0.012, 0.022, 0.01]);
      ground.width = painted.width;
      ground.height = painted.height;
      ground.getContext("2d")?.drawImage(painted, 0, 0);
      if (art) {
        const a = art.getBoundingClientRect();
        const l = layer.getBoundingClientRect();
        Object.assign(ground.style, { left: `${l.left - a.left}px`, top: `${l.top - a.top}px`, width: `${s.width}px`, height: `${s.height}px` });
      }
      page.set(photo, { transform: move, transformOrigin: "0 0" });
      const used = sizeGlCanvas(canvas, s.sheet.width, s.sheet.height, dpr, MOST_PIXELS);
      canvas.style.left = `${corner.x}px`;
      canvas.style.top = `${corner.y}px`;
      renderer.setView(s, used);
      if (play) play.setRoom(s.room);
      else play = new Play(letters, s.room, params.every, params.tough, createRng(seed));
      return play;
    };
    const show = () => {
      if (shown || !photo) return;
      shown = true;
      canvas.style.visibility = "visible";
      ground.style.opacity = "1";
      const s = api.scene();
      const ease = api.reducedMotion ? "" : "opacity .6s ease-out";
      // The page's own shades over the still are part of our painting now.
      const art = photo.closest<HTMLElement>("[data-hero-art]");
      page.set(art?.querySelector<HTMLElement>(".hero-left-fade") ?? null, { transition: ease, opacity: "0" });
      if (s?.phone) {
        page.set(art?.querySelector<HTMLElement>(".hero-bottom-fade") ?? null, { transition: ease, opacity: "0" });
        page.set(home, { backgroundColor: "transparent" });
        page.set(art, { overflow: "visible" });
      }
      const logo = heroLogo(section);
      if (!logo) return;
      if (api.reducedMotion) {
        page.set(logo, { opacity: "0" });
        return;
      }
      // Our letters stand exactly on the page's own: once they are there, the page's go.
      fadeIn(canvas);
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .25s linear", opacity: "0" }), 420);
    };
    const giveBack = () => {
      window.clearTimeout(hiding);
      page.undo();
      ground.remove();
    };
    const onLost = () => {
      giveBack();
      canvas.style.visibility = "hidden";
      [renderer, make, play] = [null, null, null];
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stand = () => {
      const p = ready();
      if (!p || !renderer) return;
      renderer.draw(p);
      show();
    };

    const unlink = whenLinked(canvas, GL, PROGRAMS, "elastic", (gl, ...programs) => {
      make = () => {
        if (copied && letters && skin && atlas) renderer = createRenderer(gl, programs, copied, letters, skin, atlas);
      };
      build();
      return () => {
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });

    /** The still and the title in copies that may be read; the letters are then cut one by one, between frames. */
    const fetchPictures = () => {
      const title = heroLogo(section);
      if (!photo || !title || asked) return;
      asked = photo;
      void Promise.all([loadReadableCopy(photo, "elastic"), loadReadableCopy(title, "elastic")]).then(([a, b]) => {
        if (gone || !a || !b) return;
        copied = a;
        const [w, h] = [TITLE, Math.round((TITLE * b.naturalHeight) / b.naturalWidth)];
        const alpha = readAlpha(b, w, h);
        if (!alpha) return;
        const shapes = groundedShapes(traceLetters(alpha, w, h));
        const cut: Letter[] = [];
        const next = () => {
          if (gone) return;
          const shape = shapes[cut.length];
          if (shape) cut.push(letterOf(shape));
          else if (!skin) skin = skinOf(cut);
          else if (!atlas) atlas = atlasOf(cut);
          else {
            letters = cut;
            build();
            return;
          }
          window.setTimeout(next, 0);
        };
        next();
      });
    };

    const at = (x: number, y: number): [number, number] => {
      const s = api.scene();
      return s ? [(x - s.left) / s.u, (y - s.foot) / s.u] : [0, 0];
    };
    const now = () => (shown ? play : null);
    const go = (what: (p: Play) => void) => () => {
      if (play) what(play);
      api.wake();
    };

    return {
      id: "elastic",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        // Another window has another <img>: the old one gets back what was changed on it.
        if (photo && photo !== m.img) {
          page.undo();
          shown = false;
          laid = "";
          ground.style.opacity = "0";
        }
        photo = m.img;
        move = m.move;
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
        if (!p || !renderer) return false;
        const s = api.scene();
        if (!due) due = t + p.gap(true) * 1000;
        if (t >= due && s) {
          // Never into something that is going on: then it falls a little later.
          if (!p.lively) p.drop(-(s.foot + 12) / s.u);
          due = t + (p.lively ? p.gap(false) : 2) * 1000;
        }
        if (p.lively) p.step(dt);
        renderer.draw(p);
        show();
        if (p.lively) return true;
        api.wakeIn(Math.max(30, due - t));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.left, top: s.foot - 105 * s.u, width: TITLE * s.u, height: 112 * s.u };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.left + 212 * s.u, y: s.foot - 30 * s.u };
      },
      cursor: (x, y) => (now() && (now() as Play).letterAt(...at(x, y)) >= 0 ? "grab" : null),
      onPointer: (s) => {
        const p = now();
        const u = api.scene()?.u ?? 1;
        if (!p) return false;
        const [x, y] = at(s.x, s.y);
        if (!p.over(x, y)) return false;
        p.touch({ x, y, vx: s.vx / u, vy: s.vy / u });
        return p.lively;
      },
      onPress: (x, y) => now()?.press(...at(x, y)) ?? false,
      onDrag: (s) => now()?.drag(...at(s.x, s.y)),
      onRelease: () => now()?.release(),
      onClick: (x, y) => now()?.poke(...at(x, y)) ?? false,
      force: {
        drop: go((p) => p.drop(-(api.scene()?.foot ?? 300) / (api.scene()?.u ?? 1))),
        dent: go((p) => ((p.go = 0), p.poke(212, -30))),
        jump: go((p) => ((p.go = 1), p.poke(212, -30))),
        band: go((p) => ((p.go = 2), p.poke(212, -30))),
        calm: () => void (due = 1e9),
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
