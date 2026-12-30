/** Dunkirk: when a wave falls, what the hand pushes, the oil smoke over the harbour, and the line of bombs in the third go. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks, type Shower } from "../ring-mail/specks";
import { HEIGHT_FRAG, PUFF_FRAG, SMOKE_FRAG, STONES_FRAG } from "./maps.glsl";
import { along, Pool, shoreAt, shoreOf, waveAt } from "./surf";
import { EDGE_FRAG, SEA_FRAG, TOWER_FRAG, TOWER_VERT } from "./tide.glsl";

const SPRAY = [0.4, 0.55, 0.62] as const;
const UP = -Math.PI / 2;
const BOMBS = 7;
/** Texels of the maps: the water anew every frame, the stones once. */
const SEA = [560, 300] as const;
const STONES = [1024, 512] as const;
const PUFF = 256;
const [HIGH, STONE, SMOKE, FINAL, TILE, TOWER, EDGE, SPECK] = [0, 1, 2, 3, 4, 5, 6, 7];
const U = { uHigh: OWN_UNIT, uStones: OWN_UNIT + 1, uPuff: OWN_UNIT + 2, uSmoke: OWN_UNIT + 3, uPool: OWN_UNIT + 4, uFinal: OWN_UNIT + 5 };

/** The still fills the hero or stands above it (tablet, phone): there the water comes in over its foot. */
const uprightOf = (s: SurfaceScene) => s.phone || s.still.left < -0.1 * s.still.width;

