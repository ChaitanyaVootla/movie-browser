/** The space both shaders share: the glass ball, its stand and the shelf, seen from a little above. */
import { rotation } from "../kit";

export const BALL = { y: 0.28, r: 0.72 };
/** The shelf's top. The body runs from here to the top of the ball: 2 units. */
export const SHELF_Y = -1;
export const PITCH = 0.17;
export const YAW = 0.42;
export const CAM = 5;
/** Units from the middle to the top of the canvases are 1 / ZOOM. */
export const ZOOM = 0.72;
/** The stand's canvas is this much wider than high: the shelf runs out of it into the dark. */
export const WIDE = 2.5;

export const TURN = rotation(YAW, PITCH);
/** The ball's middle after the tilt. */
export const BALL_AT: [number, number, number] = [0, BALL.y * Math.cos(PITCH), BALL.y * Math.sin(PITCH)];
/** The ball on screen, in units: middle (y up) and radius, with the lens. */
export function ballOnScreen(): { y: number; r: number } {
  const d = CAM - BALL_AT[2];
  return { y: (BALL_AT[1] * CAM) / d, r: (BALL.r * CAM) / Math.sqrt(d * d - BALL.r * BALL.r) };
}
