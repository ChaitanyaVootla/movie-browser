/** Where everything is in the hero: the letters it stands on, what must stay free, where the web goes. */
import {
  backdropPoint, circleHitsRect, clamp, heroControls, inflateRect, measureBackdrop, rectContains, relRect, type Circle, type LogoLedge, type Point, type Rect,
} from "../kit";
import { PANE, type Ground } from "./animal";
import type { World } from "./mind";
import type { OrbPlan } from "./orb";
import type { SpiderParams } from "./params";
import type { Glow } from "./silk-draw";
import type { V3 } from "./vec";

export interface SpiderScene {
  world: World;
  ink: Rect;
  width: number;
  height: number;
  phone: boolean;
  glow: Glow;
  eye: V3;
}
/** In the still, as shares of the picture: his head, and the brightest glass. */
const FACE = [0.4, 0.35, 0.11] as const;
const GLOW = [0.177, 0.463] as const;
/** The letters stand this far before the glass, body lengths. */
const RAISED = 0.045;

/** The letters as ground: a foot takes hold of an edge when one is near. Hero px y down in, world y up out. */
export function letterGround(ink: Rect, alpha: ArrayLike<number>, w: number, h: number, size: number): Ground {
  const sx = w / ink.width;
  const on = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && alpha[j * w + i] > 128;
  const edge = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j) && !(on(i - 1, j) && on(i + 1, j) && on(i, j - 1) && on(i, j + 1))) edge[j * w + i] = 1;
  return {
    z: (x, y) => (on(Math.floor((x - ink.left) * sx), Math.floor((-y - ink.top) * sx)) ? RAISED * size : 0),
    hold: (x, y, r) => {
      const [ci, cj, cr] = [(x - ink.left) * sx, (-y - ink.top) * sx, r * sx];
      if (ci < -cr || cj < -cr || ci > w + cr || cj > h + cr) return { x, y };
      let near = cr * cr;
      let best = { x, y };
      for (let j = Math.max(0, Math.floor(cj - cr)); j <= Math.min(h - 1, cj + cr); j++) for (let i = Math.max(0, Math.floor(ci - cr)); i <= Math.min(w - 1, ci + cr); i++) {
        if (!edge[j * w + i]) continue;
        const d = (i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2;
        if (d < near) {
          near = d;
          best = { x: ink.left + (i + 0.5) / sx, y: -(ink.top + (j + 0.5) / sx) };
        }
      }
      return best;
    },
  };
}

/**
 * The web's long threads: two on the letters, the others on the glass round the title's corner; in order round the hub.
 * `x` = where the hub goes (else over the title's end), `until` = the web ends before this (a face).
 */
export function planOrb(ink: Rect, size: number, width: number, phone: boolean, x?: number, until = width - 4): OrbPlan | null {
  const right = ink.left + ink.width;
  const roof = phone ? 6 : 68;
  const lift = phone ? 1.6 : 1.16;
  const hub = { x: x ?? right + (phone ? -0.35 : 0.62) * size, y: Math.max(roof + 0.95 * size, ink.top - lift * size) };
  if (hub.y > ink.top - 0.7 * size) return null;
  const at = (dx: number, dy: number): Point => ({ x: clamp(hub.x + dx * size, 4, Math.min(width - 4, until)), y: clamp(hub.y + dy * size, roof, ink.top + 0.4 * size) });
  const end = Math.min(right - 0.08 * size, hub.x + 0.75 * size);
  return {
    hub,
    moorings: [
      at(1.9, phone ? 1.35 : 1.0),
      { x: end, y: ink.top + 0.12 * size },
      { x: Math.max(ink.left + 4, end - (phone ? 2.1 : 1.77) * size), y: ink.top + 0.05 * size },
      at(-1.95, -0.85),
      at(0.12, phone ? -2 : -1.6),
      at(1.85, phone ? -1.1 : -0.8),
    ],
  };
}

