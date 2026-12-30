/**
 * Memento: the dark motel wall goes on beside him, and on it hang bad flash pictures of ordinary things. Time runs backwards
 * here: a picture fades to grey, is pulled back up, and when one develops again it shows something slightly else.
 */
import { clamp, type Rect } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { Stage, SurfaceScene } from "../kit/surface";
import { KNOTS, MATERIAL, MOST_PHOTOS } from "./material";
import { paper, type Brushes, type OwnPlay, type OwnSurfaceSpec, type Painter } from "./own-surface";
import { CAMERAS, CELL, COLS, KINDS, ROOM, ROOM_FRAGMENT, ROWS, SHOT_FRAGMENTS, STATES } from "./shots";
import { SCREEN_VERTEX } from "../kit/surface/surface.glsl";

/** A place on the wall: middle, angle, width; how it is held; whether one hangs there. */
export interface Place {
  x: number;
  y: number;
  turn: number;
  wide: number;
  tape: boolean;
  taken: boolean;
}

/** His outline from the left in shares of the still, for a few heights. */
const HIM = [[0.03, 0.44], [0.12, 0.37], [0.42, 0.35], [0.53, 0.36], [0.57, 0.24], [0.66, 0.15], [1, 0.1]] as const;
export const himAt = (s: SurfaceScene, y: number): number => {
  const v = (y - s.still.top) / Math.max(1, s.still.height);
  return s.still.left + (HIM.find(([to]) => v < to) ?? HIM[HIM.length - 1])[1] * s.still.width;
};
const TALL = 1.22;

/** The uppermost first; the first one is the one that is left at the end. Pure. */
export function placesOf(s: SurfaceScene): Place[] {
  const { ink } = s;
  const wide = s.phone ? clamp(s.width * 0.225, 72, 104) : clamp(ink.width * 0.3, 118, 190);
  const high = wide * TALL;
  const spot = (x: number, y: number, turn: number, share: number, tape: boolean, taken: boolean): Place => ({ x, y, turn, wide: wide * share, tape, taken });
  if (s.phone) {
    // Left of his head there is wall; right of it the window.
    const y = Math.max(high * 0.6, ink.top - high * 0.8);
    return [spot(wide * 1.08, y + wide * 0.1, 0.07, 1, false, true), spot(wide * 0.36, y - wide * 0.3, -0.09, 0.97, true, true)];
  }
  const foot = ink.top - 0.13 * wide;
  const upper = Math.max(high * 0.56, foot - high / 2);
  const rows = upper > high * 1.7 ? [upper - high * 1.12, upper] : [upper];
  const y = rows[0];
  const all = [
    spot(2.5 * wide, y + 0.03 * wide, -0.035, 1, false, true),
    spot(0.55 * wide, y + 0.02 * wide, -0.075, 1, true, true),
    spot(4.42 * wide, y + 0.07 * wide, -0.05, 0.98, true, true),
    spot(1.5 * wide, y - 0.1 * wide, 0.05, 0.97, false, true),
    spot(3.5 * wide, y - 0.16 * wide, 0.07, 0.96, true, false),
    spot(5.32 * wide, y - 0.2 * wide, 0.035, 0.98, false, true),
  ];
  if (rows[1]) all.push(spot(0.95 * wide, rows[1] + 0.02 * wide, 0.06, 0.98, false, true), spot(1.98 * wide, rows[1] - 0.05 * wide, -0.05, 0.97, true, false));
  else {
    // Beside the title, half behind his shoulder; and an empty place low down.
    all.push(spot(ink.left + ink.width + 0.98 * wide, ink.top + 0.52 * wide, 0.085, 0.95, false, true));
    const right = s.texts.reduce((m, t) => (t.top > ink.top + ink.height + 0.6 * wide ? Math.max(m, t.left + t.width) : m), 0);
    all.push(spot(right + 0.95 * wide, ink.top + 1.5 * wide, -0.09, 0.9, true, false));
  }
  // Those he stands before for the most part are not there.
  return all.filter((p) => p.x < himAt(s, p.y) + p.wide * 0.12 && p.x < s.width - p.wide * 0.3).slice(0, MOST_PHOTOS);
}

