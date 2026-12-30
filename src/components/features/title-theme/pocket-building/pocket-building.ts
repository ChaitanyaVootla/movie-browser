/** Ant-Man and the Wasp: a whole office building as hand luggage, beside them on the ground where popcorn is as big as they are. */
import { clamp, type Point } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import type { Move } from "../nailed-door/aside";
import { bone, Camera, Dust, join, meshOf, moved, sunView, Yard, type Eye, type Three } from "../pay-phone/solid";
import { DUST_FRAG, DUST_VERT, FLAT_FRAG, FLAT_VERT, SOLID_VERT } from "../pay-phone/solid.glsl";
import { SCREEN_VERT, type Values } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { buildCase, Case, SHADES, TURN, WHEEL, WHEELS, windowAt } from "./building";
import { LAND, LOOKS, TITLE } from "./looks.glsl";

const smooth = (k: number) => k * k * (3 - 2 * k);
const springy = (k: number) => 1 - Math.exp(-6.5 * k) * Math.cos(9.5 * k) * (1 - k);
const [FLAT, GROUND, SOLID, DUST, LETTERS] = [0, 1, 2, 3, 4];
/** Low, from behind them on the right, as in the still. */
const SUN: Three = [0.8, 0.44, -0.5];
const NARROW = 1100;

/** On the still's own ground, just before its popcorn; between phone and desktop a little behind it. */
export function placeCase(s: Pick<SurfaceScene, "still" | "phone" | "width">): Eye {
  const { still: b, phone } = s;
  return {
    f: 1.2 * b.width,
    scale: 0.417 * b.width,
    foot: { x: b.left + (phone ? 0.135 : s.width < NARROW ? 0.2 : 0.118) * b.width, y: b.top + 0.905 * b.height },
    horizon: b.top + 0.856 * b.height,
    middle: b.left + 0.4 * b.width,
  };
}

interface Stand {
  size: number;
  at: Three;
}

