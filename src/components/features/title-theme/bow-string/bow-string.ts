/** Arrow: close by an archer's hand: bow, wet string and an arrow with green vanes that points down the still's own night. */
import { clamp } from "../kit";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { add, Bow, DRAW, HALF, seenFrom, standOf, type Arrow, type V3 } from "./bow";
import { arrowMesh, bowMesh, tubeMesh, vaneMesh, VERTEX, type Mesh } from "./meshes";
import { BODY_FRAG, BODY_VERT, DROP_FRAG, DROP_VERT, NIGHT_FRAG, STRING_FRAG, STRING_VERT, VANE_FRAG } from "./shaders";

const [NIGHT, BODY, VANE, STRING, DROP] = [0, 1, 2, 3, 4];
const MOST = 420;
/** Seen from behind the vanes stand like this round the shaft. */
const TURNS = [0.42, 0.42 + (Math.PI * 2) / 3, 0.42 + (Math.PI * 4) / 3];

/** Whether the button is held; the layer keeps it. */
export const hand = { down: false };

interface Bit { at: V3; go: V3; r: number; life: number; age: number; rain: boolean; long: number }
/** A bead that hangs on the string or the arrow and grows again. */
interface Bead { on: "string" | "arrow"; a: number; r: number; grown: number }

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const st = standOf(s);
  const see = seenFrom(st);
  const { mm, size } = st;
  const { still } = s;
  const load = (mesh: Mesh) => {
    const points = store.buffer(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    const order = store.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order, gl.STATIC_DRAW);
    const shape = store.array((attribute) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      attribute(0, 3, VERTEX, 0);
      attribute(1, 3, VERTEX, 3);
      attribute(2, 3, VERTEX, 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    });
    return () => {
      gl.bindVertexArray(shape);
      gl.drawElements(gl.TRIANGLES, mesh.order.length, gl.UNSIGNED_SHORT, 0);
    };
  };
  const [bowDraw, arrowDraw, tubeDraw] = [load(bowMesh()), load(arrowMesh()), load(tubeMesh())];
  const vanes = TURNS.map((t) => load(vaneMesh(t)));
  const wet = new Float32Array(MOST * 8);
  const wetBuffer = store.buffer(gl.ARRAY_BUFFER, wet.byteLength, gl.DYNAMIC_DRAW);
  const wetShape = store.array((attribute) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, wetBuffer);
    attribute(0, 4, 8, 0, 1);
    attribute(1, 4, 8, 4, 1);
  });

  const inSpace = (along: number, up: number, side = 0): V3 => add(add(add(st.nock, st.along, along * mm), st.up, up * mm), st.side, side * mm);
  // The still's rain leans like this.
  const down: V3 = [-0.2, 0.98, 0];
  const bits: Bit[] = [];
  const beads: Bead[] = [];
  const reach = (s.height / (mm * 1.28)) * 0.62;
  for (let i = 0; i < 30; i++) beads.push({ on: "string", a: (rng() * 2 - 1) * reach, r: 0.9 + 2.3 * rng() ** 2, grown: 1 });
  for (let i = 0; i < 9; i++) beads.push({ on: "arrow", a: 138 + 190 * rng(), r: 1 + 2 * rng() ** 2, grown: 1 });
  const flash = { light: 0, ring: 0 };
  const spark = [0, 0, 0, 0];
  let [jolt, joltV, stroked, raining, slow, wetClock] = [0, 0, 0, 0, 1, 0];

  /** Where on the string: mm up it. */
  const stringAt = (a: number): V3 => {
    const k = Math.abs(a) / HALF;
    return inSpace((-bow.pull * DRAW + bow.hum * 6 * Math.cos(bow.phase)) * (1 - k), a, 0);
  };
  const drop = (at: V3, go: V3, r: number, life: number) => {
    if (bits.length < MOST - 60) bits.push({ at, go, r, life, age: 0, rain: false, long: 0 });
  };
  /** Its water leaves the string where it stops. */
  const spray = (power: number) => {
    for (const b of beads) if (b.on === "string" && b.grown > 0.3) b.grown = 0;
    const n = Math.round(150 * power);
    for (let i = 0; i < n; i++) {
      const a = (rng() * 2 - 1) * reach * (rng() < 0.6 ? 0.55 : 1);
      const v = (180 + 820 * rng() ** 2) * size * power;
      const way = add(add([0, 0, 0], st.along, v), [(rng() - 0.5) * 300 * size, (rng() - 0.62) * 330 * size, (rng() - 0.4) * 320 * size]);
      drop(stringAt(a), way, (0.7 + 2.6 * rng() ** 3) * mm * 0.62, 0.55 + 0.6 * rng());
    }
  };
  const bow = new Bow({
    shot(power, many) {
      spray(power);
      joltV = 190 * power * size;
      raining = Math.max(raining, 1.5);
      // The air it tears along with it.
      for (let i = 0; i < 16 * many; i++) time.after(rng() * 0.12, () => {
        const d = 40 + 700 * rng();
        bits.push({ at: inSpace(d, (rng() - 0.5) * 26, (rng() - 0.5) * 22), go: add([0, 0, 0], st.along, (2600 + 2600 * rng()) * size), r: 0.8 * size, life: 0.26, age: 0, rain: true, long: 26 + 30 * rng() });
      });
    },
    hit(a: Arrow) {
      // One value at a time: the production minifier inlined the object's start values into `[flash.light, flash.ring] = ...`.
      time.over(0.9, (t) => {
        flash.light = Math.min(1, t * 14) * (1 - t) ** 2 * (0.6 + 0.4 * a.power);
        flash.ring = 14 + 190 * t;
      });
      time.after(0.09, () => (joltV += 60 * size));
    },
    laid() {
      const p = see(inSpace(0, 0));
      time.over(0.35, (t) => ([spark[0], spark[1], spark[3]] = [p[0], p[1], 0.6 * (1 - t)]));
      for (let i = 0; i < 9; i++) drop(inSpace(4, 0), [(rng() - 0.5) * 220 * size, (rng() - 0.8) * 200 * size, 90 * size * rng()], (0.8 + rng()) * mm * 0.5, 0.5);
    },
  });
  // At first it is being laid on.
  bow.arrows[0].away = 1;

  /** Rain through the light, near and far. */
  const rain = () => {
    const z = rng() < 0.16 ? (260 + 260 * rng()) * size : (-900 + 1000 * rng()) * size;
    const k = (st.eye[2] - z) / st.eye[2];
    const right = s.phone ? s.width : still.left + still.width * 0.62;
    const x = -40 + (right + 80) * rng();
    const v = (950 + 500 * rng()) * size;
    bits.push({ at: [st.eye[0] + (x - st.eye[0]) * k, st.eye[1] + (-60 - st.eye[1]) * k, z], go: [down[0] * v, down[1] * v, 0], r: (0.55 + 0.7 * rng()) * Math.max(0.7, size), life: 1.6, age: 0, rain: true, long: 14 + 26 * rng() });
  };

  return {
    click(which) {
      raining = Math.max(raining, 2);
      if (!bow.ready && which !== 3) {
        bow.pluck(0.5);
        spray(0.35);
        return;
      }
      if (which === 1) {
        bow.draw(1, 9);
        time.after(0.62, () => bow.loose());
      } else if (which === 2) {
        // Drawn and held: the rain stands still in the air until it goes.
        bow.draw(1.08, 5);
        raining = 2.6;
        time.over(1.0, (t) => (slow = 1 - 0.985 * Math.min(1, t * 3)), 0.25);
        time.after(1.3, () => {
          bow.loose();
          slow = 1;
        });
      } else {
        bow.three();
        raining = 4;
        time.after(0.72, () => bow.draw(1.12, 6));
        time.after(1.7, () => bow.loose());
      }
    },
    stroke({ from, to }) {
      stroked = Math.min(1.1, stroked + Math.hypot(to.x - from.x, to.y - from.y) / (s.phone ? 130 : 260));
      raining = Math.max(raining, 1);
      if (bow.ready) bow.draw(Math.max(bow.to, stroked), 16);
      else bow.pluck(0.35);
    },
    hover(p) {
      // The string rings where the pointer crosses it.
      const q = see(stringAt((see(st.nock)[1] - p.y) / (mm * 1.28)));
      if (Math.abs(p.x - q[0]) > 22 * Math.max(0.7, size) || bow.hum > 0.12 || Math.abs(p.vx) < 60) return false;
      bow.pluck(clamp(Math.abs(p.vx) / 3200, 0.1, 0.34));
      for (const b of beads) if (b.on === "string" && b.grown > 0.9 && rng() < 0.3) {
        drop(stringAt(b.a), [p.vx * 0.12, 30, 60 * size], b.r * mm * 0.62, 0.7);
        b.grown = 0;
      }
      return true;
    },
    alone(turn) {
      raining = Math.max(raining, 2.4);
      if (turn > 1 && bow.ready) {
        bow.draw(0.42, 2.4);
        time.after(1.5, () => bow.draw(0, 14));
      }
    },
    step(real) {
      const dt = real * slow;
      if (stroked > 0 && !hand.down) {
        bow.loose();
        stroked = 0;
      }
      let moving = bow.step(real) || hand.down;
      joltV += (-jolt * 1100 - joltV * 18) * real;
      jolt += joltV * real;
      if (Math.abs(jolt) + Math.abs(joltV) * 0.02 < 0.05) jolt = joltV = 0;
      else moving = true;
      if (raining > 0) {
        raining -= real;
        const n = dt * (s.phone ? 60 : 120) * Math.min(1, raining);
        for (let i = 0; i < Math.floor(n + rng()); i++) if (bits.length < MOST - 60) rain();
        wetClock += dt;
        moving = true;
        // Drops that got too heavy.
        for (const b of beads) if (b.grown > 0.95 && rng() < dt * 0.35) {
          drop(b.on === "string" ? stringAt(b.a) : inSpace(b.a - bow.pull * DRAW, -4), [0, 20 * size, 0], b.r * mm * 0.62, 0.8);
          b.grown = 0;
        }
      }
      for (const b of beads) if (b.grown < 1) {
        b.grown = Math.min(1, b.grown + real * 0.9);
        moving = true;
      }
      for (const b of bits) {
        b.life -= dt;
        b.age += dt;
        b.at = add(b.at, b.go, dt);
        if (!b.rain) b.go = add(b.go, [0, 900 * size, 0], dt);
      }
      for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0 || see(bits[i].at)[1] > s.height + 60) bits.splice(i, 1);
      return moving || bits.length > 0;
    },
    draw() {
      const own = {
        uEye: st.eye, uNock: add(st.nock, [jolt * 0.5, jolt * 0.2, 0]), uD: st.along, uU: st.up, uS: st.side, uMm: mm, uPxl: px, uSize1: size, uSpark: spark, uFlow: wetClock,
        uHit: [st.far[0] + 60 * size, st.far[1] + 14 * size, flash.light, flash.ring],
        uLand: s.phone ? [still.width * 0.32, still.width * 0.6, still.top + still.height * 0.62, still.top + still.height * 0.86] : [still.left + still.width * 0.2, still.left + still.width * 0.5, 0, 0],
        uGone: bow.ready ? 0 : 1, uBend: bow.pull * 6 - bow.hum * 1.5 * Math.cos(bow.phase * 0.4), uArrow: [0, 0, 0, 0], uGhost: 0,
      };
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
      bind(NIGHT, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      const lying = bow.arrows.map((a) => {
        const [along, up] = bow.placeOf(a);
        return [along, up, a.turn * (a.gone >= 0 ? 1 : 0.35), a.away] as const;
      });
      bind(BODY, own);
      bowDraw();
      for (const uArrow of lying) {
        bind(BODY, { ...own, uArrow });
        arrowDraw();
        bind(VANE, { ...own, uArrow });
        for (const draw of vanes) draw();
      }
      const hum = bow.hum * 6;
      const uString = [bow.pull * DRAW, hum * Math.cos(bow.phase), HALF, reach * 1.25];
      if (hum > 0.5) {
        bind(STRING, { ...own, uString: [uString[0], 0, HALF, uString[3]], uGhost: hum / 1.75 });
        gl.depthMask(false);
        tubeDraw();
        gl.depthMask(true);
      }
      bind(STRING, { ...own, uString });
      tubeDraw();

      let n = 0;
      const put = (at: V3, r: number, dx: number, dy: number, long: number, a: number) => {
        if (n < MOST) wet.set([at[0], at[1], at[2], r, dx, dy, long, a], n++ * 8);
      };
      const lies = bow.arrows.find((a) => a.gone < 0);
      for (const b of beads) {
        if (b.on === "arrow" && !lies) continue;
        const r = b.r * mm * 0.62 * b.grown;
        const at = b.on === "string" ? add(stringAt(b.a), st.side, 1.6 * mm) : inSpace(b.a + (lies ? bow.placeOf(lies)[0] : 0), -3.9 + (lies ? bow.placeOf(lies)[1] : 0), 1.2);
        put(add(at, [0, r * 0.55, r]), r, 0, 1, 0.16, Math.min(1, b.grown * 3));
      }
      for (const b of bits) {
        const v = Math.hypot(b.go[0], b.go[1]) || 1;
        const long = b.rain ? b.long * (0.04 + 0.96 * slow) : clamp((v / size) * 0.0022, 0, 3) * slow;
        put(b.at, b.r * (b.rain ? 1 + 1.6 * (1 - slow) : 1), b.go[0] / v, b.go[1] / v, long, Math.min(1, b.life * 5, b.age * 12) * (b.rain ? 0.5 + 0.4 * (1 - slow) : 1));
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, wetBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, wet, 0, n * 8);
      gl.depthMask(false);
      bind(DROP, own);
      gl.bindVertexArray(wetShape);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.depthMask(true);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
    },
  };
}

export const BOW_STRING: HostSpec = {
  id: "bow-string",
  picture: "aO6Hw2ZGCLu3CKOxqtiroPRw60d",
  people: [[0.548, 1.02], [0.55, 0.9], [0.572, 0.8], [0.62, 0.715], [0.65, 0.68], [0.65, 0.64], [0.7, 0.62], [0.695, 0.59], [0.655, 0.49], [0.636, 0.4], [0.632, 0.345], [0.655, 0.325], [0.685, 0.29], [0.72, 0.262], [0.745, 0.245], [0.765, 0.27], [0.785, 0.2], [0.805, 0.11], [0.825, 0.075], [0.87, 0.062], [0.925, 0.085], [0.955, 0.15], [0.98, 0.26], [1.02, 0.4], [1.02, 1.02]],
  letters: "page",
  alone: [0.4, 23, 34],
  programs: [[SCREEN_VERT, NIGHT_FRAG], [BODY_VERT, BODY_FRAG], [BODY_VERT, VANE_FRAG], [STRING_VERT, STRING_FRAG], [DROP_VERT, DROP_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
