/** Runs the lamp and its shadows: the canvases, what the visitor does, and when it is worth drawing. */
import { createRng, devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked, type Rect } from "../kit";
import { paintDusk } from "./dusk";
import { createFrontStage, frontOf, FRONT_PROGRAMS, type FrontStage } from "./front-stage";
import { LAMP_HEIGHT, onWood, type Scene } from "./layout";
import { LOOK, sheetOf, type Sheet } from "./letters";
import { measureScene } from "./measure";
import type { StrayShadowsParams } from "./params";
import { createPlay, draught, grab, handAt, knockOn, letGo, nextIn, pull, stepPlay, type Play } from "./play";
import { jointOf } from "./swing";
import { createWallStage, WALL_PROGRAMS, type Base, type WallStage } from "./wall-stage";

const STEP = 1 / 60;
/** Kept between frames: at rest nothing is drawn, and a picture that was drawn while hidden must not be lost. */
const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, powerPreference: "low-power", stencil: false, preserveDrawingBuffer: true };
const WALL_PIXELS = 1_350_000;
const GROUND: Base = [0.016, 0.014, 0.012];

/** The page's ground under the photograph, as it is shown. */
function groundOf(section: HTMLElement): Base {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const root = section.closest("[data-hero-root]") ?? section.querySelector("[data-hero-root]") ?? section;
  if (!ctx) return GROUND;
  ctx.fillStyle = getComputedStyle(root).backgroundColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return a < 250 ? GROUND : [r / 255, g / 255, b / 255];
}

