/** Attack of the Clones: rocks in the ring of dust. Silence, then one thin blue ring cuts every one of them. */
import { clamp } from "../kit";
import type { SurfaceScene } from "../kit/surface/measure";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import { Belt, SHAPES, type Home, type Stone, type V3 } from "./belt";
import { MAP, mapOf, meshOf, rockOf } from "./rocks";
import { BELT_FRAG, GRIT_FRAG, GRIT_UNIT, RING_FRAG, ROCK_FRAG, ROCK_VERT, SKIN_UNIT, TITLE_FRAG } from "./shaders";

const [GRIT, BELT, ROCK, TITLE, RING, SPECK] = [0, 1, 2, 3, 4, 5];
const EACH = 30;
const MOST = 230;
const NOTHING = [0, 0, 0, 9] as const;

/** Rocks between the title and the people: share of the gap, height on a hero of 540, depth, radius. */
const GAP: readonly (readonly [number, number, number, number])[] = [
  [0.28, 392, 70, 84], [0.66, 128, -60, 45], [0.2, 78, 20, 40], [0.74, 338, -30, 35], [0.47, 226, -110, 25], [0.9, 236, -190, 15],
  [0.86, 60, -170, 13], [0.55, 486, 30, 22], [0.93, 420, -120, 17], [0.4, 26, -90, 18], [0.6, 250, -160, 9], [0.8, 180, -190, 8], [0.05, 210, -90, 14],
];
/** Rocks round the title: share of its width, height, depth, radius. */
const ROUND: typeof GAP = [
  [-0.02, 14, -40, 74], [0.4, 40, -70, 31], [0.72, 62, -100, 15], [0.99, 330, 60, 19], [0.86, 494, 40, 40], [0.24, 62, -130, 10], [0.62, 18, -120, 12],
];
/** On a phone: css px of a page 390 wide, heights from the title's top. */
const PHONE: typeof GAP = [
  [40, -96, 20, 34], [118, -138, -60, 19], [172, -62, -40, 24], [92, -46, -90, 10], [205, -128, -120, 9], [150, -104, -140, 6], [364, 34, 40, 25], [22, 40, 30, 17], [352, 232, 20, 30], [30, 226, 30, 24], [196, -158, -110, 7],
];

