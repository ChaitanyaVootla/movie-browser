/** The 100: the first night on the ground. Hundreds of blue butterflies sleep on bark, fern and letters and light the wood; a hand lets them rise. */
import { clamp, type Point, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import type { Move } from "../nailed-door/aside";
import { Colony, type Seat } from "./colony";
import { FLY_FRAG, FLY_VERT, PLANT_FRAG, PLANT_VERT, SPLAT_FRAG, SPLAT_VERT, WOOD_FRAG } from "./forest.glsl";
import { grow, STRIDE, type Plant } from "./grow";

const [SPLAT, WOOD, PLANT, FLY] = [0, 1, 2, 3];
/** The hill in the still, from its left edge to where she stands (shares of it). */
const HILL = [[0, 0.79], [0.13, 0.845], [0.26, 0.81], [0.31, 0.73], [0.37, 0.69], [0.42, 0.62], [0.5, 0.57]] as const;
const ease = (k: number) => k * k * (3 - 2 * k);

/** On a tablet she stood behind the title: she moves to its right. */
export function sheBeside(_hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  return { left: Math.max(still.left, titleRight + 84 - 0.53 * still.width), top: still.top, scale: 1 };
}

function build(room: Room): Body {
  const { gl, store, scene: s, area, px, rng, time, bind } = room;
  const { ink, still, width: W, height: H, phone } = s;
  const u = phone ? 0.62 : clamp(ink.width / 500, 0.75, 1.25);
  const right = ink.left + ink.width;
  const she = still.left + 0.53 * still.width;
  const open = !phone && she - right > 260;
  const hill = (x: number) => {
    const at = (x - still.left) / still.width;
    const i = Math.max(1, HILL.findIndex(([q]) => q >= at));
    const [[x0, y0], [x1, y1]] = [HILL[i - 1], HILL[i]];
    return still.top + still.height * (y0 + (y1 - y0) * clamp((at - x0) / (x1 - x0), 0, 1));
  };
  // Before the hill stands an old tree, a darker one at the left edge.
  const trunk = open ? { x: right + (she - right) * 0.33, w: 56 * u, foot: H - 58 } : { x: phone ? 14 : 20, w: (phone ? 40 : 52) * u, foot: phone ? ink.top + 70 : H - 120 };
  const dark = { x: open ? -34 : W + 60, w: 52 * u, foot: H - 70 };
  const base = H - 84;
  const plants: Plant[] = open
    ? [
        { x: trunk.x + 128 * u, y: hill(trunk.x + 128 * u) + 84, size: 150 * u, far: 0.2 }, { x: trunk.x - 104 * u, y: base - 42, size: 190 * u, far: 0.25 },
        { x: trunk.x + 66 * u, y: base - 14, size: 235 * u, far: 0.1 }, { x: trunk.x - 52 * u, y: base + 6, size: 240 * u, far: 0 }, { x: trunk.x + 196 * u, y: base + 4, size: 205 * u, far: 0.06 },
        { x: right - 70 * u, y: base + 26, size: 128 * u, far: 0.05 }, { x: 6, y: base + 22, size: 150 * u, far: 0.05 }, { x: ink.left + ink.width * 0.52, y: base + 40, size: 112 * u, far: 0.05 },
      ]
    : [
        { x: W * 0.93, y: phone ? ink.top + ink.height + 12 : base - 10, size: 165 * u, far: 0.1 }, { x: W * 0.06, y: phone ? ink.top + ink.height + 36 : base, size: 175 * u, far: 0.05 },
        { x: W * 0.72, y: phone ? H - 40 : base + 14, size: 130 * u, far: 0.05 }, { x: W * 0.3, y: phone ? H - 30 : base + 20, size: 120 * u, far: 0.05 },
      ];
  /** Middle of the trunk at y, as in WOOD_FRAG. */
  const heart = (y: number) => trunk.x - (y - trunk.foot) * 0.05 + trunk.w * 0.16 * Math.sin(y * 0.0085 + trunk.x);
  const shelves = [0.2, 0.31, 0.47, 0.55, 0.68].map((f, i) => ({ x: heart(trunk.foot * f + 14) + (i % 2 ? 0.66 : -0.66) * trunk.w, y: trunk.foot * f + 14, r: (15 + 11 * rng()) * u, side: i % 2 ? 1 : -1 }));
  const mesh = grow(plants, open ? shelves : [], rng);

  // Where they sleep: the bark, the letters, the tips of the ferns, the hill, and far off in the mist.
  const seats: Seat[] = [];
  const sit = (x: number, y: number, size: number, lean: number, light = 1) => {
    const free = 12 + size * u;
    if (s.texts.some((r) => x > r.left - free && x < r.left + r.width + free && y > r.top - free && y < r.top + r.height + free)) return;
    // Nobody sits on another one.
    if (seats.some((o) => Math.hypot(o.x - x, o.y - y) < (o.size + size * u) * 0.72)) return;
    if (x > 4 && x < area.width - 4 && y > 8 && room.toPeople(x, y) > 30) seats.push({ x, y, size: size * u, lean, light, turn: (rng() - 0.5) * 2.2 });
  };
  for (let i = 0; i < (open ? 120 : 60) && seats.length < (open ? 58 : 26); i++) {
    const q = (rng() + rng() - 1) * 0.95;
    const y = 16 + (trunk.foot - 40) * rng() ** 0.85;
    sit(heart(y) + q * trunk.w, y, 9 + 25 * rng() ** 3, q * 1.1);
  }
  for (let i = 0, n = 0; i < 1500 && n < (phone ? 18 : 31); i++) {
    const [x, y] = [ink.left + ink.width * rng(), ink.top + ink.height * rng()];
    const d = room.toLetters(x, y);
    // The small word before the numbers stays free.
    if (d >= 1 || d <= -7 || x < ink.left + ink.width * 0.2) continue;
    n += 1;
    sit(x, y, (phone ? 12 : 10) + 17 * rng() ** 2.8, (rng() - 0.5) * 0.7);
  }
  for (const f of plants) for (let i = 0; i < 5; i++) sit(f.x + (rng() - 0.5) * f.size * 1.3, f.y - f.size * (0.3 + 0.4 * rng()), (10 + 19 * rng() ** 2.4) * (1 - f.far * 0.5), (rng() - 0.5) * 0.9);
  if (!phone) for (let i = 0; i < 24; i++) {
    const x = still.left + still.width * (0.1 + 0.4 * rng());
    sit(x, hill(x) + 4 + 26 * rng(), 4 + 4 * rng(), 0, 0.8);
  }
  for (let i = 0; i < (phone ? 10 : 24); i++) sit(area.width * rng(), H * (0.05 + 0.5 * rng()), 2.2 + 2.4 * rng(), 0, 0.65);
  const cloud: Point & { wide: number; high: number } = open ? { x: (she - 130) / 2, y: H * 0.31, wide: (she - 130) / 2 - 30, high: H * 0.25 } : { x: W * 0.45, y: phone ? ink.top + 8 : H * 0.36, wide: W * 0.42, high: phone ? 88 : H * 0.24 };
  const colony = new Colony(seats, cloud, rng);

  const corners = store.buffer(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  const green = store.array((at) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    at(0, 3, STRIDE, 0);
    at(1, 3, STRIDE, 3);
    at(2, 4, STRIDE, 6);
    at(3, 1, STRIDE, 10);
  });
  const data = new Float32Array(seats.length * 8);
  const swarm = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const flies = store.array((at) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, swarm);
    at(0, 4, 8, 0, 1);
    at(1, 4, 8, 4, 1);
  });
  const deep = gl.getExtension("EXT_color_buffer_float") !== null;
  const [lw, lh] = [Math.ceil(area.width / 7), Math.ceil(area.height / 7)];
  const light = store.texture(OWN_UNIT, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA8, lw, lh, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null));
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const pulse = { x: 0, y: 0, r: 0, much: 0 };
  let [t, wind, all] = [0, 0, 0];
  const ring = (x: number, y: number, much: number) => {
    Object.assign(pulse, { x, y, r: 0, much });
    wind = Math.max(wind, 1);
  };
  return {
    click(go, x, y) {
      if (go < 3) {
        ring(x, y, go === 1 ? 0.85 : 1);
        colony.startle(x, y, (go === 1 ? 190 : 270) * u, 2.2);
        return;
      }
      // All of them at once: the whole wood is bright, then they come down again.
      ring(x, y, 1.1);
      colony.rise(4.4);
      time.over(1.1, (k) => (all = ease(k)), 0.15);
      time.over(2.2, (k) => (all = 1 - ease(k)), 4.2);
    },
    stroke({ to, speed }) {
      if (colony.startle(to.x, to.y, clamp(56 + speed * 0.05, 56, 150) * u, 1.6)) wind = 1;
      if (speed > 1400 && pulse.much < 0.2) ring(to.x, to.y, 0.6);
    },
    hover: (p) => colony.startle(p.x, p.y, 42 * u, 1.3),
    alone(turn) {
      const from = turn % 2 ? { x: trunk.x, y: trunk.foot * 0.5 } : { x: ink.left + ink.width * 0.7, y: ink.top + ink.height * 0.4 };
      colony.wave(from.x, from.y);
      ring(from.x, from.y, 0.6);
      time.after(0.35, () => colony.startle(from.x, from.y, 95 * u, 2.6));
    },
    step(dt) {
      t += dt * wind;
      wind = Math.max(0, wind - dt * 0.22);
      pulse.r += dt * 520;
      pulse.much *= Math.exp(-dt * 0.85);
      if (pulse.r > W + 200 || pulse.much < 0.01) pulse.much = 0;
      return colony.step(dt) || wind > 0 || pulse.much > 0 || all > 0;
    },
    draw() {
      colony.write(data);
      gl.bindBuffer(gl.ARRAY_BUFFER, swarm);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      const n = seats.length;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, lw, lh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE);
      bind(SPLAT, { uReach: 105 * u });
      gl.bindVertexArray(flies);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      const lit = { uLight: OWN_UNIT, uPx: px, uAll: all, uPulse: [pulse.x, pulse.y, pulse.r, pulse.much] };
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      bind(WOOD, { ...lit, uTrunk: [trunk.x, trunk.w, trunk.foot, 1, dark.x, dark.w, dark.foot, 0.4], uEnd: phone ? [1e5, 2e5] : [still.left + 0.33 * still.width, still.left + 0.47 * still.width] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      bind(PLANT, { ...lit, uT: t, uWind: Math.min(1, wind * 1.4) });
      gl.bindVertexArray(green);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / STRIDE);
      bind(FLY, lit);
      gl.bindVertexArray(flies);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, n);
      gl.bindVertexArray(null);
    },
  };
}

export const FOREST: HostSpec = {
  id: "glow-forest",
  picture: "pk0mStpqNPDWy4gUMQYNMO54Ib6",
  people: [[0.5502, 0.3325], [0.5591, 0.3488], [0.5653, 0.3738], [0.5703, 0.4213], [0.5762, 0.4575], [0.5723, 0.4875], [0.579, 0.52], [0.5788, 0.5488], [0.5422, 0.5563], [0.5411, 0.495], [0.5303, 0.4525], [0.5324, 0.3875], [0.5411, 0.3475]],
  letters: "mine",
  alone: [0.4, 21, 32],
  programs: [[SPLAT_VERT, SPLAT_FRAG], [SCREEN_VERT, WOOD_FRAG], [PLANT_VERT, PLANT_FRAG], [FLY_VERT, FLY_FRAG]],
  area: (s: SurfaceScene) => ({ left: 0, top: 0, width: s.phone ? s.width : Math.min(s.width, s.still.left + 0.72 * s.still.width), height: s.height }),
  build,
};
