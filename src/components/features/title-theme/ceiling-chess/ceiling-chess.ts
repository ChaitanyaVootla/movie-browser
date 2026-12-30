/** The Queen's Gambit: the game she sees at night on the ceiling. Big wooden men hang from the dark, the title is their lamp. */
import { between, clamp } from "../kit";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import { KINDS, MATED, MEN, MOVES, OPENING, play, positionAfter, START, type Position, type Square } from "./game";
import { EACH, HEIGHT, meshOf, PROFILE_STEPS, profiles } from "./pieces";
import { CEILING_FRAG, MAN_FRAG, MAN_VERT, MEN_COUNT } from "./shaders";
import { cameraOf, viewOf } from "./view";

const [CEILING, MAN, SPECK] = [0, 1, 2];

/** White hangs next to us with the a-file on the right: seen from below, as on a board that was turned over. */
const right = (q: Square) => 3.5 - q[0];
const away = (q: Square) => q[1] - 3.5;
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

interface One {
  x: number;
  z: number;
  lift: number;
  /** Pushed off its square, and how it leans. */
  ox: number;
  oz: number;
  vx: number;
  vz: number;
  lx: number;
  lz: number;
  wx: number;
  wz: number;
  gone: number;
  turn: number;
  seed: number;
  /** Seconds since it was last pushed. */
  calm: number;
}

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng } = room;
  const cam = cameraOf(s);
  const specks = new Specks(rng);
  let at: Position = positionAfter(OPENING);
  let next = OPENING;
  let busy = false;
  const men: One[] = MEN.map((m, i) => {
    const q = at[i] ?? m.home;
    return { x: right(q), z: away(q), lift: 0, ox: 0, oz: 0, vx: 0, vz: 0, lx: 0, lz: 0, wx: 0, wz: 0, gone: at[i] ? 0 : 1, turn: m.kind === "n" ? cam.yaw + between(rng, 0.1, 0.5) : rng() * 6.3, seed: rng() * 10, calm: 9 };
  });
  const lamp = { x: cam.lamp[0], y: cam.lamp[1], z: cam.lamp[2], power: 1 };
  let look = 0;

  store.texture(OWN_UNIT, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, PROFILE_STEPS, KINDS.length, 0, gl.RED, gl.FLOAT, profiles()));

  const PER = 11;
  const kinds = KINDS.map((kind, k) => {
    const mesh = meshOf(kind);
    const who = MEN.flatMap((m, i) => (m.kind === kind ? [i] : []));
    const data = new Float32Array(who.length * PER);
    let own: WebGLBuffer | null = null;
    const array = store.array((attribute) => {
      store.buffer(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      attribute(0, 3, EACH, 0);
      attribute(1, 4, EACH, 3);
      own = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      attribute(2, 4, PER, 0, 1);
      attribute(3, 4, PER, 4, 1);
      attribute(4, 3, PER, 8, 1);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.list, gl.STATIC_DRAW);
    });
    return { k, who, data, own, array, n: mesh.list.length };
  });
  const none = store.array(() => undefined);
  const drawSpecks = speckDrawer(store);

  const view = () => viewOf(cam, look);
  /** Old plaster comes down where a foot scrapes. */
  const crumbs = (o: One, n: number) => {
    const [x, y, px] = view().project(o.x + o.ox, 0, o.z + o.oz);
    specks.throw({ n, x, y: y + 3, wide: px * 0.6, high: px * 0.1, speed: 26, angle: Math.PI / 2, spread: 2.2, size: [0.5, 1.9], color: [0.5, 0.4, 0.28], much: 0.75, life: 1.5, gravity: 420, drag: 0.4, soft: 0.1 });
    specks.throw({ n: Math.ceil(n / 3), x, y: y + 6, wide: px * 0.7, speed: 14, angle: Math.PI / 2, spread: 2.6, size: [6, 26], color: [0.34, 0.26, 0.18], much: 0.07, life: 1.9, gravity: 22, drag: 1.4, soft: 1 });
  };
  const dissolve = (o: One, seconds: number) => {
    const from = o.gone;
    time.over(seconds, (t) => (o.gone = Math.max(from, t)));
    const [x, y, px] = view().project(o.x, 0.55, o.z);
    for (let i = 0; i < 3; i++) time.after(seconds * (0.15 + i * 0.22), () => specks.throw({ n: 16, x, y, wide: px * 0.35, high: px * 0.9, speed: 26, angle: -Math.PI / 2, spread: 1.3, size: [0.6, 1.8], color: [0.42, 0.26, 0.13], much: 0.8, life: 1.3, gravity: -34, drag: 0.8, soft: 0.2 }));
  };

  /** The next half move; `long` seconds for the way. */
  const move = (long: number) => {
    const m = MOVES[next++];
    const { who, taken, after } = play(at, m);
    at = after;
    if (who < 0) return;
    const o = men[who];
    const [x0, z0, x1, z1] = [o.x, o.z, right(m.to), away(m.to)];
    const far = Math.hypot(x1 - x0, z1 - z0);
    const jump = MEN[who].kind === "n" ? 1.25 : 0;
    const secs = long * (0.7 + 0.12 * far);
    crumbs(o, 5);
    time.over(secs, (t) => {
      const e = ease(t);
      const [px, pz] = [o.x, o.z];
      o.x = x0 + (x1 - x0) * e;
      o.z = z0 + (z1 - z0) * e;
      o.lift = jump * Math.sin(Math.PI * e);
      // It drags its foot: the head comes a little later.
      o.wx -= (o.x - px) * 1.1;
      o.wz -= (o.z - pz) * 1.1;
      if (t === 1) crumbs(o, 9);
    });
    if (taken >= 0) time.after(secs * 0.62, () => {
      const p = men[taken];
      p.wx += Math.sign(x1 - x0) * 1.6;
      dissolve(p, Math.min(1.1, secs));
    });
  };
  /** Everybody back on his first square, then the opening once more. */
  const setUp = (delay: number) => {
    time.after(delay, () => {
      at = START;
      next = 0;
      men.forEach((o, i) => {
        const [x0, z0, x1, z1] = [o.x, o.z, right(MEN[i].home), away(MEN[i].home)];
        const [was, lx, lz] = [o.gone, o.lx, o.lz];
        const back = was > 0.5;
        time.over(1.15, (t) => {
          const e = ease(t);
          o.x = back ? x1 : x0 + (x1 - x0) * e;
          o.z = back ? z1 : z0 + (z1 - z0) * e;
          o.gone = was * (1 - e);
          if (i === MATED) [o.lx, o.lz] = [lx * (1 - e), lz * (1 - e)];
        }, (i % 8) * 0.03);
      });
      down = false;
    });
    time.after(delay + 1.6, () => move(0.55));
    time.after(delay + 2.1, () => move(0.55));
    time.after(delay + 2.9, () => {
      move(1.5);
      busy = false;
    });
  };
  /** The mated king lies on the ceiling. */
  let down = false;
  const whole = () => {
    if (busy) return;
    busy = true;
    if (next > MOVES.length - 6) {
      // Too little of it is left to see: from the opening on.
      men.forEach((o, i) => {
        const q = START[i];
        if (q) [o.x, o.z, o.gone] = [right(q), away(q), 0];
      });
      [at, next] = [START, 0];
    }
    const left = MOVES.length - next;
    const each = 4.4 / left;
    for (let i = 0; i < left; i++) time.after(0.12 + i * each, () => move(each * 0.86));
    // The lamp goes round below them, and we look up.
    time.over(4.9, (t) => {
      const a = ease(t) * Math.PI * 2;
      lamp.x = cam.lamp[0] + Math.sin(a / 2) ** 2 * cam.sweep;
      lamp.z = cam.lamp[2] + Math.sin(a / 2) ** 2 * 0.7;
      lamp.y = cam.lamp[1] - Math.sin(a / 2) ** 2 * 0.5;
    });
    time.over(2.6, (t) => (look = ease(t)), 2.6);
    time.after(4.95, () => {
      const king = men[MATED];
      down = true;
      crumbs(king, 16);
      time.over(0.85, (t) => {
        // It tips slowly, falls, and rocks once.
        const e = t < 0.62 ? (t / 0.62) ** 3 : 1 - 0.09 * Math.sin(((t - 0.62) / 0.38) * Math.PI);
        [king.lx, king.lz] = [-e * 1.25, e * 0.86];
        if (t > 0.6 && t < 0.66) crumbs(king, 6);
      });
    });
    time.over(1.6, (t) => (look = 1 - ease(t)), 6.6);
    setUp(6.9);
  };

  /** Pushes everybody who hangs near the way of a hand. */
  const push = (x0: number, y0: number, x1: number, y1: number, much: number) => {
    const v = view();
    let hit = false;
    men.forEach((o, i) => {
      if (o.gone > 0.4 || (down && i === MATED)) return;
      const h = HEIGHT[MEN[i].kind];
      const [ax, ay, px] = v.project(o.x + o.ox, 0.1, o.z + o.oz);
      const [bx, by] = v.project(o.x + o.ox, h, o.z + o.oz);
      let near = 1e9;
      for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const e of [0, 0.5, 1]) near = Math.min(near, Math.hypot(ax + (bx - ax) * t - x0 - (x1 - x0) * e, ay + (by - ay) * t - y0 - (y1 - y0) * e));
      if (near > px * 0.3 + 10) return;
      hit = true;
      const [dx, dz] = [clamp((x1 - x0) / px, -0.6, 0.6), clamp((y1 - y0) / px, -0.6, 0.6)];
      o.vx += dx * 5.2 * much;
      o.vz += dz * 4 * much;
      o.wx += dx * 5.5 * much;
      o.wz += dz * 5.5 * much;
      if (o.calm > 0.25 && much > 0.3) crumbs(o, 4);
      o.calm = 0;
    });
    return hit;
  };
  /** A stroke that meets nobody still stirs the air: they sway with it, the nearest most. */
  const sway = (x: number, dx: number, dy: number) => men.forEach((o) => {
    const [px, , wide] = view().project(o.x, 0.6, o.z);
    const much = Math.exp(-Math.abs(px - x) / (wide * 3)) + 0.25;
    o.wx += clamp(dx / wide, -0.5, 0.5) * 2.4 * much;
    o.wz += clamp(dy / wide, -0.5, 0.5) * 2.4 * much;
  });

  return {
    click(go, x, y) {
      // The hand lets a breath of it go through those near by; the answer comes from the board.
      men.forEach((o) => {
        const [px, py, wide] = view().project(o.x, 0.6, o.z);
        const far = Math.hypot(px - x, py - y) / (wide * 2.6);
        if (far < 1) {
          o.wx += ((px - x) / wide) * 1.4 * (1 - far);
          o.wz += 1.6 * (1 - far);
          o.calm = 0;
        }
      });
      if (busy) return;
      if (go === 3) {
        whole();
        return;
      }
      if (next >= MOVES.length) {
        setUp(0);
        busy = true;
        return;
      }
      move(0.75);
      if (go === 2 && next < MOVES.length) time.after(0.85, () => next < MOVES.length && !busy && move(0.75));
    },
    stroke({ from, to, speed }) {
      if (!push(from.x, from.y, to.x, to.y, 0.65 + Math.min(1, speed / 1500))) sway(to.x, to.x - from.x, to.y - from.y);
    },
    hover(p) {
      const v = Math.hypot(p.vx, p.vy);
      if (v < 60) return false;
      return push(p.x - p.vx * 0.016, p.y - p.vy * 0.016, p.x, p.y, 0.16);
    },
    alone(turn) {
      if (busy) return;
      if (next >= MOVES.length) {
        busy = true;
        setUp(0);
        return;
      }
      move(turn === 1 ? 1.5 : 1.2);
      if (turn > 1) time.after(2.2, () => next < MOVES.length && !busy && move(1.2));
    },
    step(dt) {
      let moves = false;
      for (const [i, o] of men.entries()) {
        if (down && i === MATED) continue;
        o.calm += dt;
        // Back to the square, but only when nobody pushes any more.
        const home = o.calm > 0.55 ? 1 : 0;
        const slow = Math.exp(-dt * (home ? 6.5 : 4.2));
        o.vx = (o.vx - o.ox * 15 * home * dt) * slow;
        o.vz = (o.vz - o.oz * 15 * home * dt) * slow;
        o.ox = clamp(o.ox + o.vx * dt, -2.4, 2.4);
        o.oz = clamp(o.oz + o.vz * dt, -2.4, 2.4);
        const calm = Math.exp(-dt * 3.4);
        o.wx = (o.wx - o.lx * 95 * dt) * calm;
        o.wz = (o.wz - o.lz * 95 * dt) * calm;
        o.lx = clamp(o.lx + o.wx * dt, -0.6, 0.6);
        o.lz = clamp(o.lz + o.wz * dt, -0.6, 0.6);
        if (Math.abs(o.ox) + Math.abs(o.oz) + (Math.abs(o.vx) + Math.abs(o.vz) + Math.abs(o.wx) + Math.abs(o.wz)) * 0.2 + Math.abs(o.lx) + Math.abs(o.lz) > 0.004) moves = true;
        else [o.ox, o.oz, o.vx, o.vz, o.lx, o.lz, o.wx, o.wz] = [0, 0, 0, 0, 0, 0, 0, 0];
      }
      // They knock against each other.
      if (moves) for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
        const [a, b] = [men[i], men[j]];
        if (a.gone > 0.4 || b.gone > 0.4 || a.lift + b.lift > 0.2 || a.calm + b.calm > 6) continue;
        const [dx, dz] = [b.x + b.ox - a.x - a.ox, b.z + b.oz - a.z - a.oz];
        const d = Math.hypot(dx, dz);
        if (d > 0.62 || d < 1e-3) continue;
        const [nx, nz] = [dx / d, dz / d];
        const hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        const out = (0.62 - d) * 0.5;
        a.ox -= nx * out; a.oz -= nz * out; b.ox += nx * out; b.oz += nz * out;
        if (hit <= 0) continue;
        a.vx -= nx * hit * 0.7; a.vz -= nz * hit * 0.7; b.vx += nx * hit * 0.7; b.vz += nz * hit * 0.7;
        b.wx += nx * hit * 0.7; b.wz += nz * hit * 0.7;
        if (a.calm < 1 && b.calm > 1) b.calm = 0;
      }
      return specks.step(dt) || moves;
    },
    draw() {
      const { canvas } = gl;
      const v = view();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const shared = {
        ...v.uniforms, uPx: [canvas.width, canvas.height], uProfile: OWN_UNIT, uLamp: [lamp.x, lamp.y, lamp.z, lamp.power], uRim: cam.rim,
        uMen: men.flatMap((o, i) => [o.x + o.ox + o.lx * 0.4, o.z + o.oz + o.lz * 0.4, KINDS.indexOf(MEN[i].kind), o.gone > 0.65 || (down && i === MATED) ? 0 : HEIGHT[MEN[i].kind]]),
        uLift: men.map((o) => o.lift),
      };
      gl.disable(gl.DEPTH_TEST);
      bind(CEILING, shared);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bind(MAN, shared);
      for (const { k, who, data, own, array, n } of kinds) {
        let count = 0;
        for (const i of who) {
          const o = men[i];
          if (o.gone >= 1) continue;
          data.set([o.x + o.ox, o.lift, o.z + o.oz, o.turn, o.lx, o.lz, o.gone, o.seed, i, MEN[i].white ? 1 : 0, k], count++ * PER);
        }
        if (!count) continue;
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, own);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * PER);
        gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0, count);
      }
      bind(SPECK);
      drawSpecks(specks.list);
      gl.bindVertexArray(null);
    },
  };
}

if (MEN.length !== MEN_COUNT) throw new Error("ceiling-chess: 32 men");

export const CEILING_CHESS: HostSpec = {
  id: "ceiling-chess",
  picture: "AtaWbcGces1EJvkJygnbhBkGbFn",
  // Her hair, face, the arm that lies on the table.
  people: [[0.545, 0.2], [0.56, 0.06], [0.63, 0.0], [0.72, 0.0], [0.78, 0.08], [0.8, 0.35], [0.84, 0.42], [0.92, 0.6], [0.97, 1.0], [0.12, 1.0], [0.1, 0.93], [0.36, 0.88], [0.44, 0.78], [0.55, 0.64], [0.62, 0.5], [0.55, 0.46], [0.555, 0.38], [0.535, 0.32]],
  letters: "page",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, CEILING_FRAG], [MAN_VERT, MAN_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.phone ? s.ink.top + s.ink.height * 0.4 : s.height * 0.92 }),
  build,
};
