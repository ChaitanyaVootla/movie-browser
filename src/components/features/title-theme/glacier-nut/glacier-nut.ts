/** Ice Age: one acorn too many. The blue glacier of the still goes on round the title; an acorn lies on it, and wherever it is pressed in, the ice gives. */
import { between, clamp } from "../kit";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import type { SurfaceScene } from "../kit/surface/measure";
import { acorn, NUT_EACH } from "./acorn";
import { BACK_FRAG, BLOCK_FRAG, BLOCK_VERT, NUT_FRAG, NUT_VERT } from "./shaders";
import { blockAt, browOf, buildWall, EACH, MOST, SLANT, step, STEPS, topAt, type Block } from "./wall";

const [BEHIND, BLOCK, NUT, SPECK] = [0, 1, 2, 3];
type V3 = readonly [number, number, number];
const ease = (t: number) => t * t * (3 - 2 * t);
const out = (t: number) => 1 - (1 - t) ** 3;
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The foot of the ice: on a phone it ends in the dark under the title. */
const footOf = (s: SurfaceScene) => (s.phone ? s.ink.top + s.ink.height + 118 : s.height);

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng } = room;
  const foot = footOf(s);
  const wall = buildWall(s, foot);
  const { blocks, size } = wall;
  const specks = new Specks(rng);
  const big = s.phone ? 21 : clamp(s.height / 540, 0.85, 1.35) * 39;

  // The acorn lies high on the brow, near the title, where it is level; not on him and not behind the letters.
  const right = s.ink.left + s.ink.width;
  const wish = s.phone ? s.width * 0.3 : right + 45;
  let homeX = wish;
  let least = 1e9;
  for (let x = big * 2; x < s.width - big * 2; x += 4) {
    const [l, m, r] = [-0.7, 0, 0.7].map((k) => topAt(wall, s.width, x + k * big));
    const y = m - big * 0.7;
    const box = Math.hypot(Math.max(s.ink.left - x, 0, x - right), Math.max(s.ink.top - y, 0, y - s.ink.top - s.ink.height));
    const bad = Math.abs(l - m) + Math.abs(r - m) + 1.5 * Math.max(0, m - l, m - r) + 0.2 * Math.abs(x - wish)
      + 8 * Math.max(0, big * 1.5 - room.toPeople(x, y)) + 8 * Math.max(0, big * 1.5 - box) + 8 * Math.max(0, big * 1.7 - m) + 0.5 * y;
    if (bad < least) [least, homeX] = [bad, x];
  }
  const HOME: V3 = [homeX, Math.min(...[-0.5, 0, 0.5].map((k) => topAt(wall, s.width, homeX + k * big))) - big * 0.52, -44];
  const LIES: V3 = [-0.8, -0.34, 0.3];
  const nut = { at: HOME, axis: LIES, roll: 0.6 };
  /** Which of its ways is on; an older one stops. */
  let way = 0;
  let homeAt = 0;
  let busy = false;
  const cracked = blocks.map(() => 0);
  const open = blocks.map(() => 0);
  const light = { x: 0, y: 0, reach: 200, power: 0, to: 0 };
  let stands = 1;
  const hand = { x: 0, y: 0, power: 0, calm: 9 };

  store.texture(OWN_UNIT, gl.CLAMP_TO_EDGE, gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, STEPS, 1, 0, gl.RG, gl.FLOAT, browOf(wall, s.width, foot)));
  const ice = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, wall.data, gl.STATIC_DRAW);
    attribute(0, 3, EACH, 0);
    attribute(1, 3, EACH, 3);
    attribute(2, 3, EACH, 6);
    store.buffer(gl.ELEMENT_ARRAY_BUFFER, wall.list, gl.STATIC_DRAW);
  });
  const shape = acorn();
  const nutArray = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, shape.data, gl.STATIC_DRAW);
    attribute(0, 3, NUT_EACH, 0);
    attribute(1, 4, NUT_EACH, 3);
    store.buffer(gl.ELEMENT_ARRAY_BUFFER, shape.list, gl.STATIC_DRAW);
  });
  const none = store.array(() => undefined);
  const drawSpecks = speckDrawer(store);
  const mids = new Float32Array(MOST * 4);
  blocks.forEach((o, i) => mids.set([o.x, o.y, o.seed, o.open ? 1 : 0], i * 4));

  /** Snow and splinters. */
  const powder = (x: number, y: number, n: number, much: number, wide = size * 0.7) => {
    specks.throw({ n: Math.ceil(n * 0.7), x, y, wide, high: size * 0.2, speed: 90 * much, angle: -Math.PI / 2, spread: 2, size: [0.6, 2.2], color: [0.36, 0.6, 0.76], much: 0.75, life: 0.8, gravity: 620, drag: 0.6, soft: 0.1 });
    specks.throw({ n: Math.ceil(n * 0.4), x, y, wide, high: size * 0.3, speed: 42 * much, angle: Math.PI / 2, spread: 2.4, size: [size * 0.12, size * 0.5], color: [0.3, 0.52, 0.68], much: 0.1, life: 1.7, gravity: 70, drag: 1.5, soft: 1 });
  };
  const crumble = (o: Block, much: number) => powder(o.x + o.at[0], o.y + o.at[1] - size * 0.5, 7, much);

  /** The ice gives round a place, the nearest first. */
  const crack = (x: number, y: number, much: number, reach: number) => {
    [light.x, light.y, light.reach, light.to] = [x, y, reach * 0.42, Math.min(1.3, 0.6 + much * 0.35)];
    blocks.forEach((o, i) => {
      const [dx, dy] = [o.x + o.z * SLANT[0] - x, o.y + o.z * SLANT[1] - y];
      const far = Math.hypot(dx, dy) || 1;
      if (far > reach) return;
      const near = (1 - far / reach) ** 0.7 * much;
      const [ux, uy] = [dx / far, dy / far];
      const to = [ux * (4 + 9 * near), uy * (3 + 7 * near) + 2 * near, between(rng, -16, 16) * near, between(rng, -0.09, 0.09) * near, between(rng, -0.11, 0.11) * near, between(rng, -0.055, 0.055) * near].map((v) => v * Math.min(1.5, 0.5 + near));
      time.after(far / 950, () => {
        if (o.free) return;
        o.to = to;
        o.v = o.v.map((v, k) => v + to[k] * 26);
        cracked[i] = Math.min(1, 0.45 + near);
        if (near > 0.3 || o.open) crumble(o, 0.5 + near * 0.5);
      });
    });
  };
  /** It freezes together again. */
  const heal = () => {
    blocks.forEach((o, i) => {
      o.to = [0, 0, 0, 0, 0, 0];
      cracked[i] = 0;
    });
    light.to = 0;
  };

  /** Over there in a bow; `z` towards us. */
  const hop = (to: V3, axis: V3, seconds: number, bow: V3, turns: number, then?: () => void) => {
    const mine = ++way;
    const [from, was, roll] = [nut.at, nut.axis, nut.roll];
    time.over(seconds, (t) => {
      if (mine !== way) return;
      const up = 4 * t * (1 - t);
      const p = mix(from, to, t);
      nut.at = [p[0] + bow[0] * up, p[1] + bow[1] * up, p[2] + bow[2] * up];
      nut.axis = mix(was, axis, ease(t));
      nut.roll = roll + turns * Math.PI * 2 * t;
      if (t === 1) then?.();
    });
  };
  const settle = (high: number) => {
    // Twice more, less each time.
    if (high < 6) return;
    powder(HOME[0], HOME[1] + big * 0.6, high > 20 ? 9 : 4, 0.5, big);
    hop(HOME, LIES, 0.0056 * Math.sqrt(high) * 10, [0, -high, 0], 0, () => settle(high * 0.3));
  };
  const goHome = () => {
    homeAt = 0;
    heal();
    hop(HOME, LIES, 0.62, [0, -big * 2.4, 60], 1, () => settle(16));
  };
  /** Back on its place when nobody has asked for it for a while. */
  const later = (seconds: number) => {
    const waits = homeAt > 0;
    homeAt = room.now() + seconds;
    const look = () => {
      if (!homeAt || busy) return;
      const left = homeAt - room.now();
      if (left <= 0.02) goHome();
      else time.after(left, look);
    };
    if (!waits) time.after(seconds, look);
  };
  const within = (x: number, y: number, r: { left: number; top: number; width: number; height: number }, more: number) =>
    x > r.left - more && x < r.left + r.width + more && y > r.top - more && y < r.top + r.height + more;
  /** Next to the letters and texts, never behind them: beside them where there is room, else above the title. */
  const clear = (x: number, y: number): readonly [number, number] => {
    const [cx, cy] = offTexts(x, y);
    // Nor on him: back to the left until it is off.
    let free = cx;
    while (free > big * 2 && room.toPeople(free, cy) < big * 1.25) free -= 6;
    return [free, cy];
  };
  const offTexts = (x: number, y: number): readonly [number, number] => {
    for (const r of [s.ink, ...s.texts]) {
      if (!within(x, y, r, big * 0.9)) continue;
      const side = r.left + r.width + big * 1.15;
      if (!s.phone && side - x < s.width * 0.14) return [side, y];
      return [x, s.ink.top - big * 1.05];
    }
    return [x, y];
  };
  /** Where it sticks in the ice under a point of the screen. */
  const sticks = (px0: number, py0: number): V3 => {
    const [x, y] = clear(px0, py0);
    const o = blockAt(wall, x, y);
    const px = clamp(x, o.x - size * 0.45, o.x + size * 0.45);
    const py = clamp(y, o.y - size * 0.55, o.y + size * 0.6);
    const z = o.z + big * 0.18;
    return [(Math.abs(px - x) > size * 0.6 ? px : x) - z * SLANT[0], (Math.abs(py - y) > size * 0.6 ? py : y) - z * SLANT[1], z];
  };
  const IN: V3 = [0.5, -0.62, 0.6];

  const press = (x: number, y: number, much: number, reach: number) => {
    const to = sticks(x, y);
    const [sx, sy] = [to[0] + to[2] * SLANT[0], to[1] + to[2] * SLANT[1]];
    const over: V3 = [to[0] + 14, to[1] - 18, to[2] + big * 1.5];
    hop(over, IN, 0.24, [0, -30, 40], 1, () => hop(to, IN, 0.07, [0, 0, 0], 0.1, () => {
      crack(sx, sy, much, reach);
      powder(sx, sy, 12, 1, big);
      later(4.6);
    }));
  };

  const finale = (x: number, y: number) => {
    busy = true;
    homeAt = 0;
    press(x, y, 1.5, Math.hypot(s.width, foot));
    time.after(0.35, () => (homeAt = 0));
    // It holds one more moment. Then it goes, from the crack outwards.
    let latest = 0;
    blocks.forEach((o) => {
      const far = Math.hypot(o.x - x, o.y - y);
      const when = 1.2 + far / 900 + rng() * 0.12 + Math.max(0, (foot - o.y) / foot) * 0.12;
      latest = Math.max(latest, when);
      time.after(when, () => {
        o.free = true;
        o.v = [((o.x - x) / (far + 60)) * between(rng, 30, 130), between(rng, -90, 40), between(rng, 40, 240), between(rng, -1.5, 1.5), between(rng, -1.2, 1.2), between(rng, -1.1, 1.1)];
        crumble(o, 1.3);
        if (rng() < 0.5) time.after(0.45, () => powder(o.x, foot * 0.86, 6, 1.3, size * 1.6));
      });
    });
    time.after(1.0, () => (light.to = 0.75));
    time.over(0.9, (t) => (stands = 1 - ease(t)), 1.35);
    // The acorn comes down with it, bounces, and rolls out from under it.
    const ground = Math.min(foot * 0.86, foot - big * 1.4);
    const end: V3 = [HOME[0] + big * 0.4, ground, 30];
    time.after(1.32, () => {
      const from = nut.at;
      const way1: V3 = mix(from, end, 0.5);
      hop([way1[0], ground, 60], [0.9, 0.1, 0.4], Math.max(0.3, Math.sqrt((2 * Math.max(20, ground - from[1])) / 1500)), [0, -(ground - from[1]) * 0.22, 20], 1.2, () => {
        powder(way1[0], ground + big * 0.5, 9, 0.9, big);
        hop([mix(way1, end, 0.7)[0], ground, 40], [0.75, -0.2, 0.6], 0.42, [0, -big * 1.7, 0], 0.8, () => {
          powder(nut.at[0], ground + big * 0.5, 5, 0.6, big);
          hop(end, [0.85, -0.12, 0.5], 0.5, [0, -big * 0.3, 0], 0.5);
        });
      });
    });
    // New ice grows out of the ground and takes it along.
    const again = latest + 1.05;
    const long = 1.15;
    time.over(0.7, (t) => (stands = ease(t)), again + 0.75);
    time.after(again, () => {
      const deep = foot + size * 1.4;
      heal();
      blocks.forEach((o, i) => {
        o.free = false;
        o.v.fill(0);
        open[i] = 0;
        const late = 0.32 * noiseOf(i) + 0.25 * Math.abs(o.x - HOME[0]) / s.width;
        o.at = [0, deep, 0, 0, 0, 0];
        o.to = [...o.at];
        time.over(long, (t) => {
          o.at[1] = o.to[1] = deep * (1 - out(t));
          if (t === 1 && o.open) crumble(o, 0.35);
        }, late);
      });
      const from = nut.at;
      const mine = ++way;
      time.over(long, (t) => {
        if (mine !== way) return;
        // On top as soon as the ice is there.
        const brow = HOME[1] + deep * (1 - out(t));
        nut.at = [from[0] + (HOME[0] - from[0]) * ease(t), Math.min(from[1], brow), from[2] + (HOME[2] - from[2]) * ease(t)];
        nut.axis = mix(LIES, [0.2, -1, 0.3], Math.sin(Math.PI * t) * 0.6);
        nut.roll += 0.03;
        if (t === 1) hop(HOME, LIES, 0.66, [0, -big * 2.6, 0], 2, () => settle(24));
      }, 0.1);
    });
    time.after(again + long + 1.4, () => {
      busy = false;
      heal();
    });
  };
  const noiseOf = (i: number) => (Math.sin(i * 91.7) * 4375.5 + 1e4) % 1;

  return {
    click(go, x, y) {
      if (busy) {
        for (const o of blocks) if (Math.hypot(o.x - x, o.y - y) < size * 1.6) o.v[2] += 120;
        powder(x, y, 5, 0.8, 20);
        return;
      }
      hand.calm = 0;
      if (go === 3) finale(x, y);
      else press(x, y, go === 1 ? 0.75 : 1.15, size * (go === 1 ? 3.4 : 5.4));
    },
    stroke({ from, to, speed }) {
      [hand.x, hand.y, hand.calm] = [to.x, to.y, 0];
      if (busy) return;
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const l = Math.hypot(dx, dy);
      if (l < 0.5) return;
      const much = 0.35 + Math.min(1, speed / 1400);
      way++;
      const at = sticks(to.x, to.y);
      nut.at = mix(nut.at, [at[0], at[1], at[2] + 4], 0.6);
      nut.axis = mix(nut.axis, [0.3 + (dx / l) * 0.55, -0.3 + (dy / l) * 0.55, 0.75], 0.35);
      nut.roll += (l / big) * 0.7;
      [light.x, light.y, light.reach, light.to] = [to.x, to.y, size * 1.9, 0.55 + much * 0.45];
      const n = Math.max(1, Math.ceil(l / 26));
      for (let k = 1; k <= n; k++) {
        const [x, y] = [from.x + (dx * k) / n, from.y + (dy * k) / n];
        blocks.forEach((o, i) => {
          const far = Math.hypot(o.x + o.z * SLANT[0] - x, o.y + o.z * SLANT[1] - y);
          if (far > size * 0.95) return;
          const near = (1 - far / (size * 0.95)) * much;
          cracked[i] = Math.min(1, cracked[i] + near * 1.1);
          // They are pushed along, and lean after it.
          o.to[0] = clamp(o.to[0] + (dx / l) * near * 8, -20, 20);
          o.to[1] = clamp(o.to[1] + (dy / l) * near * 8, -14, 18);
          o.to[2] = clamp(o.to[2] + (o.seed - 0.35) * near * 15, -18, 30);
          o.to[3] = clamp(o.to[3] - (dy / l) * near * 0.06, -0.17, 0.17);
          o.to[4] = clamp(o.to[4] + (dx / l) * near * 0.06, -0.17, 0.17);
          o.to[5] = clamp(o.to[5] + (o.seed - 0.5) * near * 0.05, -0.08, 0.08);
        });
        if (rng() < 0.55) powder(x, y, 3, 0.6 + much * 0.6, 14);
      }
      later(3.2);
    },
    hover(p) {
      if (hand.power < 0.02) [hand.x, hand.y] = [p.x, p.y];
      [hand.x, hand.y, hand.calm] = [p.x, p.y, 0];
      if (!busy && homeAt === 0 && Math.hypot(p.x - HOME[0], p.y - HOME[1]) < big * 1.7 && nut.at === HOME) {
        // It will not be taken so easily.
        const [side, spin] = [clamp(p.vx / 400, -1, 1), p.vx > 0 ? 0.5 : -0.5];
        nut.at = [HOME[0], HOME[1], HOME[2]];
        hop(HOME, LIES, 0.42, [side * 10, -big * 0.9, 0], spin, () => (nut.at = HOME));
      }
      return true;
    },
    alone(turn) {
      if (busy || homeAt) return;
      // It hops, comes down, and the ice says something.
      hop(HOME, LIES, 0.62, [0, -big * (turn === 1 ? 2.7 : 1.9), 0], turn % 2 ? 1 : -1, () => {
        powder(HOME[0], HOME[1] + big * 0.6, 12, 0.7, big);
        crack(HOME[0] - big * 0.4, HOME[1] + size * 0.6, turn === 1 ? 0.8 : 0.55, size * (turn === 1 ? 4.4 : 3));
        settle(20);
        time.after(1.9, () => {
          if (!homeAt && !busy) heal();
        });
      });
    },
    step(dt) {
      let moves = step(wall, dt, 1, foot) || busy;
      for (let i = 0; i < open.length; i++) {
        const d = cracked[i] - open[i];
        if (Math.abs(d) < 0.004) {
          open[i] = cracked[i];
          continue;
        }
        open[i] += d * (1 - Math.exp(-dt * (d > 0 ? 18 : 2.4)));
        moves = true;
      }
      const d = light.to - light.power;
      if (Math.abs(d) > 0.004) {
        light.power += d * (1 - Math.exp(-dt * (d > 0 ? 9 : 2.2)));
        moves = true;
      } else light.power = light.to;
      hand.calm += dt;
      const want = hand.calm < 1.6 ? 1 : 0;
      if (Math.abs(want - hand.power) > 0.004) {
        hand.power += (want - hand.power) * (1 - Math.exp(-dt * (want ? 7 : 2)));
        moves = true;
      } else hand.power = want;
      return specks.step(dt) || moves || want > 0;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const move = new Float32Array(MOST * 4);
      const spin = new Float32Array(MOST * 4);
      blocks.forEach((o, i) => {
        move.set([o.at[0], o.at[1], o.at[2], open[i]], i * 4);
        spin.set([o.at[3], o.at[4], o.at[5], 0], i * 4);
      });
      const shared = {
        uTop: OWN_UNIT, uStands: stands, uPx: [canvas.width, canvas.height], uMove: move, uSpin: spin, uMid: mids,
        uHit: [light.x, light.y, light.reach, light.power], uHand: [hand.x, hand.y, size * 1.15, hand.power * 0.5],
        uShade: [nut.at[0] + nut.at[2] * SLANT[0] - big * 0.35, HOME[1] - 13 + big * 0.62, big, 0.8 * clamp(1 - (HOME[1] - nut.at[1]) / (big * 3), 0, 1) * clamp(1 - Math.abs(nut.at[0] - HOME[0]) / big, 0, 1)],
        uFoot: s.phone ? [s.ink.top + s.ink.height + 6, foot - 6, 0, 26] : [foot * 0.76, foot - 6, 0, 34],
      };
      gl.disable(gl.DEPTH_TEST);
      bind(BEHIND, shared);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bind(BLOCK, shared);
      gl.bindVertexArray(ice);
      gl.drawElements(gl.TRIANGLES, wall.list.length, gl.UNSIGNED_SHORT, 0);
      bind(NUT, { uNut: [...nut.at, big], uAxis: [...nut.axis, nut.roll] });
      gl.bindVertexArray(nutArray);
      gl.drawElements(gl.TRIANGLES, shape.list.length, gl.UNSIGNED_SHORT, 0);
      bind(SPECK);
      drawSpecks(specks.list);
      gl.bindVertexArray(null);
    },
  };
}

export const GLACIER_NUT: HostSpec = {
  id: "glacier-nut",
  picture: "jHzsYz7zEFV5rMutLH3aezpccXM",
  // He falls through the picture, tail first.
  people: [[0.74, 0.05], [0.6, 0.04], [0.5, 0.12], [0.485, 0.25], [0.55, 0.38], [0.6, 0.5], [0.66, 0.7], [0.78, 0.7], [0.9, 0.79], [0.93, 0.7], [0.95, 0.44], [0.88, 0.3], [0.79, 0.33], [0.76, 0.2]],
  letters: "page",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, BACK_FRAG], [BLOCK_VERT, BLOCK_FRAG], [NUT_VERT, NUT_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: footOf(s) }),
  build,
};
