/** The Falcon and the Winter Soldier: a wing of steel feathers comes out from behind them and opens over the dark side, behind the title. */
import { clamp, type Rect } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import type { Move } from "../nailed-door/aside";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { EYE, FEATHER_FRAG, FEATHER_VERT, FLAT_FRAG, ROD_FRAG, ROD_VERT, ROOM_FRAG, SHADE, SPARK_FRAG, SPARK_VERT, TITLE_FRAG, TITLE_VERT } from "./shaders";
import { FEATHER, mixPose, Wing, type Pose, type PoseName, type V3 } from "./wing";

const [ROOM, FEATHER_FLAT, ROD_FLAT, BLADE, ROD, TITLE, SPARK] = [0, 1, 2, 3, 4, 5, 6];
const MAP = [1536, 768] as const;
const MOST_RODS = 16;
const MOST_SPARKS = 150;
const KEY: V3 = [0.44, -0.6, 0.67];
const ease = (t: number) => t * t * (3 - 2 * t);
/** Beyond its end and back. */
const over = (t: number, much = 1.4) => 1 + (much + 1) * (t - 1) ** 3 + much * (t - 1) ** 2;

export type Poses = Readonly<Record<PoseName, Pose>>;

/** How the wing stands on this hero; places on the desktop are those of a hero 1440 wide and 540 high. */
export function posesOf(s: SurfaceScene): { poses: Poses; size: number } {
  const { still, height: h, width: w } = s;
  if (s.phone) {
    const k = w / 390;
    const at = (x: number, y: number, z: number): V3 => [x * k, y * k, z];
    return {
      size: 0.4 * k,
      poses: {
        rest: { arm: [at(262, 84, -50), at(226, 92, -40), at(192, 34, -16), at(158, 14, 0)], fan: [172, 126, 118], near: [0.2, 0.08], reach: 0.86, roll: 0.12 },
        shield: { arm: [at(262, 84, -50), at(290, 110, 30), at(288, 166, 80), at(104, 162, 90)], fan: [93, 88, 98], near: [0.02, 0.02], reach: 0.5, roll: 0.12 },
        full: { arm: [at(262, 84, -50), at(216, 70, -30), at(172, 8, 0), at(130, -22, 20)], fan: [186, 104, 96], near: [0.32, 0.14], reach: 1, roll: 0.2 },
        drawn: { arm: [at(262, 84, -50), at(238, 104, -40), at(214, 60, -20), at(196, 44, -10)], fan: [146, 118, 112], near: [0.1, 0.05], reach: 0.8, roll: 0.09 },
      },
    };
  }
  if (still.left < 80) {
    // Tablets: they stand beside the title, the wing opens above and behind it.
    const at = (x: number, y: number, z: number): V3 => [(x / 820) * w, (y / 660) * h, z];
    return {
      size: 0.88 * (h / 660),
      poses: {
        rest: { arm: [at(590, 250, -120), at(500, 200, -90), at(440, 74, -30), at(350, 34, 0)], fan: [168, 122, 112], near: [0.2, 0.06], reach: 0.8, roll: 0.12 },
        shield: { arm: [at(590, 250, -120), at(540, 236, 50), at(440, 218, 120), at(60, 208, 140)], fan: [93, 87, 100], near: [0.02, 0.02], reach: 0.5, roll: 0.12 },
        full: { arm: [at(590, 250, -120), at(480, 160, -60), at(400, 20, 0), at(290, -30, 40)], fan: [184, 98, 92], near: [0.34, 0.14], reach: 1, roll: 0.2 },
        drawn: { arm: [at(590, 250, -120), at(520, 240, -90), at(470, 130, -40), at(410, 90, -10)], fan: [146, 112, 106], near: [0.1, 0.04], reach: 0.76, roll: 0.09 },
      },
    };
  }
  const at = (x: number, y: number, z: number): V3 => [x < 480 ? (x / 480) * still.left : still.left + ((x - 480) / 960) * still.width, (y / 540) * h, z];
  return {
    size: still.width / 960,
    poses: {
      rest: { arm: [at(1130, 210, -190), at(985, 138, -120), at(850, 56, -40), at(690, 40, 6)], fan: [177, 144, 138], near: [0.24, 0.07], reach: 1, roll: 0.15 },
      shield: { arm: [at(1130, 210, -190), at(850, 130, 20), at(545, 112, 130), at(70, 100, 150)], fan: [92, 88, 104], near: [0.01, 0.02], reach: 0.4, roll: 0.13 },
      full: { arm: [at(1130, 210, -190), at(960, 120, -90), at(790, -10, 0), at(600, -46, 60)], fan: [186, 124, 116], near: [0.36, 0.12], reach: 1.16, roll: 0.24 },
      drawn: { arm: [at(1130, 210, -190), at(1010, 205, -140), at(905, 110, -70), at(800, 80, -30)], fan: [166, 146, 136], near: [0.14, 0.04], reach: 0.92, roll: 0.1 },
    },
  };
}

