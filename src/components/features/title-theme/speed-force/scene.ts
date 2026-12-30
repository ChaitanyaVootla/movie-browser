import { backdropPoint, isPhone, measureBackdrop, type LogoLedge, type Point, type Rect } from "../kit";
import { EAR, PAINTED_TRAIL } from "./path";
import { FACE, SUIT_LINES, type Face } from "./suit";

export interface Scene {
  width: number;
  height: number;
  /** The letters' box. */
  ink: Rect;
  /** The whole still in layer space (it may reach past its frame); null until it has loaded. */
  still: Rect | null;
  trail: Point[];
  ear: { x: number; y: number; r: number };
  /** Everything scales with the letters: 1 = the 500 px logo of a desktop. */
  k: number;
  /** The tagline begins just under this. */
  floor: number;
  /** Right edge of the words under the letters. */
  words: number;
  /** The lines of his suit, and his face. */
  suit: Point[][];
  face: Face;
}

/** Measures the hero. The logo's bolt sits at these shares of it. */
export const LOGO_BOLT = { x: 0.448, y: 0.56 };

export function measureScene(ledge: LogoLedge, section: HTMLElement, origin: DOMRect): Scene | null {
  const { width, height, ink } = ledge;
  if (!ink) return null;
  const b = measureBackdrop(section, origin);
  let still: Rect | null = null;
  if (b) {
    const [p, q] = [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)];
    still = { left: p.x, top: p.y, width: q.x - p.x, height: q.y - p.y };
  }
  // Before the picture has loaded: where the page will put it.
  const at = still ?? (isPhone() ? { left: 0, top: 0, width, height: (width * 9) / 16 } : { left: width - (height * 16) / 9, top: 0, width: (height * 16) / 9, height });
  const on = (u: number, v: number): Point => ({ x: at.left + u * at.width, y: at.top + v * at.height });
  return {
    width,
    height,
    ink,
    still,
    trail: PAINTED_TRAIL.map(([u, v]) => on(u, v)),
    ear: { ...on(EAR.u, EAR.v), r: EAR.r * at.width },
    k: ink.width / 500,
    floor: ink.top + ink.height * 1.24,
    words: Math.min(width, ink.left + ink.width * 1.28),
    suit: SUIT_LINES.map((line) => line.map(([u, v]) => on(u, v)).filter((p) => p.y < height - 6)),
    face: { ...on(FACE.u, FACE.v), rx: FACE.ru * at.width, ry: FACE.rv * at.height },
  };
}

/** Where a press, a click or a drag is meant for him: everywhere but on the words. */
export const inPlay = (s: Scene, x: number, y: number): boolean => x > 0 && y > 0 && x < s.width && y < s.height && (y < s.floor || x > s.words);
