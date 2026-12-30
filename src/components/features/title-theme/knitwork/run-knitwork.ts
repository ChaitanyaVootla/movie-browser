/** Runs the knitted title: its canvases, the evening on the still, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { heroContent, heroLogo, measureStage } from "./measure";
import type { KnitworkParams } from "./params";
import { PATTERN_FOR, Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";
import { cutLetters, faceOf, FINE, TITLE } from "./shape";
import { SKY_FRAGMENT } from "./sky.glsl";
import { TALL, type Stage } from "./stage";
import { pieceOf, type Piece } from "./stitches";
import { BAKE_FRAGMENT, BALL_FRAGMENT, BALL_VERTEX, FULL_VERTEX, LOOP_FRAGMENT, LOOP_VERTEX, YARN_FRAGMENT, YARN_VERTEX } from "./wool.glsl";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const PROGRAMS = [[FULL_VERTEX, SKY_FRAGMENT], [FULL_VERTEX, BAKE_FRAGMENT], [LOOP_VERTEX, LOOP_FRAGMENT], [YARN_VERTEX, YARN_FRAGMENT], [BALL_VERTEX, BALL_FRAGMENT]] as const;
const MOST_PIXELS = 2_000_000;
/** The page's own dark under the text. */
const BASE = [0.013, 0.028, 0.072] as const;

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
/** The logo's pixels at the size in which the letters are cut. */
function pixelsOf(img: HTMLImageElement): { data: Uint8ClampedArray; w: number; h: number } | null {
  const [w, h] = [TITLE * FINE, TALL * FINE];
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0, w, h);
    return { data: ctx.getImageData(0, 0, w, h).data, w, h };
  } catch {
    return null;
  }
}

