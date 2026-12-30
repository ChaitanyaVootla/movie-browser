/** Runs the lamps on the lake: the canvases, what the visitor does, and how often it is worth drawing. */
import { createRng, devQuery, endWithHero, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { touchLake } from "./acts";
import type { Lake } from "./lake";
import { nearest, wAt, yOf } from "./lake";
import { bakeShapes, type Shapes } from "./bake";
import { createLetters, LETTERS_PROGRAM, type Letters } from "./letters";
import { measureLake } from "./measure";
import type { NightLightsParams } from "./params";
import { after, begin, blow, bodyNow, createPlay, flameAt, lampAt, letGo, lift, paceOf, putOut, stepPlay, stir, type Play } from "./play";
import { createRenderer, PROGRAMS, type Base, type Renderer } from "./renderer";

const STEP = 1 / 60;
const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, powerPreference: "low-power" };

/** The page's ground under the photograph, as it is shown. */
function baseOf(section: HTMLElement): Base {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const root = section.closest("[data-hero-root]") ?? section.querySelector("[data-hero-root]") ?? section;
  if (!ctx) return [0.012, 0.051, 0.094];
  ctx.fillStyle = "rgb(3,13,24)";
  ctx.fillStyle = getComputedStyle(root).backgroundColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return a < 250 ? [0.012, 0.051, 0.094] : [r / 255, g / 255, b / 255];
}

