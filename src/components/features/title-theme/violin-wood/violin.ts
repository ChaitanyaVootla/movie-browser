/** Sherlock Holmes: his violin lies before us in his dark room, seen as if through a lens. Every string swings, throws the rosin dust into a sound figure and makes the flies turn. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { BAKE_FRAG } from "./bake.glsl";
import { Flies } from "./flies";
import { AIR_FRAG, AIR_VERT, LIVE_FRAG } from "./live.glsl";
import { alongTo, poseOf, roomFrom, stringAt, STRINGS, TABLE, viewOf, type Vec3 } from "./pose";

const [BAKE, LIVE, AIR] = [0, 1, 2];
const SAMPLES = 28;
/** At once; the others follow, a few a frame. */
const FIRST = 5;
const MOST = 900;
/** The lamp stands on his side, behind the violin. */
const LAMP: Vec3 = [0.5, -0.56, 0.66];
/** Where the page's own still takes over from our copy of it, shares of the still. */
const LOST = [0.255, 0.35] as const;
const halton = (i: number, b: number) => {
  let [f, r] = [1, 0];
  for (let n = i; n > 0; n = Math.floor(n / b)) r += (f /= b) * (n % b);
  return r;
};
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  floor: number;
  r: number;
  light: number;
  /** Where on a ring round the title it flies, how far out, and for how long still (s). */
  a: number;
  ring: number;
  up: number;
}

