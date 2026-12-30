/**
 * The ink itself: what it does when nobody asks, how it answers a pointer, a pull and a blow. Works in
 * logo units; the runner feeds it time and input and draws what it leaves in `pen` and `levels`.
 */
import { createArm, aim, drawArm, stepArm, type Arm } from "./arms";
import { fingerTips, wetsAt, wetSpots, type ClimbMap } from "./climb";
import { createDrops, type Drops } from "./drops";
import { createHangs, drawHangs, landing, settle, shake, stepHangs, type Hang } from "./hangs";
import { keepClear, onHer, type InkRoom } from "./layout";
import { binOf, createLevels, disturb, DRY, setGoal, settleLevels, stepLevels, tearOff, type Levels } from "./levels";
import { createLine, flourish, type InkLine } from "./line";
import { createNib } from "./nib";
import { createPen, type Pen } from "./pen";
import { createSplash, type SplashEvents } from "./splash";
import { clamp01, FOOT, mix, smooth, type Vec } from "./space";

/** Resting height per letter of the title, before the paper's own channels take over. */
const REST = [42, 40, 35, 44, 32, 36, 46, 42, 44];

export interface Ink {
  readonly levels: Levels;
  readonly pen: Pen;
  readonly time: number;
  /** Far lightning now, 0..1. */
  readonly flash: number;
  /** For the shader: the ink swells towards this point. */
  readonly pull: [number, number, number];
  setRoom: (room: InkRoom) => void;
  /** The composed picture, at once. */
  settle: () => void;
  /** It wells up from the feet for the first time. */
  begin: () => void;
  pointer: (p: (Vec & { speed: number; vx?: number }) | null) => void;
  /** Pen down / moved to / up. */
  press: (p: Vec) => void;
  drag: (p: Vec) => void;
  lift: () => void;
  strike: (p: Vec) => boolean;
  letterAt: (x: number, y: number) => number;
  /** Something it does by itself; false when it is busy. */
  whim: (which?: "climb" | "drip" | "reach" | "flash") => boolean;
  force: (go: number) => void;
  step: (dt: number) => boolean;
}

interface Later {
  at: number;
  run: () => void;
}

/** Units a second from which the pointer frightens it. */
const QUICK = 1150;

