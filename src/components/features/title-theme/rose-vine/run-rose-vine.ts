/** Runs the rose: its canvas, what the visitor does, and how often it is worth drawing. */
import { devQuery, fadeIn, heroLogoElement, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { boundsOf, createFiller, woodsOf, type Filler } from "./fill";
import { breath, brush, createGame, gild, go, idle, letGo, nearest, quietFor, shake, skip, step, take, unfold, type Game } from "./game";
import { paintGrain, piecemeal } from "./grain";
import type { Scene } from "./layout";
import { onPage } from "./light";
import { measureRose, type Found } from "./measure";
import type { RoseVineParams } from "./params";
import { createRenderer, PROGRAMS, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };

/** States a review can jump to. */
const forces: Record<string, (g: Game) => void> = {
  second: (g) => void Object.assign(g, { goes: 1 }),
  third: (g) => void Object.assign(g, { goes: 2 }),
  calm: (g) => void Object.assign(g, { nextIdle: g.time + 900 }),
  idle,
  breath,
  shake: (g) => shake(g, 20),
  gild: (g) => gild(g, [...g.sway.flowerAt[0]]),
  bud: (g) => unfold(g, 3),
};

/** The letters alone, cut to their own box: what lies in front of the branch. */
function lettersOf(copy: HTMLImageElement): HTMLCanvasElement | null {
  const w = 512;
  const h = Math.max(1, Math.round((w * copy.naturalHeight) / copy.naturalWidth));
  const alpha = readAlpha(copy, w, h);
  if (!alpha) return null;
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 40) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
  if (x1 <= x0) return null;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.max(2, Math.round((1024 * (y1 - y0)) / (x1 - x0)));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const s = copy.naturalWidth / w;
  ctx.drawImage(copy, x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s, 0, 0, c.width, c.height);
  // Only how solid it is matters: white on black.
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
function smallOf(copy: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  c.getContext("2d", { willReadFrequently: true })?.drawImage(copy, 0, 0, 64, 32);
  return c;
}

export function runRoseVine(layer: HTMLElement, canvas: HTMLCanvasElement, params: RoseVineParams): () => void {
  const seed = Number(devQuery()?.get("roseSeed")) || randomSeed();
  return runProp<Scene>(layer, (api) => {
    let grain: Uint8Array | null = null;
    let build: (() => void) | null = null;
    let renderer: Renderer | null = null;
    let game: Game | null = null;
    let filler: Filler | null = null;
    let tops: Float32Array | null = null;
    let letters: HTMLCanvasElement | null = null;
    let hall: HTMLCanvasElement | null = null;
    let asked = false;
    let ready = false;
    let key = "";
    let shown = false;
    let gone = false;
    let still: HTMLElement | null = null;
    let clock = 0;
    let asleep = 0;
    let quiet = 0;
    /** Where the button went down: what moved further than a tap is no click. */
    let pressed: [number, number] | null = null;

    /** While it slept the time went on: brought up to date before anything is planned from it. */
    const catchUp = (now: number) => {
      if (!asleep || !game) return;
      const slept = Math.min(quiet, Math.max(0, now - asleep) / 1000);
      skip(game, slept);
      quiet -= slept;
      asleep = now;
    };
    const draw = () => {
      if (!game || !renderer || !filler || !ready) return;
      renderer.draw(filler.fill(game));
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      if (!api.reducedMotion) fadeIn(canvas);
    };
    const start = () => {
      if (gone || !renderer || !ready || !api.scene()) return;
      if (api.reducedMotion) draw();
      else api.wake();
    };
    const fit = () => {
      if (renderer && game) renderer.resize(game.l, game.eye, boundsOf(game.plant, game.l.k), woodsOf(game.plant));
    };
    /** The letters hide what goes behind them, so nothing shows before their picture is there. */
    const pictures = (section: HTMLElement) => {
      if (asked) return;
      asked = true;
      const logo = heroLogoElement(section);
      const photo = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find((i) => i.offsetWidth > 0);
      const logoImg = logo instanceof HTMLImageElement ? logo : logo?.querySelector("img");
      void Promise.all([logoImg ? loadReadableCopy(logoImg, "rose-vine") : null, photo ? loadReadableCopy(photo, "rose-vine") : null]).then(([a, b]) => {
        if (gone) return;
        letters = a && lettersOf(a);
        hall = b && smallOf(b);
        renderer?.pictures(letters, hall);
        ready = true;
        start();
      });
    };
    const unlink = [
      piecemeal(paintGrain(), (g) => {
        grain = g;
        build?.();
      }),
      whenLinked(canvas, GL, PROGRAMS, "rose-vine", (gl, ...programs) => {
        build = () => {
          if (!grain || renderer) return;
          renderer = createRenderer(gl, programs, grain);
          renderer.pictures(letters, hall);
          fit();
          start();
        };
        build();
        return () => {
          build = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
    ];
    /** The still moves aside so that the rose does not grow over the two of them; an edge that comes into sight is soft. */
    const aside = (found: Found | null) => {
      const img = found?.still ?? null;
      if (still && still !== img) Object.assign(still.style, { transform: "", transformOrigin: "", maskImage: "", maskComposite: "" });
      still = img;
      if (!still || !found) return;
      const { shift, scale } = found.scene;
      const moved = shift > 0 || scale < 1;
      if (moved && !still.style.transform && !api.reducedMotion) fadeIn(still);
      const masks = [found.edge > -2 && "linear-gradient(90deg, transparent, #000 90px)", scale < 1 && "linear-gradient(0deg, transparent, rgb(0 0 0 / 0.5) 125px, #000 215px)"].filter(Boolean);
      Object.assign(still.style, {
        transform: moved ? `translateX(${shift}px) scale(${scale.toFixed(4)})` : "",
        transformOrigin: moved ? "0 0" : "",
        maskImage: moved ? masks.join(", ") : "",
        maskComposite: masks.length > 1 ? "intersect" : "",
      });
    };
    const inside = (x: number, y: number) => {
      const l = api.scene();
      return !!l && x >= 0 && x <= l.width && y >= 0 && y <= l.height;
    };
    return {
      id: "rose-vine",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = ledge.settled ? measureRose(sec, origin, ledge) : null;
        aside(found);
        if (!found) return null;
        tops = ledge.tops;
        pictures(sec);
        return found.scene;
      },
      paint: (l, ratio) => {
        sizeGlCanvas(canvas, l.width, l.height, ratio, l.phone ? 800_000 : 2_300_000);
        const now = JSON.stringify([l, tops?.length ?? 0]);
        if (now !== key) {
          key = now;
          const old = game;
          game = createGame(l, tops, seed, params.every, api.reducedMotion || (old !== null && old.sway.grown > 1));
          if (old) Object.assign(game, { goes: old.goes, idles: old.idles });
          filler = createFiller(game);
        }
        fit();
      },
      still: draw,
      frame: (now, dt) => {
        if (!game || !renderer || !ready) return false;
        catchUp(now);
        asleep = 0;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        clock = now;
        const steps = Math.max(1, Math.ceil(real / 0.009));
        for (let i = 0; i < steps; i++) step(game, real / steps);
        draw();
        if (game.busy) return true;
        clock = 0;
        asleep = now;
        quiet = quietFor(game);
        api.wakeIn(quiet * 1000);
        return false;
      },
      box: () => {
        const l = api.scene();
        return l && { left: l.ink.left - 20, top: Math.max(0, l.ink.top - 150 * l.k), width: l.ink.width + 220 * l.k, height: 290 * l.k };
      },
      onPointer: (p) => (game ? brush(game, p.x, p.y, p.vx, p.vy) : false),
      onPress: (x, y) => {
        pressed = [x, y];
        catchUp(performance.now());
        return game ? take(game, x, y) : false;
      },
      onRelease: (p) => {
        if (game) letGo(game, p?.vx ?? 0, p?.vy ?? 0);
      },
      onClick: (x, y) => {
        const far = pressed !== null && Math.hypot(x - pressed[0], y - pressed[1]) > 10;
        pressed = null;
        if (!game || far || !inside(x, y)) return false;
        catchUp(performance.now());
        go(game, x, y);
        return true;
      },
      cursor: (x, y) => {
        const at = game && nearest(game, x, y);
        return at && at.dist < 14 ? "grab" : null;
      },
      clickAt: () => {
        if (!game) return null;
        const [x, y] = onPage(game.sway.flowerAt[0], game.eye);
        return { x, y: y - 20 };
      },
      force: Object.fromEntries(Object.entries(forces).map(([name, run]) => [name, () => {
        catchUp(performance.now());
        if (game) run(game);
        api.wake();
      }])),
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
        aside(null);
      },
    };
  });
}