export function runNightLights(layer: HTMLElement, water: HTMLCanvasElement, gold: HTMLCanvasElement, params: NightLightsParams): () => void {
  const section = heroOf(layer)?.section;
  const seed = Number(devQuery()?.get("lampSeed")) || randomSeed();
  return runProp<Lake>(layer, (api) => {
    let renderer: Renderer | null = null;
    let letters: Letters | null = null;
    let play: Play | null = null;
    let photo: HTMLImageElement | null = null;
    let title: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null = null;
    let laid: { lake: Lake | null; key: string } = { lake: null, key: "" };
    let base: Base = [0.012, 0.051, 0.094];
    let [dpr, goldDpr] = [1, 1];
    let shown = false;
    let owed = 0;
    let since = 0;
    let clock = 0;
    let gone = false;
    let posed: Play | null = null;
    let shapes: Shapes | null = null;
    let fill: (() => void) | null = null;

    const ready = (): boolean => {
      const l = api.scene();
      if (!l || !renderer || !photo) return false;
      if (laid.lake === l) return play !== null;
      const key = JSON.stringify(l);
      if (key !== laid.key) play = createPlay(l, createRng(seed), params.swell, params.every);
      laid = { lake: l, key };
      renderer.place(l, dpr, base);
      letters?.stale();
      if (play && !api.reducedMotion && !shown) begin(play);
      return play !== null;
    };
    const draw = () => {
      if (!play || !renderer) return;
      renderer.draw(play);
      letters?.draw(play, play.lake, goldDpr);
      if (shown) return;
      shown = true;
      for (const c of [water, gold]) {
        c.style.visibility = "visible";
        if (!api.reducedMotion) fadeIn(c);
      }
    };
    /** Reduced motion: one quiet moment of it. */
    const composed = () => {
      if (!ready() || !play) return;
      play.nextGust = play.nextLamp = 1e9;
      // Asked for again after every change of the page: the moment stays the same one.
      if (posed !== play) for (let i = 0; i < 90; i++) stepPlay(play, STEP);
      posed = play;
      draw();
    };
    const go = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) composed();
      else api.wake();
    };

    const unlink = [
      // While the shaders are being linked. The water waits for both.
      bakeShapes(seed, (s) => {
        shapes = s;
        fill?.();
      }),
      whenLinked(water, { ...GL, antialias: true, depth: true }, PROGRAMS, "night-lights", (gl, ...programs) => {
        fill = () => {
          if (!shapes) return;
          renderer = createRenderer(gl, programs, shapes);
          if (photo) renderer.photo(photo);
          laid.lake = null;
          go();
        };
        fill();
        return () => {
          fill = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
      whenLinked(gold, { ...GL, antialias: false, depth: false }, LETTERS_PROGRAM, "night-lights title", (gl, program) => {
        letters = createLetters(gl, program);
        if (title) letters.logo(title);
        go();
        return () => {
          letters?.dispose();
          letters = null;
        };
      }),
    ];
    const load = async (img: HTMLImageElement) => {
      if (img === asked || !section) return;
      asked = img;
      const logo = heroLogoElement(section);
      const [still, name] = await Promise.all([loadReadableCopy(img, "night-lights"), title ?? (logo instanceof HTMLImageElement ? loadReadableCopy(logo, "night-lights") : null)]);
      if (gone || asked !== img) return;
      photo = still;
      title = name;
      if (photo) renderer?.photo(photo);
      if (title) letters?.logo(title);
      go();
    };
    const onWater = (x: number, y: number): boolean => {
      const l = api.scene();
      return !!l && x > 0 && x < l.width && y > l.horizon + 3 && y < l.foot;
    };
    const main = () => play?.lamps.filter((a) => a.mode !== "sink" && a.dim > 0.9).sort((a, b) => b.w - a.w)[0] ?? null;

    return {
      id: "night-lights",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        if (ledge.width < 280 || ledge.height < 200) return null;
        const found = measureLake(layer, sec, origin, ledge, params.size);
        if (!found) return null;
        void load(found.img);
        base = baseOf(sec);
        return found.lake;
      },
      paint: (l, ratio) => {
        dpr = sizeGlCanvas(water, l.width, l.height, ratio, l.phone ? 700_000 : 1_250_000);
        endWithHero(water, l.height);
        if (l.ink) {
          goldDpr = sizeGlCanvas(gold, l.ink.width, l.ink.height, ratio, 330_000);
          gold.style.left = `${l.ink.left}px`;
          gold.style.top = `${l.ink.top}px`;
        }
        laid.lake = null;
      },
      still: composed,
      frame: (now, dt) => {
        if (!ready() || !play) return false;
        // The kit counts a frame after a sleep as a sixtieth; the lake must not run slower at rest.
        const real = clock && now > clock ? Math.min(0.12, (now - clock) / 1000) : dt;
        clock = now;
        owed = Math.min(owed + real, 0.12);
        since += real;
        const pace = shown ? paceOf(play) : 60;
        if (pace === 30 && since < 0.03) return true;
        while (owed > 0.004) {
          const step = Math.min(owed, STEP);
          stepPlay(play, step);
          owed -= step;
        }
        since = 0;
        draw();
        if (pace !== 16) return true;
        // Only the swell and small flames: a few pictures a second are enough.
        api.wakeIn(58);
        return false;
      },
      box: () => {
        const a = main();
        return play && a ? bodyNow(play, a) : null;
      },
      onPointer: (p) => {
        if (!play || play.held) return false;
        const was = play.hand;
        const near = onWater(p.x, p.y) || play.lamps.some((a) => play && Math.hypot(flameAt(play, a).x - p.x, flameAt(play, a).y - p.y) < 90);
        if (!near) return false;
        stir(play, p.x, p.y, p.vx, p.vy, was ? Math.min(0.05, Math.max(0.004, was.rest)) : 0.016);
        return true;
      },
      onPress: (x, y) => {
        const a = play && lampAt(play, x, y, api.scene()?.phone ? 10 : 3);
        if (!play || !a) return false;
        lift(play, a, x, y);
        return true;
      },
      onDrag: (p) => {
        if (play?.held) Object.assign(play.held, { x: p.x, y: p.y });
      },
      onRelease: () => {
        if (play) letGo(play);
      },
      onClick: (x, y) => {
        const l = api.scene();
        if (!play || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        touchLake(play, x, y);
        return true;
      },
      cursor: (x, y) => (!play ? null : lampAt(play, x, y, 3) ? "grab" : onWater(x, y) ? "pointer" : null),
      clickAt: () => {
        const l = api.scene();
        if (!l) return null;
        const y = yOf(l, nearest(l) * 0.62);
        return { x: l.phone ? l.width * 0.2 : l.boats.left - l.unit * 1.6, y: wAt(l, y) > 0 ? y : l.foot - 40 };
      },
      force: {
        gust: () => {
          if (!play) return;
          const a = main();
          blow(play, 0.9, a?.id ?? null);
          play.nextGust = play.time + 15;
        },
        snuff: () => {
          const a = main();
          if (play && a) putOut(play, a);
        },
        second: () => play && (play.goes = 1),
        third: () => play && (play.goes = 2),
        calm: () => play && Object.assign(play, { nextGust: 1e9, nextLamp: 1e9 }),
        newcomer: () => play && (play.nextLamp = 0),
        wait: () => play && after(play, 3, () => undefined),
      },
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
      },
    };
  });
}
