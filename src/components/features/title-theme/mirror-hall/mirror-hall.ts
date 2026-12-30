/** John Wick: Chapter 2: the hall of mirrors goes on; title and picture come back in it again and again. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { FINGER_MS, type HandAt } from "../one-way-glass/hand-at";
import { hallFor, PANES } from "./hall";
import { MATERIAL } from "./material";

/** Where the visitor's hand is; the layer keeps it up to date. */
export const HAND: HandAt = { x: 0, y: 0, here: false, at: 0 };

const ease = (k: number) => k * k * (3 - 2 * k);

function play({ scene: s, time, rng, now }: Stage): Play {
  const h = hallFor(s.width, s.height, s.ink, s.still, s.people, s.phone);
  const K = s.phone ? 0.6 : clamp(s.height / 540, 0.72, 1.2);
  const panes = h.panes.map((p) => ({ ...p, at: p.turn, spin: 0, want: p.turn, z0: p.z, x0: p.x }));
  const glow = panes.map(() => 1);
  const cracks = [0, 1].map(() => ({ of: -1, u: 0, y: 0, r: 1, much: 0, id: 0 }));
  let [next, line, show, drawn] = [0, 0, 0, -9];

  /** The pane the ray of sight through a point meets first; else the nearest one beside it. */
  const paneAt = (x: number, y: number) => {
    let best = { i: 0, u: 0, y: 0, t: 1e9, off: 1e9 };
    panes.forEach((p, i) => {
      const [rx, rz] = [x - h.eye.x, h.far];
      const [dx, dz] = [Math.cos(p.at), Math.sin(p.at)];
      const [ox, oz] = [p.x - h.eye.x, p.z];
      const det = rx * dz - rz * dx;
      if (Math.abs(det) < 1e-3) return;
      const t = (ox * dz - oz * dx) / det;
      const u = -(ox * rz - oz * rx) / det;
      if (t <= 0) return;
      const off = Math.max(0, Math.abs(u) - p.half);
      if (off < best.off - 1 || (off <= best.off + 1 && t < best.t)) best = { i, u: clamp(u, -p.half * 0.86, p.half * 0.86), y: (y - h.eye.y) * t, t, off };
    });
    return best;
  };
  const crack = (x: number, y: number, r: number) => {
    const p = paneAt(x, y);
    const c = cracks[next % 2];
    const id = ++next;
    Object.assign(c, { of: p.i, u: p.u, y: clamp(p.y, h.top * 0.8, h.floor * 0.8), r: r * p.t, id, much: 0.4 });
    time.over(0.16, (k) => c.id === id && (c.much = 0.4 + 0.6 * k));
    // A new sheet of glass: the splinters lie down again.
    time.over(1.6, (k) => c.id === id && (c.much = 1 - ease(k)), 7);
    panes[p.i].spin += (p.u > 0 ? -1 : 1) * 0.5;
    return p.i;
  };

  const lineUp = () => {
    const mine = ++show;
    const only = (run: (t: number) => void) => (t = 1) => void (mine === show && run(t));
    // While they turn, each cracked one gets its new sheet.
    cracks.forEach((c) => {
      const was = c.much;
      c.id = ++next + 1;
      time.over(0.5, (k) => (c.much = was * (1 - ease(k))), 0.25);
    });
    next += next % 2;
    // Each makes one whole turn on its foot, one after the other, and stops square to us in one row.
    panes.forEach((p, i) => {
      const from = p.at;
      const way = Math.PI * (i % 2 ? -1 : 1) - from;
      time.over(1.35, only((t) => {
        p.at = from + way * ease(t);
        p.spin = 0;
        if (t === 1) p.at = 0;
      }), 0.12 * i);
    });
    time.over(1.5, only((t) => (line = ease(t))), 0.35);
    time.over(1.7, only((t) => (line = 1 - ease(t))), 4.2);
    time.after(4.3, only(() => panes.forEach((p, i) => (p.spin += i % 2 ? 1.2 : -1.2))));
  };

  return {
    stroke: ({ from, to, speed }) => {
      drawn = now();
      if (line > 0.02) return;
      const p = panes[paneAt(from.x, from.y).i];
      // The hand takes the pane by the edge: where it goes, the glass turns.
      p.spin += clamp((to.x - from.x) * 0.055, -1.1, 1.1) * (speed > 1500 ? 1.4 : 1);
    },
    click: (go, x, y) => {
      if (go === 1) crack(x, y, 120 * K);
      else if (go === 2) {
        const i = crack(x, y, 170 * K);
        panes.forEach((p, j) => time.after(0.09 * Math.abs(i - j), () => (p.spin += (j % 2 ? -1 : 1) * (j === i ? 4.5 : 2.6))));
      } else lineUp();
    },
    alone: (n) => {
      if (line > 0) return;
      panes.forEach((p, i) => time.after(0.22 * (n % 2 ? i : PANES - i), () => (p.spin += (i % 2 ? -1 : 1) * (0.62 + 0.3 * rng()))));
    },
    step: (dt) => {
      const here = HAND.here && HAND.x < h.end && performance.now() - HAND.at < (s.phone ? FINGER_MS : 1e9);
      const over = here && line < 0.02 ? paneAt(HAND.x, HAND.y).i : -1;
      let moves = false;
      panes.forEach((p, i) => {
        // Under the hand it leans a little towards it.
        p.want = p.turn + (i === over ? clamp((HAND.x - h.eye.x - ((p.x - h.eye.x) * h.far) / p.z) / (90 * K), -1, 1) * 0.05 : 0);
        if (line < 1) {
          const pull = 1 - line;
          p.spin += ((p.want - p.at) * 7.5 * pull - p.spin * 1.5) * dt;
          p.at += p.spin * dt;
        }
        if (Math.abs(p.spin) > 0.004 || Math.abs(p.want - p.at) > 0.004) moves = true;
      });
      return moves && line < 1 ? true : now() - drawn < 0.1;
    },
    values: () => {
      const low = s.ink.top + s.ink.height;
      const wall = h.far * 1.6;
      // In the row the eye rises and steps left: the copies run up and away beside the title.
      const to = s.phone ? { x: s.width * 0.5, y: s.ink.top - 60 } : { x: Math.max(h.end - 50, s.ink.left + s.ink.width), y: Math.min(h.eye.y, 34 * K) };
      const eye = { x: h.eye.x + (to.x - h.eye.x) * line, y: h.eye.y + (to.y - h.eye.y) * line };
      const wide = (s.phone ? s.width * 1.3 : h.end * 1.5) / PANES;
      return {
        uEye: [eye.x, eye.y, h.far], uHall: [h.top, h.floor + h.eye.y - eye.y, h.back + (h.far - 2 - h.back) * line, K], uGlow: glow,
        uPane: panes.flatMap((p, i) => {
          // In one row they stand edge to edge.
          const x = eye.x + (((s.phone ? s.width / 2 : h.end * 0.5) - eye.x) * wall) / h.far + (i - (PANES - 1) / 2) * wide * 1.02;
          return [p.x + (x - p.x) * line, p.z + (wall - p.z) * line, p.half + (wide / 2 - 5 * K - p.half) * line, p.at];
        }),
        uCrack: cracks.flatMap((c) => [c.u, c.y, c.r, c.much]), uCrackOf: cracks.map((c) => c.of), uShade: line,
        uCalm: s.phone ? [low - 6, low + 30, s.width * 2, s.width * 3] : [low - 10 * K, low + 70 * K, h.end * 0.62, h.end * 1.2],
        uEnd: s.phone ? [s.width * 3, s.width * 2, s.ink.top - 90, s.ink.top - 10] : [h.end + 40 * K, h.end - 150 * K, 0, 1],
      };
    },
  };
}

