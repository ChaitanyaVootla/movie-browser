/** The whole piece: one mouse that looks for crumbs, the crumbs, whoever drops them, and now and then two young ones. Pure. */
import { clamp } from "../kit";
import { bite, createCrumb, CRUMB_R, FALL, stepCrumb, type Crumb } from "./crumb";
import { duck, peek, putBehind } from "./edge";
import type { Floor } from "./ground";
import { blink, createLights, stepLights, type Lights } from "./lamp";
import { appear, busy, comeOut, createMouse, facing, footing, go, headX, hold, leave, lookout, tell, think, turn, type Mouse, type Script } from "./mouse";
import { freeze, glance, rise, settle, sniffDown, wash } from "./moves";
import { EAT, GRAB, HUNCH, SIT, STRETCH, TALL } from "./posture";
import { CH, createRig, stepRig } from "./rig";
import { standOf } from "./score";
import type { V3 } from "./vec";

export interface Place {
  floor: Floor;
  u: number;
  /** x of the lamp. */
  lamp: number;
}
export interface Hand {
  x: number;
  y: number;
  /** px per second. */
  speed: number;
  /** Seconds since it last moved. */
  still: number;
}
export interface Play {
  readonly mice: readonly Mouse[];
  readonly crumbs: readonly Crumb[];
  readonly lights: Lights;
  /** Crumbs dropped by hand so far. */
  readonly given: number;
  place: (p: Place) => void;
  /** Its own errand; `now` = without looking round first. */
  outing: () => void;
  /** Sits where it is seen, eating: the still picture. */
  pose: () => void;
  /** World px. */
  drop: (x: number, y: number, v?: V3) => void;
  take: (x: number, y: number) => void;
  carry: (x: number, y: number) => void;
  release: (vx: number, vy: number) => void;
  /** Returns false when nothing moves any more; then `nap` says for how many seconds. */
  step: (dt: number, hand: Hand | null) => boolean;
  nap: () => number;
  /** That much time went by while nothing was drawn. */
  slept: (seconds: number) => void;
}
interface Young {
  m: Mouse;
  /** Where its hind feet go, and which way it looks there. */
  spot: number;
  towards: 1 | -1;
  place: number;
  fed: boolean;
}
const STEP = 1 / 120;
/** The young ones: their size and their heads. */
const YOUNG = { size: 0.6, head: 1.2 };
/** Hind feet to hind feet, in units of the grown one: no nose in another's fur. */
const APART = 43;

