/** 300: the still's wall of bronze shields goes on across the dark side, the title painted on the foremost one. */
import { between, clamp } from "../kit";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import { ARROW_FRAG, ARROW_VERT, BEHIND_FRAG, BEHIND_VERT, HAMMER_FRAG, LOGO_FRAG, MOST_SHIELDS, SHIELD_FRAG, SHIELD_VERT } from "./shaders";
import { FLIGHT, isLow, MOST_ARROWS, standUp, Wall, wallEdge, type Arrow } from "./wall";

const [HAMMER, SHIELD, BEHIND, ARROW, SPECK, LOGO] = [0, 1, 2, 3, 4, 5];
/** The face as a net: rings from the middle out, and steps around. */
const [RINGS, AROUND] = [12, 84];
/** Of the dome, in radii; the same as in Wall.point. */
const DOME = 0.2;
/** Towards the sun, as in the shader. */
const SUN = [0.3, -0.72, 0.62] as const;

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng, toLetters } = room;
  const k = s.phone ? 0.55 : s.height / 540;
  const edge = wallEdge(s);
  /** Where a wall below the faces begins; 0 when it is a whole one. */
  const low = isLow(s) ? s.still.top + s.still.height * 0.4 : 0;
  const wall = new Wall(standUp(s), rng);
  const { shields } = wall;
  /** The one that carries the title is the last. */
  const front = shields[shields.length - 1];
  const fewer = Array<number>(4 * (MOST_SHIELDS - shields.length)).fill(0);
  const specks = new Specks(rng);
  /** The dark of the arrows, the sun behind the wall, its light on the wall. */
  const sky = { dark: 0, sun: 0, warm: 0 };
  let busy = false;

  store.baked(OWN_UNIT, 512, room.programs[HAMMER], { uZero: 0 }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);

  const net: number[] = [0, 0, DOME];
  const list: number[] = [];
  for (let j = 1; j <= RINGS; j++) for (let i = 0; i < AROUND; i++) {
    const r = Math.sqrt(j / RINGS);
    const a = (i / AROUND) * Math.PI * 2;
    net.push(Math.cos(a) * r, Math.sin(a) * r, DOME * (1 - r * r));
    const next = (i + 1) % AROUND;
    const [o, u] = [1 + (j - 1) * AROUND, 1 + (j - 2) * AROUND];
    if (j === 1) list.push(0, o + i, o + next);
    else list.push(u + i, o + i, o + next, u + i, o + next, u + next);
  }
  const face = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, new Float32Array(net), gl.STATIC_DRAW);
    attribute(0, 3, 3, 0);
    store.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
  });
  const none = store.array(() => undefined);

  const EACH = 8;
  const shafts = new Float32Array(MOST_ARROWS * EACH);
  let shaftBuffer: WebGLBuffer | null = null;
  const arrows = store.array((attribute) => {
    shaftBuffer = store.buffer(gl.ARRAY_BUFFER, shafts.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, EACH, 0, 1);
    attribute(1, 4, EACH, 4, 1);
  });
  const drawSpecks = speckDrawer(store);

  /** The title's face stands where the letters stand on the page. */
  const liftOf = (i: number) => (shields[i].first ? -DOME * 0.66 : -DOME * 0.5) * shields[i].r;
  const project = (x: number, y: number, z: number) => {
    const [mx, my] = [s.width * 0.42, s.height * 0.5];
    const far = 1 + z / 1500;
    return [(x - mx) * far + mx, (y - my) * far + my, far] as const;
  };
  const LONG = (s.phone ? 96 : 168) * (s.phone ? 1 : k);
  const thick = (s.phone ? 1.4 : 2.3) * (s.phone ? 1 : k);
  /** Head and tail of an arrow, or of its shadow, on the screen. */
  const lay = (a: Arrow, shadow: boolean): number[] | null => {
    if (a.loose) {
      if (shadow) return null;
      const { x, y, turn, size } = a.loose;
      const l = LONG * a.long * size;
      return [x, y, x + Math.cos(turn) * l, y + Math.sin(turn) * l, thick, thick, 0, 1];
    }
    if (a.age < 0) return null;
    const o = shields[a.on];
    const lift = liftOf(a.on);
    const [x, y, z] = wall.point(a.on, a.u, a.v);
    const t = a.age - FLIGHT;
    const shiver = t > 0 ? 0.16 * Math.exp(-t * 5.5) * Math.sin(t * 74) : 0;
    const dir = [a.dir[0] + o.lean * 0.7, a.dir[1] + shiver + o.nod * 0.7, a.dir[2]];
    const l = LONG * a.long;
    const back = t < 0 ? (-t / FLIGHT) * 760 * k : 0;
    const from = [x + dir[0] * back, y + dir[1] * back, z + lift + dir[2] * back * 0.35];
    const to = [from[0] + dir[0] * l, from[1] + dir[1] * l, from[2] + dir[2] * l];
    if (shadow) {
      if (t < 0) return null;
      const h = dir[2] * l * 0.62;
      const p = project(x, y, z + lift);
      const q = project(x + dir[0] * l * 0.62 - (SUN[0] / SUN[2]) * h, y + dir[1] * l * 0.62 - (SUN[1] / SUN[2]) * h, z + lift);
      return [p[0], p[1], q[0], q[1], thick, thick * 1.5, 1, 0.85 * (1 - sky.dark)];
    }
    const p = project(from[0], from[1], from[2]);
    const q = project(to[0], to[1], to[2]);
    return [p[0], p[1], q[0], q[1], thick * p[2], thick * q[2] * 1.12, t < 0 ? 2 : 0, 1];
  };
  const drawArrows = (which: (a: Arrow) => boolean, shadow: boolean) => {
    let n = 0;
    for (const a of wall.arrows) {
      const at = which(a) ? lay(a, shadow) : null;
      if (at) shafts.set(at, n++ * EACH);
    }
    if (!n) return;
    bind(ARROW);
    gl.bindVertexArray(arrows);
    gl.bindBuffer(gl.ARRAY_BUFFER, shaftBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shafts, 0, n * EACH);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };

  const sparks = (x: number, y: number, n: number, angle = -Math.PI / 2, speed = 300) =>
    specks.throw({ n, x, y, wide: 10, speed, angle, spread: 1.5, size: [0.5, 1.7], color: [1, 0.72, 0.34], much: 1, life: 0.55, gravity: 900, drag: 1.2, soft: 0.15 });
  const dust = (x: number, y: number, n: number, wide: number) =>
    specks.throw({ n, x, y, wide, high: wide * 0.3, speed: 46, angle: Math.PI / 2, spread: 2.4, size: [16 * k, 62 * k], color: [0.42, 0.34, 0.25], much: 0.11, life: 1.7, gravity: -6, drag: 1.4, soft: 1 });
  wall.struck = (x, y) => {
    sparks(x, y, 7);
    dust(x, y, 2, 14);
  };
  wall.clang = (x, y, much) => {
    if (much < 0.25) return;
    dust(x, y, Math.ceil(5 * much), 260 * k);
  };

  /** An arrow there would lie across a text of the page. */
  const inTexts = (x: number, y: number) => [0, 0.5, 1].some((t) => {
    const [px, py] = [x + LONG * 0.5 * t, y - LONG * 0.68 * t];
    return s.texts.some((b) => px > b.left - 8 && px < b.left + b.width + 8 && py > b.top - 8 && py < b.top + b.height + 8);
  });
  /** A place in the wall that is neither on the letters nor near them. */
  const free = (least: number) => {
    let at = { x: 0, y: 0 };
    for (let i = 0; i < 24; i++) {
      at = { x: between(rng, 14, edge - 50), y: between(rng, s.phone ? s.ink.top - 40 : low + 26, s.height - (s.phone ? 16 : 40)) };
      if (toLetters(at.x, at.y) > least && !inTexts(at.x, at.y) && (s.phone || at.x < edge - 90 || at.y > s.height * 0.35)) break;
    }
    return at;
  };
  // What earlier volleys left.
  const right = s.ink.left + s.ink.width;
  const old = s.phone ? [[s.width * 0.84, s.ink.top + s.ink.height * 0.62]] : low ? [[right + 60 * k, s.height * 0.72]] : [[right + 74 * k, s.ink.top + s.ink.height * 0.95], [right + 128 * k, s.height * 0.83], [s.ink.left + s.ink.width * 0.42, 62 * k]];
  for (const [x, y] of old) wall.shoot(x, y);
  for (const a of wall.arrows) a.age = 60;

  const stand = () => {
    if (busy) return;
    busy = true;
    // The sky goes dark with arrows; the wall closes up under them.
    time.over(0.45, (t) => (sky.dark = t));
    shields.forEach((o, i) => time.after(0.05 + i * 0.03, () => {
      o.vn -= 2.6;
      o.vy += 70;
    }));
    for (let i = 0; i < 26; i++) {
      const at = free(s.phone ? 7 : 14);
      time.after(0.5 + (i / 26) * 1.05 + rng() * 0.05, () => wall.shoot(at.x, at.y));
    }
    // Then it opens as one, and there is the sun again.
    time.after(1.95, () => {
      for (const a of wall.arrows) if (a.age > FLIGHT) wall.drop(a, between(rng, -260, 260), between(rng, -420, -120));
      sparks(front.home.x, front.home.y - front.r * 0.7, 26, -Math.PI / 2, 420);
      dust(front.home.x, s.height * 0.8, 12, edge * 0.8);
    });
    time.over(0.34, (t) => {
      wall.open = t * t * (3 - 2 * t);
      sky.dark = 1 - t;
      sky.sun = t;
      sky.warm = t;
    }, 1.95);
    time.over(0.26, (t) => (wall.open = 1 - t * t), 3.35);
    time.over(0.75, (t) => {
      sky.sun = 1 - t;
      sky.warm = 1 - t;
    }, 3.4);
    time.after(4.3, () => (busy = false));
  };

  return {
    click(go, x, y) {
      if (busy || go === 3) {
        if (busy) wall.shoot(x, y);
        else stand();
        return;
      }
      wall.shoot(x, y);
      const more = go === 1 ? 2 : 10;
      for (let i = 0; i < more; i++) {
        const [a, r] = [rng() * Math.PI * 2, between(rng, 40, go === 1 ? 90 : 230) * k];
        const [px, py] = [clamp(x + Math.cos(a) * r, 10, edge - 30), clamp(y + Math.sin(a) * r, 20, s.height - 24)];
        if (toLetters(px, py) > 6) wall.shoot(px, py, 0.07 + i * 0.045);
      }
      wall.push(x, y, go === 1 ? 3.4 : 5.5, 0, 0);
    },
    stroke({ from, to, speed }) {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
      if (x > edge + 60) return;
      const hard = Math.min(1, speed / 1600);
      wall.push(x, y, 0.5 + 1.5 * hard, clamp(dx * 2.6, -130, 130), clamp(dy * 2, -90, 90));
      wall.sweep(x, y, 46 * k, dx * 14, dy * 14);
      if (hard > 0.3 && rng() < 0.75) sparks(to.x, to.y, 2 + Math.round(4 * hard), Math.atan2(dy, dx), 260 + 260 * hard);
    },
    hover(p) {
      const v = Math.hypot(p.vx, p.vy);
      if (busy || v < 120 || p.x > edge) return false;
      wall.push(p.x, p.y, 0.55 * Math.min(1, v / 1400), p.vx * 0.012, p.vy * 0.01);
      return true;
    },
    alone(turn) {
      if (busy) return;
      // A step of the men behind it: the shields lift from the left to the right and set down again.
      shields.forEach((o) => time.after((o.home.x / Math.max(1, edge)) * 0.5, () => {
        const m = o.first ? 0.55 : 1;
        o.vy -= 330 * m * k;
        o.vx += between(rng, -40, 40) * m;
        o.vl += between(rng, -1.5, 1.5) * m;
        o.vn += 2.5 * m;
      }));
      if (turn % 2 === 0) return;
      const at = free(s.phone ? 9 : 24);
      time.after(1.05, () => wall.shoot(at.x, at.y));
    },
    step(dt) {
      const moves = wall.step(dt);
      const flies = specks.step(dt);
      return moves || flies || busy;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const uAll = [...fewer, ...shields.flatMap((o) => [o.home.x + o.x, o.home.y + o.y, o.r, o.back ?? 0])];
      const uSky = [sky.dark, sky.sun, sky.warm, edge];
      gl.disable(gl.DEPTH_TEST);
      bind(BEHIND, { uAll, uSky, uLow: low });
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      shields.forEach((o, i) => {
        const [cl, sl, cn, sn] = [Math.cos(o.lean), Math.sin(o.lean), Math.cos(o.nod), Math.sin(o.nod)];
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        bind(SHIELD, {
          uHammer: OWN_UNIT, uAll, uSky, uAt: [o.home.x + o.x, o.home.y + o.y, o.r, liftOf(i)], uTurnA: [cl, -sl * sn, -sl * cn], uTurnB: [0, cn, -sn], uTurnC: [sl, cl * sn, cl * cn],
          uOne: [i + MOST_SHIELDS - shields.length, o.seed % 97, o.first ? 1 : 0, 1], uHome: [o.home.x, o.home.y, o.r, s.phone ? 0.56 : k],
        });
        gl.bindVertexArray(face);
        gl.drawElements(gl.TRIANGLES, list.length, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.DEPTH_TEST);
        drawArrows((a) => a.on === i, true);
      });
      drawArrows(() => true, false);
      if (low) {
        bind(LOGO);
        gl.bindVertexArray(none);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      bind(SPECK);
      drawSpecks(specks.list);
    },
  };
}

export const SHIELD_WALL: HostSpec = {
  id: "shield-wall",
  picture: "ohAtFu88OpGA7ncecOD2HPVpFCB",
  // The man in the middle: helmet, face, hand and red cloak.
  people: [[0.385, 0.42], [0.4, 0.16], [0.43, 0.13], [0.45, 0.0], [0.53, 0.0], [0.57, 0.1], [0.6, 0.2], [0.68, 0.26], [0.71, 0.38], [0.58, 0.33], [0.47, 0.35], [0.41, 0.4]],
  letters: "mine",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, HAMMER_FRAG], [SHIELD_VERT, SHIELD_FRAG], [BEHIND_VERT, BEHIND_FRAG], [ARROW_VERT, ARROW_FRAG], [SPECK_VERT, SPECK_FRAG], [BEHIND_VERT, LOGO_FRAG]],
  area: (s) => {
    const top = s.phone ? Math.max(0, s.still.top + s.still.height * 0.36) : 0;
    return { left: 0, top, width: s.width, height: s.height - top };
  },
  build,
};