export function runStrayShadows(layer: HTMLElement, front: HTMLCanvasElement, behind: string, params: StrayShadowsParams): () => void {
  const section = heroOf(layer)?.section;
  const seed = Number(devQuery()?.get("straySeed")) || randomSeed();
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return runProp<Scene>(layer, (api) => {
    const wall = document.createElement("canvas");
    const dusk = document.createElement("canvas");
    for (const c of [wall, dusk]) {
      c.className = behind;
      c.setAttribute("aria-hidden", "true");
    }
    dusk.style.opacity = "0";
    let wallStage: WallStage | null = null;
    let frontStage: FrontStage | null = null;
    let play: Play | null = null;
    let sheet: Sheet | null = null;
    let laid: { scene: Scene | null; key: string } = { scene: null, key: "" };
    let ground = GROUND;
    let [wallDpr, frontDpr] = [1, 1];
    let view: Rect = { left: 0, top: 0, width: 1, height: 1 };
    let asked: HTMLImageElement | null = null;
    let photo: HTMLImageElement | null = null;
    let logo: HTMLImageElement | null = null;
    let logoEl: HTMLElement | null = null;
    let shown = false;
    let gone = false;
    let clock = 0;
    let since = 0;
    let pace: 0 | 1 | 2 = 2;
    /** Pictures still to be drawn whatever moves: after a new size. */
    let owed = 2;
    let night = 0;
    let shifted = false;
    let cutting = 0;

    const ready = (): boolean => {
      const s = api.scene();
      if (!s || !wallStage || !frontStage || !sheet || !photo || !logo) return false;
      if (laid.scene === s) return play !== null;
      const key = JSON.stringify(s);
      if (key !== laid.key) {
        const goes = play?.goes ?? 0;
        const k = s.ink.width / LOOK;
        const ky = k * 1;
        const middles = sheet.letters.map((l) => ({ x: s.ink.left + (l.box.left + l.box.width / 2) * k, y: s.ink.top + (l.box.top + l.box.height / 2) * ky }));
        play = createPlay(s, middles, createRng(seed), params);
        play.goes = goes;
      }
      laid = { scene: s, key };
      wallStage.place(s, wallDpr, ground);
      frontStage.place(s, view, frontDpr);
      return play !== null;
    };
    const draw = () => {
      if (!play || !wallStage || !frontStage) return;
      wallStage.draw(play);
      frontStage.draw(play);
      const dark = play.scene.through && !play.scene.phone ? Math.round((1 - play.day) * 96) / 100 : 0;
      if (dark !== night) {
        night = dark;
        dusk.style.opacity = String(dark);
      }
      if (logoEl && (play.jolt.x || shifted)) {
        shifted = play.jolt.x !== 0;
        logoEl.style.transform = shifted ? `translateY(${(play.jolt.x * 0.5).toFixed(2)}px)` : "";
      }
      if (shown) return;
      shown = true;
      for (const c of [wall, dusk, front]) {
        c.style.visibility = "visible";
        if (!api.reducedMotion && c !== dusk) fadeIn(c);
      }
    };
    /** Reduced motion: the lamp hangs a little out of plumb and one shadow does not agree. */
    const composed = () => {
      if (!ready() || !play) return;
      play.nextPush = play.nextStir = 1e9;
      play.due = [];
      play.swing.x = play.scene.lamp.size * 0.9;
      play.swing.roll.x = -0.07;
      play.strays.shades.forEach((a, i) => {
        a.dx.x = i === 2 ? -play!.scene.lamp.size * 3 : 0;
      });
      draw();
    };
    const go = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) composed();
      else api.wake();
    };
    const cut = (image: HTMLImageElement) => {
      const [w, h] = [LOOK, Math.round((LOOK * image.naturalHeight) / image.naturalWidth)];
      const alpha = readAlpha(image, w, h);
      if (!alpha) return;
      const work = sheetOf(alpha, w, h);
      const bite = () => {
        const until = performance.now() + 5;
        while (performance.now() < until) {
          const r = work.next();
          if (!r.done) continue;
          sheet = r.value;
          wallStage?.letters(sheet);
          laid = { scene: null, key: "" };
          go();
          return;
        }
        cutting = window.setTimeout(bite, 0);
      };
      cutting = window.setTimeout(bite, 0);
    };
    const load = async (img: HTMLImageElement) => {
      if (img === asked || !section) return;
      asked = img;
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement)) return;
      logoEl = el;
      const [still, name] = await Promise.all([loadReadableCopy(img, "stray-shadows"), logo ?? loadReadableCopy(el, "stray-shadows")]);
      if (gone || asked !== img || !still || !name) return;
      photo = still;
      wallStage?.photo(photo);
      if (logo !== name) {
        logo = name;
        frontStage?.logo(name);
        cut(name);
      }
      go();
    };
    const unlink = [
      whenLinked(wall, { ...GL, antialias: false, depth: false }, WALL_PROGRAMS, "stray-shadows wall", (gl, ...programs) => {
        wallStage = createWallStage(gl, programs);
        if (photo) wallStage.photo(photo);
        if (sheet) wallStage.letters(sheet);
        laid.scene = null;
        go();
        return () => {
          wallStage?.dispose();
          wallStage = null;
        };
      }),
      whenLinked(front, { ...GL, antialias: true, depth: true }, FRONT_PROGRAMS, "stray-shadows lamp", (gl, ...programs) => {
        frontStage = createFrontStage(gl, programs);
        if (logo) frontStage.logo(logo);
        laid.scene = null;
        go();
        return () => {
          frontStage?.dispose();
          frontStage = null;
        };
      }),
    ];

    const lampBox = (): Rect | null => {
      if (!play) return null;
      const at = jointOf(play.swing);
      const { size } = play.scene.lamp;
      return { left: at.x - size, top: at.y, width: size * 2, height: size * LAMP_HEIGHT };
    };
    const onLamp = (x: number, y: number): boolean => {
      const b = lampBox();
      const more = api.scene()?.phone ? 16 : 6;
      return !!b && x > b.left - more && x < b.left + b.width + more && y > b.top - more && y < b.top + b.height + more;
    };
    const onWall = (x: number, y: number): boolean => {
      const s = api.scene();
      return !!s && onWood(s, x, y);
    };
    /** A finger that goes sideways over the wood throws its shadow there. */
    let stroking = false;
    const leave = () => {
      if (!play || play.held || !play.hand.on) return;
      handAt(play, play.hand.x, play.hand.y, false);
      api.wake();
    };
    document.documentElement.addEventListener("mouseleave", leave);

    return {
      id: "stray-shadows",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const content = sec.querySelector<HTMLElement>("[data-hero-content]");
        const found = content && measureScene(sec, origin, ledge, params.sway);
        if (!found) {
          wall.remove();
          dusk.remove();
          return null;
        }
        if (wall.parentElement !== content) content.prepend(dusk, wall);
        wall.style.left = "0px";
        wall.style.top = `${origin.top - content.getBoundingClientRect().top}px`;
        void load(found.img);
        ground = groundOf(sec);
        return found.scene;
      },
      paint: (s, dpr) => {
        wallDpr = sizeGlCanvas(wall, s.wide, s.height, dpr, s.phone ? 760_000 : WALL_PIXELS);
        view = frontOf(s);
        frontDpr = sizeGlCanvas(front, view.width, view.height, dpr, 1_100_000);
        if (s.through && !s.phone) paintDusk(dusk, s);
        laid.scene = null;
        owed = 2;
      },
      still: composed,
      frame: (now, dt) => {
        if (!ready() || !play) return false;
        // The kit counts a frame after a sleep as a sixtieth; a pendulum has to keep time.
        const real = clock && now > clock ? Math.min(pace ? 0.1 : 60, (now - clock) / 1000) : dt;
        clock = now;
        if (pace) since += real;
        else {
          // It slept: the time is over, but nothing has moved in it.
          play.time += Math.max(0, real - STEP);
          since = Math.min(real, STEP);
        }
        // Slow things look the same at half the pictures.
        if (shown && pace === 1 && since < 0.03) return true;
        let left = since;
        since = 0;
        let next: 0 | 1 | 2 = 0;
        do {
          const step = Math.min(left, STEP);
          next = Math.max(next, stepPlay(play, step)) as 0 | 1 | 2;
          left -= step;
        } while (left > 0.002);
        if (next || pace || owed) draw();
        owed = Math.max(0, owed - 1);
        pace = next;
        if (pace || owed) return true;
        api.wakeIn(nextIn(play) * 1000);
        return false;
      },
      box: lampBox,
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.ink.left + s.ink.width * 0.8, y: s.ink.top - (s.phone ? 26 : 34) };
      },
      cursor: (x, y) => (!shown ? null : onLamp(x, y) ? "grab" : onWall(x, y) ? "pointer" : null),
      onPointer: (p) => {
        if (!play || play.held || touch) return false;
        const on = onWall(p.x, p.y);
        if (!on && !play.hand.on) return false;
        handAt(play, p.x, p.y, on);
        return true;
      },
      onPress: (x, y) => {
        if (!play || !shown) return false;
        if (onLamp(x, y)) {
          grab(play, x, y);
          return true;
        }
        stroking = touch && onWall(x, y);
        return stroking;
      },
      onDrag: (p) => {
        if (!play) return;
        if (play.held) pull(play, p.x, p.y);
        else if (stroking) handAt(play, p.x, p.y, onWall(p.x, p.y));
      },
      onRelease: () => {
        if (!play) return;
        if (play.held) letGo(play);
        if (stroking) handAt(play, play.hand.x, play.hand.y, false);
        stroking = false;
      },
      onClick: (x, y) => {
        if (!play || !shown || !onWall(x, y) || onLamp(x, y)) return false;
        knockOn(play, x, y);
        return true;
      },
      force: {
        gust: () => play && (draught(play), api.wake()),
        calm: () => play && (Object.assign(play, { nextPush: 1e9 }), Object.assign(play.swing, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }), api.wake()),
        stir: () => play && ((play.nextStir = play.time), api.wake()),
        second: () => play && ((play.goes = 1), api.wake()),
        third: () => play && ((play.goes = 2), api.wake()),
      },
      dispose: () => {
        gone = true;
        window.clearTimeout(cutting);
        document.documentElement.removeEventListener("mouseleave", leave);
        unlink.forEach((stop) => stop());
        if (logoEl) logoEl.style.transform = "";
        wall.remove();
        dusk.remove();
      },
    };
  });
}
