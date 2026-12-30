/** How I Met Your Mother: the yellow umbrella holds the rain off the title. The hand turns it, a click closes it to shake itself dry, the third lets the wind have it. */
import { clamp, type Rect } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import type { Move } from "../nailed-door/aside";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { AIR_FRAG, CLOTH_FRAG, CLOTH_VERT, DROP_FRAG, DROP_VERT, LIGHTS, MIRROR, ROOM_FRAG, STEEL_FRAG, STEEL_VERT } from "./shaders";
import { gripFor, hemAt, MOST, NUMBERS, PANELS, Spring, toHero, Water, type Pose, type Three } from "./umbrella";

const [ROOM, CLOTH, STEEL, DROPS, AIR] = [0, 1, 2, 3, 4];
const ease = (t: number) => t * t * (3 - 2 * t);
const TURN = Math.PI * 2;

export interface Place {
  /** Rib length, css px. */
  long: number;
  grip: Three;
  roll: number;
  pitch: number;
  /** Where the wet ground begins and where the umbrella would touch it. */
  horizon: number;
  ground: number;
}

/** Where it stands: over the title, its staff beside the last letters; on phones over the free wall beside the people. */
export function placeOf(s: SurfaceScene): Place {
  const horizon = s.still.top + 0.63 * s.still.height;
  const { ink } = s;
  if (s.phone) return { long: 112, grip: [76, 206, 0], roll: 0.11, pitch: 0.17, horizon, ground: 226 };
  if (s.still.left < 20) {
    const long = Math.min(172, s.width * 0.21);
    return { long, grip: [ink.left + ink.width * 0.46, ink.top + 22, 0], roll: 0.12, pitch: 0.17, horizon, ground: ink.top + ink.height - 8 };
  }
  const free = s.still.left + 0.37 * s.still.width;
  const long = clamp((free - 40) * 0.41, 230, 350);
  return { long, grip: [Math.max(ink.left + ink.width + 26, free * 0.42), ink.top + ink.height + 20, 0], roll: 0.12, pitch: 0.17, horizon, ground: ink.top + ink.height + 42 };
}

/** The city out of focus: two rows of street lamps that run away, cars, windows. x, y, size, strength and colour. */
function city(s: SurfaceScene, horizon: number, rng: () => number): { lights: Float32Array; tints: Float32Array } {
  const [lights, tints] = [new Float32Array(LIGHTS * 4), new Float32Array(LIGHTS * 3)];
  const free = s.still.left + 0.4 * s.still.width;
  const k = horizon / 340;
  let n = 0;
  const put = (x: number, y: number, size: number, much: number, tint: readonly number[]) => {
    if (n >= LIGHTS) return;
    lights.set([x * free, y * horizon, size * k, much], n * 4);
    tints.set(tint, n++ * 3);
  };
  const [lamp, white, red, green, blue, pink] = [[1, 0.5, 0.16], [0.95, 0.86, 0.68], [1, 0.07, 0.035], [0.12, 0.85, 0.42], [0.2, 0.44, 1], [1, 0.22, 0.4]];
  // The lamps run to one place on the horizon.
  for (let i = 0; i < 6; i++) {
    const t = 1 - 0.62 ** i;
    put(-0.02 + 0.66 * t, 0.24 + 0.62 * t, 7 + 44 * 0.62 ** i, 0.13 + 0.05 * i, lamp);
  }
  for (let i = 1; i < 5; i++) {
    const t = 1 - 0.6 ** i;
    put(1.06 - 0.38 * t, 0.12 + 0.72 * t, 7 + 36 * 0.6 ** i, 0.12 + 0.05 * i, i === 2 ? white : lamp);
  }
  // Cars, two lights each.
  put(0.505, 0.955, 12, 0.5, white);
  put(0.55, 0.955, 12, 0.46, white);
  put(0.715, 0.965, 10, 0.5, red);
  put(0.752, 0.965, 10, 0.46, red);
  put(0.1, 0.93, 19, 0.36, red);
  put(0.18, 0.93, 19, 0.32, red);
  put(0.8, 0.66, 13, 0.34, green);
  put(0.335, 0.74, 17, 0.24, blue);
  put(0.03, 0.62, 27, 0.17, pink);
  while (n < LIGHTS) put(0.1 + 0.85 * rng(), 0.3 + 0.45 * rng(), 10 + 13 * rng(), 0.09 + 0.09 * rng(), rng() < 0.6 ? lamp : blue);
  return { lights, tints };
}

