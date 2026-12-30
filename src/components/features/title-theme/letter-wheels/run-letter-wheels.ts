/** Runs the wall of drums: its canvas, the still behind it, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked, type Rng } from "../kit";
import { CAPITAL, drawSheet, findLetters, FINER, PLACE, putLetter, ringOf } from "./alphabet";
import { TITLE, type Stage } from "./layout";
import { heroContent, heroLogo, measureStage } from "./measure";
import type { LetterWheelsParams } from "./params";
import { piecemeal } from "./piecemeal";
import { Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";
import { FRAGMENT, VERTEX } from "./wall.glsl";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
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

/** The sheet of letters; those of the title are cut from the logo itself. */
function* cutSheet(logo: HTMLImageElement | null): Generator<void, Uint8Array, void> {
  const sheet = yield* drawSheet();
  const context = (w: number, h: number) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    return c.getContext("2d", { willReadFrequently: true });
  };
  const alphaOf = (ctx: CanvasRenderingContext2D, w: number, h: number): Uint8Array => {
    const rgba = ctx.getImageData(0, 0, w, h).data;
    return Uint8Array.from({ length: w * h }, (_, i) => rgba[i * 4 + 3]);
  };
  if (!logo) return sheet;
  const k = Math.min(1, 1100 / logo.naturalWidth);
  const [w, h] = [Math.round(logo.naturalWidth * k), Math.round(logo.naturalHeight * k)];
  const whole = context(w, h);
  if (!whole) return sheet;
  whole.drawImage(logo, 0, 0, w, h);
  const found = findLetters(alphaOf(whole, w, h), w, h, TITLE);
  yield;
  if (!found) return sheet;
  const n = PLACE * FINER;
  for (const [letter, at] of found) {
    const one = context(n, n);
    if (!one) return sheet;
    const tall = CAPITAL * FINER;
    const s = tall / at.h;
    one.imageSmoothingQuality = "high";
    // A little of its surroundings comes along, so that its edges stay soft.
    const [mx, my] = [2, 2];
    one.drawImage(logo, (at.x - mx) / k, (at.y - my) / k, (at.w + 2 * mx) / k, (at.h + 2 * my) / k, n / 2 - (at.w / 2 + mx) * s, (n - tall) / 2 - my * s, (at.w + 2 * mx) * s, (at.h + 2 * my) * s);
    yield;
    putLetter(sheet, ringOf(letter), alphaOf(one, n, n));
    yield;
  }
  return sheet;
}