/** From the wing's space to the page. */
export const seen = (width: number, height: number) => (p: V3): readonly [number, number] => {
  const k = EYE / (EYE - p[2]);
  return [(p[0] - width * 0.42) * k + width * 0.42, (p[1] - height * 0.5) * k + height * 0.5];
};

function blade(): { points: Float32Array<ArrayBuffer>; order: Uint16Array<ArrayBuffer> } {
  const along = new Set<number>([0, 0.03, 0.06, 0.1, 0.13, 0.17]);
  for (let i = 0; i <= 26; i++) along.add(0.2 + (0.6 * i) / 26);
  for (let i = 1; i <= 16; i++) along.add(0.8 + 0.2 * (1 - (1 - i / 16) ** 1.7));
  for (let k = 1; k < 5; k++) for (const d of [-0.0006, 0.0006]) along.add((k + 0.02) / 5 + d);
  const t = [...along].sort((a, b) => a - b);
  const s = [-1, -0.88, -0.5, -0.14, 0, 0.14, 0.5, 0.88, 1];
  const points: number[] = [];
  const order: number[] = [];
  t.forEach((x, i) => s.forEach((y, j) => {
    points.push(x, y);
    const n = i * s.length + j;
    if (i < t.length - 1 && j < s.length - 1) order.push(n, n + 1, n + s.length, n + 1, n + s.length + 1, n + s.length);
  }));
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

function rod(): { points: Float32Array<ArrayBuffer>; order: Uint16Array<ArrayBuffer> } {
  const rows = [[0, 1], [1, 1], [1, 0.895], [1, 0]];
  const points: number[] = [];
  const order: number[] = [];
  const n = 24;
  rows.forEach(([x, r], i) => {
    for (let k = 0; k <= n; k++) {
      points.push(x, k / n, r);
      const a = i * (n + 1) + k;
      if (i < rows.length - 1 && k < n) order.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  });
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; life: number; long: number; wind: boolean; wide: number }

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const { poses, size } = posesOf(s);
  const wing = new Wing(poses, size, rng, s.phone);
  const { ink, still } = s;
  const see = seen(s.width, s.height);

  // Shadow map: a depth picture as the light sees it.
  const shade = store.texture(SHADE, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, MAP[0], MAP[1], 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const shape = (mesh: ReturnType<typeof blade>, n: number, buffer: WebGLBuffer | null, stride: number, own: readonly number[]) => {
    const corners = store.buffer(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    const order = store.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order, gl.STATIC_DRAW);
    return store.array((attribute) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      attribute(0, n, n, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      own.reduce((at, k, i) => (attribute(i + 1, k, stride, at, 1), at + k), 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    });
  };
  const [bladeMesh, rodMesh] = [blade(), rod()];
  const feathers = store.buffer(gl.ARRAY_BUFFER, wing.data.byteLength, gl.DYNAMIC_DRAW);
  const rodData = new Float32Array(MOST_RODS * 9);
  const rods = store.buffer(gl.ARRAY_BUFFER, rodData.byteLength, gl.DYNAMIC_DRAW);
  const sparkData = new Float32Array(MOST_SPARKS * 8);
  const sparks = store.buffer(gl.ARRAY_BUFFER, sparkData.byteLength, gl.DYNAMIC_DRAW);
  const blades = shape(bladeMesh, 2, feathers, FEATHER, [4, 4, 4, 4]);
  const arm = shape(rodMesh, 3, rods, 9, [4, 4, 1]);
  const loose = store.array((attribute) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, sparks);
    attribute(0, 4, 8, 0, 1);
    attribute(1, 4, 8, 4, 1);
  });

  const bits: Bit[] = [];
  let busy = false;
  // The letters stand before the wing, except while it is shut before them.
  let titleZ = 430;
  let [spark, sparkX, sparkY] = [0, ink.left + ink.width / 2, ink.top];
  const gust = { way: 0, wind: 0, mist: 0 };
  const run = [-1, 0];
  let [jolt, joltV] = [0, 0];
  let last: { index: number; at: number } | null = null;

  /** The arm: two rods a bone, a bright piston between the joints, joints with bolts. */
  const layRods = (): number => {
    let n = 0;
    const put = (a: V3, b: V3, ra: number, rb: number, kind: number) => rodData.set([a[0], a[1], a[2], ra * size, b[0], b[1], b[2], rb * size, kind], n++ * 9);
    const up = (p: V3, y: number, z: number): V3 => [p[0], p[1] + y * size, p[2] + z * size];
    const [a, b, c, d] = wing.pose.arm;
    const along = (p: V3, q: V3, k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
    put(up(a, 0, 14), up(b, 0, 14), 17, 14, 0);
    put(up(b, -7, 17), up(c, -7, 17), 11, 10, 0);
    put(up(b, 10, 24), up(c, 8, 24), 7, 6, 0);
    put(up(c, -4, 18), up(d, -3, 18), 11, 7, 0);
    put(up(d, -3, 18), along(up(d, -3, 18), up(c, -4, 18), -0.55), 7, 2.4, 0);
    // Pistons: a sleeve and its bright rod.
    const [p, q] = [up(along(b, c, 0.12), 2, 36), up(along(b, c, 0.92), -10, 36)];
    put(p, along(p, q, 0.55), 6.5, 6.5, 0);
    put(along(p, q, 0.5), q, 3, 3, 1);
    const [e, f] = [up(along(c, d, 0.1), 3, 33), up(along(c, d, 0.95), -6, 31)];
    put(e, along(e, f, 0.5), 5, 5, 0);
    put(along(e, f, 0.45), f, 2.4, 2.4, 1);
    put(up(b, 0, 12), up(b, 0, 48), 25, 25, 2);
    put(up(c, 0, 12), up(c, 0, 46), 23, 23, 2);
    put(up(d, -2, 12), up(d, -2, 36), 13, 13, 2);
    return n;
  };

  const mist = (much: number, seconds: number) => {
    time.over(seconds, (t) => {
      gust.wind = much * Math.min(1, t * 8) * (1 - ease(t));
      gust.mist = 0.55 * gust.wind;
    });
    const n = Math.round(46 * much);
    for (let i = 0; i < n; i++) time.after(rng() * seconds * 0.55, () => {
      if (bits.length < MOST_SPARKS) bits.push({ x: still.left + still.width * (s.phone ? 0.5 : 0.42) * rng(), y: s.height * (0.02 + 0.8 * rng()), z: rng() < 0.3 ? 200 : 20, vx: -(900 + 1100 * rng()) * (s.phone ? 0.5 : 1), vy: 60 * (rng() - 0.3), life: 0.5 + 0.3 * rng(), long: 40 + 90 * rng(), wind: true, wide: 0.7 + rng() });
    });
  };
  const strike = (x: number, y: number, n: number, z = 200) => {
    [spark, sparkX, sparkY] = [1, x, y];
    for (let i = 0; i < n && bits.length < MOST_SPARKS; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 2.9;
      const v = (110 + 420 * rng() * rng()) * (s.phone ? 0.6 : 1);
      bits.push({ x: x + 14 * (rng() - 0.5), y: y + 10 * (rng() - 0.5), z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 + 0.6 * rng(), long: 0, wind: false, wide: 0.7 + 0.6 * rng() });
    }
  };
  const go = (from: Pose, to: Pose, seconds: number, delay: number, how: (t: number) => number = ease) => time.over(seconds, (t) => (wing.pose = mixPose(from, to, how(t))), delay);

  /** Shut before the title like a shield. */
  const shut = (x: number) => {
    busy = true;
    go(wing.pose, poses.shield, 0.27, 0, (t) => t * t * (1.6 - 0.6 * t));
    time.after(0.04, () => (titleZ = 44));
    time.after(1.3, () => (titleZ = 430));
    time.after(0.26, () => {
      wing.ruffle(-1, 1, 1.5, 5);
      joltV = 190;
      const y = ink.top + ink.height * 0.32;
      strike(clamp(x, ink.left + 30, ink.left + ink.width - 30), y, s.phone ? 26 : 40);
    });
    for (let i = 1; i < 4; i++) time.after(0.26 + i * 0.07, () => strike(ink.left + ink.width * (0.15 + 0.7 * rng()), ink.top + ink.height * (0.1 + 0.8 * rng()), s.phone ? 6 : 12));
    go(poses.shield, poses.rest, 1.05, 0.98, (t) => over(t, 0.9));
    time.after(1.05, () => mist(0.35, 0.9));
    time.after(2.1, () => (busy = false));
  };
  /** One hard beat. */
  const beat = () => {
    busy = true;
    go(poses.rest, poses.drawn, 0.42, 0);
    go(poses.drawn, mixPose(poses.rest, poses.full, 0.72), 0.24, 0.42, (t) => t * (2 - t));
    time.after(0.46, () => {
      mist(1, 1.3);
      wing.ruffle(-1, 1, 1.2, 4);
      joltV = -120;
    });
    go(mixPose(poses.rest, poses.full, 0.72), poses.rest, 1.2, 0.85, (t) => over(t, 0.8));
    time.after(2, () => (busy = false));
  };
  const span = () => {
    busy = true;
    go(wing.pose, poses.drawn, 0.5, 0);
    go(poses.drawn, poses.full, 0.55, 0.5, (t) => over(t, 1.1));
    time.after(0.62, () => {
      mist(1.5, 2);
      joltV = -210;
    });
    // They sing: a tremble, and light that runs out along every edge.
    time.over(2.1, (t) => (wing.sing = 0.9 * Math.min(1, t * 6) * (1 - ease(t))), 0.85);
    for (const [at, much] of [[0.95, 1], [1.75, 0.6]] as const) time.over(0.85, (t) => ([run[0], run[1]] = [-0.15 + 1.45 * t, much * Math.min(1, t * 8) * (1 - t * t)]), at);
    go(poses.full, poses.drawn, 1.1, 2.75);
    time.after(2.8, () => wing.ruffle(-1, 1, 0.5, 2));
    go(poses.drawn, poses.rest, 0.95, 3.85, (t) => over(t, 0.7));
    time.after(4.9, () => (busy = false));
  };
  /** Feathers put in order from the shoulder outwards. */
  const trim = (much: number) => {
    const steps = 14;
    for (let i = 0; i < steps; i++) time.after(i * 0.05, () => wing.ruffle(i / steps, (i + 1) / steps, 1.5 * much, 4 * much));
    if (!busy) {
      go(poses.rest, mixPose(poses.rest, poses.full, 0.2), 0.8, 0);
      go(mixPose(poses.rest, poses.full, 0.2), poses.rest, 1.3, 0.8);
    }
  };

  return {
    click(which, x, y) {
      const at = wing.under(x, y, see);
      if (at >= 0) wing.push(at, 3.2, 8);
      if (busy) strike(x, y, 16, 160);
      else if (which === 1) shut(x);
      else if (which === 2) beat();
      else span();
    },
    stroke({ to, speed }) {
      const at = wing.under(to.x, to.y, see);
      if (at < 0) return;
      const k = clamp(speed / 900, 0.25, 1);
      wing.push(at, 0.75 * k, 2.4 * k);
      if (speed > 700 && rng() < 0.3) strike(to.x, to.y, 2, 120);
    },
    hover(p) {
      const now = p.movedAt;
      const at = wing.under(p.x, p.y, see);
      if (at < 0 || (last && last.index === at && now - last.at < 260)) return false;
      last = { index: at, at: now };
      const k = clamp(Math.hypot(p.vx, p.vy) / 700, 0.35, 1);
      wing.push(at, 2.3 * k, 6 * k);
      return true;
    },
    alone(turn) {
      if (!busy) trim(turn === 1 ? 1 : 0.8);
    },
    step(dt) {
      let moving = wing.step(dt);
      joltV += (-jolt * 900 - joltV * 16) * dt;
      jolt += joltV * dt;
      spark *= Math.exp(-dt * 6);
      gust.way += dt * 900 * gust.wind;
      for (const b of bits) {
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (!b.wind) {
          b.vy += 760 * dt;
          b.vx *= Math.exp(-dt * 1.2);
        }
      }
      for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
      if (Math.abs(jolt) > 0.05 || Math.abs(joltV) > 1 || spark > 0.01 || bits.length) moving = true;
      else jolt = joltV = spark = 0;
      return moving;
    },
    draw() {
      const { canvas } = gl;
      const rodCount = layRods();
      gl.bindBuffer(gl.ARRAY_BUFFER, feathers);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, wing.data);
      gl.bindBuffer(gl.ARRAY_BUFFER, rods);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rodData);
      const wide = s.width * 1.25;
      const own = {
        uShadeAt: [-s.width * 0.12, -s.height * 0.42, wide, s.height * 1.7], uKey: KEY, uFlat: 0, uShade: SHADE, uPxl: px, uLit: 1,
        uSpark: [sparkX, sparkY, 0, spark], uRun: run, uShake: [jolt, jolt * 0.35], uTitleZ: titleZ,
        uFog: s.phone ? [still.width * 0.3, still.width * 0.66, 0, 0.8] : [still.left + still.width * (still.left < 80 ? 0.36 : 0.30), still.left + still.width * 0.62, 0, 0.86],
        uLand: s.phone ? [0, 0, still.top + still.height * 0.55, still.top + still.height * 0.8] : [still.left + still.width * 0.28, still.left + still.width * 0.47, 0, 0],
        uGust: [gust.way, gust.wind, gust.mist, 0],
      };
      const drawBlades = (program: number, values: Record<string, number | readonly number[]>) => {
        bind(program, { ...own, ...values });
        gl.bindVertexArray(blades);
        gl.drawElementsInstanced(gl.TRIANGLES, bladeMesh.order.length, gl.UNSIGNED_SHORT, 0, wing.feathers.length);
      };
      const drawRods = (program: number, values: Record<string, number | readonly number[]>) => {
        bind(program, { ...own, ...values });
        gl.bindVertexArray(arm);
        gl.drawElementsInstanced(gl.TRIANGLES, rodMesh.order.length, gl.UNSIGNED_SHORT, 0, rodCount);
      };
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.activeTexture(gl.TEXTURE0 + SHADE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, MAP[0], MAP[1]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawBlades(FEATHER_FLAT, { uFlat: 1 });
      drawRods(ROD_FLAT, { uFlat: 1 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, shade);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
      bind(ROOM, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      drawBlades(BLADE, {});
      drawRods(ROD, {});
      gl.bindVertexArray(null);
      bind(TITLE, own);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (bits.length) {
        bits.forEach((b, i) => {
          const v = Math.hypot(b.vx, b.vy) || 1;
          const long = b.wind ? b.long : clamp(v * 0.02, 1.6, 11);
          sparkData.set([b.x, b.y, b.z, long, b.vx / v, b.vy / v, b.wind ? Math.min(1, b.life * 4) * 0.5 : Math.min(1, b.life * 1.6), b.wind ? -b.wide : b.wide + 0.5], i * 8);
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, sparks);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkData, 0, bits.length * 8);
        gl.depthMask(false);
        bind(SPARK, own);
        gl.bindVertexArray(loose);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bits.length);
        gl.depthMask(true);
        gl.bindVertexArray(null);
      }
      gl.disable(gl.DEPTH_TEST);
    },
  };
}

/** Tablets: both faces stand free beside the title. */
export function theyBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  if (still.left >= 0) return { left: still.left, top: still.top, scale: 1 };
  return { left: clamp(titleRight + 34 - 0.495 * still.width, still.left, 0), top: still.top, scale: 1 };
}

export const STEEL_WING: HostSpec = {
  id: "steel-wing",
  picture: "JB17sIsU53NuWVUecOwrCA0CUp",
  people: [[0.494, 0.31], [0.512, 0.272], [0.56, 0.254], [0.605, 0.25], [0.634, 0.268], [0.633, 0.2], [0.625, 0.15], [0.634, 0.09], [0.66, 0.045], [0.7, 0.02], [0.75, 0.018], [0.79, 0.05], [0.82, 0.11], [0.86, 0.1], [1.02, 0.1], [1.02, 1.02], [0.558, 1.02], [0.56, 0.83], [0.543, 0.775], [0.562, 0.735], [0.584, 0.7], [0.578, 0.668], [0.55, 0.655], [0.541, 0.625], [0.533, 0.575], [0.522, 0.53], [0.519, 0.47], [0.517, 0.42], [0.5, 0.36]],
  letters: "mine",
  alone: [0.4, 23, 34],
  programs: [[SCREEN_VERT, ROOM_FRAG], [FEATHER_VERT, FLAT_FRAG], [ROD_VERT, FLAT_FRAG], [FEATHER_VERT, FEATHER_FRAG], [ROD_VERT, ROD_FRAG], [TITLE_VERT, TITLE_FRAG], [SPARK_VERT, SPARK_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};

