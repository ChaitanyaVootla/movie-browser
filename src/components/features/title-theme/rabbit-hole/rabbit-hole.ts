/** Alice in Wonderland: before her feet the ground opens into the rabbit hole, a deep well of earth, shelves and lamps. */
import { between, clamp } from "../kit";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import type { SurfaceScene } from "../kit/surface/measure";
import { EARTH_FRAG, EARTH_UNIT, GLOW_FRAG, GLOW_UNIT, GRASS_FRAG, GRASS_VERT, HALO_FRAG, HALO_VERT, LIP_FRAG, THING_FRAG, THING_VERT, TITLE_FRAG, TITLE_VERT, WALL_FRAG, WALL_VERT } from "./shaders";
import { CORNER, KIND_LIST, KINDS, type Kind, type V3 } from "./shapes";
import { facing, Fall, furnish, NEAR, PERIOD, type Piece } from "./well";

const [EARTH, GLOW, WALL, THING, LIP, GRASS, TITLE, HALO, SPECK] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const [AROUND, ROWS] = [150, 200];
const ROW = PERIOD / ROWS;
const BLADES = 620;
const MOST = 64;
const EACH = 11;

export interface Mouth {
  /** The middle of the deep, and css px of the well's half width where its edge is. */
  x: number;
  y: number;
  wide: number;
  /** The edge: an oval, bitten by the shader. */
  edge: readonly [x: number, y: number, rx: number, ry: number];
}

/** Where the hole lies on the hero: its right (on a phone its upper) edge ends before the people. */
export function mouthOf(s: SurfaceScene): Mouth {
  const [cx, cy] = [s.ink.left + s.ink.width / 2, s.ink.top + s.ink.height / 2];
  if (s.phone) {
    const low = Math.max(...s.people.map((p) => p.y), s.still.top + s.still.height * 0.8);
    const top = Math.min(low + 6, s.ink.top - 14);
    const y = cy + 34;
    return { x: s.width / 2, y, wide: s.width * 0.6, edge: [s.width / 2, top + (s.height - top) * 0.8, s.width * 0.85, (s.height - top) * 0.8] };
  }
  const first = Math.min(...s.people.map((p) => p.x)) - 46;
  const right = clamp(s.width * 0.53, s.ink.left + s.ink.width * 0.72, Math.max(s.ink.left + s.ink.width * 0.72, first));
  const x = Math.min(cx + 40, right - 170);
  const left = -s.width * 0.18;
  return { x, y: cy + s.height * 0.04, wide: Math.max(s.height * 0.78, right - x), edge: [(left + right) / 2, s.height * 0.53, (right - left) / 2, s.height * 0.8] };
}

