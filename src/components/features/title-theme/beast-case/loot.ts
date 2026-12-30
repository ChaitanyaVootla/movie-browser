/** The C of FANTASTIC: silver, shiny, and only as safe as the title is tall. A thing that can be tugged, taken, pocketed and thrown back. */
import { clamp, stepSpring, type Rect, type Spring } from "../kit";

/** The letter in shares of the logo's box: what is drawn, and the hole it leaves (a little wider). */
export const LETTER = { logo: "fdNIgUPYr7infIXXhtZZVKm0a9x", box: [0.717, 0, 0.814, 0.24], hole: [0.7165, -0.02, 0.8155, 0.25] } as const;

export interface Loot {
  /** Middle, layer px (y down); turned; size against its place in the title. */
  x: number;
  y: number;
  turn: number;
  size: number;
  /** 1 = seen. */
  seen: number;
  state: "home" | "tugged" | "held" | "pocket" | "flying";
  vx: number;
  vy: number;
  spin: number;
  /** Comes home: 0..1. */
  t: number;
  from: readonly [number, number, number];
  /** Shines after it snapped back. */
  glint: number;
  wobble: Spring;
}
export const createLoot = (): Loot => ({ x: 0, y: 0, turn: 0, size: 1, seen: 1, state: "home", vx: 0, vy: 0, spin: 0, t: 0, from: [0, 0, 0], glint: 0, wobble: { x: 0, v: 0 } });

export const letterBox = (ink: Rect): Rect => {
  const [l, t, r, b] = LETTER.box;
  return { left: ink.left + l * ink.width, top: ink.top + t * ink.height, width: (r - l) * ink.width, height: (b - t) * ink.height };
};
/** Thrown out of the case: a high turn through the air, then home into the title. */
export function throwHome(l: Loot, x: number, y: number): void {
  Object.assign(l, { state: "flying", x, y, from: [x, y, l.turn], t: 0, seen: 1, size: 0.6 });
}
/** One step; returns true in the step in which it snaps into place. */
export function stepLoot(l: Loot, home: { x: number; y: number }, dt: number): boolean {
  l.glint = Math.max(0, l.glint - dt * 1.1);
  if (l.state === "flying") {
    l.t = Math.min(1, l.t + dt / 0.85);
    const e = l.t < 0.5 ? 2 * l.t * l.t : 1 - 2 * (1 - l.t) ** 2;
    const high = Math.max(60, Math.abs(home.x - l.from[0]) * 0.34);
    l.x = l.from[0] + (home.x - l.from[0]) * e;
    l.y = l.from[1] + (home.y - l.from[1]) * e - high * 4 * e * (1 - e);
    l.turn = (1 - l.t) * (l.from[2] - 11);
    l.size = clamp(0.6 + l.t, 0.6, 1.12) - 0.12 * Math.max(0, l.t - 0.8) * 5;
    if (l.t < 1) return false;
    Object.assign(l, { state: "home", x: home.x, y: home.y, turn: 0, size: 1, glint: 1, wobble: { x: 0.16, v: 4 } });
    return true;
  }
  if (l.state === "home") {
    stepSpring(l.wobble, 0, dt, 5, 0.22);
    Object.assign(l, { x: home.x, y: home.y, turn: l.wobble.x, size: 1, seen: 1 });
  }
  return false;
}
export const lootStirs = (l: Loot): boolean => l.state !== "home" || l.glint > 0.01 || Math.abs(l.wobble.x) > 0.002 || Math.abs(l.wobble.v) > 0.03;

/** Takes the letter out of the page's own logo (and puts it back): the page keeps its picture, only a hole is masked into it. */
export function createHole(img: HTMLElement): { set: (open: boolean) => void; rehearse: () => void } {
  let now = false;
  const keys = ["maskImage", "maskSize", "maskPosition", "maskRepeat", "maskComposite"] as const;
  const cut = ([l, t, r, b]: readonly [number, number, number, number]) => {
    const [w, h] = [r - l, b - t];
    img.style.maskImage = "linear-gradient(#000 0 0), linear-gradient(#000 0 0)";
    img.style.maskSize = `${w * 100}% ${h * 100}%, 100% 100%`;
    img.style.maskPosition = `${(l / (1 - w)) * 100}% ${(t / (1 - h)) * 100}%, 0 0`;
    img.style.maskRepeat = "no-repeat";
    img.style.maskComposite = "exclude";
  };
  const mend = () => {
    for (const k of keys) img.style[k] = "";
  };
  return {
    set(open) {
      if (open === now) return;
      now = open;
      if (open) cut(LETTER.hole);
      else mend();
    },
    /** The browser's first mask takes it a tenth of a second: a pinhole in an empty corner, while nobody plays. */
    rehearse() {
      if (now) return;
      cut([0, 0, 0.01, 0.01]);
      window.setTimeout(() => {
        if (!now) mend();
      }, 150);
    },
  };
}
/** The letter's own pixels, cut out of a readable copy of the logo. */
export function cutLetter(logo: HTMLImageElement): HTMLCanvasElement {
  const [l, t, r, b] = LETTER.box;
  const [w, h] = [logo.naturalWidth, logo.naturalHeight];
  const c = document.createElement("canvas");
  c.width = Math.round((r - l) * w);
  c.height = Math.round((b - t) * h);
  c.getContext("2d")?.drawImage(logo, l * w, t * h, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}
