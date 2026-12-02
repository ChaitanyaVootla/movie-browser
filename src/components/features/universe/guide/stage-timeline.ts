/**
 * The sand stage's script, as a pure function of scroll progress `p` (0 when the
 * stage pins, 1 when it lets go). Three stops are held; between two stops the
 * grains are loose and a sandworm crosses the screen.
 *
 *   0.00 to 0.20  stop 1 held
 *   0.20 to 0.44  crossing, left to right
 *   0.44 to 0.60  stop 2 held
 *   0.60 to 0.84  crossing, right to left
 *   0.84 to 1.00  stop 3 held
 */
const CROSSINGS: readonly { from: number; to: number }[] = [
  { from: 0.2, to: 0.44 },
  { from: 0.6, to: 0.84 },
];

/** Fractions of one crossing. */
const PANEL_OUT = 0.12;
const HOMES_IN = 0.6;
const PANEL_IN = 0.72;

export const STOP_COUNT = CROSSINGS.length + 1;

export interface StageState {
  /** Shape the grains are held to; -1 while they are loose. */
  shape: number;
  /** Panel on show; -1 while the worm has the stage to itself. */
  panel: number;
  /** How far the worm is through its crossing, 0 to 1; -1 when there is no worm. */
  worm: number;
  /** 1 = left to right, -1 = right to left. Also the way the loose sand blows. */
  direction: 1 | -1;
}

export function stageState(p: number): StageState {
  for (const [index, crossing] of CROSSINGS.entries()) {
    const direction = index % 2 === 0 ? 1 : -1;
    if (p <= crossing.from) return { shape: index, panel: index, worm: -1, direction };
    if (p < crossing.to) {
      const t = (p - crossing.from) / (crossing.to - crossing.from);
      return {
        shape: t >= HOMES_IN ? index + 1 : -1,
        panel: t < PANEL_OUT ? index : t >= PANEL_IN ? index + 1 : -1,
        worm: t,
        direction,
      };
    }
  }
  const last = CROSSINGS.length;
  return { shape: last, panel: last, worm: -1, direction: last % 2 === 0 ? 1 : -1 };
}
