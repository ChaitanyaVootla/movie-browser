/** Runs the suit cloth: its canvas under the text, the title sewn on it, what a hand does, and when it is worth drawing. */
import { createRng, devQuery, endWithHero, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { heroContent, heroLogo, measureStage } from "./measure";
import type { PinstripeParams } from "./params";
import { Play } from "./play";
import { createRenderer, HEM, PROGRAMS, type Letters, type Look, type Renderer } from "./renderer";
import { depthsOf } from "./silk";
import { beyond, type Stage } from "./stage";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const MOST_PIXELS = 2_100_000;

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
/** The logo in the size in which it is sewn, and how deep every point lies in its letters. */
function lettersOf(img: HTMLImageElement, s: Stage, dpr: number): Letters | null {
  const [w, h] = [Math.round((s.logo.width + 2 * HEM) * dpr), Math.round((s.logo.height + 2 * HEM) * dpr)];
  const picture = document.createElement("canvas");
  [picture.width, picture.height] = [w, h];
  const ctx = picture.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, HEM * dpr, HEM * dpr, s.logo.width * dpr, s.logo.height * dpr);
    const { data } = ctx.getImageData(0, 0, w, h);
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
    return { picture, depths: depthsOf(alpha, w, h, dpr), w, h };
  } catch {
    return null;
  }
}
function lookOf(s: Stage, stripe: number): Look {
  if (!s.side || !s.gorge) return { tilt: [s.phone ? 0.05 : 0.04, 0, 0, -0.3], hole: [-999, -999, 1, 0], stripe };
  const lean = Math.atan(s.end[1]);
  const [n, g] = s.gorge;
  // The buttonhole lies in the peak, square to the lapel's edge.
  const y = n.y + 38 * s.u;
  const x = s.end[0] + s.end[1] * y - 78 * s.u;
  return { tilt: [0.055, lean + 0.05, Math.atan2(g.y - n.y, g.x - n.x) + 0.62, -0.3], hole: [x, y, Math.cos(0.2), -Math.sin(0.2)], stripe };
}

export function runPinstripe(layer: HTMLElement, look: string, params: PinstripeParams): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const seed = Number(devQuery()?.get("pinstripeSeed")) || randomSeed();
  const rng = createRng(seed + 5);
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
    let title: HTMLImageElement | null = null;
    let asked = false;
    let laid = "";
    let known: Stage | null = null;
    let sharp = 0;
    let shown = false;
    let gone = false;
    let hiding = 0;
    let dpr = 1;
    let corner = { x: 0, y: 0 };
    let move = "";
    let due = 0;
    let begun = false;

    const build = () => {
      if (renderer || !make || gone) return;
      make();
      if (!renderer) return;
      if (api.reducedMotion) stand();
      else api.wake();
    };
    /** Lays the cloth out; only when the page has another size. */
    const ready = (): Play | null => {
      const s = api.scene();
      if (!s || !renderer || !photo || !title) return null;
      if (play && s === known && dpr === sharp) return play;
      [known, sharp] = [s, dpr];
      const key = JSON.stringify([s, dpr, move]);
      if (key === laid && play) return play;
      laid = key;
      page.set(photo, { transform: move, transformOrigin: "0 0" });
      const used = sizeGlCanvas(canvas, s.sheet.width, s.sheet.height, dpr, MOST_PIXELS);
      canvas.style.left = `${corner.x + s.sheet.left}px`;
      canvas.style.top = `${corner.y + s.sheet.top}px`;
      endWithHero(canvas, s.height, s.height - s.sheet.top - s.sheet.height);
      const letters = lettersOf(title, s, Math.min(2, used));
      if (!letters) return null;
      const under = s.rows.filter((r) => r.top > s.logo.top + s.logo.height * 0.7);
      const words = under.length ? ([Math.min(...under.map((r) => r.left)), Math.min(...under.map((r) => r.top)), Math.max(...under.map((r) => r.left + r.width)), Math.max(...under.map((r) => r.top + r.height))] as const) : ([-999, -999, -998, -998] as const);
      renderer.setView(s, used, letters, lookOf(s, params.stripe), words);
      const had = play !== null;
      play = new Play(s, createRng(seed));
      if (had && begun) play.settle();
      return play;
    };
    const show = () => {
      if (shown || !photo) return;
      shown = true;
      canvas.style.visibility = "visible";
      const s = api.scene();
      const ease = api.reducedMotion ? "" : "opacity .5s ease-out";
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
      hiding = window.setTimeout(() => page.set(logo, { transition: "opacity .2s linear", opacity: "0" }), 160);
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
      const p = ready();
      if (!p || !renderer) return;
      if (!begun) p.settle();
      begun = true;
      renderer.draw(p.picture);
      show();
    };
    const unlink = whenLinked(canvas, GL, PROGRAMS, "pinstripe", (gl, ...programs) => {
      make = () => {
        if (title) renderer = createRenderer(gl, programs);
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
      void loadReadableCopy(logo, "pinstripe").then((copy) => {
        if (gone || !copy) return;
        title = copy;
        build();
      });
    };
    const now = () => (shown && begun && !api.reducedMotion ? play : null);
    const go = (what: (p: Play) => void) => () => {
      const p = now();
      if (p) what(p);
      api.wake();
    };
    const middle = () => {
      const s = api.scene();
      return s && { x: s.free.left + s.free.width * 0.55, y: s.free.top + s.free.height * 0.45 };
    };

    return {
      id: "pinstripe",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const m = measureStage(sec, origin, ledge.phone);
        if (!m) return null;
        // Another window has another <img>: the old one gets back what was changed on it.
        if (photo && photo !== m.img) {
          page.undo();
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
        if (!due) due = t + 520;
        if (t >= due) {
          if (!begun) {
            begun = true;
            p.begin();
          } else p.breathe();
          due = t + params.every * (0.75 + rng() * 0.6) * 1000;
        }
        const lively = p.lively;
        if (lively) {
          p.step(Math.min(dt, 0.05));
          // Nothing of its own happens while somebody plays.
          due = Math.max(due, t + 3500);
        }
        renderer.draw(p.picture);
        show();
        if (lively) return true;
        api.wakeIn(Math.max(30, due - t));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { ...s.free };
      },
      clickAt: middle,
      cursor: (x, y) => (now()?.on(x, y) ? "crosshair" : null),
      onPointer: (q) => {
        const p = now();
        return p ? p.stroke(q.x, q.y, q.vx, q.vy) : false;
      },
      onPress: (x, y) => now()?.press(x, y) ?? false,
      onDrag: (q) => now()?.drag(q.x, q.y, q.vx, q.vy),
      onRelease: () => now()?.release(),
      onClick: (x, y) => {
        const p = now();
        const s = api.scene();
        if (!p || !s || beyond(s, x, y) > 0) return false;
        p.poke(x, y);
        return true;
      },
      force: {
        tight: go((p) => ((p.go = 0), p.poke(middle()?.x ?? 0, middle()?.y ?? 0))),
        open: go((p) => ((p.go = 1), p.poke(middle()?.x ?? 0, middle()?.y ?? 0))),
        shot: go((p) => ((p.go = 2), p.poke(middle()?.x ?? 0, middle()?.y ?? 0))),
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
