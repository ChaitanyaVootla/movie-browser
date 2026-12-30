/** A man who falls to grains and builds himself again: the title is packed sand on a dune crest. */
import { clamp, type Rect } from "../kit";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { aside, FIRST_UNIT, give, programOf, type OwnGl } from "../grave-earth/ground/own-gl";
import { BACK, COLUMN, Grains, HOME, NONE, other, STORM, type Ground, type Whirl } from "./grains";
import { GRAIN_FRAGMENT, GRAIN_VERTEX, SAND } from "./sand.glsl";
import { TITLE_UNIFORMS, titleOf, titleValues, toTitle } from "./title";

const STRIDE = 8;
const UP = -Math.PI / 2;
const smooth = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** The dune: its crest runs under the letters and falls away before the man in the still. */
export function duneOf(s: SurfaceScene, ink: Rect): Ground & { end: number } {
  const foot = ink.top + ink.height;
  const right = ink.left + ink.width;
  const man = Math.min(s.width, ...s.people.filter((p) => p.y > foot - 40).map((p) => p.x));
  const end = s.phone ? s.width * 3 : Math.max(Math.min(man - 24, right + 330), s.width * 0.3);
  const from = s.phone ? s.width * 3 : Math.min(right + 6, end - 190);
  return {
    width: s.width, height: s.height, end,
    crest: (x) => {
      const drift = 3.2 * Math.sin(x / 47 + 1) + 2.2 * Math.sin(x / 19 + 2.4) + 2.4 * Math.sin(x / 131);
      const k = clamp((x - from) / Math.max(1, end - from), 0, 1.4);
      // On a phone it rises to the man, who has nothing under him there.
      const rise = s.phone ? 40 * smooth(right - 16, s.width - 6, x) : 0;
      return foot - 3 + drift - rise - 26 * smooth(ink.left + 6, ink.left - 90, x) + (s.height - foot + 30) * (k * k * (1.55 - 0.55 * k));
    },
  };
}

function painter(own: OwnGl | null, grains: Grains, dune: Ground, s: SurfaceScene, cell: number, whirl: Whirl) {
  if (!own) return () => undefined;
  const { gl } = own;
  const ratio = own.ratio(s.width);
  const size = [Math.max(1, Math.round(s.width * ratio)), Math.max(1, Math.round(s.height * ratio))] as const;
  const wide = grains.pile.length;
  /** Pairs: the crest with its heaps, and without. */
  const level = new Float32Array(wide * 2);
  for (let c = 0; c < wide; c++) level[c * 2 + 1] = dune.crest(c * COLUMN);
  const data = new Float32Array(grains.all * STRIDE);
  const texture = (unit: number, format: number, w: number, h: number, filter: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const made = aside(own, () => {
    const program = programOf(gl, GRAIN_VERTEX, GRAIN_FRAGMENT, "living-sand grains");
    const [mass, picture, line] = [texture(FIRST_UNIT, gl.R8, grains.cols, grains.rows, gl.LINEAR), texture(FIRST_UNIT + 1, gl.RGBA8, ...size, gl.LINEAR), texture(FIRST_UNIT + 2, gl.RG32F, wide, 1, gl.NEAREST)];
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [0, 1].forEach((i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    if (mass) give(own, "uMass", FIRST_UNIT, mass);
    if (picture) give(own, "uGrains", FIRST_UNIT + 1, picture);
    if (line) give(own, "uDune", FIRST_UNIT + 2, line);
    return { program, mass, line, target, vao, buffer };
  });
  const thick = clamp(cell * 0.29, 0.5, 0.95);
  return () => {
    const { program } = made;
    if (!program) return;
    let n = 0;
    for (let i = 0; i < grains.all; i++) {
      const state = grains.state[i];
      if (state === HOME || state === NONE) continue;
      const r = grains.seed[i];
      const deep = state === STORM ? grains.deep[i] : 0;
      const o = n++ * STRIDE;
      data[o] = grains.x[i];
      data[o + 1] = grains.y[i];
      data[o + 2] = grains.vx[i];
      data[o + 3] = grains.vy[i];
      data[o + 4] = thick * (0.55 + 0.75 * other(r, 717.3) ** 2) * (state === STORM ? 1.3 + 0.4 * deep : 1);
      data[o + 5] = other(r, 153.9);
      // In the whirl: bright in front, dark behind, the warm side brighter.
      data[o + 6] = state === STORM ? 0.54 + 0.46 * deep - 0.2 * clamp((grains.x[i] - whirl.x) / whirl.wide, -1, 1) : 0.86;
      data[o + 7] = state === STORM ? grains.fade[i] * (0.6 + 0.36 * deep) : state === BACK ? 1 : 0.95;
    }
    aside(own, () => {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (grains.changed) {
        gl.activeTexture(gl.TEXTURE0 + FIRST_UNIT);
        gl.bindTexture(gl.TEXTURE_2D, made.mass);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, grains.cols, grains.rows, gl.RED, gl.UNSIGNED_BYTE, grains.look());
      }
      for (let c = 0; c < wide; c++) level[c * 2] = level[c * 2 + 1] - grains.pile[c] - grains.swell[c];
      gl.activeTexture(gl.TEXTURE0 + FIRST_UNIT + 2);
      gl.bindTexture(gl.TEXTURE_2D, made.line);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wide, 1, gl.RG, gl.FLOAT, level);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, made.target);
      gl.viewport(0, 0, ...size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!n) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, "uSize"), s.width, s.height);
      gl.uniform1f(gl.getUniformLocation(program, "uPx"), ratio);
      gl.bindVertexArray(made.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, made.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * STRIDE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    });
  };
}

