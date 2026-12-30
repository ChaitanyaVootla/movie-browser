/** Runs the field: its canvases, what the visitor does, and how often it is worth drawing. */
import { devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { canCatch, matchAt } from "./crowd";
import { FIRE_PROGRAMS } from "./fire";
import { fieldBox, plant, type FieldScene } from "./layout";
import { createLetters, titleBox } from "./letters";
import { measureField } from "./measure";
import { noiseTile } from "./noise";
import type { MatchFieldParams } from "./params";
import { piecemeal } from "./piecemeal";
import { createPlay, onlyEmbers, stepPlay, still, strike, stroke, touch, untilNext, type Play } from "./play";
import { createRenderer, netHeight, PROGRAMS, type Renderer } from "./renderer";

const STEP = 1 / 60;
const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };

/** `fieldClass`: the look of the field's box, which moves into the words' own layer: under them, over the picture. */
export function runMatchField(layer: HTMLElement, title: HTMLCanvasElement, fieldClass: string, params: MatchFieldParams): () => void {
  const section = heroOf(layer)?.section;
  const host = document.createElement("div");
  const field = document.createElement("canvas");
  host.className = fieldClass;
  host.setAttribute("aria-hidden", "true");
  host.append(field);
  const query = devQuery();
  const seed = Number(query?.get("matchSeed")) || randomSeed() % 1e6;
  return runProp<FieldScene>(layer, (api) => {
    const letters = createLetters(title);
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let laid: { scene: FieldScene | null; key: string } = { scene: null, key: "" };
    let tile: Uint8Array | null = null;
    let fill: (() => void) | null = null;
    let logo: HTMLImageElement | null = null;
    let asked = false;
    let titleDpr = 1;
    let shown = false;
    let gone = false;
    let owed = 0;
    let since = 0;
    let pictures = 0;
    let clock = 0;
    let posed: Play | null = null;
    /** Held still by a review, which then steps it itself. */
    let held = false;
    let last: { x: number; y: number } | null = null;
    let drawing = false;
    /** Clicked before the fire was there to be lit. */
    let early: { x: number; y: number } | null = null;
    const finger = window.matchMedia("(pointer: coarse)").matches;

    const ready = (): boolean => {
      const l = api.scene();
      if (!l || !renderer) return false;
      if (laid.scene === l) return play !== null;
      const key = JSON.stringify(l);
      if (key !== laid.key) {
        const goes = play?.goes ?? 0;
        play = createPlay(l, plant(l, seed), seed, params, netHeight(l));
        play.goes = goes;
        play.own = query?.get("own") !== "off";
        renderer.place(play);
      }
      laid = { scene: l, key };
      return play !== null;
    };
    const draw = () => {
      if (!play || !renderer) return;
      renderer.draw(play);
      if (pictures++ % 8 === 0 || api.reducedMotion || held) letters.draw(play);
      if (shown) return;
      shown = true;
      for (const c of [field, title]) {
        c.style.visibility = "visible";
        if (!api.reducedMotion) fadeIn(c);
      }
    };
    /** Reduced motion: the moment when the first few have caught. */
    const composed = () => {
      if (!ready() || !play) return;
      if (posed !== play) {
        posed = play;
        play.own = false;
        const l = play.scene;
        touch(play, l.beside ? l.ink.left + l.ink.width + 60 : l.width * 0.7, l.feet - l.s * 0.6);
        for (let i = 0; i < 100; i++) stepPlay(play, STEP);
      }
      draw();
    };
    const go = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) composed();
      else api.wake();
    };

    const unlink: (() => void)[] = [];
    unlink.push(
      piecemeal(noiseTile(11), (t) => {
        tile = t;
        fill?.();
      }),
      whenLinked(field, GL, PROGRAMS, "match-field", (gl, ...programs) => {
        fill = () => {
          if (!tile || renderer) return;
          renderer = createRenderer(gl, programs, tile);
          laid = { scene: null, key: "" };
          go();
          // The gas needs finer numbers than bytes; without them the field only stands there.
          if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return;
          // The field stands; now the fire's shaders, and nothing burns before they are there.
          // One after another: a page that is still opening must not wait behind eight of them.
          const own: WebGLProgram[] = [];
          const next = () => {
            if (gone || !renderer) return;
            if (own.length < FIRE_PROGRAMS.length) {
              unlink.push(
                whenLinked(field, GL, [FIRE_PROGRAMS[own.length]], "match-field fire", (_, program) => {
                  own.push(program);
                  next();
                  return () => {};
                }),
              );
              return;
            }
            renderer.kindle(own, play);
            if (early && play) touch(play, early.x, early.y);
            early = null;
            go();
          };
          next();
        };
        fill();
        return () => {
          fill = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
    );
    const load = async () => {
      if (asked || !section) return;
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement)) return;
      asked = true;
      logo = await loadReadableCopy(el, "match-field");
      const l = api.scene();
      if (gone || !l) return;
      letters.prepare(l, logo, titleDpr);
      go();
    };

    return {
      id: "match-field",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const words = sec.querySelector<HTMLElement>("[data-hero-content]");
        const scene = measureField(sec, origin, ledge, params.size, params.crowd);
        if (!scene || !words) return null;
        if (host.parentElement !== words) words.append(host);
        const at = words.getBoundingClientRect();
        Object.assign(host.style, { left: `${origin.left - at.left}px`, top: `${origin.top - at.top}px`, width: `${ledge.width}px`, height: `${ledge.height}px` });
        void load();
        return scene;
      },
      paint: (l, ratio) => {
        sizeGlCanvas(field, l.width, l.height, ratio, l.phone ? 700_000 : 1_300_000);
        const box = titleBox(l);
        titleDpr = sizeGlCanvas(title, box.width, box.height, ratio, 330_000);
        title.style.left = `${box.left}px`;
        title.style.top = `${box.top}px`;
        letters.prepare(l, logo, titleDpr);
      },
      still: composed,
      frame: (now, dt) => {
        if (!ready() || !play || held) return false;
        const p = play;
        if (!renderer?.burns) p.nextOwn = Math.max(p.nextOwn, p.time + 0.3);
        const away = clock && now > clock ? (now - clock) / 1000 : dt;
        clock = now;
        if (away > 0.2 && still(p)) {
          // It slept: only its clocks went on.
          p.time += away;
          p.since += away;
          owed += STEP;
        } else owed = Math.min(owed + Math.min(0.1, away), 0.1);
        since += Math.min(0.1, away);
        const calm = shown && onlyEmbers(p);
        // Smoke alone moves well at thirty pictures a second.
        if (shown && !calm && p.crowd.burning + p.crowd.moving + p.crowd.stir === 0 && p.sparks.length === 0 && since < 0.03) return true;
        while (owed > 0.004) {
          const step = Math.min(owed, 0.034);
          stepPlay(p, step);
          owed -= step;
        }
        since = 0;
        draw();
        if (still(p)) {
          letters.draw(p);
          api.wakeIn(untilNext(p) * 1000);
          return false;
        }
        if (calm && onlyEmbers(p) && p.act !== "vigil" && p.act !== "gust") {
          // While they go out one by one, every picture counts a little more.
          api.wakeIn(p.act === "after" ? 45 : 110);
          return false;
        }
        return true;
      },
      box: () => {
        const l = api.scene();
        return l && fieldBox(l);
      },
      onPointer: (at) => (play ? stroke(play, at.x, at.y, at.vx, at.vy, last !== null) : false),
      onPress: (x, y) => {
        if (!play || matchAt(play.crowd, x, y, play.scene.phone ? 40 : 34, () => true) < 0) return false;
        last = { x, y };
        drawing = !finger;
        return true;
      },
      onDrag: (at) => {
        if (!play || !last) return;
        const [dx, dy] = [Math.abs(at.x - last.x), Math.abs(at.y - last.y)];
        // A finger that goes up or down scrolls the page: only a sideways one draws.
        if (!drawing && dx > 12 && dx > dy * 1.4) drawing = true;
        if (!drawing || !renderer?.burns || Math.hypot(dx, dy) < 5) return;
        strike(play, last.x, last.y, at.x, at.y);
        last = { x: at.x, y: at.y };
      },
      onRelease: () => {
        last = null;
      },
      onClick: (x, y) => {
        const l = api.scene();
        if (!play || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        if (renderer?.burns) return touch(play, x, y);
        early = { x, y };
        return true;
      },
      // The same over burnt ones: every change of it styles the whole hero again.
      cursor: (x, y) => (play && matchAt(play.crowd, x, y, 40, () => true) >= 0 ? "pointer" : null),
      clickAt: () => {
        if (!play) return null;
        const { crowd: c, scene: l } = play;
        const i = matchAt(c, l.beside ? l.ink.left + l.ink.width + 40 : l.width * 0.6, l.feet - l.s * 0.7, 5000, (k) => canCatch(c, k));
        return i < 0 ? { x: l.width / 2, y: l.feet - 50 } : { x: c.hx[i], y: c.hy[i] };
      },
      force: {
        fresh: () => play && Object.assign(play, { own: false }),
        second: () => play && Object.assign(play, { goes: 1 }),
        third: () => play && Object.assign(play, { goes: 2 }),
        hold: () => (held = true),
        /** 20 ms on. */
        step: () => {
          if (!play) return;
          stepPlay(play, 0.02);
          draw();
        },
        own: () => play && Object.assign(play, { own: true, nextOwn: play.time }),
      },
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
        host.remove();
      },
    };
  });
}
