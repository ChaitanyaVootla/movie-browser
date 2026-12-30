/** The Godfather Part II: every letter of the title hangs on strings, and somebody up there holds them. The third click lets go. */
import type { Rect } from "../kit/geometry";
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import type { SurfaceScene } from "../kit/surface/measure";
import type { Move } from "../nailed-door/aside";
import { Marionettes, type Block, type Line, type Place } from "./marionettes";
import { MATERIAL, UNIFORMS } from "./material";
import { PIECES, WIDE } from "./pieces";

const ease = (t: number) => t * t * (3 - 2 * t);
/** The chair begins here, in shares of the still. */
const CHAIR = 0.21;

const placeOf = (s: SurfaceScene): Place => {
  const k = s.ink.width / WIDE;
  return { left: s.ink.left, top: s.ink.top, k, above: s.phone ? s.ink.top - 120 * k : Math.min(-26, s.ink.top - 130 * k), floor: s.ink.top + 214 * k };
};

const { rows, which, mid } = (() => {
  const [r, w, m]: [number[], number[], number[]] = [[], [], []];
  for (const p of PIECES) {
    const [l, t, right, b] = p.box;
    w.push(r.length / 3, p.rows.length, (right - l) / 2, (b - t) / 2);
    m.push((l + right) / 2, (t + b) / 2);
    r.push(...p.rows.flat());
  }
  return { rows: r, which: w, mid: m };
})();

function play({ scene: s, time, rng, now }: Stage): Play {
  const at = placeOf(s);
  const { k } = at;
  const troupe = new Marionettes(at, rng);
  const { blocks } = troupe;
  let heldAt = -9;
  let busy = 0;

  /** Somebody up there moves a finger. */
  const finger = (b: Block, left: number, right: number, delay: number, up: number, stay: number, down: number) => {
    const goal = [left * k, right * k];
    const from = [0, 0];
    time.over(up, (t) => b.strings.forEach((l, i) => {
      if (t === 0) from[i] = l.lift;
      l.lift = from[i] + (goal[i] - from[i]) * ease(t);
    }), delay);
    time.over(down, (t) => b.strings.forEach((l, i) => (l.lift = goal[i] * (1 - ease(t)))), delay + up + stay);
  };
  const hold = (seconds: number) => {
    busy++;
    time.after(seconds, () => busy--);
  };
  const letGo = (l: Line, x: number) => {
    if (l.held) [l.hum, l.age] = [clamp((x - (l.ax + l.px) / 2) * 0.5, -16, 16) * k, 0];
    l.held = null;
  };
  /** Where a string is at this height. */
  const atHeight = (l: Line, y: number) => l.ax + (l.px - l.ax) * clamp((y - at.above) / (l.py - at.above), 0, 1);

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      heldAt = now();
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (12 * k)));
      const strong = Math.min(1, speed / 900);
      for (const b of blocks) {
        let touched = false;
        for (let i = 1; i <= steps && !touched; i++) {
          const [x, y] = [from.x + (dx * i) / steps, from.y + (dy * i) / steps];
          touched = Math.abs(x - b.x) < b.w / 2 + 9 * k && Math.abs(y - b.y) < b.h / 2 + 6 * k;
          if (touched) {
            const [vx, vy] = [clamp(dx * 24, -760, 760) * (0.35 + 0.65 * strong), clamp(dy * 20, -900, 420) * (0.35 + 0.65 * strong)];
            // It is carried along, not shot away.
            troupe.hit(b, x, y, clamp(vx - b.vx * 0.5, -620, 620) * 0.5, clamp(vy - b.vy * 0.5, -700, 300) * 0.5);
          }
        }
        for (const l of b.strings) {
          if (to.y > l.py - 8 * k && !l.held) continue;
          const [x0, x1] = [from.x - atHeight(l, from.y), to.x - atHeight(l, to.y)];
          if (l.held) {
            if (to.y > l.py - 6 * k || Math.abs(x1) > 62 * k) letGo(l, to.x);
            else l.held = { x: to.x, y: Math.max(at.above + 8, to.y) };
          } else if (x0 * x1 <= 0 && dx !== 0) {
            if (Math.abs(x1) > 40 * k) {
              // Too fast to hold: it is plucked.
              [l.hum, l.age] = [Math.sign(dx) * 13 * k, 0];
              troupe.hit(b, b.x + l.rx, b.y - b.h / 2, clamp(dx * 2, -170, 170), -240 * strong);
            } else l.held = { x: to.x, y: Math.max(at.above + 8, to.y) };
          }
        }
      }
      troupe.wake();
    },
    click: (go, x, y) => {
      const here = troupe.nearest(x, y);
      const middle = blocks[here];
      if (go === 1) {
        // One letter is snatched up and spins on its strings; the others feel it.
        finger(middle, 46, 40, 0, 0.16, 0.35, 0.7);
        time.after(0.05, () => {
          middle.vyaw += (x < middle.x ? 1 : -1) * 15;
          troupe.wake();
        });
        for (const b of blocks) if (b !== middle) {
          const far = Math.abs(b.x - middle.x) / (70 * k) + (b.line === middle.line ? 0 : 0.6);
          time.after(0.08 + far * 0.06, () => troupe.hit(b, b.x + b.w * 0.3, b.y - b.h * 0.3, (b.x < middle.x ? -1 : 1) * 125 * Math.exp(-far * 0.3) * k, -150 * Math.exp(-far * 0.3) * k));
        }
      } else if (go === 2) {
        // All fingers, one after the other: the title walks.
        hold(2.6);
        for (const b of blocks) {
          const wait = (b.x - at.left) / (WIDE * k) * 0.6;
          finger(b, 15, 0, wait, 0.24, 0.05, 0.24);
          finger(b, 0, 15, wait + 0.54, 0.24, 0.05, 0.24);
          finger(b, 11, 11, wait + 1.1, 0.22, 0.04, 0.4);
          time.after(wait + 0.5, () => (b.vyaw += (rng() - 0.5) * 5));
        }
      } else {
        if (busy > 1) return;
        hold(6.4);
        hold(6.4);
        // Somebody lets go: they sink, and lie there.
        const order = blocks.map((_, i) => i).sort((a, b) => blocks[a].x + rng() * 60 - blocks[b].x - rng() * 60);
        order.forEach((i, n) => {
          const b = blocks[i];
          time.over(0.42, (t) => b.strings.forEach((l) => (l.lift = -110 * k * t * t)), n * 0.022);
          time.after(n * 0.022 + 0.12, () => {
            b.vturn += (rng() > 0.5 ? 1 : -1) * (1.5 + rng() * (b.line ? 4 : 6));
            b.vx += (rng() - 0.5) * 120 * k;
            b.vyaw += (rng() - 0.5) * 5;
            troupe.wake();
          });
        });
        // A long second; then each is taken up again.
        order.sort((a, b) => blocks[a].line - blocks[b].line || a - b).forEach((i, n) => {
          const b = blocks[i];
          const wait = 2.1 + n * 0.14;
          const lead = rng() > 0.5 ? 0 : 1;
          b.strings.forEach((l, m) => time.over(1.05, (t) => (l.lift = -110 * k * (1 - ease(t))), wait + (m === lead ? 0 : 0.12)));
        });
      }
      troupe.wake();
    },
    alone: (turn) => {
      if (busy) return;
      // A finger moves: the o, or its neighbours, looks up, dips and is let down.
      const b = blocks[[9, 13, 6, 11, 15][turn % 5]];
      finger(b, 30, 10, 0, 0.42, 0.12, 0.3);
      finger(b, 10, 32, 0.86, 0.3, 0.5, 0.65);
      time.after(0.5, () => (b.vyaw += 4.5));
      time.after(1.2, () => (b.vyaw -= 5));
      troupe.wake();
    },
    step: (dt) => {
      if (now() - heldAt > 0.14) for (const b of blocks) for (const l of b.strings) if (l.held) letGo(l, l.held.x);
      return troupe.step(dt) || busy > 0 || time.next() === 0;
    },
    values: () => {
      const [where, turn, rope, held]: number[][] = [[], [], [], []];
      const thick = 13 * k;
      const eye = { x: s.ink.left + s.ink.width * 0.42, y: s.ink.top + s.ink.height * 0.1 };
      for (const b of blocks) {
        where.push(b.x, b.y, Math.cos(b.turn), Math.sin(b.turn));
        const c = Math.cos(b.yaw);
        const wide = Math.abs(c) < 0.13 ? 0.13 * (c < 0 ? -1 : 1) : c;
        turn.push(1 / wide, 1 / Math.max(0.5, Math.cos(b.nod)), thick * Math.sin(b.yaw) * -1 + (eye.x - b.x) * 0.011 + 2.2 * k, thick * Math.sin(b.nod) + (eye.y - b.y) * 0.011 + 5.5 * k);
        for (const l of b.strings) {
          const long = Math.max(20, l.py - at.above);
          const h = l.held ?? { x: (l.ax + l.px) / 2, y: (at.above + l.py) / 2 };
          rope.push(l.ax, l.px, l.py, Math.min(30 * k, 0.27 * Math.sqrt(l.slack > 0.6 ? l.slack * long : 0)));
          held.push(h.x, h.y, l.phase, l.hum * Math.sin(l.age * 70));
        }
      }
      return {
        uWood: [at.left, at.top, k, thick], uRow: rows, uWhich: which, uMid: mid, uAt: where, uTurn: turn, uRope: rope, uHeld: held,
        uRoomAt: s.phone ? [at.above, at.floor, s.ink.top - 40, s.ink.top + 6] : [at.above, at.floor, ...ends(s)],
      };
    },
  };
}