/** What floats at rest: place in px of the well's half width beside the middle, depth, size, where its upper side looks, how it is spun. */
const DESK: readonly (readonly [Kind, number, number, number, number, V3, number])[] = [
  ["teapot", 0.8, -0.24, 0.93, 0.34, [-0.32, -0.8, -0.5], 0.12],
  ["cup", 0.8, 0.4, 0.95, 0.29, [0.3, -0.62, -0.7], -0.6],
  ["clock", 0.63, 0.64, 0.94, 0.27, [0.32, -0.12, -0.9], 0.35],
  ["chair", 0.42, -0.2, 1.5, 0.62, [0.42, -0.75, -0.5], 2.5],
  ["openBook", -0.57, -0.3, 1.25, 0.46, [0.3, -0.4, -0.86], 0.45],
  ["card", 0.56, 0.02, 1.25, 0.24, [0.4, -0.85, 0.2], 0.2],
  ["card", 0.36, 0.64, 1.2, 0.26, [-0.6, -0.7, 0.25], -0.3],
  ["key", 0.95, 0.07, 0.94, 0.25, [0.6, -0.7, -0.1], 0.6],
  ["bottle", 0.14, -0.4, 2, 0.42, [0.35, -0.8, -0.4], 0.7],
  ["cup", 0.36, 0.3, 3.4, 0.34, [0.3, -0.6, -0.7], 0.7],
  ["book", -0.24, -0.3, 3, 0.4, [0.5, -0.5, -0.5], 1.6],
];
const PHONE: typeof DESK = [
  ["teapot", 0.62, -0.42, 0.97, 0.34, [-0.32, -0.8, -0.5], 0.12],
  ["cup", -0.6, -0.36, 0.97, 0.27, [0.3, -0.62, -0.7], -0.6],
  ["clock", 0.74, 0.1, 1.3, 0.32, [0.32, -0.12, -0.9], 0.35],
  ["card", -0.74, 0.08, 1.3, 0.3, [0.4, -0.85, 0.2], 0.2],
  ["chair", 0.05, -0.5, 2, 0.6, [0.42, -0.75, -0.5], 2.5],
  ["openBook", -0.7, 0.68, 1.3, 0.44, [0.3, -0.4, -0.86], 0.45],
  ["key", 0.7, 0.62, 1.3, 0.3, [0.6, -0.7, -0.1], 0.6],
];

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const m = mouthOf(s);
  const k = s.phone ? 0.55 : 1;
  const { pieces, shelves, lamps } = furnish(rng);
  const fall = new Fall(rng);
  const specks = new Specks(rng);
  const day = { above: 1, below: 0, lamps: 1 };
  let [turn, wind, busy] = [0, 0, false];

  // On a narrow page nothing rests where the people stand.
  const free = s.phone ? Infinity : Math.min(...s.people.map((p) => p.x)) - 24;
  for (const [kind, x, y, z, size, up, spun] of s.phone ? PHONE : DESK) if (m.x + (x + (size * 0.6) / z) * m.wide < free) fall.stay(kind, [x * z, y * z, z], size, facing(up, spun));

  store.baked(EARTH_UNIT, 1024, room.programs[EARTH], { uZero: 0 }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  store.baked(GLOW_UNIT, 1024, room.programs[GLOW], { uZero: 0, uPeriod: PERIOD, uLamps: lamps.flat(), uShelves: shelves.flatMap((o) => [o.a, o.z, o.half]) }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);

  const net: number[] = [];
  const order: number[] = [];
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= AROUND; i++) {
    net.push(i / AROUND, j);
    if (i === AROUND || j === ROWS) continue;
    const a = j * (AROUND + 1) + i;
    order.push(a, a + 1, a + AROUND + 1, a + 1, a + AROUND + 2, a + AROUND + 1);
  }
  const wall = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, new Float32Array(net), gl.STATIC_DRAW);
    attribute(0, 2, 2, 0);
    store.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  });
  const none = store.array(() => undefined);

  const row = (p: Piece) => [...p.at, p.seed, ...p.q, ...p.size];
  /** One mesh, once with what stands on the wall for good, once with what floats. */
  const bodies = KIND_LIST.map((kind) => {
    const shape = KINDS[kind]();
    const points = store.buffer(gl.ARRAY_BUFFER, new Float32Array(shape.points), gl.STATIC_DRAW);
    const faces = store.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(shape.order), gl.STATIC_DRAW);
    const fixed = pieces.filter((p) => p.kind === kind);
    const make = (data: Float32Array<ArrayBuffer>, usage: number) => {
      let buffer: WebGLBuffer | null = null;
      const array = store.array((attribute) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, points);
        attribute(0, 3, CORNER, 0);
        attribute(1, 3, CORNER, 3);
        attribute(2, 3, CORNER, 6);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
        buffer = store.buffer(gl.ARRAY_BUFFER, data, usage);
        attribute(3, 4, EACH, 0, 1);
        attribute(4, 4, EACH, 4, 1);
        attribute(5, 3, EACH, 8, 1);
      });
      return { array, buffer };
    };
    return { kind, corners: shape.order.length, count: fixed.length, fixed: make(new Float32Array(fixed.flatMap(row)), gl.STATIC_DRAW), loose: make(new Float32Array(MOST * EACH), gl.DYNAMIC_DRAW) };
  });

  // Grass along the edge: direction, px outside, length, own number.
  const blades: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = s.phone ? between(rng, -Math.PI, 0) : between(rng, -1.25, 1.35);
    blades.push(a, between(rng, -5, 16) * k, between(rng, 14, 46) * k * (rng() < 0.15 ? 1.5 : 1), rng());
  }
  const grass = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, new Float32Array(blades), gl.STATIC_DRAW);
    attribute(0, 4, 4, 0, 1);
  });
  const halo = new Float32Array((lamps.length + 1) * 4);
  // The last one is the light at the other end.
  halo.set([0, 0, 10, 4.4], lamps.length * 4);
  let haloBuffer: WebGLBuffer | null = null;
  const halos = store.array((attribute) => {
    haloBuffer = store.buffer(gl.ARRAY_BUFFER, halo.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, 4, 0, 1);
  });
  const drawSpecks = speckDrawer(store);

  /** Where a thing stands on the hero, css px, and how near it is. */
  const onHero = (at: V3) => {
    const [ex, ey] = fall.eye;
    return { x: m.x + ex * m.wide + ((at[0] - ex) * m.wide) / at[2], y: m.y + ey * m.wide + ((at[1] - ey) * m.wide) / at[2] };
  };
  const inside = (x: number, y: number, z: number): V3 => {
    const at = [((x - m.x) * z) / m.wide, ((y - m.y) * z) / m.wide];
    const r = Math.hypot(at[0], at[1]);
    const cut = Math.min(1, 0.7 / Math.max(r, 0.001));
    return [at[0] * cut, at[1] * cut, z];
  };
  const crumbs = (x: number, y: number, n: number) =>
    specks.throw({ n, x, y, wide: 26 * k, high: 14 * k, speed: 60 * k, angle: Math.PI / 2, spread: 1.6, size: [0.7, 2.6 * k + 0.6], color: [0.13, 0.08, 0.045], much: 1, life: 1.1, gravity: 420, drag: 0.6, soft: 0.1 });
  const knock = (t: { at: V3 }) => {
    const p = onHero(t.at);
    if (t.at[2] < 5) crumbs(p.x, p.y, 5);
  };
  /** Crumbs let go somewhere on the edge. */
  const edgeFalls = (n: number) => {
    const a = s.phone ? between(rng, -2.4, -0.7) : between(rng, -0.7, 0.9);
    crumbs(m.edge[0] + Math.cos(a) * m.edge[2] * 0.97, m.edge[1] + Math.sin(a) * m.edge[3] * 0.97, n);
  };
  const dropAt = (x: number, y: number, pick?: number) => fall.drop(inside(x, y, 0.72), [between(rng, -0.1, 0.1), between(rng, -0.1, 0.1), 0.5], pick);

  /** Up and down change places: light from below, everything falls up past the title, the well turns over. */
  const turnOver = () => {
    if (busy) return;
    busy = true;
    const from = fall.roll;
    fall.speed = 0;
    fall.spin = 0;
    const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    time.over(0.5, (t) => {
      day.above = 1 - 0.6 * t;
      day.lamps = 1 - 0.45 * t;
    });
    time.after(0.35, () => {
      fall.down = -1;
      for (const t of fall.things) t.w = [t.w[0] + between(rng, -3, 3), t.w[1] + between(rng, -3, 3), t.w[2] + between(rng, -3, 3)];
      fall.speed = -1.5;
    });
    time.over(1.2, (t) => (day.below = ease(t)), 0.4);
    time.over(2.3, (t) => {
      fall.roll = from + Math.PI * ease(t);
      turn = Math.PI * 2 * ease(clamp((t - 0.12) / 0.7, 0, 1));
    }, 0.5);
    for (let i = 0; i < 34; i++) time.after(0.4 + (i / 34) * 1.7, () => {
      const a = rng() * Math.PI * 2;
      const r = between(rng, 0.42, 0.74);
      fall.drop([Math.cos(a) * r, Math.sin(a) * r, between(rng, 5, 9)], [0, 0, between(rng, -5, -3)]);
    });
    time.after(3, () => (fall.down = 1));
    time.over(1.5, (t) => {
      day.below = 1 - ease(t);
      day.above = 0.4 + 0.6 * t;
      day.lamps = 0.55 + 0.45 * t;
    }, 2.9);
    time.after(4.5, () => {
      busy = false;
      turn = 0;
    });
  };

  return {
    click(go, x, y) {
      wind = 0.01;
      if (busy) return dropAt(x, y);
      if (go === 3) return turnOver();
      dropAt(x, y, go === 1 ? 0.05 + (rng() < 0.5 ? 0.2 : 0) : undefined);
      crumbs(x, y, 4);
      if (go === 2) for (let i = 1; i < 9; i++) time.after(i * 0.07, () => dropAt(x + between(rng, -120, 120) * k, y + between(rng, -90, 90) * k, i % 2 ? 0.55 : i / 9));
      // Everything near makes room for it.
      push(x, y, 0, 0, 1.1);
    },
    stroke({ from, to, speed }) {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const long = Math.hypot(dx, dy) / m.wide;
      if (busy) return;
      fall.speed = Math.min(5.5, fall.speed + long * (1.4 + 1.2 * Math.min(1, speed / 1600)));
      const [rx, ry] = [(from.x + to.x) / 2 - m.x, (from.y + to.y) / 2 - m.y];
      const r = Math.max(120 * k, Math.hypot(rx, ry));
      fall.spin = clamp(fall.spin + ((rx * dy - ry * dx) / (r * r)) * 1.1, -1.6, 1.6);
      wind = 0.01;
      push(to.x, to.y, dx, dy, Math.min(1.6, speed / 900));
      if (speed > 900 && rng() < 0.4) edgeFalls(5);
    },
    hover(p) {
      fall.want = [clamp((p.x - m.x) / m.wide, -1, 1) * 0.2, clamp((p.y - m.y) / m.wide, -1, 1) * 0.2];
      if (!busy) push(p.x, p.y, p.vx * 0.012, p.vy * 0.012, 0.12);
      return true;
    },
    alone(turnOf) {
      if (busy) return;
      fall.speed = 1.75;
      fall.spin = turnOf % 2 ? 0.34 : -0.34;
      wind = 0.01;
      edgeFalls(9);
      time.after(0.25, () => dropAt(m.x + (s.phone ? 0.5 : 0.72) * m.wide, m.y - 0.5 * m.wide, turnOf % 2 ? 0.05 : 0.45));
    },
    step(dt) {
      const moves = fall.step(dt, knock);
      const flies = specks.step(dt);
      if (wind) wind = wind > 11 ? 0 : wind + dt * 2.6;
      return moves || flies || busy || wind > 0;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      const deep = ((fall.deep % PERIOD) + PERIOD) % PERIOD;
      const [c, n] = [Math.cos(fall.roll), Math.sin(fall.roll)];
      const near = lamps.map(([x, y, z], i): V3 => {
        const d = ((((z - deep) % PERIOD) + PERIOD) % PERIOD) + NEAR;
        halo.set([x * c - y * n, x * n + y * c, d, 0.5], i * 4);
        return [x * c - y * n, x * n + y * c, d];
      });
      const well = {
        uWell: [m.wide, deep, fall.roll, px], uEye: [m.x, m.y, ...fall.eye], uMouth: m.edge, uDay: [day.above, day.below, day.lamps],
        uLamps: near.flat(), uEarth: EARTH_UNIT, uGlow: GLOW_UNIT, uPeriod: PERIOD, uTurn: turn, uWind: Math.min(1, wind) * (11 - wind) * 0.3 * (wind > 0 ? 1 : 0) + wind,
      };
      bind(WALL, { ...well, uRow: ROW });
      gl.bindVertexArray(wall);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      bind(THING, { ...well, uFixed: 1 });
      for (const b of bodies) if (b.count) {
        gl.bindVertexArray(b.fixed.array);
        gl.drawElementsInstanced(gl.TRIANGLES, b.corners, gl.UNSIGNED_SHORT, 0, b.count);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const loose = (front: boolean) => {
        bind(THING, { ...well, uFixed: 0 });
        for (const b of bodies) {
          const list = fall.things.filter((t) => t.kind === b.kind && t.at[2] < 0.98 === front);
          if (!list.length) continue;
          gl.bindVertexArray(b.loose.array);
          gl.bindBuffer(gl.ARRAY_BUFFER, b.loose.buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.slice(0, MOST).flatMap(row)));
          gl.drawElementsInstanced(gl.TRIANGLES, b.corners, gl.UNSIGNED_SHORT, 0, Math.min(MOST, list.length));
        }
      };
      loose(false);
      gl.depthMask(false);
      bind(HALO, well);
      gl.bindVertexArray(halos);
      gl.bindBuffer(gl.ARRAY_BUFFER, haloBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, halo);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lamps.length + (day.below > 0 ? 1 : 0));
      gl.disable(gl.DEPTH_TEST);
      bind(LIP, well);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      bind(GRASS, well);
      gl.bindVertexArray(grass);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 16, BLADES);
      bind(TITLE, well);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      loose(true);
      gl.disable(gl.DEPTH_TEST);
      bind(SPECK);
      drawSpecks(specks.list);
    },
  };

  /** The hand moves what it meets: near things more, all of them turning. */
  function push(x: number, y: number, dx: number, dy: number, much: number): void {
    for (const t of fall.things) {
      const p = onHero(t.at);
      const [ox, oy] = [p.x - x, p.y - y];
      const r = Math.hypot(ox, oy);
      const reach = (90 * k + (t.size[1] * m.wide * 0.5) / t.at[2]) * (1 + much * 0.4);
      const f = Math.max(0, 1 - r / reach) * much;
      if (f <= 0) continue;
      const by = [dx / m.wide * 5 + (ox / Math.max(r, 1)) * 0.55, dy / m.wide * 5 + (oy / Math.max(r, 1)) * 0.55];
      t.v = [t.v[0] + by[0] * f, t.v[1] + by[1] * f, t.v[2] + 0.5 * f];
      t.w = [t.w[0] - by[1] * f * 5, t.w[1] + by[0] * f * 5, t.w[2] + (t.seed - 0.5) * f * 5];
    }
  }
}




export const RABBIT_HOLE: HostSpec = {
  id: "rabbit-hole",
  picture: "ujlrk7q8wfiHYdexyuzXgMuPPa9",
  // The rabbit and Alice.
  people: [[0.52, 0.86], [0.505, 0.6], [0.525, 0.4], [0.57, 0.33], [0.63, 0.36], [0.61, 0.2], [0.66, 0.03], [0.76, 0.05], [0.78, 0.3], [0.83, 0.66], [0.78, 0.78], [0.62, 0.86]],
  letters: "mine",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, EARTH_FRAG], [SCREEN_VERT, GLOW_FRAG], [WALL_VERT, WALL_FRAG], [THING_VERT, THING_FRAG], [SCREEN_VERT, LIP_FRAG], [GRASS_VERT, GRASS_FRAG], [TITLE_VERT, TITLE_FRAG], [HALO_VERT, HALO_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => {
    const m = mouthOf(s);
    if (s.phone) {
      const top = Math.max(0, m.edge[1] - m.edge[3] - 90);
      return { left: 0, top, width: s.width, height: s.height - top };
    }
    return { left: 0, top: 0, width: Math.min(s.width, m.edge[0] + m.edge[2] + 200), height: s.height };
  },
  build,
};
