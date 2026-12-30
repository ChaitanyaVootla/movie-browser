/** Big Hero 6: the title is as big, white, soft and full of air as the figure beside it. */
import { clamp, type Rect } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { LETTERS, pieces, WIDE } from "./letters";
import { MATERIAL, UNIFORMS } from "./material";
import { Soft, thick } from "./soft";

/** Where the figure begins, in shares of the still. */
const FIGURE = 0.43;

/** The still, `natural` wide and high where the page hangs it at the right: how much smaller, how far down. All around him is one plain red. */
export function aside(width: number, height: number, natural: number, tall: number, left: number): { scale: number; down: number; right: number } | null {
  if (width < 768) return { scale: 0.74, down: 12, right: 0 };
  // A tall hero: he stands at the foot of it, beside the texts.
  if (upright({ width, height })) return { scale: (0.8 * width) / natural, down: height - (0.8 * width * tall) / natural, right: 0.075 * width };
  const scale = Math.max(0.55, (width - left - WIDE * 146) / ((1 - FIGURE) * natural));
  return scale < 0.97 ? { scale, down: Math.max(0, height - tall * scale), right: 0 } : null;
}
/** The hero's own dark base, linear. */
const BAR = [0.0242, 0, 0.0006] as const;
const upright = (s: { width: number; height: number }): boolean => s.width < 1100 && s.width < s.height * 1.7;

