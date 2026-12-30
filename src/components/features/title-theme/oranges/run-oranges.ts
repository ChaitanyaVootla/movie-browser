import { besideLogo, clearOf, createGlProp, faceCircles, runProp, sizeGlCanvas, standClear, styleWriter, type FaceSpot, type GlProp, type Rect, type UniformValue } from "../kit";
import { createOrchard, drop, lightOf, MOUTH, nudge, R, stepOrchard, type Orchard } from "./motion";
import { ORANGES_FRAGMENT, PITCH } from "./oranges.glsl";
import type { OrangesParams } from "./params";

interface Scene {
  /** px per world unit. */
  unit: number;
  /** Where the world's origin (the first orange's resting place, on the floor) falls, layer px. */
  x: number;
  floor: number;
  /** The canvas, layer px. */
  view: Rect;
  /** World x where the first orange stops (phones: nearer to the bag). */
  stop: number;
  /** On the letters: no table under it. */
  onLogo: boolean;
}
export interface OrangesParts {
  layer: HTMLElement;
  view: HTMLCanvasElement;
  dark: HTMLElement;
  params: OrangesParams;
}
/** The bag's middle, and the world box that is drawn. */
const BAG_X = MOUTH + 0.58;
const WORLD = { left: -0.72, right: BAG_X + 1.22, top: 1.36, bottom: -0.34 };
/** The bag's far end. */
const END = BAG_X + 0.82;
/** Section width from which the full roll fits between the title and the picture. */
const WIDE = 1400;
/** The bag's height on screen in units: what "size" means here. */
const TALL = 1.17;
/** The shorter roll, for narrow places. */
const SHORT = 0.46;
/** Vito in the still (brow, chin), and the man at his ear. */
const FACES: readonly FaceSpot[] = [
  [0.615, 0.33, 0.135],
  [0.625, 0.58, 0.1],
  [0.37, 0.2, 0.085],
];