function play({ scene: s, field, bits, time, rng, toLetters }: Stage, own: OwnGl | null): Play {
  const size = s.phone ? 0.72 : clamp(s.height / 540, 0.85, 1.3);
  const title = titleOf(s);
  const ink = title.box;
  const dune = duneOf(s, ink);
  const cell = clamp(ink.height / 66, 1.8, 3.3);
  const to = (x: number, y: number) => toTitle(title, toLetters, x, y);
  const grains = new Grains({ ...ink, cell, inside: (x, y) => to(x, y) < 0.2 }, dune, rng);
  const [cx, foot] = [ink.left + ink.width / 2, ink.top + ink.height];
  const whirl: Whirl = { x: s.phone ? cx + 20 : cx + 14, low: foot + 6, tall: s.phone ? ink.height + 70 : foot + 50, wide: Math.min(ink.width * 0.74, 420 * size), sway: 74 * size };
  const paint = painter(own, grains, dune, s, cell, whirl);
  let storm = 0;
  /** How much of the whirl is in front of the title. */
  let front = 1;
  /** The finest of it hangs in the air for a moment. */
  const dust = (n: number, x: number, y: number, wide: number, speed: number, angle: number, big = 40) =>
    bits.throw({ kind: "puff", n, x, y, wide, size: [10 * size, big * size], speed, angle, spread: 0.7, color: [0.72, 0.56, 0.4], life: 1.3 });

  /** Waves of sand on their way over the dune: they end at the tower. */
  let waves: { x: number; way: number; high: number; age: number; last: number }[] = [];
  const wave = (x: number, way: number, high: number) => waves.push({ x, way, high, age: 0, last: 0 });
  const roll = (dt: number) => {
    grains.swell.fill(0);
    waves = waves.filter((w) => (w.age += dt) < 2.6 && w.x > -160 && w.x < dune.end + 40);
    for (const w of waves) {
      w.x += w.way * dt * (330 + 60 * w.age) * size;
      const high = w.high * Math.min(1, w.age * 5) * smooth(2.6, 1.5, w.age) * smooth(dune.end + 30, dune.end - 170, w.x);
      const [steep, long] = [26 * size, 92 * size];
      for (let c = 0; c < grains.swell.length; c++) {
        const u = (c * COLUMN - w.x) * w.way;
        grains.swell[c] = Math.max(grains.swell[c], high * Math.exp(-((u / (u > 0 ? steep : long)) ** 2)));
      }
      // It breaks at its front.
      if (w.age - w.last > 0.03 && high > 6) {
        w.last = w.age;
        const x = w.x + w.way * 8 * size;
        grains.throw(26, x, dune.crest(x) - high * 0.8, 20 * size, (150 + 5 * high) * size, UP + w.way * 0.85, 0.75);
        if (rng() < 0.22) dust(1, x, dune.crest(x) - high, 20 * size, 90, UP + w.way * 0.7, 58);
      }
    }
    return waves.length > 0;
  };

  /** Everything within `r` flies away from the point. */
  const blast = (x: number, y: number, r: number, speed: number) =>
    grains.release((hx, hy, seed) => {
      const d = Math.hypot(hx - x, hy - y) / r;
      return d < 0.75 + 0.35 * seed ? d * 0.07 : -1;
    }, (i) => {
      const [dx, dy] = [grains.homeX[i] - x, grains.homeY[i] - y];
      const far = Math.max(6, Math.hypot(dx, dy));
      const v = speed * (0.35 + 0.9 * rng()) * (1.25 - 0.7 * Math.min(1, far / r));
      return [(dx / far) * v + (rng() - 0.5) * 90, (dy / far) * v - speed * 0.28 + (rng() - 0.5) * 90];
    });
  /** The wind takes the letters from the side `from` 0..1 on, the more the further. */
  const gust = (from: number, much: number) => {
    Object.assign(grains.wind, { x: 430 * size, y: -120 * size });
    time.over(1.1, () => Object.assign(grains.wind, { x: 430 * size, y: -95 * size }));
    grains.release((hx, hy, seed) => {
      const u = (hx - ink.left) / ink.width;
      const v = (hy - ink.top) / ink.height;
      const take = smooth(from, from + 0.3, u) * (1.15 - 0.6 * v) * much;
      return seed < take ? 0.1 + 1.05 * (1 - u) + 0.5 * v * v + 0.3 * rng() : -1;
    }, () => [60 + 90 * rng(), -30 - 60 * rng()]);
    for (let t = 0.1; t < 1.2; t += 0.16) time.after(t, () => dust(2, ink.left + ink.width * (1 - t * 0.45), ink.top + ink.height * 0.3, 40 * size, 190, -0.15, 52));
    for (let t = 0; t < 1.2; t += 0.05) time.after(t, () => {
      const x = ink.left + rng() * (dune.end - ink.left - 60);
      grains.throw(12, x, dune.crest(x), 60 * size, 190, UP + 0.9, 0.7);
    });
  };
  /** It has no hold any more and runs down. */
  const slump = (x: number) =>
    grains.release((hx, hy, seed) => 0.05 + (0.5 * Math.abs(hx - x)) / ink.width + 0.55 * ((hy - ink.top) / ink.height) + 0.35 * seed, () => [(rng() - 0.5) * 40, 20]);
  const rise = () => {
    const [u, v] = [(i: number) => (grains.homeX[i] - ink.left) / ink.width, (i: number) => (grains.homeY[i] - ink.top) / ink.height];
    // It is taken from its left side on, and stands up again from its foot while the whirl still turns.
    grains.storm(whirl, (i) => (i < grains.own ? 0.6 * u(i) + 0.3 * rng() : rng() * 0.8), (i) => (i < grains.own ? 2 + 1.35 * (1 - v(i)) + 0.45 * rng() : 2.7 + 1.7 * rng()), 8600);
    front = 1;
    time.over(0.8, (k) => (storm = Math.max(storm, k)), 0.12);
    time.over(1.3, (k) => (front = 1 - 0.9 * smooth(0, 1, k)), 2);
    time.over(1.5, (k) => (storm = 1 - smooth(0, 1, k)), 3.3);
  };
  /** What stands on one side of the middle, there where `x` is, has no hold any more. */
  const half = (x: number) => {
    const right = x > cx;
    grains.release((hx, hy, seed) => {
      const d = (right ? hx - cx : cx - hx) + 26 * size * Math.sin(hy * 0.07) + 30 * size * (seed - 0.5);
      return d > 0 ? 0.04 + (0.42 * Math.abs(hx - x)) / ink.width + 0.5 * ((hy - ink.top) / ink.height) + 0.22 * seed : -1;
    }, () => [(rng() - 0.5) * 60 + (right ? 40 : -40), 30]);
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      const fast = Math.min(1, speed / 1900);
      const long = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
      const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
      const r = (19 + 16 * fast) * size;
      const push = (170 + 560 * fast) * size;
      grains.release((hx, hy, seed) => {
        const k = clamp((hx - from.x) * dx + (hy - from.y) * dy, 0, long);
        return Math.hypot(hx - from.x - dx * k, hy - from.y - dy * k) < r * (0.7 + 0.45 * seed) ? 0 : -1;
      }, () => [dx * push * (0.35 + 0.9 * rng()) + (rng() - 0.5) * 120, dy * push * (0.35 + 0.9 * rng()) - 90 * rng() + (rng() - 0.5) * 100]);
      if (to.y > dune.crest(to.x) - 4 && to.x < dune.end) {
        field.stroke(from.x, from.y, to.x, to.y, (13 + 5 * fast) * size, 6);
        if (way % 16 < 8) grains.throw(16 + 20 * fast, to.x, to.y - 2, 12 * size, 170 + 260 * fast, Math.atan2(dy - 1.1, dx), 0.8);
      } else if (way % 26 < 9) grains.throw(9 + 14 * fast, to.x, to.y, 14 * size, 120 + 330 * fast, Math.atan2(dy - 0.3, dx), 0.5);
    },
    click: (go, x, y) => {
      if (go === 3) return rise();
      dust(9, x, y, 24 * size, 110, UP, 56);
      grains.throw(go === 1 ? 520 : 700, x, y, 16 * size, 470 * size, UP, 2.1);
      if (y > dune.crest(x) && x < dune.end) field.press(x, y, 30 * size, 11);
      if (go === 1) {
        blast(x, y, 110 * size, 480 * size);
        half(x);
        wave(x, 1, 30 * size);
        wave(x, -1, 24 * size);
      } else {
        blast(x, y, 120 * size, 460 * size);
        slump(x);
        wave(-120 * size, 1, 58 * size);
      }
    },
    alone: (turn) => gust(turn === 1 ? 0.5 : 0.2 + 0.4 * rng(), 1),
    step: (dt) => {
      const busy = grains.step(Math.min(dt, 0.034));
      return roll(dt) || busy || storm > 0;
    },
    values: () => {
      paint();
      return {
        uMassAt: [ink.left - cell, ink.top - cell, grains.cols * cell, grains.rows * cell], ...titleValues(title), uDeep: clamp(ink.height * 0.1, 8, 24), uEnd: dune.end,
        uRidge: s.phone ? [s.width * 1.02, s.width * 0.8, 10] : [Math.min(ink.left + ink.width + 84, dune.end - 60), Math.min(ink.left + ink.width - 20, dune.end - 60), 26], uStorm: [grains.clock, whirl.sway, front, storm], uWhirl: [whirl.x, whirl.low, whirl.tall, whirl.wide],
      };
    },
  };
}

export const livingSand = (own: () => OwnGl | null): SurfaceSpec => ({
  id: "living-sand",
  picture: "7RuIBRl1nCsYMyh84NmU7HJ3EKb",
  letters: "mine",
  people: [[0.703, 0.144], [0.76, 0.15], [0.823, 0.115], [0.885, 0.148], [0.917, 0.24], [0.911, 0.305], [0.86, 0.27], [0.83, 0.33], [0.85, 0.46], [0.948, 0.49], [0.95, 0.574], [0.88, 0.7], [0.865, 0.79], [0.82, 1], [0.575, 1], [0.6, 0.815], [0.65, 0.667], [0.635, 0.537], [0.65, 0.39], [0.645, 0.222]],
  material: SAND,
  uniforms: { ...TITLE_UNIFORMS, uMassAt: "vec4", uDeep: "float", uEnd: "float", uRidge: "vec3", uStorm: "vec4", uWhirl: "vec4" },
  heal: 6,
  rim: 0.45,
  alone: [0.4, 28, 40],
  play: (stage) => play(stage, own()),
});