/** The title: left, top, height, css px. */
export function placeFor(s: Pick<SurfaceScene, "width" | "height" | "phone" | "ink" | "still" | "texts">): { left: number; top: number; unit: number; low: number } {
  const text = s.texts.reduce((m, r) => (r.top > s.ink.top ? Math.min(m, r.top) : m), 1e5);
  const low = Math.min(text, s.ink.top + s.ink.height + 40) - (s.phone ? 12 : 20);
  if (s.phone) {
    const unit = Math.min((s.width - 32) / WIDE, 126);
    return { left: (s.width - unit * WIDE) / 2, top: low - unit, unit, low };
  }
  const end = s.still.left + FIGURE * s.still.width - 18;
  const unit = clamp(Math.min(low - 74, (end - s.ink.left) / WIDE), 90, 330);
  return { left: s.ink.left - 4, top: low - unit, unit, low };
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng } = stage;
  const { left, top, unit, low } = placeFor(s);
  const soft = new Soft(LETTERS, left, top, unit, low + 3, rng);
  const { bags, tubes } = soft;
  const six = bags.length - 1;
  const firsts = bags.map((b) => b.first);
  let show = 0;
  /** A lower corner of the big 6. */
  const valve = (): [number, number] => {
    const i = bags[six].first + 7;
    return [soft.x[i], soft.y[i]];
  };
  const hiss = (x: number, y: number, angle: number, much: number) => {
    bits.throw({ kind: "puff", n: Math.round(3 + 6 * much), x, y, wide: 4, size: [6, 13 + 15 * much], speed: 90 + 190 * much, angle, spread: 0.42, color: [1, 0.9, 0.89], life: 0.8 });
  };
  /** Air comes out of the valve for `long` seconds. */
  const leak = (long: number, much: number) => {
    for (let t = 0; t < long; t += 0.07) {
      time.after(t, () => {
        const [x, y] = valve();
        hiss(x + unit * 0.05, y, -0.15 + 0.3 * rng(), much * (1 - (0.6 * t) / long));
      });
    }
  };
  const poke = (x: number, y: number, much: number) => {
    const { bag, far } = soft.near(x, y);
    const b = bags[bag];
    let [px, py] = [x, y];
    if (far > -b.r * 0.25) {
      // Beside a letter: the nearest one gets it.
      let best = Infinity;
      for (const t of tubes) {
        if (t.bag !== bag) continue;
        const [mx, my] = [(soft.x[t.a] + soft.x[t.b]) / 2, (soft.y[t.a] + soft.y[t.b]) / 2];
        const d = Math.hypot(mx - x, my - y);
        if (d < best) [best, px, py] = [d, mx, my];
      }
    }
    field.press(px, py, Math.max(b.r * 1.2 + 6, unit * 0.13), b.r * 1.05 * much);
    soft.push(px, py, b.r * 3.4 + 30, 800 * much);
    soft.fill(bag, 1, 64, 3.8 * much);
    for (let i = 0; i < bags.length; i++) {
      if (i === bag) continue;
      const d = Math.abs(bags[i].mid[0] - px) / unit;
      time.after(0.05 + 0.09 * d, () => soft.fill(i, 1, 70, 1.5 * much * Math.exp(-d * 1.2)));
    }
    hiss(px, py - b.r * 0.6, -Math.PI / 2, 0.35 * much);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const { bag, far } = soft.near((from.x + to.x) / 2, (from.y + to.y) / 2);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const long = Math.hypot(dx, dy);
      const reach = unit * 0.2;
      const r = bags[bag].r;
      const v = clamp(speed / 900, 0.25, 1.6);
      // As wide as a hand; between two letters it goes on.
      if (far < reach) field.stroke(from.x, from.y, to.x, to.y, clamp(r * 1.15, 15, 44), r * 0.68);
      const kick = clamp(long, 0, 60) * 9 * v;
      soft.push(to.x, to.y, reach * 1.5, 46 * v, (dx / (long || 1)) * kick, (dy / (long || 1)) * kick);
      if (far < 0) {
        soft.fill(bag, 1, 60, clamp(long / 60, 0, 1) * 0.55);
        if (speed > 1100 && rng() < 0.25) hiss(to.x, to.y, Math.atan2(dy, dx), 0.2);
      }
    },
    click: (go, x, y) => {
      if (go === 1 || show > 0) poke(x, y, 1);
      else if (go === 2) {
        // A deep breath: they fill until they squeak against each other, then let it go.
        field.press(x, y, unit * 0.16, unit * 0.09);
        soft.push(x, y, unit * 0.6, 300);
        bags.forEach((_, i) => soft.fill(i, 1.42, 26));
        time.after(0.95, () => {
          leak(0.75, 0.9);
          bags.forEach((_, i) => time.after(0.03 * (bags.length - i), () => soft.fill(i, 1, 58, -1.6)));
        });
      } else {
        // The air goes out of all of them; then they are blown up again, the big one last.
        show = 1;
        leak(1, 1);
        bags.forEach((_, i) => time.after(0.07 * (bags.length - 1 - i), () => soft.fill(i, 0.03, 13)));
        bags.forEach((b, i) => {
          time.after(1.35 + 0.13 * i + (i === six ? 0.16 : 0), () => {
            soft.fill(i, 1, i === six ? 46 : 74, 1);
            if (i === six) {
              time.after(0.3, () => soft.push(b.mid[0] - b.r * 2, b.mid[1], unit * 2.2, 230));
            }
          });
        });
        time.after(3.1, () => (show = 0));
      }
    },
    alone: (n) => {
      if (show > 0) return;
      // It breathes: from the first letter to the big one.
      bags.forEach((b, i) => {
        const wait = ((b.mid[0] - left) / unit) * 0.2;
        time.after(wait, () => soft.fill(i, n % 2 ? 1.16 : 1.1, 24, 0.5));
        time.after(wait + 0.6, () => soft.fill(i, 1, 34));
      });
      if (n % 2 === 0) time.after(1.05, () => leak(0.25, 0.4));
    },
    step: (dt) => soft.step(dt) || show > 0,
    values: () => {
      const [uBox, uBag]: number[][] = [[], []];
      const drawn = pieces(soft.x, soft.y, firsts);
      bags.forEach((b, i) => {
        const r = thick(b);
        const box = [1e5, 1e5, -1e5, -1e5];
        for (let k = b.first; k < b.first + b.count; k++) {
          box[0] = Math.min(box[0], soft.x[k]);
          box[1] = Math.min(box[1], soft.y[k]);
          box[2] = Math.max(box[2], soft.x[k]);
          box[3] = Math.max(box[3], soft.y[k]);
        }
        const far = r * 1.95 + 8;
        uBox.push(box[0] - far, box[1] - far, box[2] + far, box[3] + far);
        uBag.push(r, i ? drawn.ends[i - 1] : 0, drawn.ends[i], b.air);
      });
      const [vx, vy] = valve();
      const t = s.still;
      const figure = t.left + FIGURE * t.width;
      return {
        uTube: drawn.lines, uAlong: drawn.along, uBox, uBag, uValve: [vx, vy, bags[six].r * 0.34, bags[six].air > 0.6 ? 1 : 0], uShade: 0.72, uSoft: clamp(unit * 0.052, 6, 15),
        uBar: BAR, uGlow: [left + unit * 1.2, top + unit * 0.5, 0],
        uEdge: s.phone ? [1e5, 1e5 + 1, s.height - 40, s.height] : upright(s) ? [1e5, 1e5 + 1, s.height * 0.8, s.height * 0.97] : [figure - 90, figure - 20, s.height * 0.8, s.height * 0.97],
      };
    },
  };
}

export const SOFT_VINYL: SurfaceSpec = {
  id: "soft-vinyl", picture: "xA3Eoha7oI0F1GmsKTVsUKuecZz",
  people: [
    [0.433, 1], [0.45, 0.87], [0.489, 0.73], [0.555, 0.63], [0.517, 0.56], [0.528, 0.54], [0.6, 0.56], [0.611, 0.43], [0.655, 0.4], [0.694, 0.36], [0.728, 0.26], [0.711, 0.24], [0.678, 0.17], [0.672, 0.1], [0.728, 0.02], [0.789, 0.08], [0.791, 0.18], [0.817, 0.28], [0.822, 0.47], [0.844, 0.49], [0.839, 0.59], [0.889, 0.67], [0.944, 0.83], [0.978, 1],
  ],
  material: MATERIAL, uniforms: UNIFORMS, letters: "mine", heal: 4, rim: 0.1, alone: [0.5, 16, 28], play,
  area: (s): Rect => (s.phone || upright(s) ? { left: 0, top: 0, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, s.still.left + FIGURE * s.still.width + 70), height: s.height }),
};
