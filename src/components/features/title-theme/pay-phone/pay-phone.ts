/** Better CALL Saul: he is on the phone, and the old payphone beside him rings. */
import { clamp, type Point } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { SCREEN_VERT, type Values } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import type { Move } from "../nailed-door/aside";
import { LAND, LOOKS } from "./looks.glsl";
import { buildPhone, Coin, CORD, CUP, HOOK, KEY_HALF, keyAt, Line, SHADES, SLOT, TURNED } from "./phone";
import { bone, Camera, Dust, LiveMesh, meshOf, moved, Solid, sunView, Yard, type Eye, type Three } from "./solid";
import { DUST_FRAG, DUST_VERT, FLAT_FRAG, FLAT_VERT, SOLID_VERT } from "./solid.glsl";

const smooth = (k: number) => k * k * (3 - 2 * k);
const [FLAT, GROUND, SOLID, DUST] = [0, 1, 2, 3];
const SUN: Three = [-0.8, 0.62, 0.2];

/** On the still's own concrete, as big as the man beside it; on phones a little bigger. */
export function placePhone(s: Pick<SurfaceScene, "still" | "phone">): Eye {
  const { still: b, phone } = s;
  return {
    f: 1.165 * b.width,
    scale: (phone ? 0.248 : 0.246) * b.width,
    foot: { x: b.left + (phone ? 0.2 : 0.25) * b.width, y: b.top + (phone ? 0.88 : 0.897) * b.height },
    horizon: b.top + 0.5 * b.height,
    middle: b.left + b.width / 2,
  };
}

