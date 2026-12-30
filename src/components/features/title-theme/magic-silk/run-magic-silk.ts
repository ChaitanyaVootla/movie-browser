/** Runs the stage trick: its canvas, the title's own letters, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, fadeIn, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { Shapes, stampOf, type Stamp } from "./letters";
import { EDGE_FRAGMENT, FIRST_FRAGMENT, FULL_VERTEX, LAYERS_FRAGMENT, SOLVE_FRAGMENT } from "./cloth.glsl";
import { GLOW_FRAGMENT, GLOW_VERTEX, LETTER_FRAGMENT, LETTER_VERTEX, SHAPE_FRAGMENT, SHAPE_VERTEX } from "./letters.glsl";
import { heroContent, heroLogo, measureStage } from "./measure";
import type { MagicSilkParams } from "./params";
import { Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";
import { SHADE_FRAGMENT, SHADE_VERTEX, SILK_FRAGMENT, SILK_VERTEX } from "./silk.glsl";
import { LOGO_SIZE, type Stage } from "./stage";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };
const PROGRAMS = [
  [SILK_VERTEX, SILK_FRAGMENT],
  [SHADE_VERTEX, SHADE_FRAGMENT],
  [LETTER_VERTEX, LETTER_FRAGMENT],
  [GLOW_VERTEX, GLOW_FRAGMENT],
  [SHAPE_VERTEX, SHAPE_FRAGMENT],
  [FULL_VERTEX, FIRST_FRAGMENT],
  [FULL_VERTEX, SOLVE_FRAGMENT],
  [FULL_VERTEX, LAYERS_FRAGMENT],
  [FULL_VERTEX, EDGE_FRAGMENT],
] as const;
const MOST_PIXELS = 2_600_000;
/** Seconds from the first sight of the silk to the trick it does by itself. */
const FIRST = 1.1;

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

