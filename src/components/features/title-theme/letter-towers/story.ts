/** What the towers do: lights that go out and come back, neighbours who answer, windows now and then, the morning over the clouds. Pure. */
import { between, clamp, smoothstep, type Rng } from "../kit";

export interface House {
  /** Dark from the roof down to this storey, and from the street up to that one. */
  down: number;
  up: number;
  /** How many of those are back, 0 to 1, and how many more than usual are at home. */
  back: number;
  more: number;
  job: { t: number; wait: number; from: "roof" | "street"; hold: number } | null;
  call: { t: number; wait: number; much: number } | null;
}
export interface Blink {
  tower: number;
  bay: number;
  floor: number;
  on: number;
  t: number;
  last: number;
}

const NONE = { down: -2, up: 999, back: 1 };
/** Seconds: a front goes dark, comes back. */
const FALL = 1.7;
const RETURN = 2.6;
const CALL = 5.2;
/** The morning: clouds up, sun, sun away, clouds down. */
export const MORNING = { rise: 4.6, sun: 3.4, sunFull: 6.6, dusk: 10.6, night: 12.8, sink: 11.6, end: 16.4 };

export interface Story {
  houses: House[];
  blinks: [Blink, Blink];
  /** Seconds into the morning, or null. */
  morning: number | null;
  /** 0 = the clouds lie under the street, 1 = just under the roofs. */
  sea: number;
  sun: number;
  wisp: { on: number; t: number | null; x: number; y: number; deep: number };
  /** Where the eye drifts by itself now and then, -1..1. */
  own: { x: number; y: number };
  step: (dt: number) => void;
  /** A tower was touched. */
  touch: (tower: number) => void;
  /** 2 = every frame, 1 = now and then, 0 = nothing but the traffic. */
  busy: () => 0 | 1 | 2;
  force: (go: 1 | 2 | 3, tower: number) => void;
}

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export function createStory(towers: readonly { x0: number; x1: number; y0: number }[], storeys: number, bays: readonly { tower: number; bay: number }[], rng: Rng, every = 17): Story {
  const houses: House[] = towers.map(() => ({ ...NONE, more: 0, job: null, call: null }));
  const middle = (i: number) => (towers[i].x0 + towers[i].x1) / 2;
  const sameLine = (i: number, j: number) => Math.abs(towers[i].y0 - towers[j].y0) < 0.2;
  const blink = (): Blink => ({ tower: -9, bay: 0, floor: 0, on: 0, t: -between(rng, 1.5, 6), last: 6 });
  const blinks: [Blink, Blink] = [blink(), blink()];
  let goes = 0;
  /** Seconds to the next lean and to the next wisp of cloud. */
  let [nextLean, nextWisp] = [between(rng, 0.6, 1) * every, between(rng, 5, 9)];

  const dark = (i: number, wait: number, from: "roof" | "street", hold: number) => {
    if (!houses[i].job) houses[i].job = { t: 0, wait, from, hold };
  };
  const answer = (i: number, wait: number, much: number) => {
    if (!houses[i].call && !houses[i].job) houses[i].call = { t: 0, wait, much };
  };

  /** One tower, from the roof down; the neighbours come home to see. */
  function one(i: number): void {
    dark(i, 0, "roof", 0.5);
    houses.forEach((_, j) => {
      const d = Math.abs(middle(i) - middle(j)) * 6 + (sameLine(i, j) ? 0 : 0.5);
      if (j !== i && d < 1.7) answer(j, 0.35 + d * 0.42 + 0.2 * rng(), clamp(0.72 - d * 0.32, 0.15, 0.62));
    });
  }
  /** From the street up, and on along the title both ways until all of it is dark. */
  function wave(i: number): void {
    const reach = (j: number) => Math.abs(middle(i) - middle(j)) + (sameLine(i, j) ? 0 : 0.07);
    const most = Math.max(...houses.map((_, j) => reach(j)));
    houses.forEach((_, j) => {
      const wait = reach(j) * 1.7;
      // Those furthest away are the first to have light again.
      dark(j, wait, "street", (most - reach(j)) * 1.7 + 0.55 + (1 - reach(j) / most) * 1.3);
    });
  }

  const s: Story = {
    houses,
    blinks,
    morning: null,
    sea: 0,
    sun: 0,
    wisp: { on: 0, t: null, x: 0, y: 0, deep: 0.3 },
    own: { x: 0, y: 0 },
    step(dt) {
      for (const h of houses) {
        if (h.job) {
          const j = h.job;
          j.t += dt;
          const t = j.t - j.wait;
          if (t >= 0) {
            // The first storeys go one at a time, the far ones below in a rush.
            const n = clamp(t / FALL, 0, 1);
            if (j.from === "roof") [h.down, h.up] = [(storeys + 4) * n ** 1.7 - 1.5 * (1 - n), 999];
            else [h.down, h.up] = [-2, (storeys + 4) * (1 - n ** 0.6) - 2.5 * n];
            const r = clamp((t - FALL - j.hold) / RETURN, 0, 1);
            h.back = r * r * (3 - 2 * r);
            if (r >= 1) {
              Object.assign(h, NONE);
              h.job = null;
            }
          }
        }
        if (h.call) {
          h.call.t += dt;
          const t = h.call.t - h.call.wait;
          h.more = h.call.much * smoothstep(0, 1.5, t) * (1 - smoothstep(CALL - 2.4, CALL, t));
          if (t > CALL) [h.more, h.call] = [0, null];
        }
      }
      for (const b of blinks) {
        b.t += dt;
        if (b.t > 0 && b.tower < 0 && bays.length) {
          const at = bays[Math.min(bays.length - 1, Math.floor(rng() * bays.length))];
          Object.assign(b, { tower: at.tower, bay: at.bay, floor: 1 + Math.floor(rng() ** 1.6 * 9), last: between(rng, 5, 14) });
        }
        b.on = b.t <= 0 ? 0 : smoothstep(0, 0.5, b.t) * (1 - smoothstep(b.last, b.last + 0.6, b.t));
        if (b.t > b.last + 0.7) Object.assign(b, { tower: -9, t: -between(rng, 2, 9), on: 0 });
      }
      nextLean -= dt;
      if (nextLean < 0) {
        const back = s.own.x !== 0;
        const way = rng() < 0.5 ? -1 : 1;
        Object.assign(s.own, back ? { x: 0, y: 0 } : { x: way * between(rng, 0.32, 0.55), y: between(rng, -0.35, 0.25) });
        nextLean = back ? between(rng, 0.7, 1.3) * every : between(rng, 3, 5);
      }
      const w = s.wisp;
      nextWisp -= dt;
      if (nextWisp < 0 && w.t === null) {
        Object.assign(w, { t: 0, x: rng(), y: rng(), deep: between(rng, 0.14, 0.34) });
        nextWisp = between(rng, 26, 50);
      }
      if (w.t !== null) {
        w.t += dt;
        w.x += dt * 0.012;
        w.on = smoothstep(0, 5, w.t) * (1 - smoothstep(11, 17, w.t));
        if (w.t > 17) [w.t, w.on] = [null, 0];
      }
      if (s.morning !== null) {
        s.morning += dt;
        const m = MORNING;
        const t = s.morning;
        s.sea = ease(clamp(t / m.rise, 0, 1)) * (1 - ease(clamp((t - m.sink) / (m.end - m.sink), 0, 1)));
        s.sun = ease(clamp((t - m.sun) / (m.sunFull - m.sun), 0, 1)) * (1 - ease(clamp((t - m.dusk) / (m.night - m.dusk), 0, 1)));
        if (t > m.end) [s.morning, s.sea, s.sun] = [null, 0, 0];
      }
    },
    touch(tower) {
      if (tower < 0 || tower >= houses.length) return;
      const { job } = houses[tower];
      if (job) {
        // It lies in the dark: a touch brings its people back at once.
        const since = job.t - job.wait - FALL;
        if (since > 0) job.hold = Math.min(job.hold, since);
        else if (job.t > job.wait) job.hold = 0;
        return;
      }
      if (s.morning !== null || houses.filter((h) => h.job).length > 6) {
        answer(tower, 0, 0.7);
        return;
      }
      goes++;
      s.force(((goes - 1) % 3) + 1 as 1 | 2 | 3, tower);
    },
    force(go, tower) {
      if (go === 1) one(tower);
      else if (go === 2) wave(tower);
      else if (s.morning === null) {
        s.morning = 0;
        // The tower that was touched goes dark first, as before: only then the white comes up.
        dark(tower, 0, "roof", 3);
      }
    },
    busy() {
      if (s.morning !== null || houses.some((h) => h.job || h.call)) return 2;
      return s.wisp.t !== null || blinks.some((b) => b.on > 0 && b.on < 1) ? 1 : 0;
    },
  };
  return s;
}
