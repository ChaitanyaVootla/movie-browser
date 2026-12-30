/**
 * What happens to the ice, on one clock: it grows in spurts, melts under a hand, is scraped off by a drag and
 * broken by three different blows. Knows no canvas: what has to be cut or cracked is left in `marks`. Pure.
 */
import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";
import type { Box } from "./cold";
import { boxOf, breakFrom, hairCrack, platesOf, within, type CrackLine, type Shard } from "./cracks";
import { toLetters, type Crystal } from "./crystals";
import { CHIP, createDebris, CURL, DROP, DUST, MIST, POWDER, type Debris } from "./debris";
import { alongAt, clearance, type Room } from "./layout";
import type { Outline } from "./letters";
import type { FrostParams } from "./params";
import { createRidges, type Ridges } from "./segments";
import type { Winter } from "./winter";

export interface Marks {
  /** Keep a picture of this box first: plates are cut from it. */
  snap: Box | null;
  cracks: Ridges;
  /** Triangles that are gone, written like plates. */
  cut: number[];
  healCracks: number;
  healCuts: boolean;
}
/** How soon the next picture is due: at once, while things drift, while ice creeps, or when something begins. */
export type Pace = "busy" | "slow" | "creep" | "rest";

export interface Story {
  readonly marks: Marks;
  readonly debris: Debris;
  readonly ring: [number, number, number, number];
  readonly hand: [number, number, number, number];
  /** The pane's frost is drawn up to this many px of path, from now on: the third blow may use it. */
  pane: (span: number) => void;
  /** Seconds on the clock when it wants to be woken; read when `step` returned "rest". */
  next: () => number;
  step: (t: number, dt: number) => Pace;
  /** Whether anything loose moved in the last step. */
  readonly loose: () => boolean;
  /** The visitor's hand, or null when it left. */
  point: (at: Point | null) => boolean;
  scrape: (from: Point, to: Point, dt: number) => void;
  blow: (at: Point, turn?: number) => boolean;
  /** Something it does by itself, now. */
  alone: (kind: "spurt" | "tick" | "needle" | "breath" | "release") => void;
}

/** Seconds between two rounds of plates that break off. */
const BEAT = 0.05;

