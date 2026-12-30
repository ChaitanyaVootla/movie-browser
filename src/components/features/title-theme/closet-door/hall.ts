/** Where the scare floor in the still is empty: beside the station, or between Sulley's thumb and Mike's cap. */
import type { Rect } from "../kit";

export interface Hall {
  body: Rect;
  /** It rides out to the right: on the left Sulley's face is in the way. */
  right: boolean;
}
/** The station's near post, as a share of the picture's width: right of it stands Sulley. */
export const POST = 0.275;
/** The middle of the gap above Mike's cap, and the top of the cap. */
const GAP = { u: 0.785, v: 0.385 };

/** Pure: null = beside the title is free. Otherwise above the title, left of the station; or, when that is off the page, above Mike. `rig` = lamp and clamp as a share of the door's height. */
export function hangFrom(picture: Rect, door: { left: number; width: number; height: number }, titleTop: number, lintel: number, rig: number): Hall | null {
  const post = picture.left + picture.width * POST;
  if (door.left + door.width <= post + 6) return null;
  const aspect = door.width / door.height;
  const above = Math.min(door.height, (titleTop - 10 - lintel) / (1 + rig));
  const left = post - above * aspect - 8;
  if (left > 40) return { body: { left, top: titleTop - 10 - above, width: above * aspect, height: above }, right: false };
  const floor = picture.top + picture.height * GAP.v - 8;
  const height = Math.min(door.height, (floor - lintel) / (1 + rig) - 14);
  const width = height * aspect;
  return { body: { left: picture.left + picture.width * GAP.u - width / 2, top: floor - height, width, height }, right: true };
}
