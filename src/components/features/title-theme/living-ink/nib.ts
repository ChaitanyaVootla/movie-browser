/** The pen in the visitor's hand: it eases after the pointer and leaves a line whose weight follows speed and slant. */
import { onHer, type InkRoom } from "./layout";
import { nib, type InkLine } from "./line";
import type { Pen } from "./pen";
import { clamp01, mix, type Vec } from "./space";

/** Units between two nodes of the line. */
const GAP = 3.6;

export interface Nib {
  readonly down: boolean;
  press: (p: Vec) => void;
  to: (p: Vec) => void;
  lift: () => void;
  step: (dt: number, room: InkRoom, line: InkLine) => boolean;
  draw: (pen: Pen, line: InkLine) => void;
}

export function createNib(): Nib {
  let at: Vec | null = null;
  let goal: Vec | null = null;
  let r = 3;
  let run = 0;
  let fresh = true;
  return {
    get down() {
      return at !== null;
    },
    press: (p) => {
      at = { ...p };
      goal = { ...p };
      r = 2.6;
      run = 0;
      fresh = true;
    },
    to: (p) => {
      goal = p;
    },
    lift: () => {
      at = null;
      goal = null;
    },
    step: (dt, room, line) => {
      if (!at || !goal) return false;
      const { x: ox, y: oy } = at;
      const k = 1 - Math.exp(-dt * 24);
      at.x += (goal.x - ox) * k;
      at.y += (goal.y - oy) * k;
      const [dx, dy] = [at.x - ox, at.y - oy];
      const l = Math.hypot(dx, dy);
      if (l < 0.02) return true;
      // Slow is heavy, quick is fine, and the nib is broad.
      const speed = l / Math.max(dt, 1e-3);
      const heavy = (room.phone ? 1.35 : 1) * mix(9.6, 4.4, clamp01(speed / 1400)) * mix(0.55, 1.08, nib(dx, dy));
      const v = room.view;
      const steps = Math.min(24, Math.floor((run + l) / GAP));
      for (let i = 1; i <= steps; i++) {
        const s = clamp01((i * GAP - run) / l);
        const [x, y] = [ox + dx * s, oy + dy * s];
        r += (heavy - r) * 0.22;
        if (onHer(room, x, y) || x < v.x0 + 8 || x > v.x1 - 8 || y < v.y0 + 8 || y > v.y1 - 8) fresh = true;
        else {
          line.add(x, y, r * Math.min(1, 0.35 + line.count * 0.05), fresh);
          fresh = false;
        }
      }
      run += l - steps * GAP;
      return true;
    },
    draw: (pen, line) => {
      if (at && line.count && !fresh) pen.bead(at.x, at.y, r * 1.25, 0, 1, 1);
    },
  };
}