/** Where the last one comes to: large between the title and him, else above the title. */
export function middleOf(s: SurfaceScene, wide: number): Middle {
  if (s.phone) return { x: s.width * 0.235, y: Math.max(wide * 0.73, s.ink.top - 0.98 * wide), scale: 1.2 };
  const right = s.ink.left + s.ink.width + 12;
  const room = himAt(s, wide) - right;
  const scale = clamp(room / wide / 1.02, 1, 1.85);
  if (room > wide * 1.35) return { x: right + (scale * wide) / 2, y: Math.max(scale * wide * 0.65, s.ink.top - 0.3 * wide), scale };
  return { x: s.ink.left + s.ink.width * 0.4, y: Math.max(wide * 0.76, s.ink.top - 0.84 * wide), scale: 1.24 };
}

export interface Photo {
  place: Place;
  kind: number;
  state: number;
  /** 0 blank .. 1 all there. */
  dev: number;
  /** 0 on the wall .. 1 pulled away. */
  away: number;
  /** 0 at its place .. 1 in the middle of the wall. */
  mid: number;
  swing: number;
  pace: number;
  /** Counts what was started on it: an older run stops. */
  run: number;
  who: readonly [number, number, number, number];
}
/** Where the last one goes. */
export interface Middle {
  x: number;
  y: number;
  scale: number;
}

/** Middle, angle and scale now: it swings about its pin; pulled away it goes straight up, as if back into the camera. */
export function placed(p: Photo, middle: Middle): [number, number, number, number] {
  const { place: o } = p;
  const m = p.mid * p.mid * (3 - 2 * p.mid);
  const [arm, a] = [0.585 * o.wide, (o.turn + p.swing) * (1 - m)];
  const pin = [o.x + Math.sin(o.turn) * arm, o.y - Math.cos(o.turn) * arm];
  const [x, y] = [pin[0] - Math.sin(a) * arm, pin[1] + Math.cos(a) * arm];
  const jolt = p.away > 0 && p.away < 1 ? Math.sin(p.away * 60) * 0.7 : 0;
  return [x + (middle.x - x) * m + jolt, y + (middle.y - y) * m - p.away * (o.y + o.wide), a, 1 + (middle.scale - 1) * m];
}

/** Two soft flashes a second at most. */
const FLASH_EVERY = 0.6;

export interface PhotoPlay extends OwnPlay {
  cells(): number[];
  /** The pictures are painted: from now on they develop. */
  painted(): void;
}