/** A small still ends before the hero does (tablet). */
const endsEarly = (s: SurfaceScene) => !s.phone && s.still.top + s.still.height < s.height - 4;

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const pose = poseOf(viewOf(s));
  const { view, see } = pose;
  const eye = { uFrom: pose.from, uRight: pose.right, uUp: pose.up, uAway: pose.away, uEye: [...view.eye, view.lens], uPx: px };
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const deep = gl.getExtension("EXT_color_buffer_float") !== null;
  const base = store.texture(OWN_UNIT, gl.CLAMP_TO_EDGE, gl.NEAREST, () =>
    gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null));
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, base, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const all = s.phone || endsEarly(s);
  /** Right of this only his room is seen: no need to develop it. */
  const ours = all ? s.width : Math.max(s.still.left + LOST[1] * s.still.width, roomFrom(pose, s.height)) + 8;
  let taken = 0;
  const most = deep ? SAMPLES : 1;
  const focus = view.far * 0.97;
  /** Adds samples to the picture: each weighs as much as all before it. */
  const develop = (n: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    if (taken === 0) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, Math.min(w, Math.ceil(ours * px)), h);
    for (let i = 0; i < n && taken < most; i++, taken++) {
      const [a, b, c, d] = [2, 3, 5, 7].map((k) => halton(taken + 1, k));
      const [r, t] = [Math.sqrt(a) * (deep ? 0.8 : 0), b * 6.2832];
      if (taken) gl.enable(gl.BLEND);
      else gl.disable(gl.BLEND);
      gl.blendColor(0, 0, 0, 1 / (taken + 1));
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      bind(BAKE, {
        ...eye, uTable: TABLE, uFocus: focus, uSeed: taken * 7.31, uLens: [r * Math.cos(t), r * Math.sin(t)], uShift: [c - 0.5, d - 0.5],
        uKey: norm([LAMP[0] + (d - 0.5) * 0.16, LAMP[1] + (c - 0.5) * 0.16, LAMP[2]]),
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  // The strings as the page shows them: from the left edge to the bridge, from there to the tailpiece.
  const piece = (p: Vec3) => [...see(p), p[0]];
  const starts = STRINGS.map((_, i) => alongTo(pose, i, -40));
  const [bridge, tail] = [STRINGS.map((_, i) => stringAt(i, 0)), STRINGS.map((_, i) => stringAt(i, 56))];
  const lines = { uA: [...starts, ...bridge].flatMap(piece), uB: [...bridge, ...tail].flatMap(piece) };
  const inVarnish = ([x, y, z]: Vec3): Vec3 => [x, y, 25 - z];
  const mirrored = { uMA: starts.map(inVarnish).flatMap(piece), uMB: bridge.map(inVarnish).flatMap(piece) };
  const gut = STRINGS.flatMap((g, i) => [g.r, g.y, g.z, [1.15, 0.8, 0.72, 0.66][i]]);
  /** Page y of string i at page x. */
  const lineAt = (i: number, x: number) => {
    const [a, b] = [see(starts[i]), see(bridge[i])];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  };
  const last = see(bridge[1])[0] - 12;

  const strings = STRINGS.map((_, i) => ({ much: 0, phase: 0, pace: 34 + i * -3.4, pull: 0, at: last * 0.5, held: 0 }));
  const dust = [{ n: 1, much: 0.5, run: 900, from: 0 }, { n: 0, much: 0, run: 0, from: 0 }];
  const grains: Grain[] = [];
  const small = s.phone ? 0.72 : clamp(s.ink.width / 500, 0.8, 1.3);
  const right = s.ink.left + s.ink.width;
  const flies = new Flies(rng, small * 22, [
    { x: s.ink.left + s.ink.width * 0.735, y: s.ink.top + s.ink.height * 0.985, turn: -0.5 }, { x: see([-24, 47, 11])[0], y: see([-24, 47, 11])[1], turn: 2.5 },
    { x: see([0, 3, 47])[0], y: see([0, 3, 47])[1] - 3, turn: -2.6 }, { x: s.ink.left + s.ink.width * 0.2, y: s.ink.top + 2, turn: 0.3 },
  ], { x: s.ink.left + s.ink.width * 0.5, y: s.ink.top + s.ink.height * 0.45, wide: s.ink.width * 0.6, high: s.ink.height * 0.62 });
  let [glow, rest] = [0, 0];

  const cloud = store.buffer(gl.ARRAY_BUFFER, MOST * 32, gl.DYNAMIC_DRAW);
  const air = store.array((at) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
    at(0, 4, 8, 0, 1);
    at(1, 4, 8, 4, 1);
  });
  const data = new Float32Array(MOST * 8);

  /** Dust jumps off the wood. */
  const throwUp = (x: number, n: number, high: number, wide: number) => {
    for (let i = 0; i < n && grains.length < MOST - 8; i++) {
      const q: Vec3 = [-150 + rng() * 170, -14 + rng() * 78, 11];
      const [gx, gy, d] = see(q);
      if (d < 20 || gx < -20 || gx > right + 280 || Math.abs(gx - x) > wide) continue;
      const v = high * (0.35 + rng() * 0.9);
      grains.push({ x: gx, y: gy, vx: (rng() - 0.5) * 60, vy: -v, floor: gy, r: (0.8 + rng() * 1.3) * small * (170 / d) ** 0.5, light: 0.6 + rng() * 0.8, a: 0, ring: 0, up: 0 });
    }
  };
  let tune = 1;
  /** String i sounds: it swings, a new figure runs out from where it was struck, the flies hear it. */
  const pluck = (i: number, x: number, hard: number, quiet = false) => {
    const g = strings[i];
    g.much = Math.min(30 * small, Math.max(g.much, 4) + 21 * hard * small);
    g.at = x;
    if (dust[0].n !== i || dust[0].run > 260) {
      dust[1] = { ...dust[0] };
      dust[0] = { n: i, much: 0.2, run: 0, from: clamp(((x - last) / Math.max(1, last)) * 120, -150, 0) };
      tune = 1 + i * 0.22;
    }
    dust[0].much = Math.max(dust[0].much, 0.55 + 0.45 * hard);
    throwUp(x, quiet ? 60 : 260, 110 + 150 * hard, 420);
    flies.hear(1 + 2.4 * hard, tune);
  };
  /** All the dust leaves the wood and turns with the flies. */
  const risen = () => {
    throwUp(s.ink.left + s.ink.width * 0.6, 1500, 120, 900);
    const { x, y, wide, high } = flies.round;
    grains.forEach((g, i) => {
      g.a = Math.atan2((g.y - y) / high, (g.x - x) / wide);
      g.ring = 0.82 + 0.2 * (i % 4) + (rng() + rng() - 1) * 0.07;
      g.up = 3.6 + rng() * 0.9;
    });
  };
  const nearest = (x: number, y: number) => {
    const d = strings.map((_, i) => Math.abs(lineAt(i, Math.min(x, last)) - y));
    return d.indexOf(Math.min(...d));
  };
  const letGo = (g: (typeof strings)[number], i: number) => {
    const hard = clamp(Math.abs(g.pull) / (22 * small), 0.15, 1);
    [g.held, g.pull] = [0, 0];
    pluck(i, g.at, hard);
  };

  develop(FIRST);
  return {
    click(go, x, y) {
      if (go < 3) {
        const i = nearest(x, y);
        pluck(i, clamp(x, 20, last - 30), go === 1 ? 0.7 : 1);
        if (go === 2) time.after(0.16, () => pluck((i + 1) % 4, clamp(x, 20, last - 30), 0.8));
        return;
      }
      // The full chord: all the dust stands up, the flies fly as he wanted them to.
      [3, 2, 1, 0].forEach((i, k) => time.after(k * 0.085, () => pluck(i, last * 0.45, 1, true)));
      flies.perfect(5.2);
      time.after(0.36, () => {
        dust[1] = { ...dust[0] };
        dust[0] = { n: 9, much: 1, run: 0, from: -96 };
        risen();
      });
      time.over(0.7, (k) => (glow = k * k * (3 - 2 * k)), 0.1);
      time.over(2.6, (k) => (glow = 1 - k * k * (3 - 2 * k)), 3.6);
      for (let k = 0; k < 9; k++) time.after(0.25 + k * 0.42, () => {
        for (const g of strings) g.much = Math.max(g.much, 15 * small);
      });
    },
    stroke({ from, to, speed }) {
      strings.forEach((g, i) => {
        const x = Math.min(to.x, last - 16);
        const [a, b] = [from.y - lineAt(i, Math.min(from.x, last)), to.y - lineAt(i, x)];
        if (g.held > 0) {
          const far = b - 0;
          g.pull = clamp(far, -30 * small, 30 * small);
          g.at = x;
          g.held = 0.14;
          if (Math.abs(far) > 30 * small) letGo(g, i);
        } else if (a * b <= 0 && Math.abs(a - b) > 0.01 && to.x < last + 20) {
          if (speed > 900) pluck(i, x, clamp(speed / 2600, 0.4, 1));
          else [g.held, g.at, g.pull] = [0.14, x, b];
        }
      });
      // On the wood the hand wipes the dust into the air.
      if (speed > 500 && rng() < 0.5) throwUp(to.x, 5, 60, 60);
      flies.shy(to.x, to.y);
    },
    hover: (p) => flies.shy(p.x, p.y),
    alone(turn) {
      pluck((turn + 1) % 4, last * (0.35 + 0.3 * rng()), turn === 1 ? 0.8 : 0.6);
    },
    step(dt) {
      let moves = taken < most;
      strings.forEach((g, i) => {
        g.phase += g.pace * dt;
        g.much *= Math.exp(-dt * 1.15);
        if (g.much < 0.12) g.much = 0;
        if (g.held > 0 && (g.held -= dt) <= 0) letGo(g, i);
        if (g.much > 0 || g.held > 0) moves = true;
      });
      const calm = strings.reduce((m, g) => Math.max(m, g.much), 0) / (30 * small);
      const go = dt * 420;
      if (dust[0].run < 700) {
        dust[0].run += go;
        dust[1].much = Math.max(0, dust[1].much - dt * 1.3);
        moves = true;
      }
      const to = Math.max(0.3, Math.min(1, calm * 2 + 0.25));
      if (Math.abs(dust[0].much - to) > 0.012) {
        dust[0].much += (to - dust[0].much) * (1 - Math.exp(-dt * (to > dust[0].much ? 5 : 0.7)));
        moves = true;
      }
      for (const g of grains) {
        if (g.up > 0) {
          g.up -= dt;
          g.a -= dt * 1.55;
          const { x, y, wide, high } = flies.round;
          const k = 1 - Math.exp(-dt * 26);
          const [tx, ty] = [x + Math.cos(g.a) * wide * g.ring, y + Math.sin(g.a) * high * g.ring];
          g.vx += ((tx - g.x) * 3.4 - g.vx) * k;
          g.vy += ((ty - g.y) * 3.4 - g.vy) * k;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          continue;
        }
        g.vy += 340 * dt;
        g.vx *= Math.exp(-dt * 1.4);
        g.x += g.vx * dt;
        g.y += g.vy * dt;
      }
      for (let i = grains.length - 1; i >= 0; i--) if (grains[i].up <= 0 && ((grains[i].vy > 0 && grains[i].y >= grains[i].floor) || grains[i].y > s.height)) grains.splice(i, 1);
      if (grains.length) moves = true;
      if (flies.step(dt)) moves = true;
      rest = moves ? 0 : rest + 1;
      return moves;
    },
    draw() {
      if (taken < most) develop(taken < FIRST ? FIRST : 2);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      const left = s.still.left;
      const wide = s.still.width;
      bind(LIVE, {
        ...eye, ...lines, ...mirrored, uBase: OWN_UNIT, uGut: gut, uGlow: glow, uKey: norm(LAMP), uSharp: focus, uFoot: endsEarly(s) ? s.still.top + s.still.height : 0,
        uSwing: strings.flatMap((g) => [g.much, Math.sin(g.phase), g.pull, g.at]),
        uDust: dust.flatMap((d) => [d.n, d.much, d.run, d.from]),
        uLamp: [left + 0.5 * wide, s.still.top + 0.52 * s.still.height, 0.27 * wide, s.phone ? 0.9 : 1.25],
        uEnd: s.phone ? [1e5, 2e5] : [left + LOST[0] * wide, left + LOST[1] * wide],
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      let n = 0;
      for (const g of grains) data.set([g.x, g.y, g.r, 0, 0, g.light, 0, g.up > 0 ? 0.95 : clamp((g.floor - g.y) / 12, 0, 1) * 0.95], n++ * 8);
      for (const f of flies.list) data.set([f.x, f.y, f.size, f.turn, f.air ? 2 : 1, f.near, Math.sin(f.wing), f.seed], n++ * 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      bind(AIR, { uPx: px });
      gl.bindVertexArray(air);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    },
  };
}

export const VIOLIN: HostSpec = {
  id: "violin-wood",
  picture: "cEOPSondlc31SwysBxkd4uZE3Zu",
  people: [[0.448, 0.45], [0.452, 0.36], [0.49, 0.325], [0.535, 0.35], [0.548, 0.44], [0.6, 0.55], [0.645, 0.7], [0.63, 0.86], [0.67, 0.9], [0.66, 1.05], [0.33, 1.05], [0.325, 0.86], [0.37, 0.8], [0.385, 0.6], [0.41, 0.54]],
  letters: "mine",
  alone: [0.5, 21, 32],
  programs: [[SCREEN_VERT, BAKE_FRAG], [SCREEN_VERT, LIVE_FRAG], [AIR_VERT, AIR_FRAG]],
  area: (s: SurfaceScene) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};

