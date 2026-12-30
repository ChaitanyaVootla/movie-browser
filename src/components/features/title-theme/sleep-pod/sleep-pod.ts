/** Passengers: rows of sleeping pods stand along the walkway to the light; the near one can be wiped, wakes, opens, and wakes the others. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { bayOf, lidAt, Mist, MOST_BREATH, placeOf, project, TALL, viewOf, waveAt, Wiped, type Pod, type Rows, type View } from "./bay";
import { BACK_FRAG, MIST_FRAG, MIST_VERT, TITLE_FRAG, WIDE_FRAG } from "./hall.glsl";
import { CORNER, dome, podMesh, type Mesh } from "./pod";
import { FROST_FRAG, GLASS_FRAG, POD_FRAG, POD_VERT, ROUND_FRAG } from "./pod.glsl";

const [WIDE, FROST, ROUND, BACK, POD, GLASS, MIST, TITLE] = [0, 1, 2, 3, 4, 5, 6, 7];
const [U_WIDE, U_FROST, U_ROUND, U_WIPED] = [OWN_UNIT, OWN_UNIT + 1, OWN_UNIT + 2, OWN_UNIT + 3];
const ROUND_SIZE = [256, 128] as const;
/** Numbers a pod sends: where and how it stands, how it is, what it is like. */
const EACH = 12;
/** Pods nearer than this are built finely, metres. */
const NEAR = 6.6;
const OPEN = 1.7;

/** The title stands on the two. */
const tightOf = (s: SurfaceScene) => !s.phone && s.ink.left + s.ink.width / 2 > s.still.left + 0.3 * s.still.width;

export function rowsOf(s: SurfaceScene, v: View): Rows[] {
  if (s.phone) return [{ side: 1, first: 4.7, ranks: 3 }, { side: -1, first: 4.7, ranks: 3 }];
  if (tightOf(s)) return [{ side: 1, first: 4.6, out: 0.27, ranks: 4 }];
  const at = s.ink.left + s.ink.width + 100 * (s.still.width / 960);
  return [{ side: -1, first: clamp((1.66 * v.f) / Math.max(80, v.x - at), 4.7, 5.6), ranks: 5 }, { side: 1, first: 4.75, ranks: 3 }];
}