export const MIRROR_HALL: SurfaceSpec = {
  id: "mirror-hall", picture: "y7CjRFHTVV5bYeu7jMv36u6AiFW",
  // He with his arms and the gun; the one behind him in the frames.
  people: [[0.415, 0.24], [0.47, 0.14], [0.49, 0.08], [0.53, 0.09], [0.55, 0.2], [0.59, 0.27], [0.595, 0.5], [0.58, 0.64], [0.575, 1], [0.44, 1], [0.45, 0.66], [0.43, 0.6], [0.455, 0.35], [0.415, 0.3]],
  material: MATERIAL,
  uniforms: { uEye: "vec3", uHall: "vec4", uPane: `vec4[${PANES}]`, uGlow: `float[${PANES}]`, uCrack: "vec4[2]", uCrackOf: "float[2]", uShade: "float", uCalm: "vec4", uEnd: "vec4" },
  letters: "mine", heal: 1, rim: 0, alone: [0.4, 21, 32], follow: true,
  area: (s) => {
    if (s.phone) return { left: 0, top: Math.max(0, s.ink.top - 95), width: s.width, height: s.height };
    const h = hallFor(s.width, s.height, s.ink, s.still, s.people, false);
    return { left: 0, top: 0, width: Math.min(s.width, Math.max(h.end + 45, s.ink.left + s.ink.width + 60)), height: s.height };
  },
  play,
};