/** The title's file in its full size: the page loads it 500 px wide, our letters stand larger. */
async function fullTitle(shown: HTMLImageElement): Promise<HTMLImageElement | null> {
  const src = shown.currentSrc || shown.src;
  const big = src.replace(/\/t\/p\/(?:w\d+|original)\//, "/t/p/original/");
  if (big !== src) {
    const img = new Image();
    img.src = big;
    const loaded = await new Promise<boolean>((done) => {
      img.crossOrigin = "anonymous";
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = big;
    });
    if (loaded && Math.abs(img.naturalWidth / img.naturalHeight / (LOGO_SIZE.w / LOGO_SIZE.h) - 1) < 0.01) {
      const copy = await loadReadableCopy(img, "silk");
      if (copy) return copy;
    }
  }
  return loadReadableCopy(shown, "silk");
}

/** The title as one picture, about twice as fine as it is shown (mipmaps do the rest). */
function sheetOf(img: HTMLImageElement, s: Stage, dpr: number): HTMLCanvasElement {
  const want = (LOGO_SIZE.w * s.cap * dpr * 1.6) / 369;
  const c = document.createElement("canvas");
  c.width = Math.round(Math.min(LOGO_SIZE.w, 4096, want));
  c.height = Math.round((c.width * LOGO_SIZE.h) / LOGO_SIZE.w);
  const pen = c.getContext("2d");
  if (pen) {
    pen.imageSmoothingQuality = "high";
    pen.drawImage(img, 0, 0, c.width, c.height);
  }
  return c;
}

/** Every letter as the silk feels it, on a grid of `step` px. */
function stampsOf(img: HTMLImageElement, s: Stage, step: number): Stamp[] {
  const w = 2160;
  const h = Math.round((w * LOGO_SIZE.h) / LOGO_SIZE.w);
  const alpha = readAlpha(img, w, h);
  const pad = 16;
  return s.letters.map((l) => {
    const cols = Math.ceil(l.w / step) + pad * 2;
    const rows = Math.ceil(l.h / step) + pad * 2;
    const ink = new Float32Array(cols * rows);
    if (alpha) {
      const [sx, sy, sw, sh] = l.src.map((v) => (v * w) / LOGO_SIZE.w);
      for (let j = pad - 1; j < rows - pad + 1; j++)
        for (let i = pad - 1; i < cols - pad + 1; i++) {
          let sum = 0;
          for (let b = 0; b < 3; b++)
            for (let a = 0; a < 3; a++) {
              const u = (i - pad + (a + 0.5) / 3 - 0.5) * step;
              const v = (j - pad + (b + 0.5) / 3 - 0.5) * step;
              if (u < 0 || v < 0 || u >= l.w || v >= l.h) continue;
              sum += alpha[Math.min(h - 1, Math.floor(sy + (v / l.h) * sh)) * w + Math.min(w - 1, Math.floor(sx + (u / l.w) * sw))];
            }
          ink[j * cols + i] = sum / (9 * 255);
        }
    }
    return stampOf(ink, cols, rows, pad);
  });
}

export function runMagicSilk(layer: HTMLElement, look: string, params: MagicSilkParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const rng = createRng(Number(devQuery()?.get("silkSeed")) || randomSeed());
  const canvas = document.createElement("canvas");
  canvas.className = look;
  canvas.setAttribute("aria-hidden", "true");
  home.append(canvas);
  const page = aside();

  const end = runProp<Stage>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let make: (() => void) | null = null;
    let photo: HTMLImageElement | null = null;
    let asked = false;
    let title: HTMLImageElement | null = null;
    let known: Stage | null = null;
    let sharp = 0;
    let laid = "";
    let hung = false;
    let shown = false;
    let gone = false;
    let hiding = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let move = "";
    let due = 0;
    let done = 0;

    const build = () => {
      if (renderer || !make || !title || gone) return;
      make();
      if (!renderer) return;
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Lays the stage out, only when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !title) return null;
      if (play && s === known && dpr === sharp) return play;
      const key = JSON.stringify([s, dpr]);
      if (key !== laid || !play) {
        laid = key;
        const used = sizeGlCanvas(canvas, s.sheet.width, s.sheet.height, dpr, MOST_PIXELS);
        const step = Math.max(1, s.cap / 56);
        play = new Play(s, new Shapes(s, step, stampsOf(title, s, step)), rng);
        renderer.setView(s, used, sheetOf(title, s, used), play);
        hung = false;
      }
      canvas.style.left = `${corner.x + s.sheet.left}px`;
      canvas.style.top = `${corner.y + s.sheet.top}px`;
      [known, sharp] = [s, dpr];
      if (shown) dress(s);
      return play;
    };
    const dress = (s: Stage) => {
      if (photo && move) page.set(photo, { transform: move, transformOrigin: "0 0" });
      if (s.phone) page.set(home, { overflow: "visible" });
    };
    const show = () => {
      const s = api.scene();
      if (shown || !s) return;
      shown = true;
      canvas.style.visibility = "visible";
      dress(s);
      const logo = heroLogo(section);
      if (!logo) return;
      if (api.reducedMotion) {
        page.set(logo, { opacity: "0" });
        return;
      }
      fadeIn(canvas);
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .2s linear", opacity: "0" }), 60);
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
      shown = false;
    };
    canvas.addEventListener("webglcontextlost", onLost);
    /** Lets the silk hang for some steps; false when it is at rest. */
    const hang = (p: Play, steps: number): boolean => {
      for (let k = 0; k < steps; k++) {
        const air = p.settle();
        if (!air || !renderer) return false;
        renderer.step(p, 1 / 60, air);
      }
      return true;
    };
    const stand = () => {
      const p = ready();
      if (!p || !renderer) return;
      while (hang(p, 50));
      renderer.draw(p);
      show();
    };

    const unlink = whenLinked(canvas, GL, PROGRAMS, "magic-silk", (gl, ...programs) => {
      make = () => {
        // The cloth's points and the letters' heights are pictures of real numbers.
        if (!gl.getExtension("EXT_color_buffer_float")) return;
        renderer = createRenderer(gl, programs);
      };
      build();
      return () => {
        renderer?.dispose();
        [renderer, make] = [null, null];
      };
    });
    const fetchTitle = () => {
      const logo = heroLogo(section);
      if (!logo || asked) return;
      asked = true;
      void fullTitle(logo).then((img) => {
        if (gone || !img) return;
        title = img;
        window.setTimeout(build, 0);
      });
    };

    const now = () => (shown && !api.reducedMotion ? play : null);
    const middle = () => {
      const s = api.scene();
      const l = s?.letters[5];
      return l ? { x: l.x + l.w * 0.3, y: l.y + l.h * 0.5 } : null;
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
      id: "magic-silk",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        if (photo && photo !== m.img) {
          giveBack();
          shown = false;
          laid = "";
        }
        photo = m.img;
        move = m.move;
        const r = home.getBoundingClientRect();
        corner = { x: origin.left - r.left, y: origin.top - r.top };
        fetchTitle();
        return m.stage;
      },
      paint: (_, d) => {
        dpr = d;
      },
      still: stand,
      frame: (t, dt) => {
        const p = ready();
        if (!p || !renderer) return false;
        // The silk is hung before it is seen, a few steps a frame.
        if (!hung) {
          hung = !hang(p, 12);
          return true;
        }
        if (!due) due = t + FIRST * 1000;
        if (t >= due) {
          if (done++ === 0) p.show();
          else p.breathe();
          due = t + params.every * (0.7 + rng() * 0.6) * 1000;
        }
        p.step(dt);
        if (p.now && dt > 0) renderer.step(p, dt, p.now);
        renderer.draw(p);
        show();
        if (p.lively) return true;
        api.wakeIn(Math.min(600_000, Math.max(30, due - t)));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const top = s.floors[1] - s.cap * 1.7;
        const last = s.letters[s.letters.length - 1];
        return { left: s.letters[0].x, top, width: last.x + last.w + s.cap * 0.5 - s.letters[0].x, height: s.floors[1] - top };
      },
      clickAt: middle,
      cursor: (x, y) => {
        const p = now();
        return p?.on(x, y) ? "grab" : p?.letterAt(x, y) ? "pointer" : null;
      },
      onPointer: (p) => now()?.hover(p.x, p.y, p.vx, p.vy) ?? false,
      onPress: (x, y) => {
        const p = now();
        if (!p) return false;
        p.press(x, y);
        return true;
      },
      onDrag: (p) => now()?.drag(p.x, p.y),
      onRelease: (p) => now()?.release(p?.vx, p?.vy),
      onClick: (x, y) => now()?.click(x, y) ?? false,
      force: {
        one: go(0),
        two: go(1),
        three: go(2),
        show: () => (play?.show(), api.wake()),
        breathe: () => (play?.breathe(), api.wake()),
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