function play({ scene: s, field, time, rng, now }: Stage): PhotoPlay {
  const places = placesOf(s);
  const wide = places[0]?.wide ?? 100;
  const first: readonly [number, number][] = [[0, 2], [1, 0], [2, 0], [3, 1], [5, 1], [4, 0], [5, 0], [1, 2], [4, 1]];
  const luck = (r: Rng) => [between(r, 0.02, 0.98), between(r, 0.1, 0.9), r() < 0.5 ? 0.25 : 0.8, r() < 0.45 ? between(r, 0.72, 1.1) : 0] as const;
  const photos: Photo[] = places.map((place, i) => ({ place, kind: first[i][0], state: first[i][1], dev: 1, away: place.taken ? 0 : 1, mid: 0, swing: 0, pace: 0, run: 0, who: luck(rng) }));
  const middle = middleOf(s, wide);
  const patch: Rect = s.phone
    ? { left: s.width * 0.3, top: places[0].y + 20, width: s.width * 0.62, height: wide * 2.1 }
    : { left: s.ink.left + s.ink.width * 0.52, top: s.ink.top - wide * 0.55, width: s.ink.width * 0.82, height: wide * 2.2 };
  const flash = { x: 0, y: 0, z: 0, last: -9, run: 0 };
  let night = 0;
  /** When the first pictures were there. */
  let born = 1e9;
  const early = (i: number) => clamp((now() - born - 0.09 * i) / 1.5, 0, 1);
  let ending = 0;
  let held: { p: Photo; until: number } | null = null;

  const develop = (p: Photo, to: number, secs: number, wait = 0) => {
    const me = p.run;
    let from: number | null = null;
    time.over(secs, (t) => {
      if (me !== p.run) return;
      from ??= p.dev;
      p.dev = from + (to - from) * t;
    }, wait);
  };
  /** The same thing, a little different. */
  const change = (p: Photo) => {
    if (p.kind >= KINDS) p.kind = 0;
    p.state = (p.state + 1) % STATES;
  };
  const forget = (p: Photo, secs: number, wait = 0, back = 2.6) => {
    p.run++;
    const me = p.run;
    develop(p, 0, secs, wait);
    time.after(wait + secs + 0.12, () => {
      if (me !== p.run) return;
      change(p);
      develop(p, 1, back);
    });
  };
  const pull = (p: Photo, to: 0 | 1, secs: number, wait: number, then?: () => void) => {
    const me = p.run;
    time.over(secs, (t) => {
      if (me !== p.run) return;
      const k = to ? t * t : 1 - (1 - t) ** 3;
      p.away = to ? k : 1 - k;
      if (t === 1) {
        if (!to) p.pace += (rng() < 0.5 ? -1 : 1) * 0.9;
        then?.();
      }
    }, wait);
  };
  const shoot = (x: number, y: number, much = 1) => {
    if (now() - flash.last < FLASH_EVERY) return;
    const me = ++flash.run;
    Object.assign(flash, { x, y, last: now() });
    time.over(0.75, (t) => {
      if (me === flash.run) flash.z = much * Math.min(1, t * 9) * (1 - t) ** 2;
    });
  };
  const knock = (x: number, y: number, much: number) => {
    for (const p of photos) p.pace += ((p.place.x < x ? 1 : -1) * much * 240) / (130 + Math.hypot(p.place.x - x, p.place.y - y));
  };
  const under = (x: number, y: number): Photo | null =>
    photos.find((p) => {
      if (p.away > 0.5) return false;
      const [px, py, a, k] = placed(p, middle);
      const [dx, dy] = [(x - px) / k, (y - py) / k];
      const w = p.place.wide;
      return Math.abs(Math.cos(a) * dx + Math.sin(a) * dy) < w * 0.53 && Math.abs(Math.cos(a) * dy - Math.sin(a) * dx) < w * 0.65;
    }) ?? null;
  const closest = (x: number, y: number) => photos.filter((p) => p.away < 0.5).sort((a, b) => Math.hypot(a.place.x - x, a.place.y - y) - Math.hypot(b.place.x - x, b.place.y - y))[0] as Photo | undefined;

  /** One is taken back; where one is missing another one comes. */
  const trade = (out: Photo) => {
    out.run++;
    out.pace += 0.7;
    develop(out, 0, 2.1, 0.25);
    pull(out, 1, 0.75, 2.55);
    const far = (p: Photo) => Math.hypot(p.place.x - out.place.x, p.place.y - out.place.y);
    const [into] = photos.filter((p) => p.away === 1 && p !== out).sort((a, b) => far(a) - far(b));
    if (!into) {
      // No other place on the wall: the same one comes back.
      time.after(3.6, () => change(out));
      pull(out, 0, 0.6, 3.65);
      develop(out, 1, 3, 4.3);
      return;
    }
    into.run++;
    into.dev = 0;
    change(into);
    pull(into, 0, 0.6, 2.9);
    develop(into, 1, 3, 3.6);
  };
  /** All of them fade and go; one is left, and it is of this room, with nobody in it. Then it runs back. */
  const finale = () => {
    const me = ++ending;
    const [last, ...rest] = photos;
    const there = rest.filter((p) => p.away < 0.5).sort((a, b) => b.place.x - a.place.x);
    const was = photos.map((p) => p.away < 0.5);
    there.forEach((p, i) => {
      p.run++;
      develop(p, 0, 0.55, 0.05 + i * 0.13);
      pull(p, 1, 0.5, 0.62 + i * 0.13);
    });
    last.run++;
    last.away = 0;
    const go = (from: number, to: number, secs: number, wait: number) => time.over(secs, (t) => me === ending && (last.mid = from + (to - from) * t), wait);
    const gone = 0.75 + there.length * 0.13;
    develop(last, 0, 0.6, gone);
    go(0, 1, 1, gone + 0.3);
    time.over(1.2, (t) => me === ending && (night = t), gone);
    time.after(gone + 0.75, () => me === ending && (last.kind = KINDS));
    develop(last, 1, 2, gone + 0.95);
    const back = gone + 4.9;
    develop(last, 0, 0.7, back);
    go(1, 0, 0.9, back + 0.5);
    time.over(1.4, (t) => me === ending && (night = 1 - t), back + 0.4);
    time.after(back + 0.8, () => {
      if (me !== ending) return;
      last.kind = 0;
      last.state = (last.state + 1) % STATES;
    });
    develop(last, 1, 2.2, back + 1);
    [...photos.keys()].slice(1).filter((i) => was[i]).sort((a, b) => photos[a].place.x - photos[b].place.x).forEach((i, n) => {
      const p = photos[i];
      time.after(back + 0.55, () => {
        p.dev = 0;
        change(p);
      });
      pull(p, 0, 0.55, back + 0.6 + n * 0.12);
      develop(p, 1, 2, back + 1.2 + n * 0.12);
    });
  };

  return {
    cells: () => photos.map((p) => (p.kind >= KINDS ? ROOM : p.kind * STATES + p.state)),
    painted: () => void (born = Math.min(born, now())),
    stroke: ({ from, to, speed }) => {
      const p = under(to.x, to.y);
      if (!p) {
        field.stroke(from.x, from.y, to.x, to.y, 15 + 13 * Math.min(1, speed / 1800), 8);
        return;
      }
      p.pace = clamp(p.pace - ((to.x - from.x) / p.place.wide) * 5, -5.5, 5.5);
      if (p.mid > 0) return;
      if (held?.p !== p) {
        if (held) forget(held.p, 0.3, 0, 2.4);
        p.run++;
        p.away = 0;
        develop(p, 0, 0.55);
      }
      held = { p, until: now() + 0.4 };
    },
    click: (go, x, y) => {
      const busy = photos[0].mid > 0;
      shoot(x, y, go === 3 ? 0.6 : 1);
      knock(x, y, go === 1 ? 1.2 : 2);
      if (busy) return;
      if (go === 1) {
        const p = under(x, y) ?? closest(x, y);
        if (p) forget(p, 0.28, 0.05, 2.4);
      } else if (go === 2) photos.forEach((p, i) => p.away < 0.5 && forget(p, 0.4, 0.05 + 0.09 * i, 1.9));
      else finale();
    },
    alone: (turn) => {
      const free = photos.filter((p) => p.away === 0 && p.dev === 1 && p.place.x < himAt(s, p.place.y) - p.place.wide * 0.3);
      const p = turn === 1 ? free[0] : free[Math.floor(rng() * free.length)];
      if (p) trade(p);
    },
    step: (dt) => {
      if (held && now() > held.until) {
        const { p } = held;
        held = null;
        change(p);
        p.run++;
        develop(p, 1, 2.4, 0.15);
      }
      let moving = held !== null || now() - born < 2.4;
      for (const p of photos) {
        if (Math.abs(p.swing) + Math.abs(p.pace) < 0.0008) {
          p.swing = p.pace = 0;
          continue;
        }
        moving = true;
        p.pace += (-170 * p.swing - 4.6 * p.pace) * dt;
        p.swing = clamp(p.swing + p.pace * dt, -0.32, 0.32);
      }
      return moving;
    },
    values: () => {
      const fill = (make: (p: Photo, i: number) => readonly number[]) => Array.from({ length: MOST_PHOTOS }, (_, i) => (photos[i] ? make(photos[i], i) : [0, 0, 0, 0])).flat();
      const pins = photos.filter((p) => !p.place.tape).map(({ place: o }) => [o.x + Math.sin(o.turn) * 0.585 * o.wide, o.y - Math.cos(o.turn) * 0.585 * o.wide]).sort((a, b) => a[0] - b[0]);
      const run = s.phone ? [] : [[-30, pins[0]?.[1] + 26], ...pins.filter(([x]) => x > 0)];
      const thread = Array.from({ length: KNOTS - 1 }, (_, i) => (run[i + 1] ? [...run[i], ...run[i + 1]] : [1, 0, 0, 0])).flat();
      return {
        uHome: fill((p) => [p.place.x, p.place.y, p.place.turn, p.place.wide]),
        uAt: fill((p) => (p.away >= 1 ? [0, 0, 0, 0] : placed(p, middle))),
        uFilm: fill((p, i) => [p.kind >= KINDS ? ROOM : p.kind * STATES + p.state, p.dev * early(i), Math.min(1, p.away * 3 + p.mid * 0.7), p.place.tape ? 1 : 0]),
        uMood: fill((p) => p.who),
        uThread: thread, uSag: 0.06, uSeam: s.phone ? 210 : clamp(s.still.width * 0.27, 200, 300),
        uPatch: [patch.left, patch.top, patch.width, patch.height], uFlash: [flash.x, flash.y, flash.z, 330],
        uGrid: [COLS, ROWS, CELL], uNight: night,
      };
    },
  };
}

