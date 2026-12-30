/** Aquaman: the golden trident hangs in his sea, turns its points to the hand, winds the water round itself, thrusts, and calls. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";
import { OWN_UNIT, SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { Air, MOST_AIR, Pearls } from "./air";
import { GOLD_FRAG, GOLD_VERT, ROUND_FRAG } from "./gold.glsl";
import { HIT, Pose, seenFrom, thrust, type Seat } from "./motion";
import { BUBBLE_FRAG, BUBBLE_VERT, THREAD_FRAG, THREAD_VERT, TITLE_FRAG, WATER_FRAG, WIDE_FRAG } from "./sea.glsl";
import { CORNER, seats, shapeNow, TIPS } from "./shape";
import { ribbon, rounded, THREAD, Wake, WAKE, windAt, WINDS, WIND_POINTS, type Joint } from "./threads";

const [WIDE, ROUND, WATER, GOLD, TITLE, THREADS, BUBBLES] = [0, 1, 2, 3, 4, 5, 6];
const [U_WIDE, U_ROUND] = [OWN_UNIT, OWN_UNIT + 1];
const ROUND_SIZE = [256, 128] as const;
const PEARLS = 120;
/** Pieces between two points of a wake. */
const SMOOTH = 5;
/** The hand on the button; the layer keeps it. */
export const grip = { down: false, since: 0 };

/** The title stands on him. */
const tightOf = (s: SurfaceScene) => !s.phone && s.ink.left + s.ink.width / 2 > s.still.left + 0.3 * s.still.width;

/** Where it hangs, for this layout. */
export function seatOf(s: SurfaceScene): Seat {
  const { ink, still, width: W, height: H } = s;
  if (s.phone) {
    const x = W * 0.83;
    return { x, y: ink.top - 44, unit: 112, lean: 0.3, tip: 0.3, turn: 0.35, eye: [W * 0.6, ink.top - 40, 620], swing: [0.07, 0.24], upright: [x, ink.top - 34, 1] };
  }
  if (tightOf(s)) {
    const x = W * 0.83;
    return { x, y: ink.top - 70, unit: 230, lean: 0.24, tip: 0.34, turn: 0.4, eye: [W * 0.62, ink.top - 60, 1100], swing: [0.3, 0.22], upright: [x, ink.top - 40, 1] };
  }
  const k = clamp(Math.min(still.width / 960, H / 540), 0.8, 1.35);
  const middle = ink.left + ink.width / 2;
  // On a wide page there is open water between the title and the picture: it hangs there, larger.
  const free = clamp(still.left - ink.left - ink.width, 0, 420);
  return {
    x: ink.left + ink.width * 0.945 + free * 0.42, y: ink.top - 2 * k + free * 0.1, unit: 256 * k * (1 + free * 0.0007), lean: 0.74, tip: 0.44, turn: 0.42, eye: [ink.left + ink.width * 0.8 + free * 0.3, H * 0.44, 1080 * k],
    swing: [0.34, 0.42], upright: [middle, ink.top + 38 * k, 0.9],
  };
}