export function placeSpider(ledge: LogoLedge, section: HTMLElement, layer: HTMLElement, origin: DOMRect, params: SpiderParams): SpiderScene | null {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.55, width: width * 0.3, height: 38 };
  const size = params.size * (phone ? 44 : clamp(Math.min(height * 0.15, width * 0.09), 60, 104));
  const right = ink.left + ink.width;
  const words: Rect[] = [];
  for (const el of Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar']"))) {
    const r = relRect(el.getBoundingClientRect(), origin);
    if (r.width > 4 && r.height > 4) words.push(r);
  }
  words.push(...heroControls(section, layer, origin));
  const busy = words.map((r) => inflateRect(r, 7));
  const picture = measureBackdrop(section, origin);
  const faces: Circle[] = [];
  let glow: Glow = { x: right + size, y: ink.top - size * 0.5, reach: size * 3.4 };
  if (picture) {
    const wide = backdropPoint(picture, 1, 0).x - backdropPoint(picture, 0, 0).x;
    const f = backdropPoint(picture, FACE[0], FACE[1]);
    faces.push({ x: f.x, y: f.y, r: FACE[2] * wide * (phone ? 1.25 : 1) });
    if (!phone) {
      const g = backdropPoint(picture, GLOW[0], GLOW[1]);
      glow = { x: clamp(g.x, 0, width), y: g.y, reach: wide * 0.26 };
    }
  }
  const blocked = (x: number, y: number) =>
    x < 6 || x > width - 6 || y < (phone ? 4 : 66) || y > height - 6 || busy.some((r) => rectContains(r, x, y)) || faces.some((c) => Math.hypot(c.x - x, c.y - y) < c.r * 0.8);
  /** A place for the whole body with its legs in. */
  const roomy = (p: Point) => {
    const box = { left: p.x - 0.75 * size, top: p.y - 0.75 * size, width: 1.5 * size, height: 1.5 * size };
    const inside = p.x > size && p.x < width - 0.9 * size && p.y > (phone ? 0.9 * size : 66 + 0.75 * size) && p.y < height - size;
    return inside && !faces.some((c) => circleHitsRect(c, box)) && !busy.some((r) => r.left < box.left + box.width && r.left + r.width > box.left && r.top < box.top + box.height && r.top + r.height > box.top);
  };
  const clearOfFaces = (p: Point) => !faces.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < c.r + 0.8 * size);
  // The end of the title; where a face is there, further left over the letters.
  const seats: Point[] = phone
    ? [{ x: Math.min(right + 0.3 * size, width - 1.2 * size), y: ink.top - 0.85 * size }]
    : [
        { x: Math.min(right + 1.02 * size, width - 1.3 * size), y: ink.top - 0.32 * size },
        ...[0.8, 0.62, 0.45, 0.3].map((k) => ({ x: ink.left + ink.width * k, y: ink.top - 0.92 * size })),
      ];
  const seat = phone ? 0 : Math.max(0, seats.findIndex(clearOfFaces));
  const home = { ...seats[seat], heading: phone ? -1.2 : -1.95 };
  const top = ink.top - 0.72 * size;
  const spots = [
    { x: right - 0.55 * size, y: top }, { x: right - 1.7 * size, y: top }, { x: right - 2.7 * size, y: top },
    { x: home.x + 1.5 * size, y: home.y - 0.85 * size }, { x: home.x + 0.35 * size, y: home.y - 1.7 * size }, { x: home.x - 1.3 * size, y: home.y - 1.45 * size },
    { x: home.x + 1.35 * size, y: home.y + 0.7 * size }, { x: home.x + 0.5 * size, y: home.y + 1.6 * size },
  ].filter(roomy);
  return {
    ink, width, height, phone, glow,
    eye: [home.x + 1.5 * size, -home.y - 3.6 * size, 13 * size],
    world: {
      size, home, spots, blocked,
      ground: PANE,
      floor: (x) => {
        const over = busy.filter((r) => x > r.left - 0.6 * size && x < r.left + r.width + 0.6 * size && r.top > ink.top);
        return Math.min(height - 4, ...over.map((r) => r.top));
      },
      orb: planOrb(ink, size, width, phone, seat ? home.x : undefined, faces[0] && !phone && faces[0].x > home.x ? faces[0].x - faces[0].r * 0.75 : undefined),
      gap: params.stir,
    },
  };
}