function paint({ gl, programs, later, unit }: Brushes): Painter<PhotoPlay> {
  const atlas = paper(gl, unit("uShots"), COLS * CELL, ROWS * CELL, gl.RGBA8, true);
  const empty = gl.createVertexArray();
  const baked = new Set<number>();
  const programOf = (cell: number) => (cell === ROOM ? programs[0] : later(Math.floor(cell / STATES)));
  const bake = (cell: number, program: WebGLProgram) => {
    baked.add(cell);
    const kind = Math.floor(cell / STATES);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const [x, y] = [(cell % COLS) * CELL, Math.floor(cell / COLS) * CELL];
    gl.useProgram(program);
    atlas.aim();
    gl.viewport(x, y, CELL, CELL);
    gl.uniform3f(at("uCell"), x, y, CELL);
    if (cell === ROOM) gl.uniform1i(at("uStill"), 3);
    else {
      const c = CAMERAS[kind];
      gl.uniform3fv(at("uEye"), c.eye);
      gl.uniform3fv(at("uAt"), c.at);
      gl.uniform4fv(at("uLens"), c.lens);
      gl.uniform3f(at("uShot"), 0, cell % STATES, c.roll);
      gl.uniform1i(at("uZero"), 0);
    }
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, CELL, CELL);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  };
  return {
    scene: () => void baked.delete(ROOM),
    before: (p, clock) => {
      const missing = [...new Set(p.cells())].filter((c) => !baked.has(c));
      // One more in advance each time something is drawn, so that none has to be waited for.
      const next = Array.from({ length: ROOM + 1 }, (_, i) => i).find((c) => !baked.has(c) && !missing.includes(c));
      const now = missing.length || next === undefined ? missing : [next];
      const ready = now.flatMap((c) => {
        const program = programOf(c);
        return program ? [[c, program] as const] : [];
      });
      for (const [c, program] of ready) bake(c, program);
      // Not for ever: a scene that cannot be linked leaves its card blank.
      const waits = ready.length < missing.length && clock < 20;
      if (!waits) p.painted();
      if (!ready.length) return waits;
      atlas.settle();
      return waits;
    },
    dispose: () => {
      atlas.dispose();
      gl.deleteVertexArray(empty);
    },
  };
}

