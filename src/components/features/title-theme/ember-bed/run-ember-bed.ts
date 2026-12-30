/** Runs the fire in the storm: its canvases, what the visitor does, and how often it is worth drawing. */
import { devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { createColdPicture, type ColdPicture } from "./cold-picture";
import { createFarSnow } from "./far-snow";
import { fireBox, nearFire, type EmberScene } from "./layout";
import { createLetters, TITLE_PROGRAMS, titleBox, type Letters } from "./letters";
import { measureEmber, type Found } from "./measure";
import type { EmberBedParams } from "./params";
import { piecemeal } from "./piecemeal";
import { blowOut, busy, crack, createPlay, gust, release, stepPlay, stroke, take, type Play } from "./play";
import { relief, type Relief } from "./relief";
import { createRenderer, PROGRAMS, type Renderer } from "./renderer";
import { stickAt } from "./sticks";

const STEP = 1 / 60;
const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };

/** `stormClass`: the look of the storm's box, which moves into the text's own layer: under its words, over the picture. */
export function runEmberBed(layer: HTMLElement, title: HTMLCanvasElement, stormClass: string, landClass: string, params: EmberBedParams): () => void {
  const section = heroOf(layer)?.section;
  const host = document.createElement("div");
  const storm = document.createElement("canvas");
  host.className = stormClass;
  host.setAttribute("aria-hidden", "true");
  host.append(storm);
  const seed = Number(devQuery()?.get("emberSeed")) || randomSeed();
  return runProp<EmberScene>(layer, (api) => {
    let renderer: Renderer | null = null;
    let letters: Letters | null = null;
    let cold: ColdPicture | null = null;
    const far = createFarSnow(landClass);
    let play: Play | null = null;
    let found: Found | null = null;
    let tops: Float32Array | null = null;
    let photo: HTMLImageElement | null = null;
    let logo: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null = null;
    let made: Relief | null = null;
    let fill: (() => void) | null = null;
    let laid: { scene: EmberScene | null; key: string } = { scene: null, key: "" };
    let [dpr, titleDpr] = [1, 1];
    let shown = false;
    let owed = 0;
    let since = 0;
    let clock = 0;
    let stroked = 0;
    let gone = false;
    let posed: Play | null = null;

    const ready = (): boolean => {
      const l = api.scene();
      if (!l || !renderer) return false;
      if (laid.scene === l) return play !== null;
      const key = JSON.stringify([l, tops?.length ?? 0]);
      if (key !== laid.key) play = createPlay(l, tops, seed, params);
      laid = { scene: l, key };
      renderer.place(l, dpr);
      letters?.stale();
      return play !== null;
    };
    const draw = (dt: number) => {
      if (!play || !renderer) return;
      renderer.draw(play, dt);
      letters?.draw(play, titleDpr);
      // At rest a little of the night lies on the picture already; a high fire takes it away.
      const dark = Math.min(1, Math.max(0, 1.02 - 0.8 * play.hero));
      cold?.show(dark);
      far.show(dark);
      if (shown) return;
      shown = true;
      for (const c of [storm, title]) {
        c.style.visibility = "visible";
        if (!api.reducedMotion) fadeIn(c);
      }
    };
    /** Reduced motion: one quiet moment of it. */
    const composed = () => {
      if (!ready() || !play) return;
      play.nextGust = 1e9;
      const steps = posed === play ? 0 : 110;
      posed = play;
      for (let i = 0; i < steps; i++) {
        stepPlay(play, STEP);
        if (i < steps - 1) renderer?.draw(play, STEP);
      }
      draw(steps ? STEP : 0);
    };
    const go = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) composed();
      else api.wake();
    };

    const unlink = [
      piecemeal(relief(seed), (r) => {
        made = r;
        letters?.noise(r.noise);
        fill?.();
      }),
      whenLinked(storm, GL, PROGRAMS, "ember-bed", (gl, ...programs) => {
        fill = () => {
          if (!made || renderer) return;
          renderer = createRenderer(gl, programs, made);
          laid.scene = null;
          go();
        };
        fill();
        return () => {
          fill = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
      whenLinked(title, GL, TITLE_PROGRAMS, "ember-bed title", (gl, ...programs) => {
        letters = createLetters(gl, programs);
        if (logo) letters.logo(logo);
        if (made) letters.noise(made.noise);
        go();
        return () => {
          letters?.dispose();
          letters = null;
        };
      }),
    ];
    const chill = () => {
      if (!found || !photo || asked !== found.img) return;
      cold ??= createColdPicture(() => section && far.lay(section, cold?.picture() ?? null));
      cold.follow(found.img, found.view, photo);
    };
    const load = async (img: HTMLImageElement) => {
      if (img === asked || !section) return;
      asked = img;
      const el = heroLogoElement(section);
      const [still, name] = await Promise.all([loadReadableCopy(img, "ember-bed"), logo ?? (el instanceof HTMLImageElement ? loadReadableCopy(el, "ember-bed") : null)]);
      if (gone || asked !== img) return;
      photo = still;
      logo = name;
      if (logo) letters?.logo(logo);
      chill();
      go();
    };

    return {
      id: "ember-bed",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        found = measureEmber(sec, origin, ledge, params.size);
        if (!found) return null;
        const words = sec.querySelector<HTMLElement>("[data-hero-content]");
        if (!words) return null;
        if (host.parentElement !== words) words.append(host);
        const at = words.getBoundingClientRect();
        Object.assign(host.style, { left: `${origin.left - at.left}px`, top: `${origin.top - at.top}px`, width: `${ledge.width}px`, height: `${ledge.height}px` });
        tops = ledge.tops;
        void load(found.img);
        chill();
        return found.scene;
      },
      paint: (l, ratio) => {
        dpr = sizeGlCanvas(storm, l.width, l.height, ratio, l.phone ? 760_000 : 1_250_000);
        const box = titleBox(l);
        if (box) {
          titleDpr = sizeGlCanvas(title, box.width, box.height, ratio, 330_000);
          title.style.left = `${box.left}px`;
          title.style.top = `${box.top}px`;
        }
        laid.scene = null;
      },
      still: composed,
      frame: (now, dt) => {
        if (!ready() || !play) return false;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        clock = now;
        owed = Math.min(owed + real, 0.1);
        since += real;
        // A small fire moves well at thirty pictures a second; every frame is for when somebody plays. Skipping a tick
        // costs nothing, while a timer between two frames falls to five a second on a slow computer.
        if (shown && !busy(play) && since < 0.029) return true;
        const whole = owed;
        // One step for each picture down to 22 a second.
        while (owed > 0.004) {
          const step = Math.min(owed, 0.045);
          stepPlay(play, step);
          owed -= step;
        }
        since = 0;
        draw(whole);
        return true;
      },
      box: () => {
        const l = api.scene();
        return l && fireBox(l);
      },
      onPointer: (p) => {
        if (!play) return false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.004, (now - stroked) / 1000));
        stroked = now;
        return stroke(play, p.x, p.y, p.vx, p.vy, dt);
      },
      onPress: (x, y) => {
        const l = api.scene();
        if (!play || !l) return false;
        const k = stickAt(play.sticks, x, y, l.phone ? 16 : 6);
        if (k) {
          take(play, k, x, y);
          return true;
        }
        if (nearFire(l, x, y, l.phone ? 190 : 170) <= 0) return false;
        Object.assign(play.hand, { x, y, down: true });
        play.touched = play.time;
        return true;
      },
      onDrag: (p) => {
        if (play) Object.assign(play.hand, { x: p.x, y: p.y });
      },
      onRelease: () => {
        if (play) release(play);
      },
      onClick: (x, y) => {
        const l = api.scene();
        if (!play || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        crack(play);
        return true;
      },
      cursor: (x, y) => {
        const l = api.scene();
        if (!play || !l) return null;
        return stickAt(play.sticks, x, y, 6) ? "grab" : nearFire(l, x, y, 170) > 0 ? "pointer" : null;
      },
      clickAt: () => {
        const l = api.scene();
        return l && { x: l.fire.x, y: l.fire.y - 30 * l.s };
      },
      force: {
        breath: () => play && Object.assign(play, { breath: 1, touched: play.time }),
        gust: () => play && gust(play, 1, 1),
        back: () => play && gust(play, 1, -1),
        crack: () => play && crack(play),
        shelter: () => {
          const l = api.scene();
          if (play && l) Object.assign(play.hand, { x: l.fire.x - 40 * l.s, y: l.fire.y - 60 * l.s, down: true, moved: -9 });
        },
        second: () => play && Object.assign(play, { goes: 1, lastGo: -9 }),
        third: () => play && Object.assign(play, { goes: 2, lastGo: -9 }),
        out: () => play && blowOut(play),
        calm: () => play && (play.nextGust = 1e9),
      },
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
        far.dispose();
        cold?.dispose();
        host.remove();
      },
    };
  });
}