function build(room: Room): Body {
  const { gl, scene: s, px, rng, time, now } = room;
  const eye = placeCase(s);
  const cam = new Camera(eye);
  const yard = new Yard(room, { flat: FLAT, ground: GROUND, solid: SOLID, dust: DUST });
  const mesh = meshOf(room, buildCase());
  const dust = new Dust(rng);
  const body = new Case();
  const boxes = Array.from({ length: 14 }, (_, i) => SHADES[i] ?? [[0, -9, 0], [0.01, 0.01, 0.01]]).flatMap(([c, h]) => [...c, 0, ...h, 0]);
  const lit = Array.from({ length: 48 }, () => (rng() < 0.58 ? 0.8 + 0.3 * rng() : 0));
  const wanted = [...lit];

  const turned = (x: number, z: number): Point => ({ x: Math.cos(TURN) * x + Math.sin(TURN) * z, y: -Math.sin(TURN) * x + Math.cos(TURN) * z });
  /** `size` times as big, so far away, with its own place (x, z) at a page's x. */
  const stand = (size: number, z: number, own: readonly [number, number], x: number): Stand => {
    const o = turned(own[0] * size, own[1] * size);
    return { size, at: [cam.onPlane(x, 0, z + o.y)[0] - o.x, 0, z] };
  };
  const { still: m, ink } = s;
  const HUGE = stand(5.6, -1.55, [0.235, -0.14], m.left + (s.phone ? 0.44 : 0.4) * m.width);
  const GIANT = stand(10, -3.1, [WHEELS[1][0], WHEELS[1][2]], m.left + (s.phone ? 0.02 : s.width < NARROW ? 0.06 : -0.02) * m.width);
  const TINY: Stand = { size: 0.17, at: [0, 0, 0.1] };
  let to: Stand = HUGE;
  /** 0 = a case, 1 = as `to` says. */
  let grown = 0;
  let handle = 0;
  let wind = 0;
  let busy = false;
  let grip = -9;
  const middle = { x: ink.left + ink.width / 2, y: ink.top + ink.height / 2 };
  const title = { x: middle.x, y: middle.y, k: 1, turn: 0 };
  let shrunk = 0;
  let drift = 0;
  /** Where the light begins to fall. */
  const light = eye.foot.x + 0.36 * eye.scale;
  /** Popcorn far out of focus: x and z on the ground, radius, css px of blur. */
  const crumbs = ([[eye.foot.x - 0.4 * eye.scale, -1.3, 0.175, 5], [eye.foot.x - 0.86 * eye.scale, -4.6, 0.28, 8], [0.01 * eye.scale, 0.7, 0.14, 22]] as const).flatMap(([x, z, r, soft]) => [cam.onPlane(x, 0, z)[0], z, r, soft * (eye.scale / 414)]);

  const size = () => Math.exp(Math.log(to.size) * grown);
  const place = (): Three => to.at.map((v) => v * clamp(grown, 0, 1.1)) as unknown as Three;
  const root = () => body.bone(place(), size());

  /** Dust and wind from under it, `hard` = 1 for a case put down. */
  const puff = (hard: number, many: number) => {
    const [b, k] = [root(), size()];
    for (let i = 0; i < many; i++) {
      const a = rng() * Math.PI * 2;
      const at = moved(b, [Math.cos(a) * 0.2, 0.01, Math.sin(a) * 0.13]);
      const grain = rng() < 0.45;
      const out = (0.25 + 0.7 * rng()) * hard * Math.sqrt(k);
      dust.add([at[0], 0.01, at[2]], [Math.cos(a - TURN) * out, (grain ? 0.6 + rng() : 0.12 + 0.2 * rng()) * Math.sqrt(hard), Math.sin(a - TURN) * out * 0.6], grain ? 0.0016 + 0.0022 * rng() : (0.028 + 0.05 * rng()) * Math.min(3.2, Math.sqrt(k)) * Math.sqrt(hard), 0.8 + 0.7 * rng(), grain);
    }
  };
  const gust = (hard: number, way = -1) => {
    time.over(0.9, (k) => (wind = k < 1 ? hard * way * (1 - k) ** 1.5 * Math.min(1, k * 9) : 0));
    for (let i = 0; i < 26 * hard; i++) dust.add([way * -0.2 + (rng() - 0.5) * 1.1, 0.02 + 0.5 * rng() ** 2, (rng() - 0.6) * 0.8], [way * (1 + 1.6 * rng()) * hard, 0.1 * rng(), 0.1], 0.03 + 0.06 * rng(), 0.7 + 0.5 * rng());
  };
  /** Lights go on or off, one by one. */
  const lights = (share: number, long: number, after = 0) => {
    for (let i = 0; i < 45; i++) if (rng() < share) time.after(after + long * rng(), () => (wanted[i] = wanted[i] > 0.3 ? 0 : 0.8 + 0.3 * rng()));
  };
  const change = (next: Stand, stay: number, up = 0.42) => {
    busy = true;
    to = next;
    body.hand = null;
    time.over(up, (k) => (grown = springy(k)));
    time.over(0.18, (k) => (handle = k));
    time.after(stay, () => {
      time.over(0.34, (k) => (grown = k < 1 ? 1 - smooth(k) * 1.0 : 0));
      time.after(0.3, () => {
        body.vy = 1.15;
        body.vt = -2.2;
        puff(1.2, 26);
      });
      time.over(0.3, (k) => (handle = 1 - springy(k)), 0.42);
      time.after(0.6, () => (busy = false));
    });
  };
  const huge = () => {
    change(HUGE, 1.75);
    puff(1.6, 40);
    gust(1);
    time.after(0.22, () => puff(1.3, 34));
    lights(0.5, 1.3, 0.2);
    time.after(1.8, () => gust(0.7, 1));
  };
  /** Down to a matchbox: it hops about, then is a case again. */
  const tiny = () => {
    change(TINY, 1.7, 0.3);
    puff(0.8, 16);
    for (const [at, vx] of [[0.42, -0.5], [0.8, 0.55], [1.2, -0.3]] as const) time.after(at, () => {
      body.vy = 3.4;
      body.vx = vx * 3;
      body.vt = vx * -9;
      dust.add(moved(root(), [0, 0.02, 0]), [0, 0.12, 0], 0.022, 0.6);
    });
  };
  /** Now the title is the small one. */
  const crumb = () => {
    const ground = eye.foot.y + (s.phone ? 2 : 1);
    const k1 = s.phone ? 0.2 : 0.21;
    const goal = { x: m.left + (s.phone ? 0.3 : s.width < NARROW ? 0.33 : 0.135) * m.width, y: ground - ink.height * k1 * 0.5 };
    change(GIANT, 3.3, 0.55);
    puff(1.7, 40);
    gust(1);
    lights(0.4, 2.4, 0.3);
    const jump = (long: number, high: number, after: number) => time.over(long, (k) => {
      title.y = goal.y - high * 4 * k * (1 - k);
      title.turn = 0.35 * Math.sin(k * Math.PI * 2) * Math.min(1, high / 20);
    }, after);
    time.over(0.62, (k) => {
      const e = smooth(k);
      shrunk = e;
      title.k = Math.exp(Math.log(k1) * e);
      title.x = middle.x + (goal.x - middle.x) * e;
      title.y = middle.y + (goal.y - middle.y) * e * e - 0.12 * m.height * Math.sin(Math.PI * k);
      title.turn = -Math.PI * 2 * e;
      if (k >= 1) title.turn = 0;
    }, 0.12);
    const at = cam.onGround(goal.x, ground);
    const knock = () => {
      for (let i = 0; i < 7; i++) dust.add([at[0] + (rng() - 0.5) * 0.12, 0.01, at[2]], [(rng() - 0.5) * 0.5, 0.15 + 0.2 * rng(), 0.05], 0.02 + 0.03 * rng(), 0.8);
    };
    jump(0.3, 16, 0.75);
    jump(0.2, 6, 1.06);
    time.after(0.74, knock);
    // The wheel comes nearer: the crumb jumps.
    time.after(1.5, () => {
      body.vx = 0.34;
      body.vt = 0.55;
    });
    time.after(1.95, () => puff(0.8, 20));
    jump(0.42, 34, 1.98);
    jump(0.24, 9, 2.41);
    time.after(2.4, knock);
    time.over(0.5, (k) => {
      const e = springy(k);
      shrunk = 1 - Math.min(1, e);
      title.k = Math.exp(Math.log(k1) * (1 - e));
      title.x = goal.x + (middle.x - goal.x) * Math.min(1, e);
      title.y = goal.y + (middle.y - goal.y) * Math.min(1, e);
      title.turn = 0.3 * Math.sin(Math.PI * k) * (1 - k);
      if (k >= 1) [title.x, title.y, title.k, title.turn, shrunk] = [middle.x, middle.y, 1, 0, 0];
    }, 3.35);
    time.after(3.4, () => gust(0.9, 1));
  };

  /** A page's place on the building's front, its own metres; null beside it. */
  const onFront = (x: number, y: number): Point | null => {
    const b = root();
    const [p, q] = [cam.onPlane(x, y, 1), cam.onPlane(x, y, -1)];
    const own = (w: Three): Three => {
      const d = [w[0] - b[3], w[1] - b[7], w[2] - b[11]];
      const k = 1 / (b[0] * b[0] + b[4] * b[4] + b[8] * b[8]);
      return [0, 1, 2].map((i) => (b[i] * d[0] + b[4 + i] * d[1] + b[8 + i] * d[2]) * k) as unknown as Three;
    };
    const [e, f] = [own(p), own(q)];
    const t = (0.125 - e[2]) / (f[2] - e[2] || 1e-6);
    const at = { x: e[0] + (f[0] - e[0]) * t, y: e[1] + (f[1] - e[1]) * t };
    return Math.abs(at.x) < 0.25 && at.y > -0.02 && at.y < 1.12 ? at : null;
  };
  const visit = (x: number, y: number): boolean => {
    const at = onFront(x, y);
    const i = at ? windowAt(at.x, at.y) : -1;
    if (i < 0) return false;
    wanted[i] = 1.25;
    time.after(1.6 + rng(), () => (wanted[i] = rng() < 0.6 ? 0.9 : 0));
    return true;
  };
  const raise = (pageX: number, y: number, vx: number, hard: number) => {
    // Never before the two of them.
    const x = Math.min(pageX, m.left + 0.47 * m.width);
    const g = cam.onGround(x, clamp(y, eye.horizon + 0.05 * eye.scale, m.top + 0.94 * m.height));
    const z = Math.max(g[2], -1.4);
    for (let i = 0; i < 2 + 4 * hard; i++) dust.add([(x - eye.middle) / eye.scale - cam.side + (rng() - 0.5) * 0.1, 0.02 + 0.06 * rng(), z], [vx * (0.4 + 0.6 * rng()), 0.12 + 0.3 * rng() * hard, 0], 0.03 + 0.05 * rng(), 1.1);
  };

  return {
    click(go, x, y) {
      visit(x, y);
      raise(x, y, 0, 1);
      if (busy) {
        body.vy = Math.max(body.vy, 0.9);
        return lights(0.3, 0.3);
      }
      if (go === 1) huge();
      else if (go === 2) tiny();
      else crumb();
    },
    hover: (p) => visit(p.x, p.y),
    stroke({ from, to: at, speed }) {
      const strong = clamp(speed / 1400, 0.1, 1);
      const dx = (at.x - from.x) / eye.scale;
      visit(at.x, at.y);
      raise(at.x, at.y, dx * 12 * strong, strong);
      const front = onFront(at.x, at.y) ?? onFront(from.x, from.y);
      if (!busy && (front || now() - grip < 0.25)) {
        grip = now();
        const x = clamp((body.hand?.x ?? body.x) + dx * 1.1, -0.17, 0.1);
        const tilt = clamp((body.hand?.tilt ?? body.tilt) - dx * 3.2 * (front && front.y < 0.3 ? 0.5 : 1), -0.4, 0.4);
        body.hand = { x, tilt };
      } else if (strong > 0.5 && !busy) {
        // The wind of a fast hand.
        body.vx += dx * 0.8;
        if (body.tilt === 0) body.vt -= dx * 6;
      }
    },
    alone(turn) {
      if (busy) return;
      lights(0.4, 2.2, 0.15);
      time.after(0.35, () => {
        body.vy = 0.95;
        body.vt = turn % 2 ? 1.9 : -1.9;
        body.vx = turn % 2 ? -0.42 : 0.3;
      });
      time.after(1.5, () => {
        body.vy = 0.6;
        body.vt = turn % 2 ? -1.3 : 1.3;
      });
      // Its heating is on.
      for (let i = 0; i < 9; i++) time.after(0.3 + i * 0.22, () => dust.add(moved(root(), [-0.012, 0.79, 0.075]), [0.05 + 0.04 * rng(), 0.16, 0], 0.014 + 0.01 * rng(), 1.5));
    },
    step(dt) {
      if (body.hand && now() - grip > 0.3) body.hand = null;
      const rolls = body.step(dt);
      if (body.knock > 0.6) {
        puff(clamp(body.knock * 0.32, 0.3, 1), Math.round(4 + body.knock * 5));
        if (body.knock > 1.2) lights(0.08, 0.2);
      }
      let alive = rolls || busy || grown !== 0 || handle !== 0 || shrunk !== 0 || wind !== 0;
      for (let i = 0; i < 48; i++) {
        lit[i] += (wanted[i] - lit[i]) * (1 - Math.exp(-dt * 14));
        if (Math.abs(wanted[i] - lit[i]) < 0.01) lit[i] = wanted[i];
        else alive = true;
      }
      if (dust.step(dt)) alive = true;
      if (alive) drift += dt;
      return alive;
    },
    draw() {
      const [b, k, at] = [root(), size(), place()];
      const wheels = WHEELS.flatMap((w) => join(b, bone(w, 0, 0, -body.x / WHEEL)));
      const big = clamp(Math.log(Math.max(1, k)) / Math.log(HUGE.size), 0, 1);
      const values: Values = {
        ...cam.values, ...sunView(SUN, [at[0] - 0.2 * k, 0.36 * k, at[2] + 0.12 * k], 1.05 * k), uPxl: px,
        uRoot: b, uBone: [...b, ...wheels, ...join(b, bone([0, -0.285 * clamp(handle, -0.1, 1), 0]))], uKeys: new Array<number>(16).fill(0), uBox: boxes, uLit: lit,
        uSunC: [7, 4.5, 2.1], uSkyC: [0.44, 0.3, 0.19], uGroundC: [0.3, 0.17, 0.085], uDustC: [0.86, 0.62, 0.4],
        uKeep: s.phone ? [-9, -8, -9, 1] : [ink.left + ink.width - 0.16 * eye.scale, Math.max(ink.left + ink.width + 0.3 * eye.scale, eye.foot.x + 0.3 * eye.scale), light, Math.max(300, 0.62 * light)], uDrift: drift, uCrumb: crumbs,
        uDraw: !s.phone && s.width < NARROW ? [9e3, 9.1e3] : [m.left + 0.6 * m.width, m.left + 0.8 * m.width], uBig: big, uTold: s.phone ? 0 : 1,
        uStand: [at[0] + Math.cos(TURN) * body.x * k, at[2] - Math.sin(TURN) * body.x * k, k, 1 - 0.5 * big],
        uTitle: [title.x + wind * 9 * Math.sin(now() * 31), title.y, title.k, title.turn + wind * 0.012 * Math.sin(now() * 27)], uFloor: [eye.foot.y + 1, shrunk],
      };
      yard.draw([mesh], values, dust);
      room.bind(LETTERS, values);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** The still goes to the right, so that the case has its place between the title and them; on tablets it gets smaller too. */
export function besideTitle(hero: { width: number; height: number }, still: { left: number; top: number; width: number; height: number }, titleRight: number): Move {
  const bottom = still.top + still.height;
  if (hero.width >= NARROW) return { left: Math.max(still.left, titleRight + 0.012 * still.width) + 0.055 * still.width, top: bottom - 1.035 * still.height, scale: 1.035 };
  // Title, case, he: side by side.
  const width = Math.min(still.width, (hero.width * 0.985 - titleRight) / 0.55);
  const scale = width / still.width;
  return { left: titleRight - 0.075 * width, top: bottom - scale * still.height - 0.055 * hero.height, scale };
}

export const POCKET_BUILDING: HostSpec = {
  id: "pocket-building",
  picture: "oNfQ5qlGOQ7QRriODFMjIj1P48N",
  // The big popcorn, then the two of them.
  people: ([
    [283, 760], [276, 705], [273, 680], [272, 650], [275, 625], [282, 608], [293, 596], [302, 591], [313, 588], [321, 578], [333, 575], [350, 577], [366, 584], [380, 589], [391, 597], [394, 585], [400, 565], [413, 547], [432, 532],
    [455, 522], [447, 508], [438, 498], [433, 482], [438, 470], [439, 450], [447, 432], [452, 420], [467, 408], [482, 406], [487, 400], [505, 396], [522, 394], [535, 402], [545, 411], [557, 415], [570, 430], [577, 445], [581, 465],
    [583, 485], [580, 510], [572, 527], [560, 538], [553, 541], [567, 552], [580, 540], [595, 525], [613, 515], [640, 510], [663, 509], [680, 514], [687, 525], [687, 560], [680, 590], [678, 615], [665, 635], [650, 648], [635, 651],
    [610, 648], [603, 665], [591, 685], [588, 695], [598, 705], [598, 760],
    [738, 760], [742, 720], [750, 670], [762, 640], [758, 590], [745, 520], [735, 465], [718, 461], [700, 458], [681, 440], [676, 420], [675, 395], [672, 370], [676, 320], [680, 250], [690, 195], [715, 172], [750, 157], [746, 115],
    [752, 62], [775, 42], [800, 40], [815, 60], [817, 110], [850, 130], [900, 185], [960, 180], [1010, 140], [1015, 80], [1040, 65], [1070, 70], [1080, 140], [1125, 190], [1135, 330], [1125, 420], [1090, 480], [1070, 760],
  ] as const).map(([x, y]) => [x / 1280, y / 720] as const),
  letters: "mine",
  alone: [0.3, 21, 32],
  programs: [[FLAT_VERT, FLAT_FRAG], [SCREEN_VERT, LAND], [SOLID_VERT, LOOKS], [DUST_VERT, DUST_FRAG], [SCREEN_VERT, TITLE]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.phone ? Math.min(s.height, Math.max(s.still.top + s.still.height, s.ink.top + s.ink.height + 30)) : s.height }),
  build,
};
