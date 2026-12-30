/** The hero measured for the bat: where it lies, what it hits, where things fly to. */
import { backdropPoint, isPhone, ledgeLevel, lerp, measureBackdrop, NAVBAR_PX, smoothstep, type Circle, type LogoLedge, type Rect } from "../kit";
import { placeBat, type Bat, type Camera, type V3 } from "./layout";
import { edgeOf, faced, keepFor, type Keep } from "./keep";
import { BESIDE, CROWNS, FACES, GAPS, MEN, SIZE } from "./men";
import { REST_ROLL, six } from "./motion";

export interface Spot {
  at: V3;
  size: number;
  kind: number;
  turn: V3;
  /** It may jump this high: not into a face. */
  cap: number;
}
export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  camera: Camera;
  bat: Bat;
  ink: Rect;
  logo: Rect;
  /** The picture on the layer: left, top, width, height. */
  view: readonly [number, number, number, number];
  /** Screen x, y and spread. */
  gaps: V3[];
  crowns: V3[];
  beside: V3 | null;
  faces: Circle[];
  /** Faces hang over the title: how low they come, else null. */
  low: number | null;
  keep: Keep;
  /** The title and the text under it. */
  words: Rect;
  leaves: Spot[];
  /** The mean size of a leaf (half its length). */
  leaf: number;
  /** Nothing hangs lower than this over the text. */
  floor: number;
}
/** How light it is at x: the picture fades to black on the left. */
export const duskAt = (s: Scene, x: number): number => lerp(DUSK, 1, smoothstep(0, 1, x / (s.ink.left + s.ink.width * 0.95)));
export const DUSK = 0.5;

export function buildScene(l: LogoLedge, section: HTMLElement, origin: DOMRect, logo: Rect, size: number): Scene | null {
  const ink = l.ink;
  if (!ink || ink.width < 60) return null;
  const b = measureBackdrop(section, origin);
  const [p, q] = b ? [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)] : [{ x: 0, y: 0 }, { x: l.width, y: l.height }];
  const view = [p.x, p.y, q.x - p.x, q.y - p.y] as const;
  const on = (u: number, v: number): [number, number] => [view[0] + u * view[2], view[1] + v * view[3]];
  const faces: Circle[] = FACES.map(([u, v, r]) => {
    const [x, y] = on(u, v);
    return { x, y, r: r * view[2] };
  });
  const top = (x0: number, x1: number) => ledgeLevel(l.tops, ink, x0, x1, 0) ?? ink.top;
  const phone = isPhone();
  const { camera, bat } = placeBat({ width: l.width, height: l.height, phone, ink, faces, top, ceiling: phone ? 6 : NAVBAR_PX + 4 }, size);
  const seen = ([u, v]: readonly [number, number], spread: number): V3 => {
    const [x, y] = on(u, v);
    return [x, Math.max(12, y), spread * view[2]];
  };
  const inside = (v: V3) => v[0] > 10 && v[0] < l.width - 10;
  const gaps = GAPS.map((g) => seen(g, 0.028)).filter(inside);
  const over = faced(ink, faces) > 0.3 ? faces : null;
  const beside = seen(BESIDE, 0.05);
  const keep = keepFor(camera, six(bat.rest, REST_ROLL), bat.length, { edge: over ? null : edgeOf(MEN, SIZE, view, l.height, l.width + 300), under: over });
  const leaf = Math.min(19, Math.max(11, ink.width * 0.036));
  const [w, bottom] = [ink.width, ink.top + ink.height];
  const spots: Omit<Spot, "cap">[] = [
    { at: [ink.left + w * 0.045, bottom - leaf * 0.5, 0], size: leaf * 1.15, kind: 1, turn: [0.75, 0.3, 1.9] },
    { at: [ink.left + w * 0.1, bottom + leaf * 0.12, 0], size: leaf * 0.85, kind: 3, turn: [0.9, -0.4, -1.1] },
    { at: [ink.left + w * 0.925, bottom - leaf * 0.2, 0], size: leaf * 1.2, kind: 0, turn: [0.7, -0.35, 1.2] },
    { at: [ink.left + w * 0.975, bottom + leaf * 0.1, 0], size: leaf * 0.95, kind: 4, turn: [0.95, 0.4, -1.9] },
    { at: [ink.left + w * 1.03, bottom - leaf * 0.1, 0], size: leaf * 0.8, kind: 2, turn: [0.8, 0.2, 0.5] },
  ];
  const leaves = spots.map((o) => ({ ...o, cap: Math.min(130, ...faces.filter((f) => Math.abs(f.x - o.at[0]) < f.r + 50).map((f) => Math.max(8, o.at[1] - f.y - f.r - o.size * 1.5))) }));
  return {
    width: l.width, height: l.height, phone, camera, bat, ink, logo, view, leaves, leaf,
    gaps: gaps.length ? gaps : [[l.width * 0.7, l.height * 0.12, 20]], crowns: CROWNS.map((k) => seen(k, 0.05)).filter(inside), floor: bottom + leaf,
    faces, low: over ? Math.max(...over.map((f) => f.y + f.r)) : null, beside: inside(beside) ? beside : null, keep, words: { left: ink.left - 20, top: ink.top, width: ink.width + (phone ? 40 : 90), height: l.height - ink.top },
  };
}
