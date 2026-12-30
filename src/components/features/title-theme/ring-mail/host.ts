/**
 * The runner of a prop made of many hard bodies: loads still and letters, links the shaders, keeps clock, clicks and the
 * hand, hides the page's logo while its own letters are drawn, and draws only while something moves. What moves and how
 * it looks is the prop's `Body`. Shared by ring-mail, shield-wall and gold-hoard.
 */
import { createRng, devQuery, endWithHero, heroOf, randomSeed, runProp, sizeGlCanvas, type Point, type PointerSample, type Rect, type Rng } from "../kit";
import { fadeIn, whenLinked } from "../kit/link";
import { loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { bakeRoom, cutLetters, letterDistance, outlineDistance, piecemeal, reliefTile, TILE, type Cut } from "../kit/surface/bake";
import { listenToHand } from "../kit/surface/controls";
import { Alone, goOf, Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import { bitmapOf, heroContent, heroLogo, readScene, type SurfaceScene } from "../kit/surface/measure";
import { Store, UNITS, uniformsOf, type Values } from "./gl";

export interface Room {
  readonly gl: WebGL2RenderingContext;
  readonly store: Store;
  readonly programs: readonly WebGLProgram[];
  readonly scene: SurfaceScene;
  /** The canvas on the hero, css px. */
  readonly area: Rect;
  /** Device px per css px. */
  readonly px: number;
  readonly rng: Rng;
  readonly time: Timeline;
  readonly now: () => number;
  /** Css px to the letters / the people, negative on them. */
  readonly toLetters: (x: number, y: number) => number;
  readonly toPeople: (x: number, y: number) => number;
  /** Uses a program and sets the shared uniforms and these. */
  readonly bind: (program: number, values?: Values) => void;
}

/** Made anew for every size of the hero. */
export interface Body {
  click(go: Go, x: number, y: number): void;
  stroke(step: StrokeStep): void;
  /** The pointer passes without pressing. True when it moved something. */
  hover?(p: PointerSample): boolean;
  alone(turn: number): void;
  /** One step of at most 1/30 s. True while anything moves. */
  step(dt: number): boolean;
  draw(): void;
}

export interface HostSpec {
  id: string;
  picture: string;
  people: readonly (readonly [number, number])[];
  /** The page's logo goes away, the body draws the letters. */
  letters: "mine" | "page";
  alone: readonly [first: number, least: number, most: number];
  programs: readonly (readonly [vertex: string, fragment: string])[];
  area(s: SurfaceScene): Rect;
  build(room: Room): Body;
}

const MOST_PIXELS = 2_600_000;

interface Pictures {
  still: ImageBitmap;
  logo: ImageBitmap;
  cut: Cut;
  relief: Uint8Array<ArrayBuffer>;
}

export function runBodies(layer: HTMLElement, look: string, spec: HostSpec): () => void {
  const section = heroOf(layer)?.section;
  const home = section && heroContent(section);
  if (!section || !home) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.visibility = "hidden";
  home.append(canvas);

  const stop = runProp<SurfaceScene>(layer, (api) => {
    const rng = createRng(Number(devQuery()?.get("seed")) || randomSeed());
    const alone = new Alone(rng, spec.alone);
    let glOf: { gl: WebGL2RenderingContext; programs: WebGLProgram[] } | null = null;
    let pictures: Pictures | null = null;
    let picturesOf = "";
    let scene: SurfaceScene | null = null;
    let [dpr, clock, last, clicks] = [1, 0, 0, 0];
    let time = new Timeline();
    let body: Body | null = null;
    let endBody = () => {};
    let stopWork = () => {};
    let hidden: HTMLImageElement | null = null;
    let hideTimer = 0;

    const leave = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      endBody();
    };
    const hideLogo = () => {
      const logo = heroLogo(section);
      if (spec.letters === "page" || !logo) return;
      hidden = logo;
      if (!api.reducedMotion) logo.style.transition = "opacity .25s";
      logo.style.opacity = "0";
    };

    const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
      const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
      if (key === picturesOf) return;
      picturesOf = key;
      pictures = null;
      leave();
      stopWork();
      void (async () => {
        const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
        if (!a || !b || picturesOf !== key) return;
        const [stillMap, logoMap] = await Promise.all([bitmapOf(a, 1280, false), bitmapOf(b, 1400, true)]);
        const w = 640;
        const h = Math.max(1, Math.round((w * b.naturalHeight) / b.naturalWidth));
        const alpha = readAlpha(b, w, h);
        if (!stillMap || !logoMap || !alpha || picturesOf !== key) return;
        const both = function* (): Generator<void, Pick<Pictures, "cut" | "relief">, void> {
          return { cut: yield* cutLetters(alpha, w, h), relief: yield* reliefTile() };
        };
        stopWork = piecemeal(both(), (made) => {
          pictures = { ...made, still: stillMap, logo: logoMap };
          begin();
        });
      })();
    };

    const begin = () => {
      if (!glOf || !pictures || !scene) return;
      endBody();
      const { gl, programs } = glOf;
      const s = scene;
      const { cut } = pictures;
      const store = new Store(gl);
      const area = spec.area(s);
      const px = sizeGlCanvas(canvas, area.width, area.height, dpr, MOST_PIXELS);
      canvas.style.left = `${s.corner.x + area.left}px`;
      canvas.style.top = `${s.corner.y + area.top}px`;
      endWithHero(canvas, s.height, Math.max(0, s.height - area.top - area.height));
      const smooth = gl.LINEAR_MIPMAP_LINEAR;
      for (const [unit, image] of [[UNITS.uStill, pictures.still], [UNITS.uLogo, pictures.logo]] as const)
        store.texture(unit, gl.CLAMP_TO_EDGE, smooth, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image), true);
      store.texture(UNITS.uCut, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cut.w, cut.h, 0, gl.RED, gl.FLOAT, cut.data));
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      store.texture(UNITS.uRoom, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data));
      const { relief } = pictures;
      store.texture(UNITS.uRelief, gl.REPEAT, smooth, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief), true);
      const setters = programs.map((p) => uniformsOf(gl, p));
      const shared: Values = {
        ...UNITS, uZero: 0, uSize: [s.width, s.height], uPhone: s.phone ? 1 : 0, uArea: [area.left, area.top, area.width, area.height],
        uInk: [s.ink.left, s.ink.top, s.ink.width, s.ink.height], uStillAt: [s.still.left, s.still.top, s.still.width, s.still.height],
        uCutAt: [cut.pad, 1 + 2 * cut.pad, (cut.h / cut.w) * (1 + 2 * cut.pad)],
      };
      programs.forEach((p, i) => {
        gl.useProgram(p);
        setters[i](shared);
      });
      time = new Timeline();
      time.step(clock);
      const made = spec.build({
        gl, store, programs, scene: s, area, px, rng, time, now: () => clock,
        toLetters: (x, y) => letterDistance(cut, s.ink, x, y),
        toPeople: (x, y) => (s.people.length > 2 ? outlineDistance(s.people, x, y) : 1e3),
        bind: (program, values = {}) => {
          gl.useProgram(programs[program]);
          setters[program]({ uTime: clock, ...values });
        },
      });
      body = made;
      endBody = () => {
        body = null;
        store.free();
        endBody = () => {};
      };
      const first = canvas.style.visibility === "hidden";
      made.draw();
      if (first) {
        canvas.style.visibility = "visible";
        if (api.reducedMotion) hideLogo();
        else {
          fadeIn(canvas);
          // Not before the material is there: the title is never away.
          hideTimer = window.setTimeout(hideLogo, 240);
          alone.restart(clock);
        }
      }
      api.wake();
    };

    const unlink = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" }, spec.programs, spec.id, (gl, ...programs) => {
      glOf = { gl, programs };
      begin();
      return () => {
        endBody();
        glOf = null;
      };
    });
    const lost = () => {
      glOf = null;
      leave();
    };
    canvas.addEventListener("webglcontextlost", lost);

    const pass = (now: number) => {
      clock += last ? Math.min(60, Math.max(0, now - last) / 1000) : 0;
      last = Math.max(last, now);
      time.step(clock);
    };
    const controls = listenToHand(section, layer, () => body !== null && api.running(), (steps) => {
      pass(performance.now());
      for (const step of steps) body?.stroke(step);
      alone.touched(clock);
      api.wake();
    });
    const middle = (): Point | null => scene && { x: scene.ink.left + scene.ink.width / 2, y: scene.ink.top + scene.ink.height / 2 };
    const force = (run: () => void) => () => {
      pass(performance.now());
      run();
      api.wake();
    };

    return {
      id: spec.id,
      place(ledge, sec, origin) {
        const read = readScene(sec, origin, ledge, spec.picture, spec.people);
        const logo = heroLogo(sec);
        if (!read || !logo) {
          leave();
          return null;
        }
        load(read.img, logo);
        return read.scene;
      },
      paint(s, level) {
        dpr = level;
        scene = s;
        begin();
      },
      still: () => body?.draw(),
      frame(now, dt) {
        if (!body) return false;
        if (dt === 0) {
          body.draw();
          return true;
        }
        pass(now);
        if (alone.ready(clock)) body.alone(alone.turn);
        const moves = body.step(Math.min(dt, 1 / 30));
        body.draw();
        const next = time.next();
        if (moves || next === 0 || controls.stroking()) return true;
        const wait = Math.min(next, alone.in(clock));
        if (wait < 1e6) api.wakeIn(wait * 1000);
        return false;
      },
      box: () => scene && body && scene.ink,
      onPointer: (p) => (body?.hover ? body.hover(p) : false),
      onClick(x, y) {
        if (!body || controls.justStroked()) return true;
        pass(performance.now());
        alone.touched(clock);
        body.click(goOf(++clicks), x, y);
        return true;
      },
      clickAt: middle,
      force: {
        calm: () => alone.calm(),
        alone: force(() => body?.alone(++alone.turn)),
        ...Object.fromEntries(([1, 2, 3] as const).map((go) => [`click${go}`, force(() => {
          const p = middle();
          if (p) body?.click(go, p.x, p.y);
        })])),
      },
      dispose: () => {
        picturesOf = "";
        stopWork();
        controls.dispose();
        canvas.removeEventListener("webglcontextlost", lost);
        unlink();
        leave();
      },
    };
  });
  return () => {
    stop();
    canvas.remove();
  };
}
