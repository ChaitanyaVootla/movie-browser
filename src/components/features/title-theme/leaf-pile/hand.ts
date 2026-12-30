/** The visitor's hand: wind while it passes, a plough while it is down, a throw when it opens. Pure. */
import { between, clamp } from "../kit";
import { State } from "./flight";
import { burst, covered, launch, type Play } from "./pile";
import { far } from "./turn";

/** The wind of a hand that passes. */
export function stroke(p: Play, x: number, y: number, vx: number, vy: number): boolean {
  const { hand, l } = p;
  const speed = far(vx, vy);
  Object.assign(hand, { x, y, vx: hand.vx + (vx - hand.vx) * 0.5, vy: hand.vy + (vy - hand.vy) * 0.5, blow: 1 });
  const r = 120 * l.s;
  let felt = false;
  for (const leaf of p.leaves) {
    if (leaf.state === State.Fly) felt = true;
    if (leaf.state !== State.Rest || speed < 40 || Math.abs(leaf.x - x) > r) continue;
    const f = 1 - far(leaf.x - x, leaf.y - y) / r;
    if (f <= 0 || covered(p, leaf.slot) > 1) continue;
    felt = true;
    const kick = f * Math.min(1.5, speed / 700);
    leaf.stir = Math.min(1, leaf.stir + kick * 0.6);
    leaf.ovx += vx * f * 0.05;
    leaf.ovy += Math.min(0, vy) * f * 0.05 - speed * f * 0.012;
    if (!hand.down && kick > 0.5 && p.rng() < kick * 0.075) {
      launch(p, leaf, vx * between(p.rng, 0.2, 0.5), -between(p.rng, 130, 330) * l.s + Math.min(0, vy) * 0.3, between(p.rng, 0, 90), 0.16);
    }
  }
  if (felt) p.touched = p.time;
  return felt;
}

/** A hand in the pile: leaves spray up before it, and a bunch of them comes along. */
export function plough(p: Play): void {
  const { hand, l, rng } = p;
  const s = l.s;
  const r = (l.phone ? 120 : 92) * s;
  const speed = far(hand.vx, hand.vy);
  let budget = 12;
  const deep = speed > 500 * s ? 2 : 1;
  // From the front to the back: the ones on top first.
  for (let k = p.order.length - 1; k >= 0 && budget > 0; k--) {
    const leaf = p.leaves[p.order[k]];
    if (leaf.state !== State.Rest) continue;
    const dist = far(leaf.x - hand.x, (leaf.y - hand.y) * 1.15) / r;
    if (dist > 1 || covered(p, leaf.slot) > deep) continue;
    budget--;
    if (speed < 50 * s) {
      leaf.stir = Math.max(leaf.stir, 0.35);
      continue;
    }
    if (rng() > 0.35 + speed / (900 * s)) continue;
    const out = (leaf.x - hand.x) / r;
    const up = (150 + 0.5 * Math.min(speed, 1300 * s)) * between(rng, 0.45, 1.25);
    launch(p, leaf, hand.vx * between(rng, 0.35, 0.95) + out * 170 * s, Math.min(0, hand.vy) * 0.6 - up * (1.1 - 0.4 * dist), between(rng, -40, 260) * s, between(rng, 0.14, 0.34));
    if (hand.held < (l.phone ? 18 : 34) && rng() < 0.45) {
      const [a, q] = [rng() * Math.PI * 2, Math.sqrt(rng())];
      Object.assign(leaf, { held: true, hx: Math.cos(a) * q * r * 0.72, hy: Math.sin(a) * q * r * 0.5 + 6 * s });
      hand.held++;
    }
  }
}

/** The hand opens: what it held goes up, or just falls. True when that was a throw worth the name. */
export function release(p: Play, vx: number, vy: number): boolean {
  const { hand, l, rng } = p;
  const s = l.s;
  hand.down = false;
  // No higher than the hero is.
  const up = clamp(-vy / (700 * s), 0, 1.6) * Math.sqrt(clamp((hand.y - 60 * s) / (330 * s), 0.05, 1));
  let n = 0;
  for (const leaf of p.leaves) {
    if (!leaf.held) continue;
    leaf.held = false;
    n++;
    const lift = (170 + 600 * up) * between(rng, 0.4, 1.2) * s;
    leaf.vx = vx * between(rng, 0.45, 0.9) + (leaf.hx / 60) * between(rng, 130, 380);
    leaf.vy = Math.min(vy, 0) * 0.3 * Math.min(1, up) - lift;
    leaf.vz = between(rng, -40, 200) * s;
    leaf.load = between(rng, 0.18, 0.42) * (0.5 + 0.5 * Math.min(1, up));
  }
  hand.held = 0;
  p.touched = p.time;
  // The rest of an armful comes up behind it.
  if (n > 5 && up > 0.4) burst(p, hand.x, hand.y, 0.55 + 0.3 * up, 36, clamp(vx / (900 * s), -1, 1));
  return n > 5;
}