function build(room: Room): Body {
  const { scene: s, px, rng, time, now } = room;
  const eye = placePhone(s);
  const cam = new Camera(eye);
  const yard = new Yard(room, { flat: FLAT, ground: GROUND, solid: SOLID, dust: DUST });
  const phone = meshOf(room, buildPhone());
  const loose = new LiveMesh(room, 9000);
  const line = new Line();
  const dust = new Dust(rng);
  const sun = sunView(SUN, [0.5, 0.75, -0.25], 1.75);
  let coins: Coin[] = [];

  // The post is a stiff spring: it leans, it trembles.
  let [lean, leaning, nod, nodding] = [0, 0, 0, 0];
  let [ringing, lamp, lampTo, trembling, jump] = [0, 0, 0, 0, 0];
  const keys = new Array<number>(16).fill(0);
  const pressed = new Array<number>(16).fill(0);
  const waves = [0, 0, 0, 0];
  let turn = 0;
  let busy = false;
  let back: { from: number[][]; k: number } | null = null;
  let grip = -9;
  const root = () => bone([jump * 0.25, 0, 0], nod, TURNED + trembling * 0.35, lean + trembling);
  const middle = cam.see(moved(bone([0, 0, 0], 0, TURNED), [0, 1.35, 0.2]));
  const lampAt = cam.see(moved(bone([0, 0, 0], 0, TURNED), [0, 1.745, 0.34]));

  const wave = (much: number) => {
    const i = turn++ % 2;
    time.over(1.15, (k) => {
      waves[i * 2] = 60 * (eye.scale / 268) + k * 640;
      waves[i * 2 + 1] = much * (1 - k) ** 1.4 * Math.min(1, k * 8);
    });
  };
  const jolt = (much: number) => {
    leaning += (rng() < 0.5 ? -1 : 1) * 0.35 * much;
    nodding += 0.3 * much;
    if (!line.hooked) line.push((rng() - 0.5) * 0.5 * much, 0, 0.1);
  };
  /** Years of dust jump off its roof and edges. */
  const shed = (many: number) => {
    const b = root();
    for (let i = 0; i < many; i++) {
      const at = moved(b, [(rng() - 0.5) * 0.66, 1.83, 0.36 * rng() - 0.02]);
      const grain = rng() < 0.5;
      dust.add(at, [(rng() - 0.6) * 0.5, (grain ? 0.5 : 0.2) + 0.5 * rng(), (rng() - 0.3) * 0.4], grain ? 0.0028 + 0.003 * rng() : 0.05 + 0.09 * rng(), 1.4, grain);
    }
  };
  /** One ring: `long` seconds of bell. */
  const ring = (long: number, after = 0, hard = 1) => {
    time.after(after, () => {
      shed(16 * hard);
      wave(11 * hard);
      lampTo = 1;
    });
    time.after(after + 0.5, () => wave(9 * hard));
    time.over(long, (k) => (ringing = k < 1 ? hard * Math.min(1, k * 14) * (1 - smooth(clamp((k - 0.8) / 0.2, 0, 1))) : 0), after);
    time.after(after + long * 0.8, () => (lampTo = 0));
  };
  const press = (n: number) => {
    pressed[n] = 1;
    time.after(0.16, () => (pressed[n] = 0));
    jolt(0.12);
  };
  const drop = (x: number) => {
    if (!line.hooked) return;
    line.drop(x < middle.x ? 1 : -1);
    jolt(0.6);
  };
  const hangUp = () => {
    if (line.hooked || back) return;
    line.held = null;
    back = { from: [line.p[line.p.length - 2], line.p[line.p.length - 1]].map((p) => [...p]), k: 0 };
  };
  const cupOut = (hard = 1, big = 1) => {
    const b = root();
    const side = bone([0, 0, 0], 0, TURNED);
    const out = moved(side, [(rng() - 0.5) * 0.95 * hard, 0.35 * rng() * hard, (0.35 + 0.45 * rng()) * (0.6 + 0.4 * hard)]);
    coins.push(new Coin(moved(b, [CUP[0], CUP[1], CUP[2] + 0.02]), [...out], big, rng));
    if (coins.length > 46) coins.shift();
  };
  /** A coin flies in, falls through all of it, and out again. */
  const coinIn = (x: number, y: number) => {
    const from = cam.onPlane(x, y, 0.75);
    const goal = moved(root(), SLOT);
    const c = new Coin(from, [0, 0, 0], 2.1, rng);
    coins.push(c);
    time.over(0.5, (k) => {
      const e = smooth(k);
      for (let i = 0; i < 3; i++) c.p[i] = from[i] + (goal[i] - from[i]) * e + (i === 1 ? 0.22 * Math.sin(Math.PI * k) : 0);
      [c.v[0], c.v[1], c.v[2]] = [0, 0, 0];
      c.lean = k * 9;
      c.heading = TURNED + Math.PI / 2 + (1 - e) * 2;
      if (k >= 1) c.gone = 1;
    });
    for (const at of [0.52, 0.66, 0.84, 1.0]) time.after(at, () => jolt(0.22));
    time.after(1.12, () => cupOut(0.7, 2.1));
  };
  /** The money rolls to his briefcase. */
  const payOut = () => {
    const to = { x: s.still.left + 0.345 * s.still.width, y: s.still.top + 0.872 * s.still.height };
    const goal = cam.onGround(to.x, to.y);
    coins.forEach((c, i) => time.after(0.045 * i + 0.25 * rng(), () => (c.goal = [goal[0], 0, goal[2] + (rng() - 0.5) * 0.08])));
  };
  const jackpot = () => {
    busy = true;
    drop(0);
    ring(1.1, 0, 1.5);
    ring(1.1, 1.35, 1.7);
    ring(1.5, 2.7, 2);
    for (let i = 0; i < 12; i++) time.after(0.2 + i * 0.09, () => press([3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 8, 11][i]));
    for (let i = 0; i < 40; i++) time.after(0.9 + 3.0 * (i / 40) ** 0.8, () => cupOut(0.7 + 0.9 * rng(), 1.9 + 0.5 * rng()));
    time.after(4.35, hangUp);
    time.after(5.7, payOut);
    time.after(6.2, () => (busy = false));
  };

  /** The pointer on the phone's face: its own metres. */
  const onFace = (x: number, y: number): Point => {
    const c = cam.see(moved(bone([0, 0, 0], 0, TURNED), [0, 1.3, 0.21]));
    return { x: (x - c.x) / (c.scale * Math.cos(TURNED)), y: 1.3 - (y - c.y) / c.scale };
  };
  const keyUnder = (x: number, y: number): number => {
    const q = onFace(x, y);
    for (let n = 0; n < 12; n++) if (Math.abs(q.x - keyAt(n)[0]) < KEY_HALF * 1.2 && Math.abs(q.y - keyAt(n)[1]) < KEY_HALF * 1.1) return n;
    return -1;
  };
  const receiverAt = (): Point => {
    const [a, b] = [line.p[line.p.length - 2], line.p[line.p.length - 1]];
    return cam.see(moved(root(), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]));
  };
  const nearReceiver = (x: number, y: number) => {
    const r = receiverAt();
    return Math.hypot((x - r.x) * 1.4, y - r.y) < Math.max(26, 0.2 * eye.scale);
  };
  const face = moved(bone([0, 0, 0], 0, TURNED), [0, 0, 0.36])[2];
  const toOwn = (x: number, y: number): Three => {
    const p = cam.onPlane(x, y, face);
    const [c, n] = [Math.cos(TURNED), Math.sin(TURNED)];
    return [c * p[0] - n * p[2], p[1], Math.max(0.27, n * p[0] + c * p[2])];
  };

  return {
    click(go, x, y) {
      wave(4);
      const k = keyUnder(x, y);
      if (k >= 0) press(k);
      if (busy) return cupOut(1, 2);
      if (go === 1) {
        coinIn(x, y);
        if (nearReceiver(x, y)) drop(x);
      } else if (go === 2) {
        coinIn(x, y);
        if (line.hooked) drop(x);
        else line.push(1.1, 0.5, 0);
      } else jackpot();
    },
    stroke({ from, to, speed }) {
      const strong = clamp(speed / 1500, 0.1, 1);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const k = keyUnder(to.x, to.y);
      if (k >= 0) press(k);
      if (now() - grip < 0.2 || nearReceiver(to.x, to.y) || nearReceiver(from.x, from.y)) {
        if (!back) {
          if (line.hooked) drop(from.x);
          grip = now();
          line.held = toOwn(to.x, to.y + 0.1 * eye.scale);
        }
      }
      // The post gives way to a push; what stands loose on the ground flies along.
      const close = Math.exp(-(((to.x - middle.x) / (0.55 * eye.scale)) ** 2)) * (to.y < eye.foot.y ? 1 : 0.4);
      leaning = clamp(leaning - (dx / eye.scale) * 1.6 * close * strong, -0.9, 0.9);
      if (close * strong > 0.35) {
        shed(2);
        if (strong > 0.55) drop(from.x);
      }
      const y = clamp(to.y, eye.horizon + 0.5 * eye.scale, s.still.top + 0.93 * s.still.height);
      // Never before him.
      const g = cam.onGround(Math.min(to.x, s.still.left + 0.3 * s.still.width), y);
      const many = 1 + Math.round(strong * 3);
      for (let i = 0; i < many; i++) dust.add([g[0] - (dx / eye.scale) * rng(), 0.03 + 0.1 * rng(), g[2]], [(dx / eye.scale) * 9 * strong, 0.25 + 0.5 * rng() * strong, (dy / eye.scale) * -2], 0.07 + 0.13 * rng(), 1.3);
      if (!line.hooked && !line.held) line.push((dx / eye.scale) * 0.8 * close, 0, 0);
    },
    alone(n) {
      if (busy) return;
      ring(1.5, 0.35);
      ring(1.5, 2.35);
      // Now and then somebody dials who is not there.
      if (n > 1) [4, 9, 2, 6, 7].forEach((key, i) => time.after(4.2 + i * 0.2, () => press(key)));
      if (!line.hooked) time.after(1.2, hangUp);
    },
    step(dt) {
      if (line.held && now() - grip > 0.22) line.held = null;
      if (back) {
        back.k = Math.min(1, back.k + dt / 0.42);
        const e = smooth(back.k);
        const home = [[HOOK[0], HOOK[1] - 0.16, HOOK[2]], [HOOK[0], HOOK[1] + 0.15, HOOK[2]]];
        const n = line.p.length - 2;
        for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) line.p[n + i][k] = back.from[i][k] + (home[i][k] - back.from[i][k]) * e + (k === 2 ? 0.1 * Math.sin(Math.PI * e) : 0);
        line.twist *= 1 - e;
        if (back.k >= 1) {
          line.hang();
          back = null;
          jolt(1.6);
          shed(14);
          wave(6);
        }
      }
      const swings = line.step(dt);
      for (let left = dt; left > 0; left -= 1 / 240) {
        const t = Math.min(left, 1 / 240);
        leaning += (-lean * 620 - leaning * 7) * t;
        lean += leaning * t;
        nodding += (-nod * 780 - nodding * 9) * t;
        nod += nodding * t;
      }
      const clock = now();
      trembling = ringing * 0.011 * Math.sin(clock * 118);
      jump = ringing * 0.012 * Math.sin(clock * 97 + 1);
      lamp += (lampTo - lamp) * (1 - Math.exp(-dt * (lampTo ? 13 : 7)));
      if (Math.abs(lampTo - lamp) < 0.004) lamp = lampTo;
      let alive = ringing > 0 || Math.abs(leaning) + Math.abs(lean) + Math.abs(nodding) > 0.002 || swings || back !== null || lamp !== lampTo;
      for (let i = 0; i < 12; i++) {
        keys[i] += (pressed[i] - keys[i]) * (1 - Math.exp(-dt * (pressed[i] ? 60 : 16)));
        if (keys[i] < 0.01 && !pressed[i]) keys[i] = 0;
        else alive = true;
      }
      for (const c of coins) if (c.step(dt)) alive = true;
      coins = coins.filter((c) => !c.gone);
      if (dust.step(dt)) alive = true;
      return alive || waves[1] + waves[3] > 0;
    },
    draw() {
      const b = root();
      const lift = ringing * 0.02 * Math.abs(Math.sin(now() * 61));
      const solid = new Solid();
      const way = line.cord(b, line.hooked ? lift : 0);
      solid.bar(way, 0.0088, CORD, 2, 7, 44);
      for (const c of coins) c.into(solid);
      loose.write(solid);
      const boxes = SHADES.flatMap(([c, h], i) => (!line.hooked && i >= 7 && i <= 9 ? [0, -9, 0, 0, 0.01, 0.01, 0.01, 0] : [...c, 0, ...h, 0]));
      const [m, k] = [s.still, eye.scale / 268];
      const values: Values = {
        ...cam.values, ...sun, uPxl: px, uRoot: b, uBone: [...b, ...line.bone(b, line.hooked ? lift : 0), ...bone([0, 0, 0]), ...bone([0, 0, 0]), ...bone([0, 0, 0]), ...bone([0, 0, 0])], uKeys: keys, uBox: boxes,
        uSunC: [2.9, 2.55, 2.05], uSkyC: [0.42, 0.62, 0.78], uGroundC: [0.36, 0.33, 0.27], uDustC: [0.46, 0.4, 0.31], uLamp: lamp,
        uRing: [middle.x, middle.y, 26 + 16 * k, 0], uWaves: waves, uShakeT: [ringing * 1.6 * Math.sin(now() * 108), ringing * 1.1 * Math.sin(now() * 91)],
        uKeep: [m.left + 0.27 * m.width, m.left + 0.335 * m.width], uDraw: [m.left + 0.6 * m.width, m.left + 0.8 * m.width], uLampAt: [lampAt.x, lampAt.y, 0.75 * eye.scale, 0],
      };
      yard.draw([phone, loose], values, dust);
    },
  };
}