/** Where the panelling gives way to the still. */
function ends(s: SurfaceScene): [number, number] {
  const chair = s.still.left + CHAIR * s.still.width;
  return [Math.min(chair - 120, s.ink.left + s.ink.width - 20), chair + 60];
}

/** At tablet widths he would sit under the title: the still moves aside. */
export function chairBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  const least = titleRight - (CHAIR + 0.03) * still.width;
  return { left: Math.max(still.left, Math.min(least, hero.width - 0.645 * still.width)), top: still.top, scale: 1 };
}

const PEOPLE: readonly (readonly [number, number])[] = [[0.21, 1], [0.21, 0.54], [0.24, 0.45], [0.36, 0.42], [0.36, 0.29], [0.49, 0.27], [0.505, 0.05], [0.55, 0.03], [0.6, 0.07], [0.6, 0.26], [0.79, 0.29], [0.79, 1]];

export const PUPPET_STRINGS: SurfaceSpec = {
  id: "puppet-strings", picture: "poec6RqOKY9iSiIUmfyfPfiLtvB", letters: "mine", heal: 0, rim: 0, alone: [0.4, 21, 32],
  people: PEOPLE, material: MATERIAL, uniforms: UNIFORMS, play,
  area: (s): Rect => (s.phone ? { left: 0, top: s.ink.top - 70, width: s.width, height: s.height - s.ink.top + 70 } : { left: 0, top: 0, width: Math.min(s.width, Math.max(ends(s)[1] + 4, s.ink.left + s.ink.width + 90)), height: s.height }),
};