export function createInk(map: ClimbMap, depth: number, random: () => number): Ink {
  const { letters } = map;
  const levels = createLevels(letters);
  const pen = createPen();
  const drops: Drops = createDrops();
  const splash = createSplash(map, random);
  let thrown = { letter: 0, go: 0 };
  const line: InkLine = createLine(260);
  const swash: InkLine = createLine(420);
  const arms = [createArm(0, 1.3), createArm(2.1, 0.9)];
  const scout = createArm(1.2, 1.45);
  const rest = letters.map((_, k) => (REST[k % REST.length] ?? 28) * depth);
  const spots = wetSpots(map, (k) => rest[k]);
  const tips = spots.map((s) => fingerTips(s));
  const feet = spots.map((s) => s.filter((p) => p.y > FOOT - 7));
  const full = letters.map(() => 1);
  const pull: [number, number, number] = [0, 0, 0];
  const pick = <T,>(a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(random() * a.length))];
  const between = (a: number, b: number) => a + (b - a) * random();

  let room: InkRoom | null = null;
  let hangs: Hang[] = letters.length === REST.length ? createHangs(1, random) : [];
  let later: Later[] = [];
  let time = 0;
  let flash = 0;
  let flashes: number[] = [];
  let hand: (Vec & { speed: number; vx?: number }) | null = null;
  let handAt = -9;
  let fright = -9;
  const hold = createNib();
  let goes = 0;
  let busyUntil = 0;
  let scoutPath: ((s: number) => Vec) | null = null;
  let scoutT = 0;
  /** The heavy drop that gathers beside the title and then writes. */
  let blob: { x: number; y: number; r: number; big: number } | null = null;
  let writing: { path: (Vec & { r: number })[]; from: number; at: number } | null = null;
  let lastWhim = "";

  const after = (s: number, run: () => void) => void later.push({ at: time + s, run });
  const middle = (k: number): Vec => ({ x: (letters[k].x0 + letters[k].x1) / 2, y: (letters[k].y0 + letters[k].y1) / 2 });
  const refill = (k: number, share = 1) => {
    full[k] = Math.min(1, full[k] + share);
    setGoal(levels, k, full[k] <= 0 ? DRY : mix(DRY + 8, rest[k], full[k]));
  };
  /** The foot of a letter nearest to x: where loose ink comes home. */
  const homeOf = (x: number): Vec => {
    let best: Vec = { x: Math.max(4, Math.min(496, x)), y: FOOT - 2 };
    let near = Infinity;
    for (const f of feet) {
      for (const p of f) {
        const d = Math.abs(p.x - x) + random() * 9;
        if (d < near) [near, best] = [d, p];
      }
    }
    return { x: best.x, y: FOOT - 2 };
  };
  const letterNear = (x: number): number => {
    let k = 0;
    letters.forEach((l, i) => {
      if (Math.abs((l.x0 + l.x1) / 2 - x) < Math.abs(middle(k).x - x)) k = i;
    });
    return k;
  };
  const lightning = (strong = 1) => {
    flashes = [0, 0.09, 0.2, 0.62].map((s) => time + s * between(0.8, 1.2));
    flashPeak = strong;
  };
  let flashPeak = 1;
  const strip = (k: number, ring: number) => {
    full[k] = 0;
    tearOff(levels, k, ring);
    for (const h of hangs) if (h.x > letters[k].x0 - 3 && h.x < letters[k].x1 + 3) shake(h);
  };

  /** First go: the letter is struck like a bell and its ink is thrown off, most of it back at whoever struck. */
  function bell(k: number, p: Vec): void {
    const c = middle(k);
    const off = p.x - c.x;
    const side = Math.abs(off) > 3 ? Math.sign(off) : hand?.vx ? -Math.sign(hand.vx) : random() < 0.5 ? -1 : 1;
    strip(k, 1);
    thrown = { letter: k, go: goes };
    splash.throwInk({ from: spots[k], side, room: room! });
    after(1.72, () => thrown.go === goes && refill(k));
    // The blow runs on through the word.
    letters.forEach((_, j) => {
      if (j === k) return;
      const far = Math.abs(j - k);
      after(0.05 + far * 0.055, () => {
        disturb(levels, middle(j).x, 1.3 / far ** 0.5, 26);
        for (let i = 0; i < 4 - Math.min(3, far); i++) {
          const p = pick(tips[j]) ?? middle(j);
          drops.arc(p, { x: p.x + between(-9, 9), y: Math.min(FOOT, p.y + between(8, 26)) }, between(18, 40) / far ** 0.4, between(1.7, 3), between(0.42, 0.55));
        }
      });
    });
    hangs.forEach((h) => (h.swayV += (h.x > c.x ? 1 : -1) * 90 * Math.exp(-Math.abs(h.x - c.x) / 190)));
  }

  const landings: SplashEvents = {
    wet: (x, y) => wetsAt(map, x, y) < levels.wet[binOf(x)] + 2,
    hit: (x, y, r) => {
      if (r > 3) drops.spray(x, y, Math.min(1.1, r / 9), random);
    },
    home: (x, r, share) => {
      disturb(levels, x, Math.min(0.8, r * 0.12), 12);
      if (thrown.go === goes) refill(thrown.letter, share);
    },
  };
  /** One or two serif drops at a time: now and then a place stays empty until the next whim. */
  const nextSerif = (h: Hang) => {
    const other = hangs.some((o) => o !== h && o.falls && o.site >= 0);
    if (!other || h.left <= 0 && time >= emptyUntil) settle(h, hangs, random);
  };
  let emptyUntil = 0;

  /** Second go: a peal. The blow runs outwards and every letter throws its ink over to the next in one high arc. */
  function peal(k: number): void {
    letters.forEach((_, j) => {
      const far = Math.abs(j - k);
      after(far * 0.085, () => {
        const c = middle(j);
        const side = j === k ? (k < letters.length / 2 ? 1 : -1) : Math.sign(j - k);
        // The last letters throw theirs back in.
        const to = letters[j + side] ? j + side : j - side * 2;
        const goal = letters[to] ? to : j;
        strip(j, j === k ? 1 : 0.55);
        const jets = room?.phone ? 6 : 8;
        for (let i = 0; i < jets; i++) {
          const p = pick(spots[j]) ?? c;
          const land = pick(feet[goal]) ?? middle(goal);
          const lead = i < 2;
          const high = p.y + Math.min(-room!.view.y0 - 26, i === 0 ? 104 : i === 1 ? 58 : between(30, 96));
          drops.arc({ x: p.x, y: p.y }, { x: land.x, y: land.y }, Math.max(60, high - (p.y - land.y) * 0.5), i === 0 ? 9 : lead ? 7 : between(2.4, 5), i === 0 ? 1.02 : lead ? 0.9 : between(0.84, 1.08), i * 0.026, 0);
        }
        after(0.96, () => refill(goal));
      });
    });
    after(1.5, () => letters.forEach((_, j) => full[j] < 1 && refill(j)));
  }

  /** Third go, the surprise: all of it leaves the letters, gathers, writes one flourish in the dark and falls up into the storm. */
  function write(): void {
    const path = flourish(room!.strip, room!.beside, room!.under);
    const start = path[0];
    const big = Math.min(25, room!.beside ? 25 : 11 + (room!.strip.y1 - room!.strip.y0) * 0.09);
    swash.clear();
    letters.forEach((_, j) => {
      const wait = Math.min(0.34, Math.abs(middle(j).x - start.x) / 1500);
      after(wait, () => {
        const n = 6;
        for (let i = 0; i < n; i++) drops.gather(pick(spots[j]) ?? middle(j), start, between(3.4, 6.6), between(0.42, 0.6), i * 0.02);
        strip(j, 0.3);
      });
    });
    after(0.3, () => (blob = { x: start.x, y: start.y, r: 3, big }));
    after(1.02, () => (writing = { path, from: time, at: 0 }));
    busyUntil = time + 4.3;
  }
  const WRITE = 1.35;
  function stepWriting(dt: number): boolean {
    if (!blob) return false;
    if (!writing) {
      blob.r += (blob.big - blob.r) * Math.min(1, dt * 5.5);
      return true;
    }
    const { path } = writing;
    const u = clamp01((time - writing.from) / WRITE);
    const s = smooth(0, 1, u) * 0.75 + u * 0.25;
    const to = Math.round(s * (path.length - 1));
    while (writing.at <= to) {
      const p = path[writing.at];
      swash.add(p.x, p.y, p.r, writing.at === 0);
      writing.at++;
    }
    const p = path[to];
    // The drop runs ahead of the line it leaves, and is used up by it.
    blob.x = p.x;
    blob.y = p.y;
    blob.r = mix(blob.big, 2.4, s ** 0.62);
    if (u >= 1) {
      writing = null;
      blob = null;
      swash.release(0.72, 0.42, "rise");
      after(0.12, () => lightning(1));
      after(0.72, () => {
        const n = room?.phone ? 22 : 40;
        for (let i = 0; i < n; i++) {
          const x = mix(6, 494, (i + random()) / n);
          if (onHer(room!, x, -20)) continue;
          drops.rise(x, between(60, FOOT), between(1.7, 3.6), random() * 0.55);
        }
        letters.forEach((_, j) => after(0.2 + random() * 0.4, () => refill(j)));
      });
    }
    return true;
  }

  function strike(p: Vec): boolean {
    const k = letterNear(p.x);
    if (time < busyUntil) {
      splash.jolt(p.x, p.y);
      disturb(levels, p.x, 1);
      return true;
    }
    scout.wantOut = 0;
    // Whoever strikes must move again before it reaches for them.
    handAt = -9;
    const go = goes++ % 3;
    if (go === 0) bell(k, p);
    else if (go === 1) peal(k);
    else write();
    if (go < 2) busyUntil = time + 0.95;
    return true;
  }

  function assignArms(): void {
    const roots: Vec[] = [];
    tips.forEach((t, k) => full[k] > 0.8 && roots.push(...t));
    const awake = hand && time - handAt < 2.6 && !hold.down && time > fright + 0.7 && time >= busyUntil;
    if (!awake || !hand) {
      for (const a of arms) a.wantOut = 0;
      pull[2] += (0 - pull[2]) * 0.12;
      return;
    }
    const h = hand;
    // Over the letters one is enough: more would bury them.
    const most = h.y > 4 && h.y < FOOT && h.x > 0 && h.x < 500 ? 1 : arms.length;
    const near = roots.map((r) => ({ r, d: Math.hypot(r.x - h.x, r.y - h.y) })).sort((a, b) => a.d - b.d);
    const used: Vec[] = arms.filter((a) => a.out > 0).map((a) => a.base);
    arms.forEach((a, i) => {
      if (i >= most) {
        a.wantOut = 0;
        return;
      }
      const reach = i === 0 ? 128 : 50;
      const keep = Math.hypot(a.base.x - h.x, a.base.y - h.y) < reach + 46;
      if (a.out <= 0.02) {
        const next = near.find((n) => n.d < reach + 40 && !used.includes(n.r) && used.every((b) => Math.hypot(b.x - n.r.x, b.y - n.r.y) > 20));
        a.wantOut = 0;
        if (!next || i > 0 && arms[i - 1].out < 0.25) return;
        a.base = next.r;
        used.push(next.r);
        a.tip = { ...next.r };
        a.vx = a.vy = 0;
      } else if (!keep) {
        a.wantOut = 0;
        return;
      }
      a.wantOut = 1;
      // Only one of them really reaches; the ink beside it swells and leans the same way. Several long ones would look like limbs.
      const p = i === 0 ? h : { x: mix(a.base.x, h.x, 0.25), y: mix(a.base.y, h.y, 0.5) };
      aim(a, keepClear(room!, p, 6), reach, 5);
    });
    const d = near[0]?.d ?? 999;
    const want = 24 * clamp01(1 - (d - 30) / 110);
    pull[0] = h.x;
    pull[1] = h.y;
    pull[2] += (want - pull[2]) * 0.1;
  }

  function whim(which?: "climb" | "drip" | "reach" | "flash"): boolean {
    if (!room || time < busyUntil || hold.down || line.count) return false;
    const act = which ?? pick((["climb", "climb", "drip", "drip", "reach"] as const).filter((a) => a !== lastWhim));
    lastWhim = act;
    if (act === "flash") lightning(1);
    if (act === "climb") {
      // It climbs a letter, thinks better of it and runs back.
      const k = Math.floor(random() * letters.length);
      setGoal(levels, k, rest[k] + between(40, 58));
      after(0.1, () => disturb(levels, middle(k).x, 0.7, 14));
      // Unless a blow has emptied the letter meanwhile.
      after(between(1.5, 1.9), () => refill(k, 0));
    }
    if (act === "drip") {
      const ready = hangs.filter((h) => h.falls && h.full >= 1 && h.drip < 0);
      if (ready.length) {
        pick(ready).drip = 0;
        if (ready.length > 1 && random() < 0.4) emptyUntil = time + 9;
      }
      else return whim("climb");
    }
    if (act === "reach") {
      const k = pick(letters.map((_, i) => i).filter((i) => tips[i].length && !onHer(room!, middle(i).x, -40)));
      const root = tips[k]?.[0];
      if (!root) return whim("climb");
      const high = Math.max(room.view.y0 + 20, between(-82, -52));
      const lean = middle(k).x < 250 ? 1 : -1;
      scout.base = root;
      scout.tip = { ...root };
      scout.vx = scout.vy = 0;
      scout.wantOut = 1;
      scoutT = 0;
      // Up through the letter, a look one way, a look the other, and home.
      scoutPath = (s) => ({
        x: root.x + lean * (30 * smooth(0.25, 0.8, s) - 62 * smooth(1.15, 1.6, s) + 40 * smooth(1.95, 2.3, s)),
        y: mix(root.y, high, smooth(0, 0.95, s)) + 16 * smooth(1.1, 1.5, s) - 22 * smooth(1.9, 2.2, s),
      });
    }
    return true;
  }

  return {
    levels,
    pen,
    pull,
    get time() {
      return time;
    },
    get flash() {
      return flash;
    },
    setRoom: (r) => {
      if (!room || r.phone !== room.phone) {
        const kept = hangs.map((h) => h.full);
        hangs = letters.length === REST.length ? createHangs(r.phone ? 1.2 : 1, random) : [];
        hangs.forEach((h, i) => (h.full = kept[i] ?? 0));
      }
      room = r;
    },
    settle: () => {
      letters.forEach((_, k) => setGoal(levels, k, rest[k]));
      settleLevels(levels);
      hangs.forEach((h) => (h.full = 1));
      draw();
    },
    begin: () => letters.forEach((_, k) => after(0.05 + random() * 0.45, () => refill(k))),
    pointer: (p) => {
      if (p && hand && p.speed > QUICK && time > fright + 0.9 && p.x > -60 && p.x < 560 && p.y > -70 && p.y < 180) {
        fright = time;
        disturb(levels, p.x, 0.9, 40);
      }
      hand = p;
      handAt = time;
    },
    press: (p) => {
      hold.press(p);
      line.hold();
    },
    drag: hold.to,
    lift: () => {
      hold.lift();
      if (line.count) line.release(1.05, 0.5, "fall");
    },
    strike,
    letterAt: (x, y) => (x < -4 || x > 504 || y < -4 || y > 133 ? -1 : letterNear(x)),
    whim,
    force: (go) => {
      goes = go;
      busyUntil = 0;
      strike(middle(3));
    },
    step,
  };

  function draw(): void {
    pen.clear();
    drawHangs(hangs, pen);
    for (const a of arms) drawArm(a, time, pen);
    drawArm(scout, time, pen);
    line.draw(pen);
    swash.draw(pen);
    if (blob) {
      const w = 1 + 0.05 * Math.sin(time * 9);
      pen.bead(blob.x, blob.y, blob.r * w, Math.cos(time * 3), Math.sin(time * 3), 1.06);
    }
    hold.draw(pen, line);
    drops.draw(pen, time);
    splash.draw(pen);
  }

  function step(dt: number): boolean {
    time += dt;
    let busy = false;
    if (later.length) {
      busy = true;
      const now = later.filter((l) => l.at <= time);
      if (now.length) {
        later = later.filter((l) => l.at > time);
        now.forEach((l) => l.run());
      }
    }
    if (flashes.length) {
      busy = true;
      if (time >= flashes[0]) {
        flashes.shift();
        flash = flashPeak * between(0.6, 1);
      }
    }
    flash = flash < 0.01 ? 0 : flash * Math.exp(-dt * 6.5);
    if (flash) busy = true;

    assignArms();
    const scared = time < fright + 0.7;
    for (const a of arms) if (stepArm(a, dt, scared)) busy = true;
    if (scoutPath) {
      scoutT += dt;
      const p = scoutPath(scoutT);
      aim(scout, keepClear(room!, p, 8), 240, 0);
      if (scoutT > 2.75 || scared || time < busyUntil) scout.wantOut = 0;
      if (!stepArm(scout, dt, scared)) scoutPath = null;
      else busy = true;
    }
    if (pull[2] > 0.3) busy = true;
    else pull[2] = 0;
    if (room && hold.step(dt, room, line)) busy = true;
    if (line.step(dt, drops, homeOf, random)) busy = true;
    if (stepWriting(dt)) busy = true;
    if (swash.step(dt, drops, homeOf, random)) busy = true;
    const settled = time > busyUntil - 0.2;
    if (
      stepHangs(hangs, dt, settled, (h, y, vy, r) => {
        const home = h.falls ? landing(h) : { x: h.x, y: h.y + 14 };
        if (h.falls) drops.fall(h.x, y, vy, r, home, 0, 0);
      }, nextSerif)
    )
      busy = true;
    if (
      drops.step(dt, room?.view.y0 ?? -150, (d) => {
        if (d.way === "gather") {
          if (blob) blob.big = Math.min(27, blob.big + 0.05);
          return;
        }
        if (d.share) refill(letterNear(d.x), d.share * 1.05);
        disturb(levels, d.x, Math.min(0.9, d.r * 0.11), 12);
        if (d.r > 2.6 && random() < 0.6) drops.spray(d.x, d.y, Math.min(1.4, d.r / 5), random);
      })
    )
      busy = true;
    if (splash.step(dt, landings)) busy = true;
    if (stepLevels(levels, dt, time < busyUntil + 1.6 ? 1.9 : 1)) busy = true;
    if (hand && time - handAt < 2.7 && time >= handAt) {
      if (arms.some((a) => a.out > 0)) busy = true;
    }
    draw();
    return busy;
  }
}

export type { Arm };