/** Between phone and desktop the title would stand on him: the still goes to the right, our land takes its place. */
export function besideTitle(hero: { width: number; height: number }, still: { left: number; top: number; width: number; height: number }, titleRight: number): Move {
  const left = Math.max(still.left, Math.min(hero.width * 0.62, titleRight + 0.13 * still.width) - 0.25 * still.width);
  return { left, top: still.top, scale: 1 };
}

export const PAY_PHONE: HostSpec = {
  id: "pay-phone",
  picture: "9pySevXt9Q6c5p0ZQ8DLftlzR78",
  // Briefcase, he, his car.
  people: [
    [0.313, 0.73], [0.35, 0.7], [0.392, 0.7], [0.4, 0.71], [0.42, 0.55], [0.43, 0.41], [0.383, 0.3], [0.395, 0.21], [0.43, 0.15], [0.445, 0.08], [0.47, 0.065], [0.5, 0.11], [0.5, 0.19], [0.552, 0.25], [0.56, 0.32], [0.62, 0.34], [0.72, 0.45],
    [0.85, 0.5], [0.91, 0.6], [0.89, 0.72], [0.84, 0.79], [0.56, 0.8], [0.53, 0.88], [0.46, 0.83], [0.445, 0.89], [0.4, 0.935], [0.36, 0.915], [0.395, 0.86], [0.315, 0.88],
  ],
  letters: "mine",
  alone: [0.3, 22, 33],
  programs: [[FLAT_VERT, FLAT_FRAG], [SCREEN_VERT, LAND], [SOLID_VERT, LOOKS], [DUST_VERT, DUST_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.phone ? Math.min(s.height, Math.max(s.still.top + s.still.height, s.ink.top + s.ink.height + 30)) : s.height }),
  build,
};