export function runOranges({ layer, view, dark, params }: OrangesParts): () => void {
  return runProp<Scene>(layer, (api) => {
    let orchard: Orchard | null = null;
    const dim = styleWriter(dark, "opacity");
    let gl: GlProp | null = null;
    let dpr = 1;
    let drawn = "";

    const fruit = (s: Scene): Orchard => (orchard?.stop === s.stop ? orchard : (orchard = createOrchard(!api.reducedMotion && !orchard, s.stop)));

    const draw = (s: Scene, fine: boolean) => {
      const o = fruit(s);
      const light = lightOf(o);
      const key = `${fine}|${light.toFixed(3)}|${o.sag.toFixed(2)}|${o.oranges.map((a) => `${a.x.toFixed(4)},${a.y.toFixed(4)},${a.z.toFixed(4)}`).join()}`;
      if (key === drawn || !gl) return;
      drawn = key;
      const u: Record<string, UniformValue> = {
        // On a 2x screen one sample is enough while they roll; at 1x the edges would show.
        uFine: fine || dpr < 1.5 ? 1 : 0,
        uUnit: s.unit * dpr,
        uOrigin: [(s.x - s.view.left) * dpr, (s.view.top + s.view.height - s.floor) * dpr],
        uLight: light,
        uBagX: BAG_X,
        uSag: o.sag,
        uFloor: s.onLogo ? 0 : 1,
      };
      o.oranges.forEach((a, i) => {
        u[`uO[${i}]`] = [a.x, a.y, a.z, a.r];
        u[`uM[${i}]`] = a.m;
      });
      gl.draw(u);
      dim(((1 - light) * params.dim).toFixed(3));
    };
    /** Layer px -> world, on the plane through the oranges' middles (z = 0). */
    const world = (s: Scene, x: number, y: number) => ({ x: (x - s.x) / s.unit, y: (s.floor - y) / s.unit / Math.cos(PITCH) });
    const box = (s: Scene): Rect => {
      const left = s.x + (s.stop - R) * s.unit;
      return { left, top: s.floor - TALL * s.unit, width: (END + R - s.stop) * s.unit, height: TALL * s.unit };
    };

    return {
      id: "oranges",
      place: (ledge, section, origin) => {
        const at = besideLogo(ledge, { aspect: (END + R) / TALL, share: 0.3 * params.size, phonePx: 66 * params.size, gap: 0.03 });
        let unit = at.rect.height / TALL;
        let x = at.rect.left + R * unit;
        let floor = at.floor;
        let onLogo = at.mode === "on-logo";
        let stop = 0;
        // Narrower desktops: the picture slides under the bag. A shorter roll and a smaller bag stay clear of the faces.
        if (!onLogo && ledge.width < WIDE) {
          stop = 0.46 * Math.min(1, (WIDE - ledge.width) / 300);
          const left = at.rect.left;
          unit = Math.min(unit, (ledge.width * 0.49 - left) / (END + R - stop));
          x = left + (R - stop) * unit;
        }
        // Phones: above the title is a face. Right of it, on its baseline, is the dark: a shorter roll fits there.
        const right = ledge.ink ? ledge.ink.left + ledge.ink.width : 0;
        const room = ledge.width - right - 5;
        if (onLogo && ledge.ink && room > 104) {
          stop = SHORT;
          unit = Math.min((66 * params.size) / TALL, room / (END + R - stop));
          x = right + 3 + (R - stop) * unit;
          floor = ledge.ink.top + ledge.ink.height;
          onLogo = false;
        }
        // Tablets: his chin is there. Past him, on the same line, is the dark of the room.
        const faces = faceCircles(section, origin, FACES);
        if (!clearOf({ left: x + (stop - R) * unit, top: floor - TALL * unit, width: (END + R - stop) * unit, height: TALL * unit }, faces)) {
          const past = standClear(ledge, { aspect: (END + R - SHORT) / TALL, share: 0.24 * params.size, gap: 0.03, reach: 2, onLetters: 0 }, faces);
          if (!past) return null;
          stop = SHORT;
          unit = past.rect.height / TALL;
          x = past.rect.left + (R - stop) * unit;
          floor = past.floor;
          onLogo = false;
        }
        return {
          unit,
          x,
          floor,
          stop,
          onLogo,
          view: { left: Math.round(x + WORLD.left * unit), top: Math.round(floor - WORLD.top * unit), width: Math.round((WORLD.right - WORLD.left) * unit), height: Math.round((WORLD.top - WORLD.bottom) * unit) },
        };
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(view, s.view.width, s.view.height, ratio);
        view.style.left = `${s.view.left}px`;
        view.style.top = `${s.view.top}px`;
        gl ??= createGlProp(view, ORANGES_FRAGMENT);
        drawn = "";
        draw(s, true);
      },
      still: (s) => draw(s, true),
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        // The first one waits for the picture, so its roll is seen.
        if (gl && !gl.ready && !gl.lost) {
          draw(s, true);
          api.wakeIn(80);
          return false;
        }
        const moving = stepOrchard(fruit(s), dt);
        draw(s, !moving);
        return moving;
      },
      box: () => {
        const s = api.scene();
        return s && box(s);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x + (MOUTH + 0.2) * s.unit, y: s.floor - 0.6 * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const at = world(s, p.x, p.y);
        return nudge(fruit(s), at.x, at.y, p.vx / s.unit);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = box(s);
        if (x < b.left - 14 || x > b.left + b.width + 14 || y < b.top - 14 || y > b.top + b.height + 20) return false;
        return drop(fruit(s));
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 12 || !orchard) return false;
        return nudge(orchard, orchard.oranges[0].x - Math.sign(dy) * 0.1, R, Math.sign(dy) * Math.min(1.6, Math.abs(dy) / 60));
      },
      force: {
        rest: () => {
          orchard = createOrchard(false, orchard?.stop);
          drawn = "";
          api.wake();
        },
        two: () => {
          orchard = createOrchard(false, orchard?.stop);
          drop(orchard);
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