export function homesOf(s: SurfaceScene): Home[] {
  const first = Math.min(...s.people.map((p) => p.x));
  if (s.phone) return PHONE.map(([x, y, z, r]) => ({ at: [(x * s.width) / 390, s.ink.top + y, z], r }));
  const k = clamp(s.height / 540, 0.75, 1.35);
  const right = s.ink.left + s.ink.width;
  const gap = first - right;
  const all = ROUND.map(([x, y, z, r]): Home => ({ at: [s.ink.left + x * s.ink.width, y * k, z], r: r * k }));
  if (gap > 130) for (const [x, y, z, r] of GAP) {
    const small = Math.min(1, gap / 420);
    all.push({ at: [right + x * gap, y * k, z], r: r * k * (0.45 + 0.55 * small) });
  }
  return all.filter((h) => h.at[0] + h.r < first - 6);
}

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, bind, time } = room;
  const k = s.phone ? 0.6 : clamp(s.height / 540, 0.8, 1.35);
  const sun = { x: s.still.left + s.still.width * 0.7125, y: s.still.top + s.still.height * 0.22 };
  const first = Math.min(...s.people.map((p) => p.x));
  const middle: V3 = s.phone ? [s.width * 0.3, s.ink.top - 80, 0] : [Math.max(s.ink.left + s.ink.width * 0.9, (s.ink.left + s.ink.width + first) / 2), s.height * 0.44, 0];
  const leaves = s.phone ? s.ink.top - 60 : s.height * 0.06;
  const from: V3 = [first - 30, sun.y + (leaves - sun.y) * 0.12 + 20 * k, -320];
  const specks = new Specks(rng);
  let [flow, drift, dark, took] = [0, 0, 1, 0];

  const crumbs = (x: number, y: number, n: number, speed: number, color: V3, life: number, size: number) =>
    specks.throw({ n, x, y, wide: 12 * k, high: 12 * k, speed, angle: 0, spread: Math.PI, size: [0.7, size], color, much: 1, life, gravity: 0, drag: 0.9, soft: 0.15 });
  const belt = new Belt(rng, homesOf(s), from,
    (x, y, hard, r) => crumbs(x, y, Math.round(clamp(r * 0.4 + hard * 0.05, 4, 22)), hard * 0.55, [0.42, 0.31, 0.22], 1.8, 2.4 * k + 0.6),
    (stone: Stone) => {
      if (stone.r < 12) return;
      crumbs(stone.at[0], stone.at[1], Math.round(clamp(stone.r * 0.28, 3, 14)), 70 * k, [0.5, 0.78, 1], 0.8, 1.8);
      crumbs(stone.at[0], stone.at[1], Math.round(clamp(stone.r * 0.22, 2, 10)), 34 * k, [0.4, 0.29, 0.2], 2.4, 2.6 * k + 0.5);
    });

  store.baked(GRIT_UNIT, 1024, room.programs[GRIT], { uZero: 0 }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  const kinds = Array.from({ length: SHAPES }, (_, i) => rockOf(i));
  const skins = new Uint8Array(MAP * MAP * SHAPES);
  kinds.forEach((rock, i) => skins.set(mapOf(rock), i * MAP * MAP));
  store.texture(SKIN_UNIT, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MAP, MAP * SHAPES, 0, gl.RED, gl.UNSIGNED_BYTE, skins));

  /** Each rock fine and coarse. */
  const meshes = kinds.flatMap((rock, shape) => [s.phone ? 3 : 4, 2].map((times, i) => {
    const { corners, faces } = meshOf(rock, times);
    let buffer: WebGLBuffer | null = null;
    const array = store.array((attribute) => {
      store.buffer(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
      attribute(0, 3, 6, 0);
      attribute(1, 3, 6, 3);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
      buffer = store.buffer(gl.ARRAY_BUFFER, MOST * EACH * 4, gl.DYNAMIC_DRAW);
      for (let a = 0; a < 7; a++) attribute(2 + a, 4, EACH, a * 4, 1);
      attribute(9, 2, EACH, 28, 1);
    });
    return { shape, fine: i === 0, array, buffer, count: faces.length };
  }));
  const none = store.array(() => undefined);
  const drawSpecks = speckDrawer(store);

  const row = (o: Stone): number[] => {
    const g = belt.grown(o);
    return [...o.at, o.r * g, ...o.q, ...o.size, o.shape, ...o.pivot, o.seed, ...(o.cuts[0] ?? NOTHING), ...(o.cuts[1] ?? NOTHING), ...(o.cuts[2] ?? NOTHING), o.hot, belt.seen(o)];
  };
  const far = Math.hypot(s.width, s.height);
  const silence = (long: number) => {
    // Everything holds its breath: the light goes down a little, too.
    time.over(0.16, (t) => (dark = 1 - 0.42 * t));
    time.over(1.4, (t) => (dark = 0.58 + 0.42 * t), long + 0.35);
  };

  return {
    click(go, x, y) {
      if (belt.hush > 0 || belt.rings.length > 1) return belt.push(x, y, 130, -60, 150 * k);
      if (go === 3) {
        silence(0.65);
        belt.blast(middle, [[0.16, -0.9, 0.4], [0.84, 0.3, 0.46], [-0.72, 0.52, 0.46]], (s.phone ? 330 : 620) * k, far * (s.phone ? 0.75 : 0.85), 0.65);
        return;
      }
      silence(0.5);
      belt.blast([x, y, 0], [took++ % 2 ? [-0.34, -0.85, 0.4] : [0.2, -0.9, 0.38]], (s.phone ? 460 : 860) * k, far, 0.5);
    },
    stroke({ from: a, to: b, speed }) {
      if (belt.hush > 0) return;
      const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const fast = clamp(speed / 1700, 0, 1);
      const much = clamp(speed * 0.4, 60, 640) * Math.min(1, long / 24);
      belt.push(b.x, b.y, ((b.x - a.x) / long) * much, ((b.y - a.y) / long) * much, (70 + 110 * fast) * k);
      drift = clamp(drift + ((a.x - b.x) / s.width) * 2.2, -1.6, 1.6);
      // Dust torn along behind the hand, lit by the sun.
      if (speed > 300 && (s.phone ? b.y > s.ink.top - 20 || b.x < first - 60 : b.x < first - 90)) {
        const n = Math.round(clamp(long / 9, 3, 16));
        specks.throw({ n, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, wide: Math.abs(b.x - a.x) / 2 + 14 * k, high: Math.abs(b.y - a.y) / 2 + 14 * k, speed: 30 + Math.min(150, speed * 0.07), angle: Math.atan2(b.y - a.y, b.x - a.x), spread: 0.5, size: [0.8, 3 * k + 0.4], color: [0.66, 0.47, 0.32], much: 1, life: 2.2, gravity: 0, drag: 2.2, soft: 0.2 });
      }
    },
    hover(p) {
      if (belt.hush <= 0) belt.push(p.x, p.y, clamp(p.vx, -900, 900) * 0.035, clamp(p.vy, -900, 900) * 0.035, 46 * k);
      return true;
    },
    alone(turn) {
      belt.nudge(turn === 0 ? (s.phone ? 2 : ROUND_BIG) : Math.floor(rng() * 9));
      drift = 0.3;
    },
    step(dt) {
      const moves = belt.step(dt);
      if (belt.hush > 0) return true;
      const flies = specks.step(dt);
      drift *= Math.exp(-dt * 0.9);
      if (Math.abs(drift) < 0.004) drift = 0;
      flow += drift * dt;
      return moves || flies || drift !== 0;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const rings = [0, 1, 2].map((i) => belt.rings[i]);
      const values = {
        uSun: [sun.x, sun.y, dark, px],
        uBand: [leaves, (s.phone ? 105 : 215) * k, flow, k],
        uRing: rings.flatMap((r) => (r ? [r.at[0], r.at[1], Math.max(1, r.r), belt.hush > 0 ? 0.25 : Math.min(1, 0.4 + r.r / 160) * clamp((1 - r.r / r.most) * 3, 0, 1)] : [0, 0, 1, 0])),
        uTilt: rings.flatMap((r) => (r ? r.n : [0, 0, 1])),
        uGrit: GRIT_UNIT, uSkin: SKIN_UNIT,
      };
      gl.disable(gl.DEPTH_TEST);
      bind(BELT, values);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      // y runs down on the hero, so a face turned to us goes round the other way.
      gl.frontFace(gl.CW);
      bind(ROCK, values);
      for (const m of meshes) {
        const list = belt.stones.filter((o) => o.shape === m.shape && o.r > 20 === m.fine);
        if (!list.length) continue;
        gl.bindVertexArray(m.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.slice(0, MOST).flatMap(row)));
        gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, Math.min(MOST, list.length));
      }
      bind(TITLE, values);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(false);
      belt.rings.slice(0, 3).forEach((_, i) => {
        bind(RING, { ...values, uWhich: i });
        gl.bindVertexArray(none);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      bind(SPECK);
      drawSpecks(specks.list);
    },
  };
}
/** The big rock beside the title knocks first. */
const ROUND_BIG = 4;

export const SILENT_RING: HostSpec = {
  id: "silent-ring",
  picture: "aPSR2pe8HSetdcnimnvya59nYO1",
  // The whole painted group with its sun and its blade.
  people: [[0.585, 0.62], [0.612, 0.47], [0.62, 0.14], [0.66, 0.08], [0.74, 0.05], [0.84, 0.1], [0.935, 0.07], [0.955, 0.6], [0.93, 0.9], [0.7, 0.97], [0.62, 0.88]],
  letters: "mine",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, GRIT_FRAG], [SCREEN_VERT, BELT_FRAG], [ROCK_VERT, ROCK_FRAG], [SCREEN_VERT, TITLE_FRAG], [SCREEN_VERT, RING_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
