/** What a click on the lake starts: a drop that becomes a lamp, a drop that skips away and leaves lamps behind, and the calm. */
import { between, clamp, type Rng } from "../kit";
import { FARTHEST, isOpen, nearest, openNear, wAt, yOf, type Lake, type Station } from "./lake";
import { createLamp } from "./lamps";
import { after, blow, clearOf, flameAt, makeRoom, ringAt, splash, type Play } from "./play";
import { light } from "./flame";

/** The water that was meant: the point itself, or the nearest that is free. */
export function spotFor(l: Lake, x: number, y: number): Station {
  const w = clamp(y < l.horizon + 10 ? 0.55 : wAt(l, y), FARTHEST * 1.6, nearest(l));
  return isOpen(l, x, w, 3) ? { x, w } : openNear(l, x, w);
}

/** A dish comes up out of the water here and takes fire. */
function rise(p: Play, at: Station, wait: number): void {
  const a = createLamp(p.rng, at, false);
  a.mode = "rise";
  a.h = -p.lake.unit * 0.8;
  a.vh = p.lake.unit * 3.4;
  a.roll.v = between(p.rng, -1.4, 1.4);
  a.lightIn = wait;
  p.lamps.push(a);
  ringAt(p, at.x, at.w, 0.42, 0.1);
  makeRoom(p);
}

function waxDrop(p: Play, at: Station, high: number, met: () => void): void {
  const y = yOf(p.lake, at.w);
  const r = p.lake.unit * at.w;
  p.drops.push({ kind: "wax", x: at.x, y: y - high, vx: 0, vy: 60, size: Math.max(1.6, r * 0.085), age: 0, life: 3, ground: y, met });
}

function first(p: Play, meant: Station): void {
  const at = clearOf(p, meant);
  waxDrop(p, at, p.lake.unit * (0.9 + at.w * 0.7), () => {
    ringAt(p, at.x, at.w, 0.85);
    ringAt(p, at.x, at.w, 0.5, 0.26);
    splash(p, at.x, at.w, 0.7);
    after(p, 0.16, () => rise(p, at, 0.42));
  });
}

/** Where a skipping drop touches: each time farther out, towards open water beside the boats. */
export function skipsOf(l: Lake, from: Station): Station[] {
  const right = from.x > l.boats.left + l.boats.width * 0.6;
  const edge = Math.max(l.ink ? l.ink.left + l.ink.width : 0, ...l.rows.filter((r) => r.top < l.horizon + 60).map((r) => r.left + r.width));
  const aim = right ? (l.boats.left + l.boats.width + l.width) / 2 : Math.min(l.boats.left - 30, (Math.max(edge, l.width * 0.3) + l.boats.left) / 2);
  const out: Station[] = [];
  const w0 = Math.max(from.w, nearest(l) * 0.55);
  for (let w = w0, i = 0; w > 0.085 && i < 5; w *= 0.62, i++) {
    const x = from.x + (aim - from.x) * (1 - w / w0) + (i % 2 ? 1 : -1) * l.unit * w * 0.4;
    out.push(i === 0 && isOpen(l, from.x, w, 3) ? { x: from.x, w } : openNear(l, x, w));
  }
  return out;
}

function second(p: Play, at: Station): void {
  const l = p.lake;
  const way = skipsOf(l, at).map((s) => clearOf(p, s));
  // It comes in low from the viewer's side.
  let when = 0;
  let last = { x: at.x + (at.x > l.width / 2 ? 1 : -1) * l.unit * 2.4, y: yOf(l, way[0].w) - l.unit * 0.9 };
  way.forEach((s, i) => {
    const time = 0.3 * 0.9 ** i;
    const from = last;
    const [to, start] = [{ x: s.x, y: yOf(l, s.w) }, when];
    const rate = 1500 * clamp(l.unit / 50, 0.6, 1.2);
    after(p, start, () => {
      p.drops.push({
        kind: "wax", x: from.x, y: from.y, vx: (to.x - from.x) / time, vy: (to.y - from.y) / time - (rate * time) / 2, size: Math.max(1.3, l.unit * s.w * 0.1), age: 0, life: time, ground: 1e6,
        met: () => {
          ringAt(p, s.x, s.w, 0.8 - i * 0.07);
          splash(p, s.x, s.w, 0.6);
          after(p, 0.12, () => rise(p, s, 0.4));
        },
      });
    });
    when += time;
    last = to;
  });
}

