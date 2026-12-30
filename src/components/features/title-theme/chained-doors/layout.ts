/** Where the doors stand. Pure. */
import { besideLogo, type LogoLedge, type Rect } from "../kit";
import { FLOOR, SIDE, TOP } from "./doors.glsl";

/** Seen a little from the left and from above. */
export const VIEW = { yaw: -0.12, pitch: 0.06 } as const;
/** Half the canvas, door units: room for the leaves swinging towards us. */
export const SPAN = 1.06;

/** The picture hangs from the hero's right edge and is as big as the hero is high: Rick begins this many hero heights from the right. */
const RICK = 0.96;

export interface DoorsScene {
  body: Rect;
  /** Pixels to a door unit. */
  unit: number;
  /** The square canvas of the doors. */
  side: number;
  left: number;
  top: number;
  /** The flies' canvas, around the doors. */
  air: Rect;
  phone: boolean;
  /** Standing on the title's letters: a phone, or a window too narrow to stand between the title and Rick. */
  perched: boolean;
}
const TALL = TOP - FLOOR;

export function placeDoors(l: LogoLedge, size: number): DoorsScene {
  const free = l.phone ? l.width : l.width - RICK * l.height;
  const put = (share: number, width: number) => besideLogo({ ...l, width }, { aspect: (SIDE * 2) / TALL, share: share * size, phonePx: 84 * size, gap: l.phone ? 0 : 0.13 });
  let at = put(0.355, l.width);
  if (!l.phone && at.rect.left + at.rect.width > free) at = put(0.27, free);
  const { rect } = at;
  const unit = rect.height / TALL;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + TOP * unit;
  const side = unit * 2 * SPAN;
  const m = unit * 0.55;
  const top = Math.max(0, rect.top - m);
  return {
    body: rect,
    unit,
    side,
    left: cx - side / 2,
    top: cy - side / 2,
    air: { left: rect.left - m, top, width: rect.width + 2 * m, height: rect.top + rect.height + 4 - top },
    phone: l.phone,
    perched: at.mode === "on-logo",
  };
}