function build(room: Room): Body {
  const { gl, store, scene: s, time, rng, bind, area, px } = room;
  const view = viewOf(s.still);
  const tight = tightOf(s);
  const rows = rowsOf(s, view);
  const pods = bayOf(rows, rng).filter((p) => {
    const x = project(view, p.x, 1, p.z)[0];
    return x > -120 && x < s.width + 120;
  });
  const near = pods.reduce((a, b) => (b.side === rows[0].side && b.rank === 0 && (a.side !== b.side || a.rank !== 0 || b.z < a.z) ? b : a), pods[0]);
  const front = pods.filter((p) => p.rank === 0 && p.side === rows[0].side);
  const wiped = new Wiped();
  const mist = new Mist(rng);
  const hand = { x: 0, y: 0, since: 9 };
  /** Light out of the open pod, how warm; the door's own. */
  const lit = { much: 0, warm: 0.4, surge: 0, letters: 0 };
  const runs = new Map<Pod, number>();
  let [sea, pace, held] = [2, 0, 0];

  const instance = (mesh: Mesh, data: Float32Array) => {
    let live: WebGLBuffer | null = null;
    const array = store.array((attribute) => {
      store.buffer(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
      attribute(0, 3, CORNER, 0);
      attribute(1, 3, CORNER, 3);
      attribute(2, 2, CORNER, 6);
      attribute(3, 2, CORNER, 8);
      live = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      attribute(4, 4, EACH, 0, 1);
      attribute(5, 4, EACH, 4, 1);
      attribute(6, 4, EACH, 8, 1);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order, gl.STATIC_DRAW);
    });
    return {
      load() {
        gl.bindBuffer(gl.ARRAY_BUFFER, live);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      },
      draw() {
        gl.bindVertexArray(array);
        gl.drawElementsInstanced(gl.TRIANGLES, mesh.order.length, gl.UNSIGNED_INT, 0, data.length / EACH);
      },
    };
  };
  const fleets = [pods.filter((p) => p.z >= NEAR), pods.filter((p) => p.z < NEAR)].filter((list) => list.length).map((list) => {
    const data = new Float32Array(list.length * EACH);
    const mesh = podMesh(list[0].z >= NEAR ? 40 : 128);
    const [body, glass] = [instance(mesh.body, data), instance(mesh.glass, data)];
    return {
      body, glass,
      load() {
        list.forEach((p, i) => data.set([p.x, p.z, p.yaw, p.side, p.glow, p.warm, p.climb, p.lid, p.seed, p === near ? 1 : 0, p === near ? 0.82 : 0.55 + 0.4 * p.seed, TALL], i * EACH));
        body.load();
        glass.load();
      },
    };
  });

  // Banks of mist that always lie there, far ones first, then what the pods breathe out.
  const banks = rows.flatMap((r) => [11, 8.6, 6.9, 5.5, 4.4, 3.4, 2.6].map((z, i) => [r.side * (4.7 + (r.out ?? 0)), 0.24, z, 0.36, 0.8 - 0.03 * i, 0, 0.13 * i + (r.side > 0 ? 0.5 : 0), 13])).sort((a, b) => b[2] - a[2]);
  const soft = new Float32Array((banks.length + MOST_BREATH) * 8);
  let softBuffer: WebGLBuffer | null = null;
  const softArray = store.array((attribute) => {
    softBuffer = store.buffer(gl.ARRAY_BUFFER, soft.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, 8, 0, 1);
    attribute(1, 4, 8, 4, 1);
  });

  const pixels = [Math.round(area.width * px), Math.round(area.height * px)];
  const wide = [240, Math.max(60, Math.round((240 * s.height) / s.width))];
  const frame = gl.createFramebuffer();
  const target = (unit: number, size: readonly number[], wrap: number, mips: boolean) =>
    store.texture(unit, wrap, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null), mips);
  const into = (unit: number, texture: WebGLTexture | null, size: readonly number[], program: number, values: Parameters<typeof bind>[1], mips: boolean) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, size[0], size[1]);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    bind(program, { uPixels: size, ...values });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!mips) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const still = { uView: [view.x, view.y, view.f, view.eye], uTight: tight ? 1 : 0 };
  into(U_WIDE, target(U_WIDE, wide, gl.CLAMP_TO_EDGE, false), wide, WIDE, still, false);
  const frostSize = s.phone ? [256, 512] : [512, 1024];
  into(U_FROST, target(U_FROST, frostSize, gl.CLAMP_TO_EDGE, true), frostSize, FROST, {}, true);
  const roundAt = target(U_ROUND, ROUND_SIZE, gl.REPEAT, true);
  const wipedAt = store.texture(U_WIPED, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, wiped.wide, wiped.high, 0, gl.RED, gl.UNSIGNED_BYTE, wiped.bytes));
  let mirrored = -1;

  const lamp = () => project(view, ...placeOf(near, [0, 1.25, 0.2]));
  const draw = () => {
    if (mirrored !== lit.surge) into(U_ROUND, roundAt, ROUND_SIZE, ROUND, { uSurge: (mirrored = lit.surge) }, true);
    gl.activeTexture(gl.TEXTURE0 + U_WIPED);
    gl.bindTexture(gl.TEXTURE_2D, wipedAt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wiped.wide, wiped.high, gl.RED, gl.UNSIGNED_BYTE, wiped.bytes);
    const at = placeOf(near, [0, 0, 0.75]);
    const shared = { ...still, uPixels: pixels, uSea: sea, uSurge: lit.surge, uWide: U_WIDE, uFrost: U_FROST, uRound: U_ROUND, uWiped: U_WIPED, uFrom: [at[0], at[2], lit.much, lit.warm] };
    gl.viewport(0, 0, pixels[0], pixels[1]);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    const flat = (program: number, values: Parameters<typeof bind>[1]) => {
      gl.disable(gl.DEPTH_TEST);
      bind(program, values);
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    };
    const row = Array.from({ length: 8 }, (_, i) => [...front].sort((a, b) => a.z - b.z)[i]?.z ?? 0);
    const has = (side: number) => (rows.some((r) => r.side === side) ? 1 : 0);
    flat(BACK, { ...shared, uRow: row, uSides: [has(-1), has(1)] });
    fleets.forEach((f) => f.load());
    bind(POD, { ...shared, uFlip: -1 });
    fleets.forEach((f) => f.body.draw());
    gl.clear(gl.DEPTH_BUFFER_BIT);
    bind(POD, { ...shared, uFlip: 1 });
    fleets.forEach((f) => f.body.draw());
    gl.depthMask(false);
    bind(GLASS, { ...shared, uFlip: 1 });
    fleets.forEach((f) => f.glass.draw());

    let n = 0;
    for (const b of banks) soft.set(b, n++ * 8);
    for (const b of [...mist.list].sort((a, c) => c.z - a.z)) {
      if (b.age < 0) continue;
      const k = b.age / b.life;
      soft.set([b.x, b.y, b.z, b.size, b.much * Math.min(1, b.age * 3) * (1 - k) ** 1.3, lit.warm, b.seed, 1.15], n++ * 8);
    }
    bind(MIST, shared);
    gl.bindVertexArray(softArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, softBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, soft, 0, n * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.depthMask(true);
    flat(TITLE, { ...shared, uLamp: [...lamp(), lit.letters, lit.warm] });
  };

  const wake = (p: Pod, goal: number, warm: number, seconds: number, climb = 0.85) => {
    p.goal = goal;
    p.warm = warm;
    if (p.climb < 0 || p.glow < 0.2) time.over(climb, (k) => (p.climb = k));
    const mine = (runs.get(p) ?? 0) + 1;
    runs.set(p, mine);
    time.after(seconds, () => {
      if (runs.get(p) === mine) p.goal = 0;
    });
  };
  const lids = new Map<Pod, number>();
  const swing = (p: Pod, much: number, seconds: number, open: number, shut: number) => {
    const mine = (lids.get(p) ?? 0) + 1;
    lids.set(p, mine);
    const from = p.lid;
    time.over(seconds, (k) => {
      if (lids.get(p) === mine) p.lid = Math.max(much * lidAt(k, open, shut), from * (1 - k * 3));
    });
  };
  const breathe = (p: Pod, n: number, hard: number, high = 1.75) => {
    const at = placeOf(p, [0, 0, 0.1]);
    mist.pour(n, [at[0], high, at[2]], [Math.sin(p.yaw), Math.cos(p.yaw)], hard);
  };
  const pour = (p: Pod, warm: number, seconds: number) => {
    const from = ++held;
    time.over(0.7, (k) => {
      if (held === from) Object.assign(lit, { much: Math.max(lit.much, k), warm, letters: Math.max(lit.letters, k) });
    }, 0.25);
    time.over(1.3, (k) => {
      if (held === from) Object.assign(lit, { much: 1 - k, letters: 1 - k });
    }, seconds);
    breathe(p, 6, 0.75);
    for (let i = 1; i < 6; i++) time.after(i * 0.2, () => breathe(p, 4, 0.8));
  };
  /** The pod under a place on the page, the nearest one first. */
  const podAt = (x: number, y: number) =>
    [...pods].reverse().find((p) => {
      const [mx, my] = project(view, ...placeOf(p, [0, 1.2, 0.1]));
      const size = view.f / p.z;
      return Math.abs(x - mx) < 0.5 * size && Math.abs(y - my) < 1.15 * size;
    });

  const open = (p: Pod, warm: number) => {
    wake(p, 1, warm, 2.9, 0.6);
    swing(p, OPEN, 4.1, 0.3, 0.66);
    pour(p, warm, 2.7);
    // Its light runs down the rows into the depth, and they sleep again.
    for (const other of pods) if (other !== p) time.after(0.55 + waveAt(p, other), () => wake(other, 0.95, 0, 1.15, 0.5));
  };

  /** From the door to us all of them open, the door's light floods the hall, and they close again. */
  const everybody = () => {
    const least = Math.min(...pods.map((p) => p.z));
    const most = Math.max(...pods.map((p) => p.z));
    for (const p of pods) {
      const at = 0.15 + ((most - p.z) / (most - least)) * 1.5 + 0.1 * p.seed;
      time.after(at, () => {
        wake(p, 1, p === near || p.seed > 0.72 ? 1 : 0, 3.9 - at * 0.6, 0.5);
        swing(p, 1.25 + 0.4 * p.seed, 4.9 - at * 0.5, 0.24, 0.72);
        if (p.z < 9 && p.rank < 2) breathe(p, p.z < NEAR ? 5 : 2, 0.7);
      });
      if (p.z < NEAR && p.rank === 0) for (let i = 1; i < 4; i++) time.after(at + i * 0.3, () => breathe(p, 3, 0.85));
    }
    time.over(1.7, (k) => (lit.surge = Math.max(lit.surge, k * k)), 0.1);
    time.over(2.2, (k) => (lit.surge = (1 - k) ** 1.6), 3.2);
    const from = ++held;
    time.over(0.9, (k) => {
      if (held === from) Object.assign(lit, { much: k, warm: 0.9, letters: 1.7 * k });
    }, 1.3);
    time.over(1.9, (k) => {
      if (held === from) Object.assign(lit, { much: 1 - k, letters: 1.7 * (1 - k) });
    }, 3.8);
  };

  return {
    hover: (p) => {
      if (p.y > s.height + 30 || p.y < -30) return false;
      Object.assign(hand, { x: p.x, y: p.y, since: 0 });
      wipeAt(p.x, p.y, 0.75);
      const under = podAt(p.x, p.y);
      if (under && under !== near) wake(under, 0.6, under.warm > 0.5 ? 1 : 0, 0.7, 0.5);
      else if (under) near.goal = Math.max(near.goal, 0.4);
      for (const q of pods) if (under && q !== under && q !== near && Math.hypot(q.x - under.x, q.z - under.z) < 1.7) wake(q, 0.28, 0, 0.5, 0.4);
      return true;
    },
    stroke: ({ from, to }) => {
      Object.assign(hand, { x: to.x, y: to.y, since: 0 });
      for (let i = 0; i <= 4; i++) wipeAt(from.x + ((to.x - from.x) * i) / 4, from.y + ((to.y - from.y) * i) / 4, 1);
    },
    click: (go, x, y) => {
      if (go === 3) return everybody();
      const hit = podAt(x, y);
      open(near, 1);
      if (hit && hit !== near) {
        wake(hit, 1, 0.9, 2.6, 0.5);
        swing(hit, OPEN * 0.9, 3.8, 0.3, 0.66);
        breathe(hit, 9, 0.75);
      }
    },
    alone: (nth) => {
      // Ninety years too early: one lamp turns amber, then the near pod stirs.
      const row = [...front].sort((a, b) => a.z - b.z);
      const one = row[1 + (nth % Math.max(1, Math.min(3, row.length - 1)))] ?? near;
      wake(one, 0.95, 1, 4.6, 0.7);
      time.after(1.0, () => wake(near, 0.85, 1, 3.7, 1.7));
      time.after(2.7, () => {
        if (near.lid > 0.05) return;
        swing(near, 0.2, 2.6, 0.3, 0.6);
        breathe(near, 7, 0.5);
        time.after(0.4, () => breathe(near, 6, 0.45));
        const from = ++held;
        time.over(3.1, (k) => {
          if (held === from) Object.assign(lit, { letters: 0.7 * Math.sin(Math.PI * k) ** 2, warm: 1 });
        });
      });
    },
    step: (dt) => {
      hand.since += dt;
      if (hand.since > 0.5 && near.goal === 0.4) near.goal = 0;
      let busy = mist.step(dt);
      if (wiped.step(dt)) busy = true;
      for (const p of pods) {
        p.glow += (p.goal - p.glow) * (1 - Math.exp(-dt * (p.goal > p.glow ? 7 : 1.7)));
        if (p.goal === 0 && p.glow < 0.012) {
          if (p.glow > 0) Object.assign(p, { glow: 0, climb: -1, warm: 0 });
        } else busy = true;
      }
      pace += ((busy ? 1 : 0) - pace) * (1 - Math.exp(-dt * 2));
      if (!busy && pace < 0.03) pace = 0;
      sea += pace * dt * 2.4;
      return busy || pace > 0;
    },
    draw,
  };

  /** Wipes the near pod's glass where the hand is, if it is on it. */
  function wipeAt(x: number, y: number, much: number): void {
    let [best, bu, bv] = [1e9, 0, 0];
    for (let i = 0; i <= 14; i++) {
      for (let j = 0; j <= 28; j++) {
        const [u, v] = [i / 14, j / 28];
        const far = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
        const [qx, qy] = project(view, ...placeOf(near, [(u - 0.5) * 0.89, 0.3 + v * 1.92, dome(far)]));
        const d = Math.hypot(qx - x, qy - y);
        if (d < best) [best, bu, bv] = [d, u, v];
      }
    }
    const size = view.f / near.z;
    if (best < 0.09 * size) wiped.wipe(bu, bv, 0.17, much);
  }
}