export function createStory(o: Outline, room: Room, winter: Winter, params: FrostParams, rng: () => number): Story {
  const { ink, stage, k } = room;
  const { cold } = winter;
  const debris = createDebris(stage.width, room.floor, [ink.left - 6 * k, ink.left + ink.width + 10 * k], k, rng);
  const marks: Marks = { snap: null, cracks: createRidges(256), cut: [], healCracks: 0, healCuts: false };
  const ring: Story["ring"] = [0, 0, 0, 0];
  const glow: Story["hand"] = [0, 0, 1, 0];
  const between = (a: number, b: number) => a + rng() * (b - a);
  let [now, reach, thick] = [0, 0, 0.8];
  let span = 0;
  /** Freezing everywhere: pace on the letters and on the ground; null while nothing regrows. */
  let regrow: { pace: number; ground: number; haste: number; from: number } | null = null;
  let spurt: { x: number; y: number; r: number; until: number } | null = null;
  let steps: { at: number; run: () => void }[] = [];
  let running: { lines: CrackLine[]; at: Point; t0: number; speed: number }[] = [];
  let falling: { shard: Shard; at: Point; when: number; force: number }[] = [];
  let ringAt: { x: number; y: number; t0: number } | null = null;
  let sweep: { x: number; t0: number; left: number; right: number; hair: number; plates: Shard[] } | null = null;
  let wave: { t0: number; stage: 0 | 1 | 2; x: number; y: number } | null = null;
  let hand: (Point & { heat: number }) | null = null;
  let glowed: Box | null = null;
  let water = 0;
  let runs: { x: number; y: number; v: number; wait: number; size: number }[] = [];
  let nextAlone = 5.5;
  let loadedAt = params.load;
  let turns = 0;
  let sore = 0;
  let flying = false;
  /** Time the cold has not been given yet; and until when crystals still follow it. */
  let [owed, stirred] = [0, 0];
  /** How fast crystals follow the cold; nothing while a break is fresh. */
  let haste = 0;

  const book = (s: number, run: () => void) => void steps.push({ at: now + s, run });
  const addLine = (l: CrackLine) => {
    marks.cracks.add(l.x0, l.y0, l.x1, l.y1, l.w0, l.w1, 0, 0);
    winter.touch(Math.min(l.x0, l.x1) - 2, Math.min(l.y0, l.y1) - 2, Math.max(l.x0, l.x1) + 2, Math.max(l.y0, l.y1) + 2);
  };
  const crack = (lines: CrackLine[], at: Point, speed: number) => void running.push({ lines: [...lines].sort((a, b) => a.far - b.far), at, t0: now, speed });
  const refreeze = (pace = 1.5, haste = 1.5) => {
    marks.healCuts = true;
    marks.healCracks = Math.max(marks.healCracks, 0.022);
    regrow = { pace, ground: 0, haste, from: now };
  };
  const onLetters = (x: number, y: number) => toLetters(o, room, x, y) < 1;

  /** Crystals that lost their hold: the long ones fall as they are, the rest as chips and powder. */
  function letGo(list: readonly Crystal[], push: (c: Crystal) => [number, number], whole = 7 * k): void {
    for (const c of list) {
      const long = c.length * c.grown;
      const [vx, vy] = push(c);
      if (long > whole && rng() < 0.75) debris.drop(c, vx, vy);
      else if (long > 4 * k) {
        const [mx, my] = [c.x + Math.sin(c.angle) * long * 0.5, c.y - Math.cos(c.angle) * long * 0.5];
        if (rng() < 0.7) debris.burst(CHIP, 1, mx, my, { r: 3, vx, vy, spread: 70, size: 1.7 * k, life: 2.6 });
        if (rng() < 0.4) debris.burst(POWDER, 1, mx, my, { r: 4, vx: vx * 0.4, vy: vy * 0.4, spread: 30, size: 6 * k, life: 0.9 });
      }
    }
  }
  function breakAt(at: Point, size: number, force: number): void {
    const b = breakFrom(at, size, k, rng);
    marks.snap = { x0: at.x - size * 1.3, y0: at.y - size * 1.3, x1: at.x + size * 1.3, y1: at.y + size * 1.3 };
    crack(b.lines, at, size / 0.13);
    regrow = null;
    haste = 0;
    spurt = null;
    const near = (x: number, y: number) => Math.hypot(x - at.x, y - at.y) < b.crushed * 1.15;
    const core = { x0: at.x - 30 * k, y0: at.y - 30 * k, x1: at.x + 30 * k, y1: at.y + 30 * k };
    const had = cold.strip(core, near);
    letGo(winter.shed(core, near).crystals, () => [between(-160, 160), between(-240, -60)]);
    if (had) {
      debris.burst(CHIP, Math.round(20 * force), at.x, at.y, { r: b.crushed, vy: -130 * k, spread: 270 * k, size: 2.4 * k, life: 2.6 });
      debris.burst(POWDER, Math.round(13 * force), at.x, at.y, { r: b.crushed, vy: -34, spread: 130 * k, size: 9 * k, life: 1 });
    }
    // They let go in beats, so that the ice left behind is drawn again a few times only.
    for (const shard of b.shards) falling.push({ shard, at, force, when: now + 0.055 + Math.round(((shard.far / size) * 0.24 + rng() * 0.09) / BEAT) * BEAT });
  }
  function release({ shard, at, force }: (typeof falling)[number], slivers = false): void {
    const box = boxOf(shard.corners);
    const hit = (x: number, y: number) => within(shard.corners, x, y);
    // Is it mostly ice? A thin fern sheet crumbles instead.
    let [glass, frost, all] = [0, 0, 0];
    for (let y = box.y0 + 2; y < box.y1; y += 4) {
      for (let x = box.x0 + 2; x < box.x1; x += 4) {
        if (!hit(x, y)) continue;
        all++;
        if (cold.thick(x, y) > 0.2) glass++;
        else if (cold.age(x, y) > 0) frost++;
      }
    }
    const grown = winter.shed(box, hit);
    const out = Math.atan2(shard.y - at.y, shard.x - at.x);
    const fly = (260 / (1 + shard.far / (40 * k))) * force * k;
    const [vx, vy] = [Math.cos(out) * fly * between(0.5, 1), Math.sin(out) * fly * 0.55 - between(40, 130) * k];
    letGo(grown.crystals, () => [vx * between(0.4, 1.2), vy * between(0.7, 1.3)]);
    grown.icicles.forEach((c) => debris.dropIcicle(c));
    if (!all || (glass + frost < all * 0.12 && !slivers)) return;
    cold.strip(box, hit);
    if (glass + frost === 0) return;
    const c = shard.corners;
    for (let i = 1; i < c.length - 1; i++) for (const p of [c[0], c[i], c[i + 1]]) marks.cut.push(p.x, p.y, 0, p.x, p.y, 0, 0, 1, 0);
    winter.touch(box.x0 - 2, box.y0 - 2, box.x1 + 2, box.y1 + 2);
    if (glass > all * 0.2 || frost > all * 0.55) debris.slab(c, vx, vy, between(60, 230) * force, (glass > all * 0.2 ? between(3.4, 6) : 1.4) * k);
    else debris.burst(POWDER, 3, shard.x, shard.y, { r: 9 * k, vx: vx * 0.3, vy: vy * 0.2, spread: 30, size: 8 * k, life: 1.1 });
    debris.burst(CHIP, 2, shard.x, shard.y, { r: 9 * k, vx, vy, spread: 90, size: 1.9 * k, life: 2.4 });
  }

  /** The metal rings from end to end, and all the ice on it lets go in a row, both ways. */
  function sweepOver(at: Point): void {
    // The whole crust, with its overhang: nothing may stay hanging in the air.
    const [light, far] = [26 * k, 74 * k];
    const box = { x0: Math.max(0, ink.left - (room.heavy > 0 ? light : far)), y0: Math.max(0, ink.top - 44 * k), x1: Math.min(stage.width, ink.left + ink.width + (room.heavy > 0 ? far : light)), y1: ink.top + ink.height + 5 * k };
    // Some of it holds on, where all of it sits on a letter: from there it comes back.
    const held = (p: Shard) => p.corners.every((c) => toLetters(o, room, c.x, c.y) < 9 * k);
    sweep = { x: at.x, t0: now, left: at.x, right: at.x, hair: 0, plates: platesOf(box, 31 * k, rng).filter((p) => !held(p) || rng() > 0.14) };
    marks.snap = box;
    regrow = null;
    haste = 0;
    spurt = null;
    debris.burst(POWDER, 10, at.x, at.y, { r: 10, vy: -40, spread: 110, size: 8 * k, life: 0.9 });
    debris.burst(CHIP, 12, at.x, at.y, { r: 8, vy: -110, spread: 200, size: 2 * k, life: 2 });
  }
  function stepSweep(s: NonNullable<typeof sweep>): void {
    const ends: [number, number] = [ink.left - 24 * k, Math.min(stage.width, ink.left + ink.width + 50 * k)];
    // It gathers speed: the first letters give way slowly, the last all at once.
    const u = Math.floor((now - s.t0) / BEAT) * BEAT;
    const run = (330 * u + 760 * u * u) * k;
    const [left, right] = [Math.max(ends[0], s.x - run), Math.min(ends[1], s.x + run)];
    for (const [x0, x1, dir] of [[left, s.left, -1], [s.right, right, 1]] as const) {
      if (x1 - x0 < 0.5) continue;
      s.hair -= x1 - x0;
      if (s.hair < 0) {
        s.hair = between(13, 25) * k;
        const x = (x0 + x1) / 2;
        for (const l of hairCrack({ x, y: ink.top - 6 * k }, Math.PI / 2 + dir * -0.3, ink.height * 1.1, k, rng)) if (cold.thick((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2) > 0.2) addLine(l);
      }
    }
    [s.left, s.right] = [left, right];
    // Plates let go a hand's breadth behind the cracks, the upper ones first.
    const over = left <= ends[0] && right >= ends[1];
    const loose = s.plates.filter((p) => over || Math.abs(p.x - s.x) < run - (34 + (p.y - ink.top) * 0.4) * k);
    s.plates = s.plates.filter((p) => !loose.includes(p));
    for (const shard of loose) release({ shard, at: { x: shard.x - Math.sign(shard.x - s.x) * 30, y: shard.y + 22 }, when: now, force: 0.42 }, true);
    if (over) {
      sweep = null;
      book(0.95, () => {
        if (cold.cover() < 0.3) seeds();
        else refreeze(1.35, 1.6);
      });
    }
  }

  function letWinterOut(at: Point): void {
    wave = { t0: now, stage: 0, x: at.x, y: at.y };
    spurt = null;
    thick = 1.15;
    winter.swell(ink.left + ink.width / 2, ink.top, 4000, 0.5);
    crack(hairCrack(at, rng() * 6.28, 70 * k, k, rng), at, 900 * k);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      debris.burst(MIST, 1, at.x + Math.cos(a) * 30, at.y + Math.sin(a) * 14, { vx: Math.cos(a) * 270 * k, vy: Math.sin(a) * 170 * k - 40, spread: 30, size: 42 * k, life: 2 });
    }
    marks.healCuts = true;
    regrow = { pace: 5, ground: 1500 * k, haste: 5, from: now };
  }
  function stepWave(w: NonNullable<typeof wave>, dt: number): void {
    const u = now - w.t0;
    if (w.stage === 0) {
      // Hardly at first, then it runs.
      reach = Math.min(span, (230 * u + 780 * u * u) * k);
      if (u < 1 && rng() < dt * 90) {
        const [a, d] = [rng() * 6.283, u * 520 * k];
        const [x, y] = [w.x + Math.cos(a) * d * 1.4, w.y + Math.sin(a) * d * 0.8];
        if (clearance(room, x, y) > 6) debris.burst(DUST, 2, x, y, { r: 20, vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, spread: 30, size: 3.4 * k, life: 1.4 });
      }
      if (u > 1.7) {
        w.stage = 1;
        reach = span;
      }
    } else if (w.stage === 1) {
      // It stands and glitters.
      regrow = null;
      for (let i = rng() < dt * 180 % 1 ? 1 : 0, n = i + Math.floor(dt * 180); i < n + 1; i++) {
        // More of them where the light is.
        const [x, y] = [stage.width * Math.sqrt(rng()), rng() * stage.height];
        if (cold.age(x, y) > 0) debris.burst(DUST, 1, x, y, { size: 13 * k, life: 1.1 });
      }
      if (u > 3.6) {
        w.stage = 2;
        reach = 0;
      }
    } else {
      // Patch by patch it lets go of the ground.
      const q = smoothstep(3.6, 5.4, u);
      for (let i = 0; i < 1 + Math.floor(dt * 150 * (0.4 + q)); i++) {
        const [x, y, r] = [rng() * stage.width, rng() * stage.height, between(20, 46) * k * (1 + q)];
        const [lobes, seed] = [Math.floor(between(3, 7)), rng() * 6];
        const torn = (a: number, b: number) => Math.hypot(a - x, b - y) < r * (0.72 + 0.28 * Math.sin(Math.atan2(b - y, a - x) * lobes + seed) * Math.sin(a * 0.19 + b * 0.13));
        const had = cold.strip({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, torn, { letters: false });
        if (had > 4) debris.burst(DUST, Math.min(13, Math.ceil(had / 10)), x, y, { r, vx: -5, vy: 12, spread: 20, size: 5.6 * k, life: 4.8 });
        if (had > 14 && rng() < 0.4) debris.burst(POWDER, 1, x, y, { r, vy: 22, spread: 12, size: 11 * k, life: 1.4 });
      }
      if (u > 5.6) {
        cold.strip({ x0: 0, y0: 0, x1: stage.width, y1: stage.height }, () => true, { letters: false });
        wave = null;
        thick = 0.85;
        refreeze(1, 1);
      }
    }
  }

  function stepHand(dt: number): boolean {
    const near = hand && toLetters(o, room, hand.x, hand.y) < 20 * k;
    const icy = hand !== null && (near || cold.age(hand.x, hand.y) > 0);
    if (hand) hand.heat = clamp(hand.heat + (icy && now >= sore ? dt / 0.7 : -dt / 0.35), 0, 1);
    const r = hand ? lerp(24, 40, hand.heat) * k : 1;
    glow[0] = hand?.x ?? glow[0];
    glow[1] = hand?.y ?? glow[1];
    glow[2] = r;
    glow[3] = hand?.heat ?? 0;
    if (glowed) winter.touch(glowed.x0, glowed.y0, glowed.x1, glowed.y1);
    glowed = null;
    if (!hand || hand.heat <= 0.02) return false;
    const { x, y, heat } = hand;
    const took = cold.warm(dt, x, y, r, heat * 1.15);
    water += took * 0.9;
    if (took > 0) glowed = { x0: x - r * 1.6, y0: y - r * 1.6, x1: x + r * 1.6, y1: y + r * 1.6 };
    if (water > 5 && runs.length < 14) {
      const [a, d] = [rng() * 6.283, Math.sqrt(rng()) * r * 0.8];
      const [px, py] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
      if (onLetters(px, py)) {
        water -= 5;
        runs.push({ x: px, y: py, v: 0, wait: rng() * 0.3, size: between(1.7, 2.7) * k });
      }
    }
    return took > 0 || heat < 1;
  }
  function stepRuns(dt: number): void {
    runs = runs.filter((d) => {
      d.wait -= dt;
      if (d.wait > 0) return true;
      // It sticks, gathers and runs on, never straight.
      d.v = Math.min(95 * k, d.v + 230 * k * dt);
      if (rng() < dt * 2.6) {
        d.wait = between(0.08, 0.32);
        d.v = 0;
      }
      d.y += d.v * dt;
      d.x += Math.sin(d.y * 0.5 + d.size * 9) * d.v * dt * 0.22;
      if (onLetters(d.x, d.y)) {
        cold.damp(d.x, d.y, 3);
        return true;
      }
      if (winter.feed(d.x, d.y, 4.5 * k)) return false;
      debris.burst(DROP, 1, d.x, d.y + 1, { size: d.size * 1.2, vy: 10, life: 2 });
      return false;
    });
    debris.beads = runs;
  }

  const alone: Story["alone"] = (kind) => {
    if (kind === "spurt") {
      // Mostly where there is most of it already.
      const x = ink.left + ink.width * (rng() < 0.6 ? between(0.72, 1.02) : between(0.2, 0.7));
      thick = Math.min(1.12, thick + 0.04);
      spurt = { x, y: ink.top + ink.height * 0.1, r: between(110, 165) * k, until: now + between(1.5, 2.4) };
      winter.swell(x, ink.top, 120 * k, 0.16);
      marks.healCracks = Math.max(marks.healCracks, 0.03);
    } else if (kind === "tick") {
      const at = { x: ink.left + ink.width * between(0.06, 0.94), y: ink.top + ink.height * between(0.04, 0.2) };
      // One long crack down through both lines, and one that leaves it along the letters.
      const down = Math.PI / 2 + between(-0.6, 0.6);
      crack([...hairCrack(at, down, ink.height * between(0.75, 1), k, rng), ...hairCrack(at, down + (rng() < 0.5 ? -1.2 : 1.2), ink.height * between(0.5, 1.1), k, rng)].sort((a, b) => a.far - b.far), at, 700 * k);
      debris.burst(POWDER, 9, at.x, at.y, { r: 6, vy: -14, spread: 46, size: 7 * k, life: 1.2 });
      debris.burst(CHIP, 11, at.x, at.y, { r: 5, vy: -90, spread: 110, size: 2 * k, life: 1.8 });
      book(4, () => (marks.healCracks = 0.02));
    } else if (kind === "needle") {
      // One of the longest icicles, or a tuft of the fur where there is none.
      const long = winter.icicles.filter((c) => c.length > 8 * k).sort((a, b) => b.length - a.length)[Math.floor(rng() * 4)];
      const tuft = winter.crystals.filter((c) => c.grown > 0.4)[Math.floor(rng() * 40)];
      const c = long ?? tuft;
      if (!c) return;
      const [x, y, r] = [c.x, c.y, 5 * k];
      const gone = winter.shed({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });
      gone.icicles.forEach((i) => debris.dropIcicle(i));
      letGo(gone.crystals, () => [between(-40, 40), between(-90, -30)], 5);
      debris.burst(POWDER, 5, x, y, { r: 5, vy: 10, spread: 30, size: 6 * k, life: 1.1 });
      debris.burst(CHIP, 6, x, y, { r: 5, vy: -30, spread: 60, size: 1.8 * k, life: 2 });
    } else if (kind === "breath") {
      for (let i = 0; i < 18; i++) book(i * 0.09, () => debris.burst(MIST, 1, ink.left + ink.width * between(0.1, 0.95), ink.top + ink.height * between(0.55, 0.95), { vx: between(-12, 2), vy: 13, spread: 6, size: 46 * k, life: 4 }));
    } else {
      breakAt({ x: alongAt(room, rng() < 0.7 ? between(0.8, 1) : 0.31), y: ink.top }, 74 * k, 0.45);
      thick = 0.8;
      loadedAt = now + params.load;
      book(1.9, () => refreeze(0.9, 1));
    }
  };

  /** It begins with the light: the ice comes over the title from its heavy end, and from the lumps. */
  function seeds(): void {
    for (const [u, s] of [[0.985, 0], [0.84, 0.35], [0.31, 0.5], [0.66, 0.8], [0.02, 0.9], [0.48, 1.1]] as const) {
      book(s, () => {
        cold.seed(alongAt(room, u), ink.top + ink.height * 0.1, 10 * k);
        refreeze(1.5, 1.35);
      });
    }
  }
  book(0.15, seeds);

  return {
    marks,
    debris,
    ring,
    hand: glow,
    pane: (s) => void (span = s),
    alone,
    next: () => Math.min(nextAlone, debris.next(), ...steps.map((s) => s.at)),
    loose: () => flying,
    step(t, dt) {
      now = t;
      const due = steps.filter((s) => s.at <= now);
      if (due.length) {
        steps = steps.filter((s) => s.at > now);
        due.forEach((s) => s.run());
      }
      if (now >= nextAlone) {
        const quiet = !hand && !regrow && !sweep && !wave && !running.length && !falling.length;
        nextAlone = now + (quiet ? params.every * between(0.5, 1.5) : 1.5);
        if (quiet) {
          const dice = rng();
          alone(now > loadedAt ? "release" : dice < 0.5 ? "spurt" : dice < 0.7 ? "tick" : dice < 0.86 ? "needle" : "breath");
        }
      }
      let busy = false;
      let slow = false;
      if (sweep) {
        stepSweep(sweep);
        busy = true;
      }
      if (wave) {
        stepWave(wave, dt);
        if (wave?.stage === 0) busy = true;
      }
      // Melting and freezing are slow: half the frames are enough for them, unless the wave drives the cold.
      owed += dt;
      const tick = wave?.stage === 0 || owed > 0.024;
      const by = Math.min(owed, 0.06);
      if (tick) owed = 0;
      if (tick && stepHand(by)) stirred = now + 0.2;
      if (tick && runs.length) stepRuns(by);
      if (runs.length) slow = true;
      const warm = hand && hand.heat > 0.05 ? { x: hand.x, y: hand.y, r: glow[2] * 1.12 } : null;
      const dead = !regrow && !spurt && !warm && now > stirred;
      if (!dead && tick) {
        if (regrow) {
          const on = cold.freeze(by, { thick, age: reach, pace: regrow.pace, ground: regrow.ground, x: 0, y: 0, r: Infinity }, warm);
          haste = regrow.haste;
          if (!on && !warm) {
            // What is left of the cracks closes too.
            marks.healCracks = 0.05;
            regrow = null;
          }
        } else if (spurt) {
          cold.freeze(by, { thick, age: reach, pace: 0.4, ground: 0, ...spurt }, warm);
          haste = 0.32;
          if (now > spurt.until) spurt = null;
        }
        if (winter.grow(by, haste, warm ? { ...warm, r: glow[2], heat: hand?.heat ?? 0 } : null)) stirred = now + 0.2;
        if (cold.dry(by)) stirred = now + 0.2;
      }
      if (wave?.stage === 0) busy = true;
      else if (!dead && ((regrow && !warm) || spurt || now <= stirred)) slow = true;
      if (running.length) {
        busy = true;
        running = running.filter((c) => {
          while (c.lines.length && c.lines[0].far <= (now - c.t0 + dt) * c.speed) addLine(c.lines.shift() as CrackLine);
          return c.lines.length > 0;
        });
      }
      if (falling.length) {
        busy = true;
        const go = falling.filter((f) => f.when <= now);
        falling = falling.filter((f) => f.when > now);
        go.forEach((f) => release(f));
      }
      if (ringAt) {
        const u = now - ringAt.t0;
        const beat = u % 0.34;
        [ring[0], ring[1], ring[2], ring[3]] = [ringAt.x, ringAt.y, 8 * k + beat * 560 * k, u > 1.02 ? 0 : 1.05 * Math.exp(-u * 1.9) * (1 - beat / 0.34)];
        const r = 210 * k;
        winter.touch(ringAt.x - r, Math.max(ink.top - 4, ringAt.y - r), ringAt.x + r, Math.min(ink.top + ink.height + 4, ringAt.y + r));
        if (u > 1.02) ringAt = null;
        busy = true;
      }
      const loose = debris.step(now, dt);
      flying = loose > 0;
      if (loose === 3) busy = true;
      return busy ? "busy" : loose === 2 || wave ? "slow" : slow || loose ? "creep" : "rest";
    },
    point(at) {
      if (!at) {
        if (!hand) return false;
        hand = null;
        if (!regrow && !wave && !sweep) refreeze(0.75, 0.9);
        nextAlone = Math.max(nextAlone, now + 3);
        return true;
      }
      const near = toLetters(o, room, at.x, at.y) < 20 * k || cold.age(at.x, at.y) > 0;
      if (!hand && !near) return false;
      if (!hand) hand = { ...at, heat: 0 };
      // A hand that flies past warms nothing.
      const moved = Math.hypot(at.x - hand.x, at.y - hand.y);
      hand.heat *= Math.exp(-moved / (150 * k));
      hand.x = at.x;
      hand.y = at.y;
      if (!near && hand.heat < 0.05) hand = null;
      if (!regrow && !wave && !sweep && now > sore) refreeze(0.75, 0.9);
      return true;
    },
    scrape(from, to, dt) {
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      if (d < 0.5) return;
      const [dx, dy] = [(to.x - from.x) / d, (to.y - from.y) / d];
      const speed = clamp(d / Math.max(dt, 0.008), 60, 900);
      sore = now + 0.6;
      if (hand) hand.heat = 0;
      regrow = null;
      haste = 0;
      for (let s = 0; s <= d; s += 6 * k) {
        const [x, y] = [from.x + dx * s, from.y + dy * s];
        const r = between(9, 13) * k;
        const hit = (a: number, b: number) => Math.hypot(a - x, b - y) < r;
        const had = cold.strip({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, hit);
        const wide = r * 1.2;
        const off = winter.shed({ x0: x - wide, y0: y - wide, x1: x + wide, y1: y + wide }, (a, b) => Math.hypot(a - x, b - y) < r * 1.2);
        const throw_ = () => [dx * speed * between(0.15, 0.5), dy * speed * 0.3 - between(40, 170) * k] as [number, number];
        letGo(off.crystals, throw_);
        off.icicles.forEach((c) => debris.dropIcicle(c));
        if (!had) continue;
        const [vx, vy] = throw_();
        debris.burst(CURL, had > 5 ? 2 : 1, x + dx * 8, y + dy * 8, { r: 4, vx, vy, spread: 60, size: 4.6 * k, life: 4 });
        debris.burst(CHIP, 2, x + dx * 6, y + dy * 6, { r: 5, vx: vx * 1.2, vy, spread: 110, size: 1.7 * k, life: 3 });
        if (rng() < 0.55) debris.burst(POWDER, 1, x, y, { r: 6, vx: vx * 0.5, vy: vy * 0.4, spread: 40, size: 7 * k, life: 0.8 });
      }
      steps = steps.filter((s) => s.run !== afterScrape);
      steps.push({ at: now + 1, run: afterScrape });
      nextAlone = Math.max(nextAlone, now + 4);
    },
    blow(at, turn) {
      const over = at.x > ink.left - 70 * k && at.x < ink.left + ink.width + 70 * k && at.y > ink.top - 50 * k && at.y < room.floor;
      if (!over && !(cold.age(at.x, at.y) > 0)) return false;
      if (hand) hand.heat = 0;
      sore = now + 1.6;
      const free = !sweep && !wave;
      const which = turn ?? (free ? turns : 0);
      if (free || turn !== undefined) turns = (which + 1) % 3;
      nextAlone = Math.max(nextAlone, now + 5.5);
      loadedAt = Math.max(loadedAt, now + params.load * 0.6);
      if (which === 1) sweepOver(at);
      else if (which === 2 && span) letWinterOut(at);
      else if (which === 2) sweepOver(at);
      else {
        breakAt(at, (free ? 104 : 62) * k, 1);
        ringAt = { x: at.x, y: at.y, t0: now + 0.05 };
        if (!wave) book(1.25, () => refreeze(1.2, 1.5));
      }
      return true;
    },
  };
  function afterScrape(): void {
    refreeze(0.8, 1);
  }
}