export function runLetterWheels(layer: HTMLElement, look: string, params: LetterWheelsParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const rng: Rng = createRng(Number(devQuery()?.get("wheelSeed")) || randomSeed());
  const canvas = document.createElement("canvas");
  canvas.className = look;
  canvas.setAttribute("aria-hidden", "true");
  home.append(canvas);
  const page = aside();

  const end = runProp<Stage>(layer, (api) => {
    let renderer: Renderer | null = null;
    let make: ((sheet: Uint8Array) => void) | null = null;
    let sheet: Uint8Array | null = null;
    let play: Play | null = null;
    let photo: HTMLImageElement | null = null;
    let asked = false;
    let stopCutting = () => {};
    let [move, mask, laid] = ["", "", ""];
    let dpr = 1;
    let known: { stage: Stage | null; dpr: number } = { stage: null, dpr: 0 };
    let corner = { x: 0, y: 0 };
    let shown = false;
    let gone = false;
    let hiding = 0;
    /** When it does the next thing by itself (ms on the frame clock); 0 = it has not run yet. */
    let due = 0;
    let opened = false;
    let quiet = false;

    const build = () => {
      if (renderer || !make || !sheet || gone) return;
      make(sheet);
      laid = "";
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Lays out the wall when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !photo) return null;
      if (play && laid && s === known.stage && dpr === known.dpr) return play;
      known = { stage: s, dpr };
      const key = JSON.stringify([s, dpr, move]);
      if (key === laid && play) return play;
      laid = key;
      const moved = move !== "" && photo.style.transform !== move;
      page.set(photo, { transform: move, transformOrigin: "0 0", maskImage: mask });
      if (moved && !api.reducedMotion) fadeIn(photo);
      const used = sizeGlCanvas(canvas, s.width, s.height, dpr, MOST_PIXELS);
      canvas.style.left = `${corner.x}px`;
      canvas.style.top = `${corner.y}px`;
      renderer.setStage(s, used);
      if (play) play.setStage(s);
      else play = new Play(s, rng);
      return play;
    };
    const draw = () => {
      if (play && renderer) renderer.draw(play.drums, params.lamp);
    };
    const show = () => {
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      const s = api.scene();
      if (s?.above) {
        const art = photo?.closest<HTMLElement>("[data-hero-art]") ?? null;
        page.set(art?.querySelector<HTMLElement>(".hero-left-fade") ?? null, { opacity: "0" });
      }
      const logo = heroLogo(section);
      if (api.reducedMotion) {
        page.set(logo, { opacity: "0" });
        return;
      }
      fadeIn(canvas);
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .14s linear", opacity: "0" }), 30);
    };
    const giveBack = () => {
      window.clearTimeout(hiding);
      page.undo();
    };
    const onLost = () => {
      giveBack();
      canvas.style.visibility = "hidden";
      [renderer, make, play] = [null, null, null];
      laid = "";
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stand = () => {
      if (!ready()) return;
      play?.settle();
      draw();
      show();
    };
    const unlink = whenLinked(canvas, GL, [[VERTEX, FRAGMENT]], "letter-wheels", (gl, program) => {
      make = (s) => {
        renderer = createRenderer(gl, program, s);
      };
      build();
      return () => {
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });
    const fetchLetters = () => {
      const title = heroLogo(section);
      if (asked || !title) return;
      asked = true;
      void loadReadableCopy(title, "letter-wheels").then((copy) => {
        if (gone) return;
        stopCutting = piecemeal(cutSheet(copy), (s) => {
          sheet = s;
          build();
        });
      });
    };
    const live = () => (shown && !api.reducedMotion ? play : null);
    const inWall = (x: number, y: number): boolean => {
      const s = api.scene();
      if (!s || x < 0 || y < 0 || x > s.width || y > s.height) return false;
      return y < s.y + 3 * s.rh && x < s.photo.left + (s.above ? 1280 : 640) * s.photo.scale;
    };
    const go = (what: (p: Play) => void) => () => {
      if (play) what(play);
      api.wake();
    };
    const middle = () => {
      const s = api.scene();
      return s && { x: s.x + 4.5 * s.cw, y: s.y + 1.5 * s.rh };
    };
    const force = (goes: number) =>
      go((p) => {
        const m = middle();
        p.goes = goes;
        if (m) p.click(m.x, m.y);
      });

    return {
      id: "letter-wheels",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        // Another window has another <img>: the old one gets back what was changed on it.
        if (photo && photo !== m.img) {
          giveBack();
          shown = false;
          laid = "";
        }
        photo = m.img;
        move = m.move;
        mask = m.mask;
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        fetchLetters();
        return m.stage;
      },
      paint: (_, d) => {
        dpr = d;
      },
      still: stand,
      frame: (t, dt) => {
        const p = ready();
        if (!p) return false;
        // First it stands, solved; then it runs.
        if (!due) due = t + 800;
        if (t >= due && !quiet) {
          if (opened) p.stir();
          else p.open();
          due = t + (opened ? params.every * (0.7 + 0.8 * rng()) : 6.5) * 1000;
          opened = true;
        }
        const moving = p.step(Math.min(dt, 0.05));
        draw();
        show();
        if (moving || p.holding) return true;
        if (!quiet) api.wakeIn(Math.max(30, due - t));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.x, top: s.y, width: 9 * s.cw, height: 3 * s.rh };
      },
      clickAt: middle,
      cursor: (x, y) => (live() && inWall(x, y) ? "grab" : null),
      onPointer: (p) => {
        const w = live();
        if (!w || w.holding) return w?.holding ?? false;
        if (inWall(p.x, p.y)) return w.hover(p.x, p.y, p.vx, p.vy);
        w.leave();
        return true;
      },
      onPress: (x, y) => {
        const p = live();
        if (!p) return false;
        p.press(x, y);
        return true;
      },
      onDrag: (s) => live()?.drag(s.x, s.y, s.vx, s.vy),
      onRelease: (s) => play?.release(s ? (performance.now() - s.movedAt) / 1000 : 1),
      onClick: (x, y) => live()?.click(x, y) ?? false,
      force: {
        open: go((p) => p.open()),
        carry: force(0),
        lockstep: force(1),
        question: force(2),
        stir: go((p) => p.stir()),
        calm: () => void (quiet = true),
      },
      dispose: () => {
        gone = true;
        stopCutting();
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