/** Places for the many lamps of the calm, in the order they take light: from the click on, outwards to the horizon. */
export function chainOf(l: Lake, from: Station, taken: readonly Station[], rng: Rng, most: number): Station[] {
  const out: Station[] = [];
  const near = nearest(l) * 0.8;
  for (let i = 0; i < 1500 && out.length < most; i++) {
    const w = near * (FARTHEST / near) ** (rng() ** 0.72);
    const x = rng() * l.width;
    if (!isOpen(l, x, w, 2)) continue;
    const free = [...taken, ...out].every((t) => {
      const big = l.unit * Math.max(t.w, w);
      return Math.abs(t.x - x) > big * 2.5 + 3 || Math.abs(yOf(l, t.w) - yOf(l, w)) > big * 1.15 + 2;
    });
    if (free) out.push({ x, w });
  }
  const far = (s: Station) => Math.abs(Math.log(s.w / from.w)) * l.width * 0.16 + Math.abs(s.x - from.x) * 0.55;
  return out.sort((a, b) => far(a) - far(b));
}

export const MIRROR_S = 9.4;
function third(p: Play, at: Station): void {
  const l = p.lake;
  p.mirrorUntil = p.time + MIRROR_S + 2.5;
  p.nextGust = p.mirrorUntil + p.every * 0.7;
  p.nextLamp = p.mirrorUntil + 5;
  p.errand = null;
  waxDrop(p, at, l.unit * 1.7, () => {
    ringAt(p, at.x, at.w, 0.75);
    splash(p, at.x, at.w, 0.4);
    p.calmTo = 1;
    if (p.gust) p.gust.takes = null;
    const chain = chainOf(l, at, p.lamps.map((a) => ({ x: a.x, w: a.w })), p.rng, l.phone ? 26 : 46);
    let last = { x: at.x, y: yOf(l, at.w) - l.unit * at.w * 0.8 };
    chain.forEach((s, i) => {
      const when = 0.75 + 2.7 * (i / Math.max(1, chain.length)) ** 0.82;
      after(p, when, () => {
        const a = createLamp(p.rng, s, false);
        a.guest = true;
        a.size *= 0.92;
        p.lamps.push(a);
        light(a.flame);
        const to = flameAt(p, a, 0.3);
        // The light goes over from the last one.
        for (let k = 1; k < 5; k++) p.drops.push({ kind: "spark", x: last.x + ((to.x - last.x) * k) / 5, y: last.y + ((to.y - last.y) * k) / 5 - Math.sin((k / 5) * Math.PI) * 12 * s.w, vx: 0, vy: 0, size: 1.4 + 3 * s.w, age: -0.012 * k, life: 0.16, ground: 1e6 });
        last = to;
      });
    });
    for (const a of p.lamps) if (!a.flame.burning && a.mode === "float") a.lightIn = between(p.rng, 0.4, 1.6);
    after(p, MIRROR_S - 1.6, () => {
      p.calmTo = 0;
      blow(p, 1.3, "guests");
    });
  });
}

/** A click on the lake. The goes come round again after the third. */
export function touchLake(p: Play, x: number, y: number): void {
  const at = spotFor(p.lake, x, y);
  if (p.time < p.mirrorUntil) return first(p, at);
  p.goes++;
  [first, second, third][(p.goes - 1) % 3](p, at);
}