export function createPlay(rnd: () => number): Play {
  const lights = createLights();
  let at: Place | null = null;
  let mice: Mouse[] = [];
  let crumbs: Crumb[] = [];
  let given = 0;
  let held: Crumb | null = null;
  let mood: "rest" | "errand" | "crumb" | "wary" | "gone" = "gone";
  let uneasy = 0;
  let spent = 0;
  let nextOut = 0;
  const family: Young[] = [];
  /** Where the hand is now; gone = far away. */
  const GONE: Hand = { x: 1e5, y: 0, speed: 0, still: 0 };
  let near: Hand = GONE;
  const between = (a: number, b: number) => a + (b - a) * rnd();

  const me = () => mice[0];
  const loose = () => crumbs.filter((c) => !c.fleck && (c.state === "lies" || c.state === "air"));
  const flecks = (c: Crumb, n: number) => {
    if (!at) return;
    for (let i = 0; i < n; i++) {
      const f = createCrumb([c.at[0] + (rnd() - 0.5) * 4, c.at[1] - 2, c.at[2] + rnd() * 5], rnd, between(0.8, 1.5), true);
      f.v = [(rnd() - 0.5) * 60 * at.u, rnd() * 40 * at.u, (rnd() - 0.2) * 40 * at.u];
      crumbs.push(f);
    }
  };
  const put = (x: number, y: number, r = CRUMB_R): Crumb => {
    const { floor, u } = at!;
    const spot = floor.hold(clamp(x, floor.left + 8 * u, floor.right - 8 * u))[0];
    const c = createCrumb([spot, Math.max(y, floor.body(spot) + 26 * u), floor.mid + 2 * u], rnd, r);
    crumbs.push(c);
    return c;
  };

  /** Where its hind feet go to have the crumb under its nose, from the side it is on if there is room. */
  const besideCrumb = (m: Mouse, c: Crumb): { x: number; way: 1 | -1 } => {
    const { u } = m.rig;
    const { floor } = m;
    const from = standOf(m.rig).x;
    const reach = 43 * u;
    let way: 1 | -1 = c.at[0] >= from ? 1 : -1;
    const stands = (w: number) => c.at[0] - w * reach > floor.left + 8 * u && c.at[0] - w * reach < floor.right - 8 * u;
    if (!stands(way) && stands(-way)) way = way > 0 ? -1 : 1;
    return { x: footing(floor, u, c.at[0] - way * reach, way), way };
  };
  /** Up to a crumb, stretched out for the last of the way, a sniff, and it has it. */
  function* fetch(m: Mouse, c: Crumb, o: { fast?: boolean; keen?: boolean } = {}): Script {
    for (let n = 0; n < 4 && c.state !== "held"; n++) {
      if (c.state === "hand") return;
      const { x, way } = besideCrumb(m, c);
      yield* go(m, x, { wary: !o.fast, ...o });
      yield* turn(m, way);
      if (Math.abs(standOf(m.rig).x - besideCrumb(m, c).x) < 9 * m.rig.u && c.state === "lies") break;
    }
    if (c.state !== "lies") return;
    m.rig.sniffs = 0.7;
    yield settle(m.rig, m.floor, { ...STRETCH, hp: -0.2, np: -0.05 }, 0.18);
    yield o.fast ? 0.12 : between(0.25, 0.45);
    // The last few units it leans.
    const lean = clamp(((c.at[0] - standOf(m.rig).x) * facing(m)) / m.rig.u - 44, -9, 9);
    yield settle(m.rig, m.floor, { ...GRAB, hips: [GRAB.hips[0] + lean * 0.7, GRAB.hips[1]], chest: [GRAB.chest[0] + lean, GRAB.chest[1] - Math.abs(lean) * 0.25] }, 0.12);
    if (c.state !== "lies") return;
    c.state = "held";
    c.by = m.rig;
    c.age = 0;
  }
  /** Up on its haunches with it: turned in the paws, bitten, turned again, till it is gone. */
  function* eat(m: Mouse, c: Crumb): Script {
    const { rig, floor } = m;
    if (c.state !== "held") return;
    yield settle(rig, floor, HUNCH, 0.12);
    const s = rise(rig, floor, EAT, 0.17);
    rig.v[CH.grip] = 1;
    yield s;
    rig.v[CH.grip] = 1;
    yield 0.18;
    let more = true;
    while (more) {
      const turns = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < turns; i++) {
        c.twist = between(0.6, 1.3) * (rnd() < 0.75 ? 1 : -1);
        rig.fidget[i % 2] = 1;
        rig.fidget[(i + 1) % 2] = -0.6;
        yield between(0.13, 0.24);
      }
      const { v } = rig;
      // Head to it, a pull, and chewing.
      yield glance(rig, floor, 0, -0.42, 0, 0.09);
      more = bite(c, [-Math.cos(v[CH.yh]) * 0.7, 0.55, 0.2]);
      flecks(c, more ? 1 + Math.floor(rnd() * 2) : 1);
      yield glance(rig, floor, 0, -0.26, between(-0.06, 0.06), 0.08);
      rig.chew = 1;
      yield between(0.35, 0.75);
      rig.chew = 0;
      // Now and then it stops chewing and listens.
      if (rnd() < 0.3) {
        yield glance(rig, floor, between(-0.7, 0.1) * facing(m), -0.05, between(-0.2, 0.2));
        yield between(0.25, 0.7);
      }
    }
    crumbs = crumbs.filter((k) => k !== c);
  }
  function* tidy(m: Mouse, listen: boolean): Script {
    const { rig, floor } = m;
    yield wash(rig, floor, between(0.9, 1.5));
    if (listen) {
      yield rise(rig, floor, SIT, 0.16);
      yield glance(rig, floor, -0.5 * facing(m), 0.05, 0.3);
      yield* hold(m, between(0.5, 1));
      yield wash(rig, floor, between(0.6, 0.9));
    }
    yield settle(rig, floor, HUNCH, 0.18);
  }
  /** Back to where it can look out over the edge. */
  function* home(m: Mouse, quick = 1): Script {
    yield* leave(m, quick);
    crumbs = crumbs.filter((c) => !(c.state === "held" && c.by === m.rig));
    if (m !== me()) return;
    mood = "rest";
    yield between(0.8, 1.8);
    const x = outlook();
    yield* appear(m, x, between(0.8, 1));
    nextOut = spent + between(9, 20);
    yield* lookout(m, x, 1e6);
  }
  /** Near where it went down, clear of the ends. */
  const outlook = (): number => {
    const { floor, u } = at!;
    const x = clamp(me().rig.v[CH.cx] + between(-24, 24) * u, floor.left + 14 * u, floor.right - 18 * u);
    return floor.hold(x)[0];
  };

  /** Out, a look round, and to the crumb that lies there; when there is none it fetches one of its own from behind the letters. */
  function* errand(m: Mouse): Script {
    const { floor, rig } = m;
    mood = "errand";
    const away = standOf(rig).x < (floor.left + floor.right) / 2 ? 1 : -1;
    let c = loose()[0];
    if (!c) {
      const x = rig.v[CH.cx];
      yield duck(rig, floor);
      yield between(0.7, 1.4);
      c = createCrumb([x, floor.base, floor.back], rnd, CRUMB_R * between(0.75, 0.95));
      c.state = "held";
      c.by = rig;
      crumbs.push(c);
      yield* appear(m, clamp(x, floor.left + 14 * rig.u, floor.right - 18 * rig.u), 1);
      yield between(0.4, 0.8);
      yield* comeOut(m, away);
      yield* hold(m, between(0.3, 0.7));
      yield* go(m, standOf(rig).x + away * between(50, 140) * rig.u);
      yield* hold(m, between(0.3, 0.7));
    } else {
      yield* comeOut(m, away);
      yield* hold(m, between(0.4, 0.9));
      yield sniffDown(rig, floor);
      rig.sniffs = 0.6;
      yield between(0.35, 0.6);
      yield* fetch(m, c);
    }
    yield* eat(m, c);
    yield* tidy(m, rnd() < 0.5);
    yield* after(m);
  }
  function* after(m: Mouse): Script {
    const { floor, rig } = m;
    const x = standOf(rig).x;
    if (family.length) {
      for (let i = 0; i < 80 && family.some((y) => !y.fed); i++) yield 0.1;
      if (loose().length) {
        // Another one: she does not climb over her young for it; they go home first.
        for (const y of family) if (y.m.script) tell(y.m, turnIn(y));
        yield* hold(m, 0.6);
        for (let i = 0; i < 40 && family.length; i++) yield 0.1;
      }
    }
    const c = loose().sort((p, q) => Math.abs(p.at[0] - x) - Math.abs(q.at[0] - x))[0];
    if (c) {
      yield* wants(m, c);
      return;
    }
    yield* hold(m, between(0.4, 1));
    if (family.length) {
      // On ahead, if nobody sits there; they come after her.
      const way = facing(m);
      const room = (way > 0 ? floor.right - x : x - floor.left) / rig.u;
      if (room > 75 && family.every((y) => (y.spot - x) * way < 0)) yield* go(m, x + way * Math.min(room - 26, 120) * rig.u);
      yield 0.4;
    } else if (rnd() < 0.55) yield* go(m, floor.left + (floor.right - floor.left) * between(0.12, 0.88));
    yield* home(m);
  }
  /** Something fell. Which of the crumbs it is decides how it goes about it. */
  function* wants(m: Mouse, c: Crumb): Script {
    const { rig, floor } = m;
    const turnNo = c.no;
    mood = "crumb";
    const { u } = rig;
    // It has seen it: not a hair moves.
    if (!m.hidden) {
      const fresh = c.state !== "lies" || c.age < 1;
      const close = Math.abs(c.at[0] - (rig.v[CH.px] + rig.v[CH.cx]) / 2) < 30 * u;
      const side = c.at[0] > rig.v[CH.cx] ? 1 : -1;
      if (!fresh) yield* hold(m, between(0.1, 0.4));
      else if (close) {
        // On its very nose: one bound away, then round to see what it was.
        yield* go(m, standOf(rig).x + (standOf(rig).x > (floor.left + floor.right) / 2 ? -1 : 1) * 70 * u, { fast: true });
      } else yield freeze(rig, floor, { look: side === facing(m) ? 0 : -1.1 * facing(m) });
      yield between(0.3, 0.5);
    } else {
      // Its head is round before the crumb has come to rest.
      const x = clamp(rig.v[CH.cx], floor.left + 8 * u, floor.right - 8 * u);
      if (rig.v[CH.cy] < floor.hold(x)[1] - 30 * u) yield* appear(m, x, 1);
      yield 0.12;
      yield peek(rig, floor, x, 1.15, c.at[0] > x ? 1 : -1, 0.12, clamp((c.at[0] - x) / (70 * u), -0.85, 0.85), 0.05);
      rig.sniffs = 0.3;
      yield between(0.35, 0.5);
      yield* comeOut(m, c.at[0] > rig.v[CH.cx] ? 1 : -1);
    }
    const way = c.at[0] > standOf(rig).x ? 1 : -1;
    yield* turn(m, way);
    // It is not sure: up for a better look, or a sniff that way.
    if (turnNo % 2 === 0) {
      yield rise(rig, floor, TALL, 0.2);
      rig.sniffs = 0.6;
      yield between(0.35, 0.55);
      yield settle(rig, floor, HUNCH, 0.16);
    } else {
      rig.sniffs = 0.7;
      yield between(0.15, 0.3);
    }
    yield* fetch(m, c, { keen: true });
    if (c.state !== "held") {
      yield* after(m);
      return;
    }
    if (turnNo % 3 === 2) {
      // This one it takes somewhere safer first.
      const to = c.at[0] > (floor.left + floor.right) / 2 ? floor.left + 30 * u : floor.right - 40 * u;
      yield settle(rig, floor, HUNCH, 0.12);
      yield* go(m, to, { fast: true });
      yield* hold(m, 0.5);
    }
    // Each third one brings the family.
    if (turnNo && turnNo % 3 === 0 && !family.length) bring(m);
    yield* eat(m, c);
    yield* tidy(m, turnNo % 2 === 1);
    yield* after(m);
  }
  /** Two young ones, each with a bit of its own between its teeth, sit down with her: behind her if there is room, else across from her. */
  function bring(m: Mouse): void {
    const { floor, u } = at!;
    const { x } = standOf(m.rig);
    const way = facing(m);
    // Where their feet will really be: a body length from her and from each other, and not on a crumb.
    const spots: { spot: number; towards: 1 | -1 }[] = [];
    for (const clear of [true, false])
      for (let d = 54; d < 190 && spots.length < 2; d += 4)
        for (const side of [-1, 1]) {
          const want = x + way * side * (side < 0 ? d : d + 18) * u;
          if (spots.length > 1 || want < floor.left + 8 * u || want > floor.right - 8 * u) continue;
          const towards = side < 0 ? way : way > 0 ? -1 : 1;
          const spot = footing(floor, u * YOUNG.size, want, towards);
          const off = (spot - x) * way * side;
          if (off < (side < 0 ? 53 : 70) * u || spots.some((s) => Math.abs(s.spot - spot) < APART * u)) continue;
          if (clear && loose().some((c) => Math.abs(c.at[0] - spot - towards * 8 * u) < 22 * u)) continue;
          spots.push({ spot, towards });
        }
    spots.forEach(({ spot, towards }, i) => {
      const y = createMouse(createRig(u * YOUNG.size, YOUNG.head), floor, rnd);
      const one: Young = { m: y, spot, towards, place: i, fed: false };
      putBehind(y.rig, floor, floor.hold(clamp(spot - towards * 22 * u, floor.left + 6 * u, floor.right - 6 * u))[0], towards);
      const c = createCrumb([...y.rig.feet[0].at], rnd, CRUMB_R * 0.6);
      c.state = "held";
      c.by = y.rig;
      crumbs.push(c);
      family.push(one);
      mice.push(y);
      y.script = follow(one, c);
      y.wait = 0.3 + i * 0.7;
    });
  }
  function* turnIn(one: Young): Script {
    yield 0.1 + one.place * 0.4;
    yield* leave(one.m, 1.1);
  }
  function* follow(one: Young, c: Crumb): Script {
    const { m, towards, place } = one;
    const { rig, floor } = m;
    const lead = me();
    yield* appear(m, rig.v[CH.cx], 1);
    yield 0.3;
    yield* comeOut(m, towards);
    yield between(0.15, 0.4);
    yield* go(m, one.spot, { fast: true });
    yield* turn(m, towards);
    yield between(0.1, 0.4);
    yield* eat(m, c);
    yield wash(rig, floor, between(0.6, 0.9));
    yield settle(rig, floor, HUNCH, 0.15);
    one.fed = true;
    // In a line behind her, in bursts of their own.
    for (let n = 0; n < 200 && !lead.hidden && lead.rig.move?.name !== "dive"; n++) {
      const s = standOf(lead.rig);
      const to = footing(floor, rig.u, s.x - facing(lead) * (62 + place * (APART + 2)) * lead.rig.u, towards);
      const taken = family.some((y) => y !== one && Math.abs(standOf(y.m.rig).x - to) < APART * lead.rig.u);
      // Only from behind her: past her there is no room.
      const behind = (s.x - standOf(rig).x) * facing(lead) > 0;
      if (taken || !behind || (to - standOf(rig).x) * towards < 30 * rig.u) yield between(0.08, 0.2);
      else yield* go(m, to, { fast: true });
      if (rnd() < 0.2) rig.sniffs = 0.4;
    }
    yield 0.25 + place * 0.45;
    yield* leave(m, 1.1);
  }

  /** What the hand does to it. */
  const mind = (hand: Hand | null, dt: number) => {
    const m = me();
    if (!at || !m) return;
    const { u } = at;
    uneasy = Math.max(0, uneasy - dt);
    near = hand ?? GONE;
    if (!hand) return;
    const [hx, hy] = [headX(m), m.rig.v[CH.cy] + 6 * u];
    const far = Math.hypot(hand.x - hx, hand.y - hy) / u;
    if (hand.speed > 1500 * Math.max(0.6, u / 1.5) && far < 80 && uneasy <= 0 && mood !== "gone") {
      uneasy = 1.6;
      mood = "gone";
      for (const k of mice) tell(k, flee(k, hand.x));
      return;
    }
    if (m.hidden && mood === "rest" && far < 70 && hand.still < 0.1 && uneasy <= 0) {
      uneasy = 1.1;
      const look = clamp((hand.x - hx) / (60 * u), -0.7, 0.7);
      tell(m, notice(m, look, clamp((hand.y - hy) / (120 * u), -0.1, 0.4)));
      return;
    }
    if (!m.hidden && far < 95 && hand.still < 0.12 && hand.speed > 30 && uneasy <= 0 && !held && (mood === "errand" || mood === "rest" || mood === "wary")) {
      uneasy = 2.4;
      mood = "wary";
      tell(m, watch(m));
    }
  };
  function* notice(m: Mouse, look: number, nod: number): Script {
    const x = m.rig.v[CH.cx];
    m.rig.sniffs = 0.5;
    const yaw = m.rig.v[CH.yc];
    m.rig.v[CH.yc] = yaw;
    yield glance(m.rig, m.floor, look, nod, 0, 0.1);
    yield* lookout(m, x, 1e6);
  }
  /** Freeze first. If the hand keeps still it comes and smells at it. */
  function* watch(m: Mouse): Script {
    const { rig, floor } = m;
    const { u } = rig;
    const way = () => (near.x > rig.v[CH.cx] ? 1 : -1);
    yield freeze(rig, floor, { look: way() === facing(m) ? -0.25 * facing(m) : -1.15 * facing(m), nod: 0.12 });
    for (let i = 0; i < 40 && near !== GONE && near.still < 0.8; i++) yield 0.08;
    rig.sniffs = 0.8;
    yield 0.3;
    if (near.still > 0.7) {
      const w = way();
      yield* turn(m, w);
      yield* go(m, near.x - w * 48 * u, { wary: true });
      const high = near.y - floor.body(near.x) > 38 * u;
      yield high ? rise(rig, floor, TALL, 0.24) : settle(rig, floor, { ...STRETCH, np: 0.3, hp: 0.1 }, 0.2);
      rig.sniffs = 1.6;
      for (let i = 0; i < 24 && near.still > 0.2; i++) yield 0.1;
      yield freeze(rig, floor, { nod: 0.1 });
      yield 0.3;
    }
    mood = "errand";
    const c = loose()[0];
    const mine = crumbs.find((k) => k.state === "held" && k.by === me().rig);
    if (mine) yield* eat(m, mine);
    else if (c) yield* wants(m, c);
    yield* after(m);
  }
  /** Not a thought: away from it and over the edge. */
  function* flee(m: Mouse, from: number): Script {
    const { rig, floor } = m;
    if (m.hidden) {
      yield duck(rig, floor, 0.1);
    } else {
      yield freeze(rig, floor);
      yield 0.06;
      const mine = crumbs.find((k) => k.state === "held" && k.by === m.rig);
      if (mine) mine.state = "air";
      const x = standOf(rig).x;
      // One dash along the letters it is on, if there is room on the far side of it; no gap is jumped now.
      const way = x > from ? 1 : -1;
      const [a, b] = floor.islands[floor.islandAt(x)];
      const room = (way > 0 ? b - x : x - a) / rig.u - 21;
      if (room > 34 && facing(m) === way) yield* go(m, x + way * Math.min(90, room) * rig.u, { fast: true });
    }
    yield* leave(m, 1.5);
    if (m !== me()) return;
    yield between(1.4, 2.4);
    mood = "rest";
    const spot = outlook();
    yield* appear(m, spot, 0.6);
    nextOut = spent + between(6, 12);
    yield* lookout(m, spot, 1e6);
  }

  return {
    get mice() {
      return mice;
    },
    get crumbs() {
      return crumbs;
    },
    lights,
    get given() {
      return given;
    },
    place(p) {
      const same = at && mice.length > 0 && Math.abs(at.u - p.u) < 1e-3 && Math.abs(at.floor.left - p.floor.left) < 0.5 && Math.abs(at.floor.base - p.floor.base) < 0.5;
      at = p;
      if (same) {
        for (const m of mice) m.floor = p.floor;
        return;
      }
      crumbs = [];
      family.length = 0;
      held = null;
      const m = createMouse(createRig(p.u), p.floor, rnd);
      mice = [m];
      const x = p.floor.hold(p.floor.left + (p.floor.right - p.floor.left) * 0.09)[0];
      putBehind(m.rig, p.floor, x, 1);
      mood = "rest";
      // Somebody left one there.
      const c = put(p.floor.left + (p.floor.right - p.floor.left) * between(0.74, 0.84), 0);
      c.at[1] = p.floor.hold(c.at[0])[1] + c.r * 0.7 * p.u;
      c.state = "lies";
      tell(m, start(m, x));
      nextOut = Infinity;
    },
    outing() {
      if (mood === "rest") tell(me(), errand(me()));
      nextOut = Infinity;
    },
    pose() {
      if (!at) return;
      const m = me();
      tell(m, still(m, loose()[0] ?? put(at.floor.left + (at.floor.right - at.floor.left) * 0.8, 0)));
      for (let i = 0; i < 900; i++) tick(1 / 60, null);
      tell(m, (function* (): Script {})());
    },
    drop(x, y, v) {
      if (!at) return;
      given++;
      const c = put(x, y);
      if (v) c.v = v;
      falls(c);
    },
    take(x, y) {
      if (!at) return;
      const c = createCrumb([x, y, at.floor.mid + 10 * at.u], rnd);
      c.state = "hand";
      held = c;
      crumbs.push(c);
    },
    carry(x, y) {
      if (held) held.at = [x, Math.max(y, at!.floor.body(x) + 5 * at!.u), held.at[2]];
    },
    release(vx, vy) {
      const c = held;
      held = null;
      if (!c || !at) return;
      const { floor, u } = at;
      given++;
      c.state = "air";
      // It comes down where there is something to lie on.
      const up = clamp(vy, -300, 500) * 0.3;
      const fall = (to: number) => (up + Math.sqrt(up * up + 2 * FALL * u * Math.max(0, c.at[1] - to))) / (FALL * u) + 0.01;
      const far = c.at[0] + clamp(vx, -900, 900) * fall(floor.body(c.at[0]));
      const [want, top] = floor.hold(clamp(far, floor.left + 8 * u, floor.right - 8 * u));
      // A long way to the letters it goes in a higher curve, not faster.
      const time = Math.max(fall(top), Math.abs(want - c.at[0]) / (900 * u));
      c.v = [(want - c.at[0]) / time, (top + c.r * 0.78 * u - c.at[1]) / time + (FALL * u * time) / 2, (floor.mid + 2 * u - c.at[2]) / time];
      falls(c);
    },
    step: tick,
    nap() {
      const waits = mice.filter((m) => m.script).map((m) => m.wait);
      return Math.max(0.02, Math.min(nextOut - spent, ...waits));
    },
    slept(seconds) {
      spent += seconds;
      uneasy = Math.max(0, uneasy - seconds);
      for (const m of mice) {
        m.wait = Math.max(0, m.wait - seconds);
        m.rig.time += seconds;
      }
    },
  };

  function* start(m: Mouse, x: number): Script {
    yield 0.25;
    yield* appear(m, x, 1);
    yield* lookout(m, x, 1e6);
  }
  function* still(m: Mouse, c: Crumb): Script {
    yield* comeOut(m, 1);
    yield* fetch(m, c, { fast: true });
    yield settle(m.rig, m.floor, HUNCH, 0.12);
    yield rise(m.rig, m.floor, EAT, 0.17);
    m.rig.v[CH.grip] = 1;
    yield 1e6;
  }
  function falls(c: Crumb): void {
    const m = me();
    if (!at || !m) return;
    c.no = given;
    nextOut = Infinity;
    // One after the other: it does not let go of what it has, nor run from the one it goes for.
    if (mood === "crumb" && crumbs.some((k) => k !== c && !k.fleck && (k.state === "lies" || (k.state === "held" && k.by === me().rig)))) return;
    mood = "crumb";
    tell(m, wants(m, c));
  }
  function tick(dt: number, hand: Hand | null): boolean {
    if (!at || !mice.length) return false;
    const { floor, u, lamp } = at;
    spent += dt;
    mind(hand, dt);
    if (spent > nextOut && mood === "rest") {
      nextOut = Infinity;
      tell(me(), errand(me()));
    }
    const n = Math.max(1, Math.round(dt / STEP));
    let moves = stepLights(lights, dt);
    for (let i = 0; i < n; i++) {
      for (const m of mice) {
        think(m, dt / n);
        stepRig(m.rig, floor, dt / n);
      }
      for (const c of crumbs) {
        const hard = stepCrumb(c, floor, u, dt / n);
        if (hard > 200 && !c.fleck) {
          blink(lights, c.at[0] > lamp ? 1 : 3, hard / 900);
          for (const m of mice) if (!m.hidden) m.rig.earSpeed[0] += 6;
        }
      }
    }
    for (const c of crumbs) if (c.state === "air" || c.state === "hand" || (c.fleck && c.state === "lies") || c.twist || c.state === "held") moves = true;
    crumbs = crumbs.filter((c) => !(c.fleck && (c.at[1] < floor.base - 60 * u || (c.state === "lies" && c.age > 5))));
    // The young ones that are gone stay gone.
    for (let i = family.length - 1; i >= 0; i--) {
      const { m } = family[i];
      if (m.script || m.next || m.rig.move) continue;
      family.splice(i, 1);
      mice = mice.filter((k) => k !== m);
      crumbs = crumbs.filter((c) => c.by !== m.rig);
    }
    // Out on the letters it always breathes.
    if (mice.some((m) => busy(m) || !m.hidden)) moves = true;
    return moves;
  }
}
