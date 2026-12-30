import { clamp, createRng, devQuery, endWithHero, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, rasterMask, readAlpha, readPixels, relRect, runProp, sizeGlCanvas, viewPicture, whenLinked, type Rect } from "../kit";
import type { Boat } from "./boat";
import { bankY, placeBrook, project, type Brook } from "./brook";
import type { Leg } from "./current";
import { FIGURES, PICTURE, PICTURE_NAME } from "./figures";
import type { PaperBoatParams } from "./params";
import { boatAt, callFleet, createPlay, drag, inSight, letGo, lift, newPage, stepPlay, touchWater, wade, waterAt, type Play } from "./play";
import { createRenderer, PROGRAMS, type Pictures, type Renderer } from "./renderer";
import { findLegs } from "./textures";

/** The text under the title that must stay dry. */
const DRY = "blockquote, [data-testid='ratings-bar'], [data-title-cta]";
const STEP = 1 / 60;
/** With no boat in sight and no hand near, the rain is drawn this often. */
const QUIET = 1 / 30;

export function runPaperBoat(layer: HTMLElement, canvas: HTMLCanvasElement, params: PaperBoatParams): () => void {
  const section = heroOf(layer)?.section;
  const seed = Number(devQuery()?.get("boatSeed")) || randomSeed();
  return runProp<Brook>(layer, (api) => {
    let renderer: Renderer | null = null;
    let pictures: Pictures | null = null;
    let play: Play | null = null;
    let made = "";
    let madeFor: Brook | null = null;
    let dpr = 1;
    let shown = false;
    let owed = 0;
    let lastHand = -1e9;
    let gone = false;
    let logoCopy: HTMLImageElement | null = null;
    let asked: HTMLImageElement | null | undefined;
    let legs: { key: string; at: Leg[] } = { key: "", at: [] };

    const legsOf = (b: Brook): Leg[] => {
      const key = `${b.ink.left}|${b.ink.top}|${b.ink.width}|${b.ink.height}|${!!logoCopy}`;
      if (key !== legs.key) {
        const [w, h] = [Math.max(8, Math.round(b.ink.width)), Math.max(8, Math.round(b.ink.height))];
        legs = { key, at: findLegs(logoCopy && readAlpha(logoCopy, w, h), w, h, b.ink) };
      }
      return legs.at;
    };
    /** Everything the renderer needs is there: lay the evening out for this scene. */
    const ready = (b: Brook): boolean => {
      if (!renderer || !pictures) return false;
      if (made && b === madeFor) return play !== null;
      madeFor = b;
      const key = JSON.stringify([b, dpr]);
      if (key !== made) {
        const sameWater = play && JSON.stringify(play.water.brook) === JSON.stringify(b) && play.water.current.legs === legsOf(b);
        made = key;
        renderer.place(b, dpr);
        if (pictures.logo) pictures.logo.box = b.ink;
        renderer.show(pictures);
        if (!sameWater) play = createPlay(b, legsOf(b), createRng(seed));
      }
      return play !== null;
    };
    const reveal = () => {
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      if (!api.reducedMotion) fadeIn(canvas);
    };
    /** Reduced motion: the first boat beside the title, a moment after it passed. */
    const composed = (b: Brook) => {
      if (!ready(b) || !play || !renderer) return;
      for (let i = 0; i < 100; i++) stepPlay(play, STEP);
      renderer.draw(play);
      made = "";
      reveal();
    };
    const go = () => {
      const b = api.scene();
      if (!b || gone) return;
      if (api.reducedMotion) composed(b);
      else api.wake();
    };

    const unlink = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" }, PROGRAMS, "paper-boat", (gl, ...programs) => {
      renderer = createRenderer(gl, programs);
      made = "";
      go();
      return () => {
        renderer?.dispose();
        renderer = null;
      };
    });
    /** The title's own pixels, then the photograph's when the page shows it. */
    const load = async (photo: HTMLImageElement | null) => {
      if (!section || photo === asked) return;
      asked = photo;
      const logo = heroLogoElement(section);
      const [title, still] = await Promise.all([logoCopy ?? (logo instanceof HTMLImageElement ? loadReadableCopy(logo, "paper-boat") : null), photo && loadReadableCopy(photo, "paper-boat")]);
      if (gone || photo !== asked) return;
      logoCopy = title;
      const mask = photo && rasterMask(960, 540, PICTURE, [{ shapes: FIGURES }]);
      const small = still && readPixels(still, 64, 36);
      pictures = {
        logo: title && { image: title, box: { left: 0, top: 0, width: 1, height: 1 } },
        figures: mask && { data: new Uint8Array(mask.buffer), w: 960, h: 540 },
        photo: small && { data: new Uint8Array(small.buffer), w: 64, h: 36 },
      };
      made = "";
      go();
    };

    const main = (): Boat | null => (play && (play.held ?? play.boats.find((b) => play && inSight(play, b)))) ?? null;
    const boxOf = (b: Boat): Rect => {
      const at = project(play?.water.brook as Brook, b.x, b.h + b.unit * 0.2, b.d);
      const u = b.unit * at.s;
      return { left: at.x - u * 0.88, top: at.y - u * 0.34, width: u * 1.76, height: u * 0.66 };
    };

    return {
      id: "paper-boat",
      maxDpr: 2,
      place: (l, sec, origin) => {
        if (l.width < 280 || l.height < 200) return null;
        const text = Array.from(sec.querySelectorAll(DRY)).map((el) => relRect(el.getBoundingClientRect(), origin));
        const photo = viewPicture(sec, origin, PICTURE_NAME, PICTURE);
        void load(photo?.img ?? null);
        return placeBrook(l, text, photo?.view ?? null, params);
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(canvas, s.width, s.height, ratio, s.phone ? 760_000 : 1_250_000);
        endWithHero(canvas, s.height);
        made = "";
      },
      still: composed,
      frame: (now, dt) => {
        const b = api.scene();
        if (!b || !ready(b) || !play || !renderer) return false;
        owed = Math.min(owed + dt, 0.1);
        const quiet = now - lastHand > 2600 && play.coming.length === 0 && !main();
        if (quiet && owed < QUIET * 0.95 && shown) return true;
        while (owed > STEP * 0.5) {
          const step = Math.min(owed, STEP);
          stepPlay(play, step);
          owed -= step;
        }
        renderer.draw(play);
        reveal();
        return true;
      },
      box: () => {
        const b = main();
        if (b) return boxOf(b);
        const s = api.scene();
        return s && { left: s.drop.from - s.unit * 0.5, top: s.foot - s.unit * 0.5, width: s.unit, height: s.unit * 0.6 };
      },
      onPointer: (p) => {
        if (!play || play.held) return false;
        const dt = clamp((p.movedAt - lastHand) / 1000, 0.004, 0.05);
        if (!wade(play, p.x, p.y, p.vx, p.vy, dt)) return false;
        lastHand = p.movedAt;
        return true;
      },
      onPress: (x, y) => {
        const b = play && boatAt(play, x, y, api.scene()?.phone ? 14 : 6);
        if (!play || !b) return false;
        lift(play, b, x, y);
        lastHand = performance.now();
        return true;
      },
      onDrag: (p) => {
        if (play) drag(play, p.x, p.y);
        lastHand = p.movedAt;
      },
      onRelease: () => {
        if (play) letGo(play);
      },
      onClick: (x, y) => {
        if (!play || !touchWater(play, x, y)) return false;
        lastHand = performance.now();
        return true;
      },
      cursor: (x, y) => (!play ? null : boatAt(play, x, y, 6) ? "grab" : waterAt(play, x, y) ? "pointer" : null),
      clickAt: () => {
        const s = api.scene();
        if (!s) return null;
        const b = main();
        if (!b) return { x: (s.drop.from + s.drop.to) / 2, y: s.foot + 6 };
        const at = project(s, b.x + b.unit * 0.5, 0, b.d + b.unit * 0.5);
        return { x: at.x, y: Math.min(at.y, bankY(s, at.x) - 8) };
      },
      force: {
        page: () => play && newPage(play, api.scene()?.drop.from ?? 0),
        fleet: () => play && callFleet(play),
        soak: () => play?.boats.forEach((b) => (b.wet = 1)),
        damp: () => play?.boats.forEach((b) => (b.wet = 0.6)),
        clear: () => play && Object.assign(play, { boats: [], nextBoat: 1e9 }),
        next: () => play && Object.assign(play, { boats: [], nextBoat: 0 }),
        pour: () => play && Object.assign(play.rain, { to: 1, pace: 2, next: 1e9 }),
      },
      dispose: () => {
        gone = true;
        unlink();
      },
    };
  });
}