/** The cloth: panel, across, along. */
function clothNet(): { at: Float32Array; order: Uint16Array } {
  const [wide, long] = [12, 22];
  const at: number[] = [];
  const order: number[] = [];
  for (let k = 0; k < PANELS; k++) for (let j = 0; j <= long; j++) for (let i = 0; i <= wide; i++) {
    const n = at.length / 3;
    at.push(k, i / wide, j / long);
    if (i < wide && j < long) order.push(n, n + 1, n + wide + 1, n + 1, n + wide + 2, n + wide + 1);
  }
  return { at: new Float32Array(at), order: new Uint16Array(order) };
}

/** Everything round and thin: what, which, along, around (shaders.ts line()). */
function steelNet(): { at: Float32Array; order: Uint16Array } {
  const round = 9;
  const at: number[] = [];
  const order: number[] = [];
  const tube = (what: number, which: number, steps: number) => {
    for (let j = 0; j <= steps; j++) for (let i = 0; i <= round; i++) {
      const n = at.length / 4;
      at.push(what, which, j / steps, (i / round) * TURN);
      if (i < round && j < steps) order.push(n, n + 1, n + round + 1, n + 1, n + round + 2, n + round + 1);
    }
  };
  tube(0, 0, 1);
  tube(1, 0, 4);
  tube(2, 0, 26);
  tube(5, 0, 1);
  for (let k = 0; k < PANELS; k++) {
    tube(3, k, 12);
    tube(4, k, 1);
    tube(6, k, 1);
  }
  return { at: new Float32Array(at), order: new Uint16Array(order) };
}