function build(room: Room): Body {
  const { gl, store, scene: s, time, rng, bind, area, px } = room;
  const seat = seatOf(s);
  const tight = tightOf(s);
  const pose = new Pose(seat);
  const air = new Air(rng);
  const pearls = new Pearls(s.phone ? 60 : PEARLS, rng);
  const wakes = TIPS.map(() => new Wake());
  const u = seat.unit / 262;
  const calls = Array.from({ length: 3 }, () => ({ x: 0, y: 0, r: 0, much: 0 }));
  const hand = { x: 0, y: 0, since: 9, stroke: 9 };
  /** Light that runs along it: where, how much; at its points; in all of it. */
  const run = { at: 0, much: 0, tips: 0, all: 0 };
  let [sea, pace, wind, windGoal, windTurn, column, gild, flow, calling, turn] = [3, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  const shape = shapeNow();
  const sits = seats(shape, pearls.n, rng);
  const body = store.array((attribute) => {
    store.buffer(gl.ARRAY_BUFFER, shape.points, gl.STATIC_DRAW);
    attribute(0, 3, CORNER, 0);
    attribute(1, 3, CORNER, 3);
    attribute(2, 2, CORNER, 6);
    attribute(3, 3, CORNER, 8);
    store.buffer(gl.ELEMENT_ARRAY_BUFFER, shape.order, gl.STATIC_DRAW);
  });
  const live = (floats: number, each: number, wide: readonly number[]) => {
    const data = new Float32Array(floats);
    let buffer: WebGLBuffer | null = null;
    const stride = wide.reduce((a, b) => a + b, 0);
    const array = store.array((attribute) => {
      buffer = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      wide.reduce((from, n, i) => (attribute(i, n, stride, from, each), from + n), 0);
    });
    return {
      data,
      use(count: number) {
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count);
      },
    };
  };
  const threads = live((3 * WAKE * SMOOTH + WINDS * WIND_POINTS) * 2 * THREAD, 0, [4, 4]);
  const bubbles = live((MOST_AIR + PEARLS) * 8, 1, [4, 4]);
  const pixels = [Math.round(area.width * px), Math.round(area.height * px)];

  const wide = [240, Math.max(60, Math.round((240 * s.height) / s.width))];
  const target = (unit: number, size: readonly number[], wrap: number, mips: boolean) =>
    store.texture(unit, wrap, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null), mips);
  const wideAt = target(U_WIDE, wide, gl.CLAMP_TO_EDGE, false);
  const roundAt = target(U_ROUND, ROUND_SIZE, gl.REPEAT, true);
  const frame = gl.createFramebuffer();
  const into = (texture: WebGLTexture | null, size: readonly number[]) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, size[0], size[1]);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  };
  into(wideAt, wide);
  bind(WIDE, { uPixels: wide, uTight: tight ? 1 : 0 });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const tipsNow = () => TIPS.map((t) => pose.at(t));
  let before = tipsNow();

  const draw = () => {
    const [boss, peak, end] = [pose.at([0, 0, 0]), pose.at(TIPS[0]), pose.at([0, -3.6, 0])];
    const shared = {
      uEye: [...seat.eye, 0], uPixels: pixels, uTight: tight ? 1 : 0, uSea: sea, uWide: U_WIDE, uRound: U_ROUND, uAxis: [end[0], end[1], boss[0], boss[1]],
      uPeak: [peak[0], peak[1], seat.unit * 0.62, clamp(run.tips * 0.6 + run.all * 0.7 + run.much * 0.25, 0, 1)],
    };
    into(roundAt, ROUND_SIZE);
    bind(ROUND, { uPixels: ROUND_SIZE, uSea: sea, uCharge: run.all + run.tips * 0.5 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0 + U_ROUND);
    gl.bindTexture(gl.TEXTURE_2D, roundAt);
    gl.generateMipmap(gl.TEXTURE_2D);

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
    flat(WATER, { ...shared, uWind: wind * (1 + 0.5 * column), uCall: calls.flatMap((c) => [c.x, c.y, c.r, c.much]) });

    const [m, home] = [pose.turn(), pose.home()];
    bind(GOLD, { ...shared, uTurnX: m.slice(0, 3), uTurnY: m.slice(3, 6), uTurnZ: m.slice(6, 9), uHome: home, uUnit: pose.unit, uRun: [run.at, run.much, run.tips, run.all] });
    gl.bindVertexArray(body);
    gl.drawElements(gl.TRIANGLES, shape.order.length, gl.UNSIGNED_INT, 0);

    gl.depthMask(false);
    drawThreads(shared, home);
    flat(TITLE, { ...shared, uGild: gild });
    drawBubbles(shared, m, home);
    gl.depthMask(true);
  };

  const drawThreads = (shared: Parameters<typeof bind>[1], home: readonly number[]) => {
    const strips: [number, number][] = [];
    let n = 0;
    const put = (joints: readonly Joint[], warm: number, seed: number) => {
      if (joints.length < 3) return;
      const made = ribbon(threads.data, n, joints, warm, seed);
      strips.push([n, made]);
      n += made;
    };
    wakes.forEach((w, i) => {
      if (w.joints.some((j) => j.much > 0.012)) put(rounded(w.joints, SMOOTH), 0, -0.13 - i * 0.31);
    });
    if (wind > 0.01) {
      const [t, unit] = [pose.turn(), pose.unit];
      for (let i = 0; i < WINDS; i++) {
        const joints = Array.from({ length: WIND_POINTS }, (_, k): Joint => {
          const along = k / (WIND_POINTS - 1);
          const own = windAt(i, along, windTurn, column);
          const w = [0, 1, 2].map((c) => home[c] + (t[c] * own[0] + t[3 + c] * own[1] + t[6 + c] * own[2]) * unit);
          const p = seenFrom(seat.eye, [w[0], w[1], w[2]]);
          return { x: p[0], y: p[1], z: p[2], wide: (8 + 5 * Math.sin(i * 2.2) + 6 * column) * u * (0.6 + 0.6 * Math.sin(Math.PI * along)), much: wind * Math.sin(Math.PI * along) ** 0.7 * (0.55 + 0.45 * Math.sin(i * 1.9)) };
        });
        put(joints, 0.25 + 0.55 * run.tips, i / WINDS);
      }
    }
    if (!n) return;
    bind(THREADS, shared);
    threads.use(n * THREAD);
    for (const [from, count] of strips) gl.drawArrays(gl.TRIANGLE_STRIP, from, count);
  };

  const drawBubbles = (shared: Parameters<typeof bind>[1], t: readonly number[], home: readonly number[]) => {
    let n = 0;
    const unit = pose.unit;
    for (let i = 0; i < pearls.n; i++) {
      const r = pearls.size[i];
      if (r < 0.3) continue;
      const o = i * 6;
      // It sits on the skin: its middle a little out along the normal.
      const own = [0, 1, 2].map((c) => sits[o + c] + (sits[o + 3 + c] * r * 0.7) / unit);
      const w = [0, 1, 2].map((c) => home[c] + (t[c] * own[0] + t[3 + c] * own[1] + t[6 + c] * own[2]) * unit);
      const p = seenFrom(seat.eye, [w[0], w[1], w[2]]);
      const fade = Math.exp(Math.min(0, p[2]) / 300);
      bubbles.data.set([p[0], p[1], p[2] + 2, r * Math.min(1.2, u), 0.95 * fade, 0, 0, 0.4], n++ * 8);
    }
    for (const b of air.list) {
      if (b.age < 0) continue;
      const wobble = b.r > 3 ? 0.13 * Math.sin(b.age * 11 + b.sway) : 0;
      bubbles.data.set([b.x, b.y, b.z, b.r * Math.min(1, b.age * 9 + 0.3), Math.min(1, (b.life - b.age) * 2), 0.08 * Math.min(1, b.r / 5) + wobble, 0.3 * Math.sin(b.age * 4 + b.sway), 0], n++ * 8);
    }
    if (!n) return;
    bind(BUBBLES, shared);
    bubbles.use(n * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };

  const ringFrom = (x: number, y: number, much: number, reach: number, seconds: number) => {
    const c = calls[turn++ % 3];
    time.over(seconds, (k) => Object.assign(c, { x, y, r: reach * (1 - (1 - k) ** 1.7), much: much * Math.min(1, k * 12) * (1 - k) ** 1.2 }));
  };
  const shakeOff = (share: number, speed: number) => {
    const [t, home, unit] = [pose.turn(), pose.home(), pose.unit];
    pearls.shake(share, (i, r) => {
      const o = i * 6;
      const w = [0, 1, 2].map((c) => home[c] + (t[c] * sits[o] + t[3 + c] * sits[o + 1] + t[6 + c] * sits[o + 2]) * unit);
      const p = seenFrom(seat.eye, [w[0], w[1], w[2]]);
      air.burst({ n: 1, x: p[0], y: p[1], z: p[2], wide: 1, speed, angle: rng() * 6.28, spread: 0.4, size: [r * u, r * 1.3 * u] });
    });
  };
  const lightDown = (much: number, seconds: number, delay = 0) =>
    time.over(seconds, (k) => Object.assign(run, { at: 1.1 - 4.6 * k ** 1.15, much: k < 1 ? much * Math.min(1, k * 8) * (1 - k) ** 0.5 : 0 }), delay);

  const strike = (x: number, y: number, hard: number) => {
    pose.aim(x, y, 1);
    hand.since = -0.9;
    const from = ++flow;
    const seconds = 1.7;
    time.over(seconds, (k) => {
      if (flow === from) pose.push = thrust(k) * hard;
    });
    const at = seconds * HIT;
    time.after(at, () => {
      const [peak] = tipsNow();
      ringFrom(x, y, hard, (s.phone ? 420 : 1150) * Math.max(0.8, u), 1.9);
      run.tips = Math.max(run.tips, 0.75 * hard);
      const away = Math.atan2(peak[1] - before[0][1] - 1, peak[0] - before[0][0]);
      for (const p of tipsNow()) air.burst({ n: Math.round(13 * hard), x: p[0], y: p[1], z: p[2] + 20, wide: 9 * u, speed: 330 * u, angle: away || -Math.PI / 2, spread: 1.1, size: [0.7 * u, 6.5 * u] });
      air.burst({ n: Math.round(20 * hard), x, y, z: 60, wide: 20 * u, speed: 190 * u, angle: -Math.PI / 2, spread: 2.6, size: [0.7 * u, 6 * u] });
      shakeOff(0.75, 60 * u);
    });
    lightDown(0.95 * hard, 1.25, at + 0.04);
  };

  /** Upright behind the title, once round itself, all water with it; then it strikes and the letters are gold. */
  const summon = () => {
    const from = ++flow;
    calling = 1;
    pose.rest();
    pose.push = 0;
    const ease = (k: number) => k * k * (3 - 2 * k);
    const mine = (set: (k: number) => void) => (k: number) => {
      if (flow === from) set(k);
    };
    time.over(1.5, mine((k) => (pose.call = ease(k))));
    time.over(3.1, (k) => (pose.whirl = k < 1 ? Math.PI * 4 * ease(k) : 0));
    time.over(2.5, mine((k) => (column = ease(k))), 0.3);
    time.over(2.3, (k) => (run.all = 0.75 * k * k), 0.6);
    time.after(3.0, () => {
      const p = pose.at([0, 0.6, 0]);
      ringFrom(p[0], p[1], 1.25, (s.phone ? 460 : 1300) * Math.max(0.8, u), 2.3);
      time.after(0.45, () => ringFrom(p[0], p[1], 0.7, (s.phone ? 420 : 1100) * Math.max(0.8, u), 2.2));
      shakeOff(1, 90 * u);
      for (let i = 0; i < 5; i++) time.after(i * 0.09, () => air.burst({ n: 22, x: p[0], y: p[1] + (i - 1) * 70 * u, z: 30, wide: 120 * u, speed: 260 * u, angle: -Math.PI / 2, spread: 3, size: [0.8 * u, 7.5 * u] }));
    });
    time.over(1.4, mine((k) => (pose.push = 0.3 * Math.sin(Math.PI * k) * (1 - k))), 2.9);
    lightDown(1.2, 1.5, 3.05);
    time.over(0.7, (k) => (gild = k), 2.6);
    time.over(2.2, (k) => (run.all = 0.75 * (1 - k) ** 1.5), 3.1);
    time.over(1.9, mine((k) => (column = 1 - ease(k))), 3.3);
    time.over(2.4, (k) => (gild = 1 - ease(k)), 4.3);
    time.over(2.2, (k) => {
      if (flow === from) pose.call = 1 - ease(k);
      if (k === 1) calling = 0;
    }, 4.5);
  };

  return {
    hover: (p) => {
      if (p.y > s.height + 30 || p.y < -30) return false;
      Object.assign(hand, { x: p.x, y: p.y, since: Math.min(hand.since, 0) });
      const fast = Math.hypot(p.vx, p.vy);
      if (!calling) pose.pull(p.x, p.y, clamp(p.vx, -1600, 1600) * 0.016, clamp(p.vy, -1600, 1600) * 0.016);
      if (fast > 700 && rng() < 0.3) air.burst({ n: 1, x: p.x, y: p.y, z: 40, wide: 6, speed: 60, angle: rng() * 6.28, spread: 1, size: [0.8 * u, 3.4 * u] });
      return true;
    },
    stroke: ({ from, to, speed }) => {
      Object.assign(hand, { x: to.x, y: to.y, since: 0, stroke: 0 });
      if (!calling) pose.pull(to.x, to.y, (to.x - from.x) * 2.4, (to.y - from.y) * 2.4);
      if (rng() < 0.4) air.burst({ n: 1 + Math.round(clamp(speed / 1500, 0, 1) * 2), x: to.x, y: to.y, z: 50, wide: 9 * u, speed: 70, angle: rng() * 6.28, spread: 1, size: [0.8 * u, 4.6 * u] });
    },
    click: (go, x, y) => {
      if (calling) strike(x, y, 0.5);
      else if (go < 3) strike(x, y, go === 1 ? 1 : 1.15);
      else summon();
    },
    alone: (nth) => {
      // It turns slowly in the current and a light goes down it.
      const way = nth % 2 ? 1 : -1;
      const from = ++flow;
      time.over(5.2, (k) => {
        if (flow !== from || hand.since < 1.4) return;
        const wave = Math.sin(Math.PI * k);
        Object.assign(pose.goal, { lean: way * 0.06 * wave, tip: 0.07 * wave, spin: -way * 0.85 * wave });
      });
      lightDown(0.5, 2.6, 0.7);
      time.over(4.5, (k) => (windGoal = k < 1 ? 0.32 * Math.sin(Math.PI * k) ** 2 : 0), 0.4);
      for (let i = 0; i < 9; i++) time.after(0.3 + i * 0.32, () => shakeOff(0.035, 16));
    },
    step: (dt) => {
      hand.since += dt;
      hand.stroke += dt;
      const holds = grip.down && hand.stroke > 0.2 && performance.now() - grip.since > 220 && !calling;
      if (holds) {
        hand.since = 0;
        windGoal = 1;
        run.tips = Math.min(1, run.tips + dt * 0.8);
        if (rng() < dt * 16) air.burst({ n: 1, ...spot(pose.at([rng() - 0.5, rng(), 0])), wide: 30 * u, speed: 30, angle: -1.57, spread: 1, size: [0.7 * u, 3 * u] });
      } else if (hand.since < 3) windGoal = 0;
      if (!calling) {
        if (hand.since >= 0 && hand.since < 1.3) pose.aim(hand.x, hand.y, 0.55);
        else if (hand.since >= 1.3 && hand.since < 1.3 + dt * 2) pose.rest();
      }
      const goal = Math.max(windGoal, calling ? Math.max(column, pose.call * 0.8) : 0);
      wind += (goal - wind) * (1 - Math.exp(-dt * (goal > wind ? 1.9 : 1.5)));
      if (goal < 1e-3 && wind < 0.012) wind = 0;
      windTurn += dt * (1.2 + 5.2 * wind + 2.5 * column);
      if (!holds) run.tips = run.tips > 0.01 ? run.tips * Math.exp(-dt * 1.7) : 0;

      let busy = pose.step(dt) || holds || wind > 0 || run.tips > 0 || calling > 0 || hand.since < 1.4;
      const now = tipsNow();
      now.forEach((p, i) => {
        const speed = Math.hypot(p[0] - before[i][0], p[1] - before[i][1]) / Math.max(dt, 1e-3);
        if (wakes[i].step(dt, p, speed / u, u)) busy = true;
        if (speed > 420 * u && rng() < 0.25) air.burst({ n: 1, x: p[0], y: p[1], z: p[2], wide: 3, speed: 24, angle: -1.57, spread: 1.4, size: [0.6 * u, 2.6 * u] });
      });
      before = now;
      const centre = pose.at([0, 0.4, 0]);
      const swirl = (b: { x: number; y: number; z: number }): readonly [number, number] => {
        if (wind < 0.05) return [0, 0];
        const [dx, dy] = [b.x - centre[0], b.y - centre[1]];
        const near = wind * Math.exp(-(dx * dx + dy * dy) / (260 * u * (1 + column)) ** 2);
        return [-dy * near * 1.1 - dx * near * 0.7, dx * near * 0.5 - 60 * near * column];
      };
      if (air.step(dt, swirl)) busy = true;
      if (pearls.step(dt)) busy = true;
      pace += ((busy ? 1 : 0) - pace) * (1 - Math.exp(-dt * 2.4));
      if (!busy && pace < 0.03) pace = 0;
      sea += pace * dt * 2;
      return busy || pace > 0;
    },
    draw,
  };
}

const spot = (p: readonly number[]) => ({ x: p[0], y: p[1], z: p[2] + 20 });

export const TRIDENT: HostSpec = {
  id: "gold-trident",
  picture: "qkOw5IZXESOiRH4wzdIYJlBZiCp",
  // Him with his rock and the staff he holds.
  people: [
    [0.356, 0.225], [0.364, 0.217], [0.3705, 0.21], [0.3705, 0], [0.382, 0], [0.383, 0.234], [0.391, 0.24], [0.392, 0.28], [0.386, 0.3], [0.385, 0.37], [0.4, 0.365], [0.42, 0.345], [0.43, 0.3], [0.437, 0.26], [0.442, 0.22],
    [0.46, 0.2], [0.482, 0.192], [0.5, 0.198], [0.512, 0.215], [0.53, 0.225], [0.55, 0.235], [0.565, 0.262], [0.566, 0.3], [0.556, 0.333], [0.575, 0.36], [0.581, 0.41], [0.59, 0.45],
    [0.59, 0.52], [0.584, 0.55], [0.6, 0.59], [0.604, 0.64], [0.602, 0.67], [0.584, 0.7], [0.584, 0.77], [0.576, 0.79], [0.586, 0.81], [0.59, 0.85], [0.594, 0.9], [0.62, 0.95], [0.64, 1],
    [0.333, 1], [0.34, 0.96], [0.37, 0.965], [0.373, 0.9], [0.373, 0.78], [0.36, 0.72], [0.36, 0.69], [0.373, 0.64], [0.373, 0.448], [0.35, 0.44], [0.345, 0.42], [0.35, 0.37], [0.357, 0.33], [0.36, 0.28],
  ],
  letters: "mine",
  alone: [0.5, 28, 38],
  programs: [[SCREEN_VERT, WIDE_FRAG], [SCREEN_VERT, ROUND_FRAG], [SCREEN_VERT, WATER_FRAG], [GOLD_VERT, GOLD_FRAG], [SCREEN_VERT, TITLE_FRAG], [THREAD_VERT, THREAD_FRAG], [BUBBLE_VERT, BUBBLE_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