function build(room: Room): Body {
  const { gl, store, scene: s, time, rng, bind, toLetters, area, px } = room;
  const w = shoreOf(s);
  const { unit: u, horizon, deep } = w;
  const upright = uprightOf(s);
  const pool = new Pool(Math.min(s.width, s.ink.left + s.ink.width * 1.6), w, (x) => toLetters(x, w.foot - 0.12 * s.ink.height) < 0);
  const specks = new Specks(rng);
  const ground = (x: number, z: number) => ((x - w.middle) * z) / deep;
  /** Where the bombs go: from far out behind the title to the stones beside it; the last tower is two thirds of the hero high. */
  const line = upright
    ? { from: s.width * 0.93, x: Math.min(s.width * 0.93, s.ink.left + s.ink.width + 110 * u), y: w.foot }
    : { from: s.ink.left + s.ink.width * 0.93, x: Math.min(s.ink.left + s.ink.width + 175 * u, s.still.left + 0.235 * s.still.width), y: s.height * 0.68 };
  const tall = (Math.min(0.62 * s.height, upright ? (w.foot - 16 * u) / 1.14 : Infinity) / 2.6) * (upright ? w.letters * 1.12 : w.zOf(line.y)) / deep;
  const seeds = [0.31, 2.17, 4.6, 7.9, 3.3];
  /** `round` counts waves: its whole numbers are the rest picture, a wave standing up behind the letters. */
  const tide = { round: 0, to: 0, speed: 0, most: 0.165, hard: 0.6, want: 0.6 };
  const stirs = Array.from({ length: 3 }, () => ({ x: 0, y: -999, dx: 0, dy: 0 }));
  const bombs = Array.from({ length: BOMBS }, (_, i) => ({ x: 0, z: 1, age: 0, seed: i * 1.7 + 0.4 }));
  const shade = { y: 0, much: 0 };
  const jolt = { x: 0, y: 0, vx: 0, vy: 0 };
  let [sea, pace, turn, wet, shake, wetNow] = [6, 0, 0, 0, 0, 0];

  const few = s.phone ? 0.5 : 1;
  const drops = (o: Partial<Shower> & { x: number; y: number; n: number; speed: number }) =>
    specks.throw({ wide: 8, size: [0.5 * u, 2.2 * u], angle: UP, spread: 0.7, color: SPRAY, much: 0.85, life: (1.7 * o.speed * Math.sqrt(u)) / 1400, gravity: 1400, drag: 0.4, soft: 0.25, ...o, n: Math.ceil(o.n * few), speed: o.speed * Math.sqrt(u) });
  const mist = (x: number, y: number, n: number, wide: number, speed: number) =>
    drops({ x, y, n, wide, speed, size: [16 * u, 50 * u], angle: UP + 0.3, spread: 0.8, color: [0.2, 0.31, 0.36], much: 0.12, life: 1.5, gravity: 0, drag: 0.8, soft: 1 });
  const stone = (x: number, y: number, much: number, wide = 0.42) => {
    const z = clamp(w.zOf(y), pool.near + 0.3, 9);
    pool.push(ground(x, z), z, 0, 0, wide, much, 0.9);
  };
  const letFall = (hard: number, most: number) => {
    tide.to = Math.min(Math.floor(tide.to) + 1, Math.floor(tide.round) + 2);
    Object.assign(tide, { want: hard, most: Math.max(most, tide.to - tide.round > 1.3 ? 0.4 : most) });
  };
  const bomb = (i: number, x: number, z: number) => {
    const y = horizon + deep / z;
    Object.assign(bombs[i], { x, z });
    time.over(3.7, (k) => (bombs[i].age = k < 1 ? 0.001 + 3.7 * k : 0));
    if (z < 10.5) pool.push(ground(x, z), z, 0, 0, 0.8, 0.5, 1);
    jolt.vy -= (60 + 560 / z) * u;
    jolt.vx += (i % 2 ? 1 : -1) * (12 + 130 / z) * u;
    wetNow = Math.max(wetNow, 0.12 + 1.1 / z);
    for (const late of [0.05, 0.14, 0.26]) time.after(late, () => drops({ x, y, n: 5 + Math.round(60 / z), speed: 260 + 1750 / z, wide: 70 / z, size: [0.5 * u, 1.5 * u] }));
  };

  // Textures of our own: maps with fine heights where the card can draw them (else in 256 steps), the tile of the smoke, the smoke, the finished picture.
  const fine = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  const canvasOf = (unit: number, W: number, H: number, float: boolean, wrap: number = gl.CLAMP_TO_EDGE) =>
    ({ W, H, t: store.texture(unit, wrap, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, float && fine ? gl.RGBA16F : gl.RGBA8, W, H, 0, gl.RGBA, float && fine ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)) });
  const frame = gl.createFramebuffer();
  const depth = gl.createRenderbuffer();
  const into = (to: { W: number; H: number; t: WebGLTexture | null } | null, withDepth = false) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? frame : null);
    if (to) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to.t, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, withDepth ? depth : null);
    }
    gl.viewport(0, 0, to?.W ?? gl.canvas.width, to?.H ?? gl.canvas.height);
  };
  const fill = () => {
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const high = canvasOf(U.uHigh, ...SEA, true);
  const stones = canvasOf(U.uStones, ...STONES, true);
  const tile = canvasOf(U.uPuff, PUFF, PUFF, false, gl.REPEAT);
  const smokeAt = [0, 0, upright ? 8 : s.still.left + 0.16 * s.still.width, horizon + 14 * u];
  const smoke = canvasOf(U.uSmoke, Math.ceil(smokeAt[2] / (2.6 * u)), Math.ceil(smokeAt[3] / (2.6 * u)), false);
  const final = canvasOf(U.uFinal, Math.round(area.width * px), Math.round(area.height * px), false);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, final.W, final.H);
  store.texture(U.uPool, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, pool.cols, pool.rows, 0, gl.RG, gl.FLOAT, pool.data));
  const drawSpecks = speckDrawer(store);

  const inkAt = (k: number) => s.ink.left + s.ink.width * k;
  const fixed = {
    ...U, uCam: [w.middle, horizon, deep, w.foot], uSeed: 3.7, uWide: [area.left - 24, area.width + 48], uSmokeAt: smokeAt, uSmokeN: [smoke.W, smoke.H],
    uEnd: upright ? [s.width + 400, 0, s.height, 100] : [s.still.left + 0.145 * s.still.width, 0.1, s.still.top + 0.62 * s.still.height, 250 * u],
    uTop: upright ? [horizon + 18 * u, 34 * u, 0] : [0, 0, 1], uTall: tall, uGrid: [pool.left, pool.dx, pool.near, pool.dz], uGridN: [pool.cols, pool.rows],
    uPlume: [inkAt(0.74), 0.86, 1.05],
    uFrame: [area.left, area.top, px, final.H],
  };
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  into(stones);
  bind(STONE, { ...fixed, uMap: STONES });
  fill();
  into(tile);
  bind(TILE);
  fill();
  into(null);

  const draw = () => {
    if (pool.dirty) {
      pool.dirty = false;
      gl.activeTexture(gl.TEXTURE0 + U.uPool);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pool.cols, pool.rows, gl.RG, gl.FLOAT, pool.data);
    }
    const f = tide.round % 1;
    const id = Math.floor(tide.round);
    const shore = shoreAt(f, w, waveAt(2 + f, w, tide.hard).z);
    const flick = (i: number) => 1 + 0.13 * Math.sin(sea * (2.3 + i) + i * 2) + 0.08 * Math.sin(sea * (6.1 + i));
    const now = {
      ...fixed, uSea: sea, uCalm: 1 + 0.9 * shake, uRise: sea * 0.2, uGlow: flick(0),
      uWave: [2, 1, 0].flatMap((n) => {
        const v = waveAt(n + f, w, tide.hard);
        return [v.z, v.high, v.broken, seeds[(((id - n) % 5) + 7) % 5]];
      }),
      uEdge: [shore.edge, shore.last, shore.wet], uFoam: [shore.foam, wet, shore.line], uSplash: wet,
      uFire: upright ? [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] : [inkAt(0.74), horizon - 4 * u, 78 * u, 1.05 * flick(0), inkAt(0.3), horizon - 2 * u, 40 * u, 0.5 * flick(1), inkAt(0.98), horizon + 1 * u, 30 * u, 0.55 * flick(2)],
      uStir: stirs.flatMap((g) => [g.x, g.y, g.dx, g.dy]), uShade: [shade.y, shade.much], uJolt: [jolt.x, jolt.y],
    };
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    into(high);
    bind(HIGH, { ...now, uMap: SEA });
    fill();
    if (!upright) {
      into(smoke);
      bind(SMOKE, now);
      fill();
    }
    into(final, true);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bind(FINAL, { ...now, uMap: SEA });
    fill();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    for (const b of bombs) {
      if (b.age <= 0) continue;
      bind(TOWER, { ...now, uCol: [b.x, b.z, b.age, b.seed] });
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.DEPTH_TEST);
    bind(SPECK);
    drawSpecks(specks.list);
    gl.disable(gl.BLEND);
    into(null);
    bind(EDGE, U);
    fill();
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const fast = clamp(speed / 1500, 0.15, 1);
      if (to.y < w.foot) {
        // Up here it is the smoke, and the wave that stands there.
        const last = stirs[turn % 3];
        const add = { x: (dx / 30) * (0.35 + 0.65 * fast), y: (dy / 30) * (0.35 + 0.65 * fast) };
        if (Math.hypot(to.x - last.x, to.y - last.y) > 85 * u) Object.assign(stirs[++turn % 3], { x: to.x, y: to.y, dx: add.x, dy: add.y });
        else Object.assign(last, { x: to.x, y: to.y, dx: clamp(last.dx + add.x, -1.3, 1.3), dy: clamp(last.dy + add.y, -1.3, 1.3) });
        if (to.y < horizon - 14 * u) return;
        if (rng() < 0.5) drops({ x: to.x, y: to.y, n: 2, speed: 170 + 190 * fast, wide: 7, angle: UP + Math.sign(dx) * 0.6 });
      }
      const far = w.letters * 1.24;
      const z = clamp(w.zOf(to.y), pool.near + 0.25, far);
      const Xz = z - clamp(w.zOf(from.y), pool.near + 0.25, far);
      const gx = (dx * z) / deep;
      const long = Math.hypot(gx, Xz);
      if (long < 1e-4) return;
      pool.push(ground(to.x, z), z, gx / long, Xz / long, 0.3 + 0.042 * z, (0.09 + 0.16 * fast) * Math.min(1.4, long * 6), 0.16 + 0.34 * fast);
      if (to.y > w.foot && rng() < 0.25 + 0.3 * fast) drops({ x: to.x, y: to.y, n: 2, speed: 130 + 170 * fast, wide: 5, angle: UP + Math.sign(dx) * 0.7 });
    },
    click: (go, x, y) => {
      const at = Math.max(y, w.foot + 6);
      stone(x, at, 0.34);
      for (const [late, n] of [[0, 12], [0.09, 9]]) time.after(late, () => drops({ x, y: at, n, speed: 420, wide: 9 }));
      if (go < 3) {
        letFall(go === 1 ? 0.8 : 1.02, go === 1 ? 0.3 : 0.36);
        return;
      }
      // Something falls out of the sky: its shadow comes over the water, then a straight line of bombs, each one nearer.
      time.over(0.8, (k) => (shake = Math.max(shake, k)));
      time.over(1.5, (k) => Object.assign(shade, { y: horizon - 60 * u + (s.height - horizon + 120 * u) * k * k, much: 0.62 * Math.sin(Math.PI * k) }));
      const far = 24;
      const near = upright ? w.letters * 1.12 : w.zOf(line.y);
      const x0 = ground(line.from, far);
      const x1 = ground(line.x, near);
      for (let i = 0; i < BOMBS; i++) {
        const z = far * (near / far) ** (i / (BOMBS - 1));
        time.after(1.1 + 0.25 * i, () => bomb(i, w.middle + ((x0 + ((x1 - x0) * (far - z)) / (far - near)) * deep) / z, z));
      }
      // The water comes down again as rain; the wave it made runs up the shore and drains. Then nothing.
      time.over(1.7, () => {
        if (rng() < 0.55) drops({ x: inkAt(0.2 + 0.95 * rng()), y: horizon - 90 * u * rng(), n: 3, speed: 120, wide: 60 * u, size: [0.5 * u, 1.5 * u], angle: Math.PI / 2 + 0.15, spread: 0.2, life: 0.42 });
      }, 3.3);
      time.after(3, () => letFall(0.85, 0.24));
      time.over(1.6, (k) => (shake = 1 - k), 3.4);
    },
    alone: () => letFall(0.6, 0.165),
    step: (dt) => {
      const left = tide.to - tide.round;
      if (left > 0) {
        const was = tide.round % 1;
        tide.speed += (Math.min(tide.most, left * 0.62 + 0.012) - tide.speed) * (1 - Math.exp(-dt * 2.6));
        tide.round = Math.min(tide.to, tide.round + tide.speed * dt);
        if (tide.to - tide.round < 0.004) Object.assign(tide, { round: tide.to, speed: 0, most: 0.165, want: 0.6 });
        const now = tide.round % 1;
        tide.hard += (tide.want - tide.hard) * (1 - Math.exp(-dt * 5));
        // It falls on the letters: water goes up between them.
        if (was < 0.15 && now >= 0.15) for (let i = 0; i < 9; i++) time.after(rng() * 0.25, () => mist(inkAt((i + rng()) / 9), w.foot - 26 * u, 2, 12 * u, 70));
        if (was < 0.17 && now >= 0.17) for (let i = 0; i < 8; i++) time.after(rng() * 0.2, () => drops({ x: inkAt((i + rng()) / 8), y: w.foot - 8 * u, n: Math.round(4 + 11 * tide.hard), speed: 390 * tide.hard ** 0.6, wide: 13 * u }));
      }
      wet = along([0, 0.1, 0.2, 0.34, 0.5, 1], [0, 0.12, 1, 0.5, 0, 0], tide.round % 1) * (0.4 + 0.6 * tide.hard);
      for (const [at, v] of [["x", "vx"], ["y", "vy"]] as const) {
        jolt[v] += (-jolt[at] * 620 - jolt[v] * 13) * dt;
        jolt[at] += jolt[v] * dt;
      }
      const jumps = Math.abs(jolt.x) + Math.abs(jolt.y) + (Math.abs(jolt.vx) + Math.abs(jolt.vy)) / 25 > 0.15;
      if (!jumps) Object.assign(jolt, { x: 0, y: 0, vx: 0, vy: 0 });
      wetNow = wetNow > 0.01 ? wetNow * Math.exp(-dt * 3.2) : 0;
      wet = Math.max(wet, wetNow);
      let busy = left > 0 || shake > 0 || jumps || wetNow > 0;
      if (pool.step(dt, shoreAt(tide.round % 1, w, 99).edge)) busy = true;
      if (specks.step(dt)) busy = true;
      for (const g of stirs) {
        if (Math.abs(g.dx) + Math.abs(g.dy) < 0.01) continue;
        const k = Math.exp(-dt * 0.9);
        [g.dx, g.dy, busy] = [g.dx * k, g.dy * k, true];
      }
      pace += ((busy ? 1 : 0) - pace) * (1 - Math.exp(-dt * (busy ? 3 : 1.4)));
      if (!busy && pace < 0.02) pace = 0;
      sea += pace * dt;
      return busy || pace > 0;
    },
    draw,
  };
}

export const TIDE: HostSpec = {
  id: "cold-tide",
  picture: "ddIkmH3TpR6XSc47jj0BrGK5Rbz",
  people: [[0.45, 0.25], [0.485, 0.23], [0.535, 0.24], [0.552, 0.55], [0.575, 0.63], [0.55, 0.7], [0.53, 0.8], [0.45, 0.8], [0.425, 0.66], [0.448, 0.45]],
  letters: "mine",
  alone: [0.5, 27, 37],
  programs: [
    [SCREEN_VERT, HEIGHT_FRAG], [SCREEN_VERT, STONES_FRAG], [SCREEN_VERT, SMOKE_FRAG], [SCREEN_VERT, SEA_FRAG],
    [SCREEN_VERT, PUFF_FRAG], [TOWER_VERT, TOWER_FRAG], [SCREEN_VERT, EDGE_FRAG], [SPECK_VERT, SPECK_FRAG],
  ],
  area: (s) => ({ left: 0, top: 0, width: uprightOf(s) ? s.width : Math.min(s.width, s.still.left + 0.41 * s.still.width), height: s.height }),
  build,
};
