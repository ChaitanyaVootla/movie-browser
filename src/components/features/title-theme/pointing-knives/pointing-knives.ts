/** Knives Out: everybody is a suspect. Old knives pinned to a dark panelled wall turn their points to whom they suspect: one of the family, or you. */
import { between, clamp, prefersReducedMotion } from "../kit";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import { bladesOf, EACH, STAGE } from "./blades";
import { aimOf, endOf, hang, roomOf, step, type Aim } from "./field";
import { KNIFE_FRAG, KNIFE_VERT, MOST, WALL_FRAG } from "./shaders";

const [WALL, KNIFE, SPECK] = [0, 1, 2];
/** Faces in shares of the still: the old man in the chair first, then who comes to mind. */
const SUSPECTS = [[0.66, 0.43], [0.42, 0.15], [0.8, 0.17], [0.565, 0.13], [0.95, 0.2], [0.645, 0.11], [0.5, 0.17]] as const;
/** How far the harmless blade goes into its handle, in the mesh's px. */
const INSIDE = 84;
const ease = (t: number) => t * t * (3 - 2 * t);

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng } = room;
  const wall = roomOf(s);
  const meshes = bladesOf();
  const specks = new Specks(rng);
  const suspect = (i: number): Aim => {
    const [u, v] = SUSPECTS[i % SUSPECTS.length];
    return { x: s.still.left + u * s.still.width, y: s.still.top + v * s.still.height, z: 70 };
  };
  const knives = hang(s, wall, suspect(0));
  let who = 0;
  const aims: Aim[] = knives.map(() => suspect(0));
  const still = prefersReducedMotion();
  knives.forEach((o, i) => {
    const [turn, lift] = aimOf(o, aims[i]);
    // They hang as they were hung up, until somebody gives them a reason.
    [o.turn, o.lift] = still ? [turn, lift] : [Math.PI / 2 + between(rng, -0.22, 0.22), 0.04];
    if (!still) aims[i] = { x: o.x + Math.cos(o.turn) * 400, y: o.y + Math.sin(o.turn) * 400, z: o.z };
  });
  const fake = knives[0];
  let slide = 0;
  let spot = 0;
  let busy = false;
  let shiver = 0;
  /** Seconds since the hand last moved. */
  let calm = 99;
  let hand: Aim | null = null;
  let hard = 1;

  /** They turn one after the other, those next to `from` first. */
  const accuse = (at: Aim, from: { x: number; y: number }, pace = 1500) =>
    knives.forEach((o, i) => time.after(Math.hypot(o.x - from.x, o.y - from.y) / pace, () => (aims[i] = at)));

  const lampX = s.phone ? s.width * 0.3 : (s.ink.left + s.ink.width + wall.box[2]) / 2 - 40;
  const PER = 12;
  const kinds = meshes.map((mesh, kind) => {
    const list = knives.flatMap((o, i) => (o.kind === kind ? [i] : []));
    const data = new Float32Array(Math.max(1, list.length) * PER);
    let own: WebGLBuffer | null = null;
    const array = store.array((attribute) => {
      store.buffer(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      attribute(0, 3, EACH, 0);
      attribute(1, 3, EACH, 3);
      attribute(2, 3, EACH, 6);
      own = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      attribute(3, 4, PER, 0, 1);
      attribute(4, 4, PER, 4, 1);
      attribute(5, 4, PER, 8, 1);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.list, gl.STATIC_DRAW);
    });
    return { list, data, own, array, n: mesh.list.length };
  });
  const none = store.array(() => undefined);
  const drawSpecks = speckDrawer(store);

  const dust = (x: number, y: number, n: number, wide: number) => {
    specks.throw({ n, x, y, wide, speed: 70, angle: -Math.PI / 2, spread: 1.4, size: [0.6, 1.8], color: [0.4, 0.27, 0.16], much: 0.7, life: 0.8, gravity: 420, drag: 1, soft: 0.1 });
    specks.throw({ n: Math.ceil(n / 2), x, y, wide, speed: 26, angle: -Math.PI / 2, spread: 1.6, size: [10, 34], color: [0.22, 0.15, 0.1], much: 0.09, life: 1.5, gravity: -6, drag: 1.8, soft: 1 });
  };
  /** A start goes through them: away from it, off the wall, and round. */
  const flinch = (x: number, y: number, much: number, spin: number) => knives.forEach((o) => {
    if (o.held) return;
    const [dx, dy] = [o.x - x, o.y - y];
    const far = Math.hypot(dx, dy);
    time.after(far / 2600, () => {
      const near = 0.35 + 0.65 * Math.exp(-far / 300);
      o.vx += (dx / (far + 30)) * 560 * much * near;
      o.vy += (dy / (far + 30)) * 560 * much * near;
      o.vz += 620 * much * near;
      o.wl += 5 * much * near;
      o.wt += (o.seed % 2 > 1 ? 1 : -1) * (6 * much * near + spin * (0.8 + 0.4 * ((o.seed * 3.1) % 1)));
    });
  });

  /** All turn on one of themselves. */
  const finale = () => {
    busy = true;
    const size = fake.long / 200;
    const { home } = fake;
    const tip = 100 * size;
    knives.forEach((o, i) => {
      if (i) time.after(Math.hypot(o.x - home.x, o.y - home.y) / 1700, () => {
        aims[i] = { x: home.x, y: home.y, z: 40 };
        // They keep their points off it.
        const [dx, dy] = [o.home.x - home.x, o.home.y - home.y];
        const far = Math.hypot(dx, dy) || 1;
        const more = Math.max(0, o.long * 0.66 + (s.phone ? 26 : 62) - far);
        o.back = { x: (dx / far) * more, y: (dy / far) * more };
        o.wt += o.seed % 2 > 1 ? 3 : -3;
      });
    });
    time.over(0.9, (t) => (spot = ease(t)), 0.15);
    // It looks from one to the other and starts to shake.
    const [a, b] = [Math.PI, 0].map((turn) => ({ x: home.x + Math.cos(turn) * 500, y: home.y + 160, z: 60 }));
    aims[0] = a;
    time.after(0.75, () => (aims[0] = b));
    time.after(1.25, () => (aims[0] = a));
    time.over(1.5, (t) => (shiver = 0.012 + 0.05 * t * t), 0.5);
    const fall = 2.05;
    const deep = Math.max(20, wall.floor - tip - home.y);
    const drop = Math.sqrt((2 * deep) / 1700);
    time.after(fall, () => {
      fake.held = true;
      shiver = 0;
      dust(home.x, home.y, 9, 8);
      const [turn, lift] = [fake.turn, fake.lift];
      const by = Math.PI / 2 - turn - Math.PI * 2 * Math.round((Math.PI / 2 - turn) / (Math.PI * 2));
      time.over(drop, (t) => {
        fake.x = home.x;
        fake.y = home.y + deep * t * t;
        fake.turn = turn + by * ease(Math.min(1, t * 1.25));
        fake.lift = lift * (1 - t);
        fake.z = home.z + 60 * t;
      });
    });
    // Its point meets the floor, and the handle comes down over the blade. Three times, less each time.
    let at = fall + drop;
    for (const [i, share] of [1, 0.72, 0.4].entries()) {
      const into = INSIDE * share;
      const up = 34 * size * [1.5, 0.7, 0][i];
      time.after(at, () => {
        dust(fake.x, wall.floor, 12 - i * 3, 26);
        knives.forEach((o, j) => {
          if (j) o.wl += 2.6 * share;
        });
      });
      time.over(0.1, (t) => {
        slide = into * t;
        fake.y = wall.floor - tip + slide * size;
      }, at);
      time.over(0.24, (t) => {
        slide = into * (1 - ease(t));
        fake.y = wall.floor - tip + slide * size;
      }, at + (i ? 0.16 : 0.34));
      at += (i ? 0.16 : 0.34) + 0.24;
      if (up) {
        time.over(0.3, (t) => {
          fake.y = wall.floor - tip - up * 4 * t * (1 - t);
          fake.turn = Math.PI / 2 + (i ? -0.05 : 0.09) * Math.sin(Math.PI * t);
        }, at);
        at += 0.3;
      }
    }
    // Nobody wants to have said anything.
    time.after(at + 0.05, () => knives.forEach((o, i) => {
      o.back = { x: 0, y: 0 };
      if (i) aims[i] = { x: o.x + (o.x - home.x) * 4, y: o.y + 420, z: o.z - 10 };
    }));
    time.over(0.95, (t) => {
      const e = ease(t);
      fake.x = home.x + Math.sin(Math.PI * e) * 34;
      fake.y = wall.floor - tip + (home.y - wall.floor + tip) * e;
      fake.z = home.z + 60 + Math.sin(Math.PI * e) * 90 - 60 * e;
      fake.turn = Math.PI / 2 - Math.PI * 2 * e;
      spot = 1 - e;
    }, at + 0.5);
    time.after(at + 1.5, () => {
      fake.held = false;
      fake.turn = Math.PI / 2;
      [fake.vx, fake.vy, fake.vz, fake.wt, fake.wl] = [0, 0, -160, 0, 0];
      dust(home.x, home.y, 5, 8);
      who += 1;
      accuse(hand ?? suspect(who), home, 1200);
      busy = false;
    });
  };

  const lead = (x: number, y: number) => {
    hand = { x, y, z: 95 };
    calm = 0;
    if (busy) return;
    for (let i = 0; i < aims.length; i++) aims[i] = hand;
  };

  return {
    click(go, x, y) {
      if (busy) {
        flinch(x, y, 0.35, 0);
        return;
      }
      if (go === 3) {
        finale();
        return;
      }
      lead(x, y);
      calm = 0.2;
      flinch(x, y, go === 1 ? 0.8 : 1.05, go === 1 ? 5 : 20);
      dust(x, y, 6, 20);
    },
    stroke({ from, to, speed }) {
      lead(to.x, to.y);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const l = Math.hypot(dx, dy);
      if (l < 1) return;
      const much = 0.35 + Math.min(1.3, speed / 1300);
      for (const o of knives) {
        if (o.held) continue;
        const t = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / (l * l), 0, 1);
        const [ex, ey] = [o.x - from.x - dx * t, o.y - from.y - dy * t];
        const near = Math.exp(-((Math.hypot(ex, ey) / (o.long * 0.55)) ** 2));
        if (near < 0.05) continue;
        const k = clamp(l / 40, 0.1, 1.6) * near * much;
        o.vx += (dx / l) * 330 * k;
        o.vy += (dy / l) * 330 * k;
        o.vz += 150 * k;
        o.wt += Math.sign(dx * ey - dy * ex || 1) * -9 * k;
      }
    },
    hover(p) {
      lead(p.x, p.y);
      return true;
    },
    alone(turn) {
      if (busy) return;
      hand = null;
      calm = 99;
      if (turn > 1) who += 1;
      const at = suspect(who);
      accuse(at, s.phone ? { x: s.width, y: 0 } : { x: 0, y: s.height * 0.5 }, turn === 1 ? 1100 : 800);
    },
    step(dt) {
      calm += dt;
      hard = busy ? 1.5 : 1;
      // The hand stands still: they tremble a while, then they only watch.
      const tense = !busy && hand && calm > 0.4 && calm < 3.2 ? 0.02 * Math.sin((Math.PI * (calm - 0.4)) / 2.8) : 0;
      let moves = busy || tense > 0;
      knives.forEach((o, i) => {
        const much = o.held ? 0 : busy ? (i ? shiver * 0.45 : shiver) : tense;
        if (step(o, aims[i], dt, room.now(), hard, much)) moves = true;
      });
      return specks.step(dt) || moves || (hand !== null && calm < 3.2);
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const from = new Float32Array(MOST * 4);
      const to = new Float32Array(MOST * 4);
      knives.forEach((o, i) => {
        const mesh = meshes[o.kind];
        const size = o.long / 200;
        from.set([...endOf(o, mesh.end / 200), 8.5 * size], i * 4);
        to.set([...endOf(o, (mesh.tip - (i ? 0 : slide)) / 200), i], i * 4);
      });
      const shared = {
        uPx: [canvas.width, canvas.height], uFrom: from, uTo: to,
        uLamp: [lampX, s.phone ? -50 : -70, s.phone ? 230 : 330, s.phone ? 1.25 : 1.5],
        uSpot: [fake.x, fake.y + 30, spot, 0],
        uWall: s.phone ? [s.width + 200, 1, wall.floor + 10, 90] : [wall.box[2] + 22, 230, s.height * 0.95, 170],
        uPanel: s.phone ? 120 : 196,
      };
      gl.disable(gl.DEPTH_TEST);
      bind(WALL, shared);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bind(KNIFE, shared);
      for (const { list, data, own, array, n } of kinds) {
        if (!list.length) continue;
        list.forEach((i, j) => {
          const o = knives[i];
          data.set([o.x, o.y, o.z, o.long / 200, o.turn, o.lift, o.roll, i ? 0 : slide, i, o.seed, o.dim, 0], j * PER);
        });
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, own);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0, list.length);
      }
      bind(SPECK);
      drawSpecks(specks.list);
      gl.bindVertexArray(null);
    },
  };
}

if (STAGE !== 8) throw new Error("pointing-knives: the harmless one is the last mesh");

export const POINTING_KNIVES: HostSpec = {
  id: "pointing-knives",
  picture: "aohii8rsyAFpMyVBRwZFxyb1CdV",
  // The family round the red chair.
  people: [[0.385, 0.3], [0.395, 0.12], [0.45, 0.05], [0.51, 0.045], [0.6, 0.05], [0.7, 0.04], [0.8, 0.06], [0.9, 0.06], [0.97, 0.1], [1, 0.3], [1, 0.75], [0.9, 0.79], [0.78, 0.98], [0.62, 0.84], [0.5, 0.8], [0.43, 0.79], [0.405, 0.55]],
  letters: "page",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, WALL_FRAG], [KNIFE_VERT, KNIFE_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.phone ? s.width : Math.min(s.width, roomOf(s).box[2] + 90), height: s.phone ? Math.min(s.height, roomOf(s).floor + 12) : s.height }),
  build,
};