function build(room: Room): Body {
  const { gl, store, scene: s, px, rng, time, bind } = room;
  const place = placeOf(s);
  const { long, horizon, ground } = place;
  const big = clamp(long / 345, 0.32, 1.1);
  const { lights, tints } = city(s, horizon, rng);
  const { still } = s;

  const net = (made: { at: Float32Array; order: Uint16Array }, numbers: number) => {
    const from = store.buffer(gl.ARRAY_BUFFER, made.at, gl.STATIC_DRAW);
    const array = store.array((attribute) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, from);
      attribute(0, numbers, numbers, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, store.buffer(gl.ELEMENT_ARRAY_BUFFER, made.order, gl.STATIC_DRAW));
    });
    return { array, count: made.order.length };
  };
  const cloth = net(clothNet(), 3);
  const steel = net(steelNet(), 4);
  const water = new Water(rng, ground);
  const flying = store.buffer(gl.ARRAY_BUFFER, water.drops.byteLength, gl.DYNAMIC_DRAW);
  const drops = store.array((attribute) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, flying);
    attribute(0, 4, NUMBERS, 0, 1);
    attribute(1, 3, NUMBERS, 4, 1);
  });

  // The umbrella once more, small, for the ground to mirror.
  const [mw, mh] = [Math.max(64, Math.round(s.width * 0.6)), Math.max(64, Math.round(s.height * 0.6))];
  const mirror = store.texture(MIRROR, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), true);
  const frame = gl.createFramebuffer();
  const deep = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const pose: Pose = { grip: place.grip, roll: place.roll, pitch: place.pitch, spin: 0.22, open: 1 };
  const [x, y, roll, pitch, open] = [new Spring(0, 9, 0.42), new Spring(0, 10, 0.4), new Spring(0, 7.5, 0.24), new Spring(0, 8, 0.28), new Spring(1, 25, 0.38)];
  let [turning, rain, fall, wetFor, gust, bead, busy, openAim] = [0, 7.3, 0, 0, 0, 0, false, 1];
  /** Of the flight: how much of it, and where the middle is then. */
  let [away, middle, tumble]: [number, Three, number] = [0, [0, 0, 0], 0];
  let owed = 0;

  const wake = (seconds: number) => {
    wetFor = Math.max(wetFor, seconds);
  };
  const settle = () => {
    pose.roll = place.roll + roll.at + tumble;
    pose.pitch = place.pitch + pitch.at;
    pose.open = open.at;
    const home: Three = [place.grip[0] + x.at, place.grip[1] + y.at, place.grip[2]];
    if (away > 0) {
      const g = gripFor(middle, pose.roll, pose.pitch, long);
      pose.grip = [home[0] + (g[0] - home[0]) * away, home[1] + (g[1] - home[1]) * away, home[2] + (g[2] - home[2]) * away];
    } else pose.grip = home;
  };
  const middleOf = (): Three => toHero([0, -0.25, 0], pose, long);

  /** Water leaves the hem: `out` px/s away from the staff, `round` with the turning. */
  const fling = (many: number, out: number, round: number) => {
    const c = middleOf();
    for (let i = 0; i < many * Math.max(0.5, big); i++) {
      const at = hemAt(rng() * PANELS, pose, long);
      const [dx, dy] = [(at[0] - c[0]) / long, (at[1] - c[1]) / long];
      const own = 0.55 + 0.8 * rng();
      water.add(at, 0.75 + 0.9 * rng() * big, (dx * out - (at[2] / long) * round) * own, (dy * out * 0.5 - out * 0.34) * own + 60 * (rng() - 0.5), 1.6);
    }
  };
  const run = (dt: number) => {
    // It runs off: a thread from every rib's end, single drops between.
    owed += dt * fall * 210;
    const spun = Math.abs(turning) * long;
    for (; owed > 1; owed--) {
      const tip = rng() < 0.74;
      if (rng() < 0.58) {
        const at = hemAt(tip ? Math.floor(rng() * PANELS) : rng() * PANELS, pose, long);
        water.add(at, (tip ? 0.95 + 0.55 * rng() : 0.7 + 0.4 * rng()) * Math.max(0.7, big), (rng() - 0.5) * 16 - turning * at[2] * 0.7, 20 + 50 * rng(), 1.5);
      } else if (pose.open < 1.4) {
        // It drums: what bounces off the cloth.
        const [k, u] = [rng() * PANELS, Math.sqrt(rng())];
        const [hem, top] = [hemAt(k, pose, long), toHero([0, 0, 0], pose, long)];
        const lift = 0.115 * long * Math.sin(Math.PI * u);
        water.add([top[0] + (hem[0] - top[0]) * u, top[1] + (hem[1] - top[1]) * u - lift, hem[2] * u], 0.55 + 0.45 * rng(), (rng() - 0.5) * 150, -90 - 130 * rng(), 0.16 + 0.12 * rng());
      }
    }
    if (spun > 420 && rng() < spun / 900) fling(Math.ceil(spun / 500), spun * 0.55, turning * long * 0.8);
  };

  const pop = (many: number) => {
    openAim = 1;
    fling(many, 520, 0);
    y.speed -= 260 * big;
    wake(3.2);
  };
  /** Closed it shakes itself like a dog, then opens again. */
  const shake = () => {
    busy = true;
    wake(4.5);
    openAim = 0;
    y.speed += 170 * big;
    time.over(1.05, (t) => {
      const much = Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.7;
      turning = Math.cos(t * TURN * 4.6) * 17 * much;
      roll.speed += Math.cos(t * TURN * 4.6) * 1.15 * much;
      if (t < 0.92) {
        const at = toHero([0, -0.3 - 0.65 * rng(), 0], pose, long);
        for (let i = 0; i < Math.ceil(5 * big); i++) water.add(at, 0.8 + 1.1 * rng() * big, (rng() - 0.5) * 900 * big, (-0.75 + 0.7 * rng()) * 420 * big, 1.4);
      }
    }, 0.34);
    time.after(1.55, () => {
      turning = 2.4;
      pop(64);
    });
    time.after(2.1, () => (busy = false));
  };
  /** A gust turns it inside out; it pulls itself together. */
  const inside = () => {
    busy = true;
    wake(4.5);
    gust = 1.5;
    roll.speed -= 2.6;
    x.speed += 240 * big;
    const here = middleOf();
    time.over(1.3, (t) => {
      away = t < 1 ? ease(clamp(t * 5, 0, 1)) * (1 - ease(clamp((t - 0.72) / 0.28, 0, 1))) : 0;
      middle = [here[0] - 0.05 * long, here[1] + (s.phone ? 0.1 : 0.24) * long, s.phone ? -60 : -330];
    });
    time.after(0.12, () => {
      openAim = 1.8;
      fling(46, 380, 0);
    });
    time.over(0.7, (t) => {
      gust = 1.5;
      roll.speed += Math.sin(t * TURN * 4) * 0.5;
    }, 0.2);
    time.after(1.05, () => {
      turning = -3.4;
      pop(70);
    });
    time.after(1.7, () => (busy = false));
  };
  const sail = () => {
    busy = true;
    const from = middleOf();
    const [w, h] = [s.phone ? s.width * 0.42 : Math.min(s.width, still.left + 0.4 * still.width), s.phone ? 219 : s.height];
    const far = s.phone ? -260 : -640;
    // Up and out to the right, over the title and round, back down.
    const way: Three[] = [from, from, [from[0] + 0.07 * w, from[1] - 0.1 * h, -60], [0.56 * w, 0.31 * h, far * 0.6], [0.36 * w, 0.28 * h, far], [0.24 * w, 0.27 * h, far], [from[0] * 0.8, from[1] - 0.06 * h, far * 0.4], from, from];
    gust = 1.2;
    wake(1.2);
    turning += 2;
    time.over(0.4, (t) => {
      roll.speed += 0.1;
      y.speed += 9 * big * (1 - t);
    });
    fling(40, 260, 0);
    time.over(5.4, (t) => {
      const u = t * (way.length - 3);
      const i = Math.min(way.length - 4, Math.floor(u));
      const f = u - i;
      const c = [((2 - f) * f - 1) * f, (3 * f - 5) * f * f + 2, ((4 - 3 * f) * f + 1) * f, (f - 1) * f * f];
      const at = (n: 0 | 1 | 2) => c.reduce((sum, k, j) => sum + 0.5 * k * way[i + j][n], 0);
      middle = [at(0), at(1), at(2)];
      away = ease(clamp(t * 7, 0, 1)) * (1 - ease(clamp((t - 0.88) / 0.12, 0, 1)));
      // Once round over the title; on the way down it swings like a feather.
      tumble = -TURN * ease(clamp((t - 0.24) / 0.36, 0, 1)) + 0.34 * Math.sin((t - 0.6) * TURN * 2.1) * Math.sin(Math.PI * clamp((t - 0.6) / 0.4, 0, 1));
      if (t >= 1) [away, tumble] = [0, 0];
    }, 0.36);
    // For a moment the rain stops: the drops hang in the air.
    time.over(0.7, (t) => (bead = ease(t)), 1.35);
    time.after(1.3, () => (wetFor = 0));
    time.over(0.5, (t) => (bead = 1 - ease(t)), 4.1);
    time.after(4.1, () => wake(5));
    time.after(5.78, () => {
      y.speed += 190 * big;
      fling(34, 320, 0);
    });
    time.after(6.2, () => (busy = false));
  };

  // It has been raining for a while.
  fall = 1;
  settle();
  for (let i = 0; i < 90; i++) {
    run(1 / 60);
    water.step(1 / 60);
  }
  fall = 0;

  const paint = (values: Record<string, number | readonly number[]>) => {
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    bind(STEEL, values);
    gl.bindVertexArray(steel.array);
    gl.drawElements(gl.TRIANGLES, steel.count, gl.UNSIGNED_SHORT, 0);
    bind(CLOTH, values);
    gl.bindVertexArray(cloth.array);
    gl.drawElements(gl.TRIANGLES, cloth.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  };

  return {
    click(go, cx) {
      if (busy) {
        // Every click counts: a hand's push.
        const c = middleOf();
        turning += cx > c[0] ? -3 : 3;
        roll.speed += clamp((c[0] - cx) / long, -1, 1) * 1.6;
        fling(18, 340, 0);
        wake(2.4);
      } else if (go === 1) shake();
      else if (go === 2) inside();
      else sail();
    },
    stroke({ from, to, speed }) {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const c = middleOf();
      const near = Math.exp(-(((to.x - c[0]) / (long * 1.35)) ** 2) - ((to.y - c[1]) / (long * 1.1)) ** 2);
      const strong = clamp(speed / 1300, 0.15, 1);
      // Its near side goes with the hand.
      turning = clamp(turning - dx * 0.052 * (0.25 + 0.75 * near) * (0.5 + strong), -13, 13);
      if (!busy) {
        roll.speed = clamp(roll.speed + dx * 0.021 * near * (0.4 + strong), -5, 5);
        pitch.speed = clamp(pitch.speed - dy * 0.02 * near * (0.4 + strong), -3.4, 3.4);
        x.speed = clamp(x.speed + dx * 2.6 * near * strong, -620, 620);
        y.speed = clamp(y.speed + dy * 2.4 * near * strong, -520, 520);
      }
      gust = Math.max(gust, 0.8 * strong);
      if (near * strong > 0.3 && rng() < 0.7) fling(3, 420 * strong, turning * long * 0.6);
      wake(2.4);
    },
    alone(turn) {
      if (busy) return;
      wake(turn === 1 ? 4.6 : 4);
      time.after(0.5, () => {
        gust = 0.9;
        roll.speed += 1.35;
        pitch.speed -= 0.7;
        turning += turn % 2 ? 1.9 : -1.9;
      });
      time.after(1.9, () => (roll.speed -= 0.9));
    },
    step(dt) {
      wetFor = Math.max(0, wetFor - dt);
      fall += ((wetFor > 0 ? 1 : 0) - fall) * (1 - Math.exp(-dt * (wetFor > 0 ? 7 : 2.6)));
      if (fall < 0.012 && wetFor === 0) fall = 0;
      rain += dt * fall;
      turning *= Math.exp(-dt * 0.95);
      if (Math.abs(turning) < 0.02) turning = 0;
      pose.spin = (pose.spin + turning * dt) % TURN;
      gust *= Math.exp(-dt * 1.5);
      const moved = [x.step(openAim === 0 ? 0.3 * long : 0, dt), y.step(0, dt), roll.step(0, dt), pitch.step(0, dt), open.step(openAim, dt)].some(Boolean);
      open.at = clamp(open.at, 0, 2.1);
      settle();
      run(dt);
      // They hang still when the rain does; thrown off they fly on.
      const live = Math.max(fall, busy && bead < 0.02 ? 1 : 0, Math.min(1, Math.abs(turning) * 0.4) * (1 - bead));
      if (live > 0.01) water.step(dt * live);
      return moved || busy || fall > 0 || turning !== 0 || gust > 0.03;
    },
    draw() {
      const { canvas } = gl;
      const c = middleOf();
      const wide = Math.abs(hemAt(0, { ...pose, roll: 0, pitch: 0, spin: 0 }, long)[0] - pose.grip[0]);
      // Gone up in the air it keeps nothing dry.
      const over = (1 - away) * clamp(pose.open, 0, 1);
      const own = {
        uGrip: pose.grip, uPose: [pose.roll, pose.pitch, pose.spin, pose.open], uLong: long, uRain: rain, uGust: gust, uBead: bead, uSlant: 0.13, uPxl: px,
        uUnder: still.top + still.height < s.height - 12 ? 1 : 0, uRoof: [c[0], c[1] + long * 0.12, wide, over],
        uLand: [still.left + 0.24 * still.width, still.left + 0.39 * still.width, still.top + still.height * 0.9, horizon],
      };
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0 + MIRROR);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, mw, mh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      paint(own);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, mirror);
      gl.generateMipmap(gl.TEXTURE_2D);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      bind(ROOM, { ...own, uLight: lights, uTint: tints, uMirror: MIRROR, uGround: ground, uGlow: 0.25 + 0.75 * over });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      paint(own);
      if (water.count) {
        gl.bindBuffer(gl.ARRAY_BUFFER, flying);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, water.drops, 0, water.count * NUMBERS);
        bind(DROPS, own);
        gl.bindVertexArray(drops);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.min(MOST, water.count));
        gl.bindVertexArray(null);
      }
      bind(AIR, own);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Narrow pages: the still is made smaller, so the five sit beside the title and nobody stands under it. */
export function gangBeside(hero: { width: number; height: number }, still: Rect): Move {
  if (still.left >= 0) return { left: still.left, top: still.top, scale: 1 };
  return { left: 0, top: 0, scale: hero.width / still.width };
}

export const YELLOW_UMBRELLA: HostSpec = {
  id: "yellow-umbrella",
  picture: "4vg1mi11f9W8OHcrDqlJOp9iHNC",
  people: [[0.38, 0.38], [0.45, 0.36], [0.52, 0.27], [0.54, 0.17], [0.6, 0.18], [0.64, 0.14], [0.68, 0.17], [0.72, 0.12], [0.77, 0.12], [0.81, 0.17], [0.86, 0.14], [0.91, 0.2], [0.98, 0.27], [1, 0.5], [1, 0.95], [0.38, 0.92]],
  letters: "page",
  alone: [0.4, 22, 33],
  programs: [[SCREEN_VERT, ROOM_FRAG], [CLOTH_VERT, CLOTH_FRAG], [STEEL_VERT, STEEL_FRAG], [DROP_VERT, DROP_FRAG], [SCREEN_VERT, AIR_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};

