/** Photon fire: which way her light streams, and where it gathers. Pure. */
import type { Point } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "10csMIye4Vmr5lJpx3cdmMN8FOT";

/** Her hair and shoulders, in shares of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.47, 0.03], [0.437, 0.056], [0.42, 0.13], [0.39, 0.153], [0.352, 0.23], [0.336, 0.28], [0.328, 0.35], [0.312, 0.44], [0.332, 0.5], [0.344, 0.57], [0.375, 0.604],
  [0.437, 0.6], [0.453, 0.68], [0.406, 0.75], [0.344, 0.82], [0.32, 0.9], [0.308, 1.04], [0.8, 1.04], [0.78, 0.83], [0.75, 0.68], [0.69, 0.61], [0.66, 0.6], [0.75, 0.5],
  [0.773, 0.46], [0.75, 0.32], [0.7, 0.24], [0.67, 0.18], [0.61, 0.11], [0.56, 0.04], [0.515, 0.015],
];

type Way = readonly [Point, Point, Point, Point];

export interface PhotonScene extends SurfaceScene {
  /** The gold stream out of her hair and the blue one from her shoulder: curves from her to the far end. */
  gold: Way;
  blue: Way;
  /** How far a stream spreads, css px. */
  wide: number;
  /** Where a bolt leaves her. */
  hand: Point;
  /** Full power: a star behind the title. */
  star: Point & { r: number };
  /** From here to there our copy of the still goes over into the page's own, css px. */
  seam: readonly [number, number];
}

export function placePhoton(s: SurfaceScene): PhotonScene {
  const at = (u: number, v: number): Point => ({ x: s.still.left + u * s.still.width, y: s.still.top + v * s.still.height });
  const { left, top, width, height } = s.ink;
  const [right, bottom] = [left + width, top + height];
  const star = { x: left + width * 0.52, y: top + height * 0.52, r: s.phone ? width * 0.42 : width * 0.44 };
  if (s.phone) {
    // The picture is on top: her light falls down to the title and runs out on both sides of it.
    return {
      ...s, star, wide: 210, hand: at(0.36, 0.6),
      gold: [at(0.36, 0.3), at(0.1, 0.2), { x: -20, y: top + height * 0.1 }, { x: s.width * 0.9, y: bottom + 6 }],
      blue: [at(0.38, 0.66), at(0.3, 0.98), { x: s.width * 0.6, y: top + height * 0.4 }, { x: s.width + 60, y: top - 10 }],
      seam: [s.width * 2, s.width * 3],
    };
  }
  const tablet = s.width < 1000;
  return {
    ...s, star, wide: s.height * (tablet ? 0.62 : 0.86), hand: at(0.36, 0.62),
    gold: [at(0.42, 0.24), { x: right + (at(0.34, 0).x - right) * 0.35, y: top * 0.02 }, { x: left + width * 0.62, y: top * 0.5 }, { x: -110, y: top * 0.72 }],
    blue: [at(0.4, 0.62), { x: right + (at(0.34, 0).x - right) * 0.3, y: bottom + (s.height - bottom) * 0.55 }, { x: left + width * 0.7, y: top + height * 0.62 }, { x: -110, y: bottom + 6 }],
    seam: tablet ? [at(0.5, 0).x, at(0.62, 0).x] : [at(0.3, 0).x, at(0.42, 0).x],
  };
}