export function runKnitwork(layer: HTMLElement, looks: { wool: string; sky: string }, params: KnitworkParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("knitworkSeed")) || randomSeed();
  const rng = createRng(seed + 9);
  const canvas = document.createElement("canvas");
  const sky = document.createElement("canvas");
  [canvas.className, sky.className] = [looks.wool, looks.sky];
  for (const c of [canvas, sky]) c.setAttribute("aria-hidden", "true");
  home.append(canvas);
  const page = aside();

  const end = runProp<Stage>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let pieces: Piece[] | null = null;
    let make: (() => void) | null = null;
    let photo: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null = null;
    let copied: HTMLImageElement | null = null;
    let laid = "";
    /** The scene and sharpness that were last found to be laid. */
    let known: Stage | null = null;
    /** The evening of this scene is painted: the wool waits a frame for it, so that opening is no single long frame. */
    let evening = "";
    let sharp = 0;
    let shown = false;
    let gone = false;
    let hiding = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let move = "";
    /** When the wool does the next small thing (ms on the frame clock), and whether the end is out. */
    let due = 0;
    let out = false;
    let plain = 0;

    const build = () => {
      if (renderer || !make || gone) return;
      make();
      if (!renderer) return;
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Paints the evening and sizes the wool's sheet; only when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !pieces || !photo) return null;
      if (play && s === known && dpr === sharp) return play;
      [known, sharp] = [s, dpr];
      const key = JSON.stringify([s, dpr, move]);
      if (key === laid && play) return play;
      const art = photo.parentElement;
      if (art && sky.parentElement !== art) photo.after(sky);
      if (evening !== key) {
        evening = key;
        const fine = Math.min(dpr, 1.5, Math.sqrt(1_600_000 / (s.width * s.height)));
        const painted = renderer.sky(s, fine, BASE);
        sky.width = painted.width;
        sky.height = painted.height;
        sky.getContext("2d")?.drawImage(painted, 0, 0);
        if (!play && !api.reducedMotion) {
          known = null;
          return null;
        }
      }
      laid = key;
      if (art) {
        const a = art.getBoundingClientRect();
        const l = layer.getBoundingClientRect();
        Object.assign(sky.style, { left: `${l.left - a.left}px`, top: `${l.top - a.top}px`, width: `${s.width}px`, height: `${s.height}px` });
      }
      page.set(photo, { transform: move, transformOrigin: "0 0" });
      const used = sizeGlCanvas(canvas, s.width, s.height, dpr, MOST_PIXELS);
      canvas.style.left = `${corner.x}px`;
      canvas.style.top = `${corner.y}px`;
      renderer.setView(s, used);
      if (!play) play = new Play(pieces, s.room, params.loose, createRng(seed));
      else if (JSON.stringify(play.room) !== JSON.stringify(s.room)) {
        play = new Play(pieces, s.room, params.loose, createRng(seed));
        if (out) play.settle();
      }
      return play;
    };
    const show = () => {
      if (shown || !photo) return;
      shown = true;
      canvas.style.visibility = "visible";
      sky.style.opacity = "1";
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
      fadeIn(canvas);
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .25s linear", opacity: "0" }), 160);
    };
    const giveBack = () => {
      window.clearTimeout(hiding);
      page.undo();
      sky.remove();
    };
    const onLost = () => {
      giveBack();
      canvas.style.visibility = "hidden";
      [renderer, make, play] = [null, null, null];
      laid = evening = "";
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stand = () => {
      const p = ready();
      if (!p || !renderer) return;
      if (!out) p.settle();
      out = true;
      renderer.draw(p);
      show();
    };

    const unlink = whenLinked(canvas, GL, PROGRAMS, "knitwork", (gl, ...programs) => {
      make = () => {
        if (copied && pieces) renderer = createRenderer(gl, programs, copied, pieces);
      };
      build();
      return () => {
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });

    /** The still and the title in copies that may be read; the letters are then knitted one by one, between frames. */
    const fetchPictures = () => {
      const title = heroLogo(section);
      if (!photo || !title || asked) return;
      asked = photo;
      void Promise.all([loadReadableCopy(photo, "knitwork"), loadReadableCopy(title, "knitwork")]).then(([a, b]) => {
        if (gone || !a || !b) return;
        copied = a;
        const px = pixelsOf(b);
        if (!px) return;
        const face = faceOf(px.data);
        const done: Piece[] = [];
        let cut: ReturnType<typeof cutLetters> | null = null;
        const next = () => {
          if (gone) return;
          if (!cut) cut = cutLetters(face, px.w, px.h);
          else if (done.length < cut.length) done.push(pieceOf(cut[done.length]()));
          else {
            if (!done.length) return;
            pieces = done;
            window.setTimeout(build, 0);
            return;
          }
          window.setTimeout(next, 0);
        };
        next();
      });
    };

    const at = (x: number, y: number): [number, number] => {
      const s = api.scene();
      return s ? [(x - s.left) / s.u, (y - s.top) / s.u] : [0, 0];
    };
    /** How near a hand must come to the yarn, in units: a finger needs more. */
    const grip = () => (api.scene()?.phone ? 34 : 26) / (api.scene()?.u ?? 1);
    const now = () => (shown && !api.reducedMotion ? play : null);
    const go = (what: (p: Play) => void) => () => {
      if (play) what(play);
      api.wake();
    };

    return {
      id: "knitwork",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        // Another window has another <img>: the old one gets back what was changed on it.
        if (photo && photo !== m.img) {
          page.undo();
          shown = false;
          laid = evening = "";
          sky.style.opacity = "0";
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
        if (!p || !renderer) return evening !== "" && laid === "";
        if (!due) due = t + 900;
        if (t >= due) {
          if (!out) {
            out = true;
            p.letGo();
          } else p.stir();
          due = t + params.every * (0.75 + rng() * 0.7) * 1000;
        }
        if (!p.patterned || p.ball) plain = t + PATTERN_FOR * 1000;
        else if (t >= plain) p.plain();
        const lively = p.lively;
        if (lively) p.step(dt);
        renderer.draw(p);
        show();
        if (lively) return true;
        api.wakeIn(Math.max(30, Math.min(due, p.patterned ? plain : Infinity) - t));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.left, top: s.top, width: (TITLE + 24) * s.u, height: 106 * s.u };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.left + 246 * s.u, y: s.top + 45 * s.u };
      },
      cursor: (x, y) => (now()?.grabs(...at(x, y), grip()) ? "grab" : null),
      onPointer: (s) => {
        const p = now();
        const u = api.scene()?.u ?? 1;
        if (!p) return false;
        if (p.stroke(...at(s.x, s.y), s.vx / u, s.vy / u)) return true;
        p.leave();
        return p.lively;
      },
      onPress: (x, y) => now()?.press(...at(x, y), grip()) ?? false,
      onDrag: (s) => now()?.drag(...at(s.x, s.y)),
      onRelease: () => now()?.release(),
      onClick: (x, y) => now()?.poke(...at(x, y), grip()) ?? false,
      force: {
        squeeze: go((p) => ((p.go = 0), p.poke(246, 45, 20))),
        wave: go((p) => ((p.go = 1), p.poke(246, 45, 20))),
        ball: go((p) => ((p.go = 2), p.poke(246, 45, 20))),
        calm: () => void (due = 1e12),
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