export const INSTANT_PHOTOS: OwnSurfaceSpec<PhotoPlay> = {
  id: "instant-photos", picture: "xdLtHTPj0zKSqVI2M9UaRm3KGV9",
  people: [[0.1, 1.01], [0.108, 0.88], [0.125, 0.698], [0.166, 0.62], [0.204, 0.57], [0.268, 0.546], [0.34, 0.526], [0.36, 0.512], [0.374, 0.475], [0.375, 0.4], [0.368, 0.27], [0.366, 0.18], [0.39, 0.08], [0.44, 0.02], [0.5, -0.01], [0.62, -0.01], [0.69, 0.1], [0.695, 0.24], [0.65, 0.4], [0.62, 0.6], [0.72, 0.7], [0.86, 0.86], [0.97, 1.01]],
  aside: [0.36, -110],
  material: MATERIAL,
  uniforms: {
    uAt: `vec4[${MOST_PHOTOS}]`, uHome: `vec4[${MOST_PHOTOS}]`, uFilm: `vec4[${MOST_PHOTOS}]`, uMood: `vec4[${MOST_PHOTOS}]`, uThread: `vec4[${KNOTS - 1}]`,
    uSag: "float", uSeam: "float", uPatch: "vec4", uFlash: "vec4", uGrid: "vec3", uNight: "float",
  },
  samplers: ["uShots"],
  passes: [[SCREEN_VERTEX, ROOM_FRAGMENT]],
  later: SHOT_FRAGMENTS.map((f) => [SCREEN_VERTEX, f] as const),
  heal: 9, rim: 0, alone: [2.8, 21, 32],
  play, paint,
  clickAt: (s) => ({ x: s.ink.left + s.ink.width * 0.5, y: s.ink.top - (s.phone ? 40 : 90) }),
};