const at = (x: number, y: number) => [(x - 480) / 960, y / 540] as const;

export const SLEEP_POD: HostSpec = {
  id: "sleep-pod",
  picture: "gHz4ZQytRs8YGrqFMwB3Vrr8pig",
  // The two before the light, hand in hand, as one outline.
  people: [
    at(890, 212), at(903, 200), at(903, 176), at(912, 164), at(930, 163), at(939, 178), at(939, 200), at(951, 208), at(954, 222), at(956, 194), at(974, 183), at(973, 155), at(985, 144), at(1001, 152), at(1002, 180), at(1023, 191), at(1033, 220),
    at(1036, 260), at(1033, 291), at(1021, 293), at(1019, 330), at(1010, 395), at(988, 398), at(965, 394), at(955, 400), at(934, 399), at(892, 397), at(892, 330), at(889, 280),
  ],
  letters: "mine",
  alone: [0.6, 27, 36],
  programs: [[SCREEN_VERT, WIDE_FRAG], [SCREEN_VERT, FROST_FRAG], [SCREEN_VERT, ROUND_FRAG], [SCREEN_VERT, BACK_FRAG], [POD_VERT, POD_FRAG], [POD_VERT, GLASS_FRAG], [MIST_VERT, MIST_FRAG], [SCREEN_VERT, TITLE_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
