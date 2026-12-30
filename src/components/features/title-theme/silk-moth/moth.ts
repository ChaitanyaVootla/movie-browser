/** The living thing: what it wants, how it stands, walks, flies and lands. One `step` per frame; drawing reads the result. */
import { between, clamp, lerp, smoothstep, stepSpring, type Rect, type Rng, type Spring } from "../kit";
import { FEELER, legPair, legSide } from "./anatomy";
import { newDust, throwDust } from "./dust";
import { newBeat, stepFlight, wayThrough } from "./flight";
import { lift, newGait, planted, stepGait } from "./gait";
import { crownAt, holdAt, levelAt, type Ground } from "./ground";
import type { Posture } from "./pose";
import { chinAt, outAndHome, roundTitle, straightHome, type Air } from "./routes";
import { add, axesOf, cross, len, place, sub, turn, type Axes, type V3 } from "./vec";
import { newWings, SPREAD, stepWings, wingsRest, type WingAim } from "./wings";

export interface World extends Air {
  /** Places on the letters it may sit at (x), and the one beside the cocoon. */
  perches: number[];
  home: number;
  /** Seconds between its own doings. */
  stir: number;
}
export interface Hand {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export type Mode = "hatch" | "sit" | "walk" | "warm" | "fly" | "land" | "hand";
type Doing = "breathe" | "pump" | "comb" | "shiver" | "show" | "none";

/** Neutral feet: out to the side, forward (moth lengths). */
const STAND = [[0.22, 0.33], [0.32, 0.03], [0.26, -0.29]] as const;
const HANG = [[0.1, -0.17, 0.26], [0.2, -0.33, 0.02], [0.15, -0.34, -0.33]] as const;
const SHOW: WingAim = { lift: 0.12, sweep: 0.95, hind: 0.55, feather: 0, hz: 5, zeta: 0.5, shake: 0 };
const TALL = 0.42;
const TILT = 0.8;
/** It holds its tail up a little, clear of the letters. */
const TAIL = -0.12;

/** Its axes from heading (0 = right, a quarter turn = away and up), tilt of its back to the viewer, nose up, lean. */
export function axesFrom(psi: number, tilt: number, pitch: number, roll: number): Axes {
  const n: V3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const f: V3 = [Math.cos(psi), Math.sin(psi) * Math.sin(tilt), -Math.sin(psi) * Math.cos(tilt)];
  const r = cross(f, n);
  const g = turn(f, r, pitch);
  return axesOf(g, turn(cross(r, g), g, roll));
}

export function createMoth(first: World, firstGround: Ground, rng: Rng, awake: boolean) {
  let w = first;
  let ground = firstGround;
  let S = w.size;
  let mode: Mode = awake ? "sit" : "hatch";
  let t = 0;
  let clock = 0;
  let perch = w.home;
  let gx = w.perches[perch];
  let speed = 0;
  let next = awake ? 1.6 : 0;
  let doing: { kind: Doing; t: number; long: number } = { kind: "none", t: 0, long: 0 };
  let go = 0;
  let queued = false;
  let hurry = false;
  let fill = awake ? 1 : 0.06;
  let warmFor = 0.8;
  let jumped = false;
  let way: V3[] = [];
  let mark = 0;
  let grabbed = 0;
  let calm = 0;
  let homesick = 0;
  let hand: Hand | null = null;
  let last: Hand | null = null;
  let heldBy = false;
  let glow = 0;
  let air = 0;
  let stirring = 0;
  let wave: ((from: V3) => void) | null = null;
  const onHand = [false, false, false, false, false, false];
  const psi: Spring = { x: Math.PI / 2 - 0.12, v: 0 };
  const tilt: Spring = { x: TILT, v: 0 };
  const pitch: Spring = { x: 0, v: 0 };
  const roll: Spring = { x: 0, v: 0 };
  const tall: Spring = { x: awake ? TALL : 0.39, v: 0 };
  const tailDown: Spring = { x: TAIL, v: 0 };
  const tailSide: Spring = { x: 0.04, v: 0 };
  const yaw: Spring = { x: 0, v: 0 };
  const nod: Spring = { x: 0, v: 0 };
  const feel = [0, 1].map(() => ({ out: { x: 0.8, v: 0 }, up: { x: 0.25, v: 0 }, base: 0.8, lift: 0.25 }));
  const wings = newWings(SPREAD);
  const beat = newBeat();
  const dust = newDust();
  const stand = (x: number): V3 => [x, -crownAt(ground, x) + tall.x * S, -2];
  const body = { at: stand(gx), v: [0, 0, 0] as V3 };
  let rest = psi.x;
  let axes = axesFrom(psi.x, tilt.x, 0, 0);

  const wantLetters = (i: number, ahead: number): V3 => {
    const [nx, nz] = STAND[legPair(i)];
    const a = axesFrom(psi.x + psi.v * ahead * 0.5, tilt.x, 0, 0);
    const side = nx * legSide(i) * S;
    const x = body.at[0] + body.v[0] * ahead + a[0][0] * side + a[2][0] * nz * S;
    return holdAt(ground, x, a[0][2] * side + a[2][2] * nz * S, S);
  };
  const wantHand = (i: number): V3 => {
    const h = hand ?? last;
    if (!h) return [...feetOf(i)];
    const k = legPair(i);
    return [h.x + legSide(i) * [0.1, 0.15, 0.1][k] * S, -h.y + [0.15, 0.01, -0.13][k] * S, 0.03 * S];
  };
  const gait = newGait([0, 1, 2, 3, 4, 5].map((i) => wantLetters(i, 0)));
  function feetOf(i: number): V3 {
    return gait.feet[i].at;
  }

  const shake = (count: number, v: V3, wildness: number) => throwDust(dust, rng, clock, body.at, [0.7 * S, 0.3 * S, 0.2 * S], v, wildness * S, Math.max(1.6, 0.022 * S), count);
  const enter = (m: Mode) => {
    mode = m;
    t = 0;
  };
  const start = (kind: Doing, long: number) => {
    doing = { kind, t: 0, long };
  };
  const settle = () => {
    enter("sit");
    start("none", 0);
    next = w.stir * between(rng, 0.45, 0.9);
  };
  const nearest = (x: number) => w.perches.reduce((b, p, i) => (Math.abs(p - x) < Math.abs(w.perches[b] - x) ? i : b), 0);
  /** Another perch, a good way off. */
  const elsewhere = () => {
    const far = w.perches.map((p, i) => ({ i, d: Math.abs(p - body.at[0]) })).filter((p) => p.d > 0.9 * S);
    if (!far.length) return perch;
    const good = far.filter((p) => p.d > 1.8 * S);
    const from = good.length ? good : far;
    return from[Math.floor(rng() * from.length)].i;
  };
  const warm = (long: number) => {
    warmFor = long;
    jumped = false;
    enter("warm");
  };
  const knock = () => {
    body.v = add(body.v, [between(rng, -0.6, 0.6) * S, -1.5 * S, 0]);
    pitch.v += 2.2;
    wings.side.forEach((s) => {
      s.lift.v += 3.4;
    });
    tailDown.v += 3;
    shake(26, [0, 0.4 * S, 0.3 * S], 1.5);
  };
  /** Off it goes: the way through the air, chosen by which go this is. */
  const plan = (kind: "round" | "out" | "home") => {
    perch = kind === "home" ? nearest(body.at[0]) : elsewhere();
    gx = w.perches[perch];
    tall.x = TALL;
    const to = stand(gx);
    const from: V3 = [...body.at];
    way = wayThrough(kind === "round" ? roundTitle(w, from, to, rng) : kind === "out" ? outAndHome(w, from, to, rng) : straightHome(w, from, to));
    mark = 0;
  };
  let trip: "round" | "out" | "home" = "home";
  const leave = (kind: typeof trip, long: number) => {
    trip = kind;
    warm(long);
  };
  const jump = () => {
    jumped = true;
    plan(trip);
    const dir = Math.sign(way[Math.min(way.length - 1, 14)][0] - body.at[0]);
    // Under his chin it lets itself fall behind the letters instead.
    body.v = add(body.v, way[1][1] < body.at[1] ? [dir * 0.4 * S, -0.6 * S, -1.6 * S] : [dir * 0.8 * S, 3.5 * S, 1.2 * S]);
    Object.assign(beat, { u: 0, rate: 6.4, wide: 1.12, hold: 0, since: 0, push: [0, 1, 0] as V3, effort: 1.35, gust: [0, 0, 0] as V3 });
    onHand.fill(false);
    heldBy = false;
    calm = 0;
    shake(30, [0, -0.5 * S, 0.3 * S], 1.6);
    enter("fly");
  };

  const aim: WingAim = { ...SPREAD };
  const setAim = (a: WingAim) => Object.assign(aim, a);
  /** What it does while it sits; returns how far its body is raised. */
  const sitting = (dt: number) => {
    setAim(SPREAD);
    let up = TALL;
    const d = doing;
    d.t += dt;
    const k = d.long > 0 ? d.t / d.long : 1;
    if (d.kind === "pump") {
      aim.lift = lerp(SPREAD.lift, 1.12, 0.5 - 0.5 * Math.cos(Math.min(1, k) * Math.PI * 2 * Math.round(d.long / 2.5)));
      aim.hind = lerp(SPREAD.hind, 0.3, smoothstep(0.3, 1.1, aim.lift));
      aim.hz = 1.6;
    } else if (d.kind === "shiver") {
      aim.shake = 0.075 * Math.sin(Math.PI * Math.min(1, k));
      aim.lift = 0.34;
    } else if (d.kind === "show") {
      // Snaps open, stays, and only slowly trusts again.
      const open = d.t < d.long - 0.9 ? 1 : 1 - smoothstep(d.long - 0.9, d.long, d.t);
      for (const j of ["lift", "sweep", "hind"] as const) aim[j] = lerp(SPREAD[j], SHOW[j], open);
      aim.hz = d.t < d.long - 0.9 ? SHOW.hz : 1.3;
      aim.zeta = SHOW.zeta;
      up = TALL + 0.05 * open;
      glow = open;
    }
    const landed = grabbed > 0 ? clock - grabbed : 9;
    if (landed < 1.8 && d.kind === "none") {
      // Still finding its balance: wings up, a few half beats, then slowly down.
      const off = Math.exp(-landed * 2.6);
      aim.lift = lerp(0.98, SPREAD.lift, smoothstep(0.35, 1.7, landed)) + 0.42 * off * Math.sin(landed * 17);
      aim.hind = lerp(0.2, SPREAD.hind, smoothstep(0.35, 1.7, landed));
      aim.hz = lerp(4.5, SPREAD.hz, smoothstep(0.3, 1.2, landed));
    }
    if (d.kind !== "show") glow = Math.max(0, glow - dt * 3);
    if (k >= 1 && d.kind !== "none") start("none", 0);
    return up;
  };
  const choose = () => {
    const r = rng();
    const step = w.perches.map((p, i) => ({ i, d: Math.abs(p - gx) })).filter((p) => p.i !== perch && p.d < 1.7 * S);
    next = w.stir * between(rng, 0.6, 1.5);
    feel.forEach((f) => {
      f.base = between(rng, 0.62, 0.95);
      f.lift = between(rng, 0.12, 0.42);
    });
    if (r < 0.34) start("breathe", between(rng, 2, 3.4));
    else if (r < 0.52) start("pump", 2.5 * (rng() < 0.6 ? 1 : 2));
    else if (r < 0.66) start("comb", between(rng, 1.4, 2.4));
    else if (r < 0.73) start("shiver", 0.6);
    else if (r < 0.84 || !step.length) {
      rest = Math.PI / 2 + between(rng, -0.36, 0.36);
      start("breathe", 1.6);
    } else walkTo(step[Math.floor(rng() * step.length)].i);
  };
  const walkTo = (i: number) => {
    perch = i;
    speed = 0;
    enter("walk");
  };

  const step = (dt: number, given: Hand | null, seen: boolean): boolean => {
    clock += dt;
    t += dt;
    // Carried towards the man it ducks under his chin; pushed further it lets go.
    const chin = onHand.some(Boolean) && given ? chinAt(w, given.x) : null;
    const now = given && chin !== null && given.y < chin ? { ...given, y: chin } : given;
    const pushed = !!given && !!now && now.y - given.y > 1.1 * S;
    // The feet on the pointer go with it, whatever else happens.
    if (now && last) for (let i = 0; i < 6; i++) if (onHand[i]) for (const p of [gait.feet[i].at, gait.feet[i].from, gait.feet[i].to]) {
      p[0] += now.x - last.x;
      p[1] -= now.y - last.y;
    }
    hand = now;
    if (now) last = { ...now };
    const fast = now ? Math.hypot(now.vx, now.vy) / S : 0;
    const off = now ? Math.hypot(now.x - body.at[0], -now.y - body.at[1]) / S : 9;
    let [toPsi, toTilt, toPitch, toRoll, up] = [rest, TILT, 0, 0, TALL];
    let [turnHz, turnZeta] = [0.9, 0.85];
    let tail = TAIL;
    let breath = 0.35;
    let busy = off < 2.6 ? 1 : 0;
    let flying = false;

    if (mode === "hatch") {
      const from = 0.6;
      if (t > from && fill < 1) fill = Math.min(1, fill + (dt / 4.9) * (1.35 - 0.6 * fill) * (hurry ? 3.2 : 1) * (1 + 0.85 * Math.sin((t - from) * 3.6)));
      const e = smoothstep(0, 1, fill);
      setAim({ ...SPREAD, lift: lerp(0.42, SPREAD.lift, e), sweep: lerp(-0.95, SPREAD.sweep, e), hind: lerp(-0.45, SPREAD.hind, e), hz: 1.4 });
      up = lerp(0.39, TALL, e);
      breath = 1;
      busy = 0.7;
      if (fill >= 1) {
        if (queued) {
          queued = false;
          leave("round", 0.7);
        } else {
          settle();
          start("pump", 5);
        }
      }
    } else if (mode === "sit") {
      up = sitting(dt);
      if (doing.kind === "breathe" || doing.kind === "pump") breath = 0.8;
      if (doing.kind === "comb") busy = 1;
      if (doing.kind === "show") toPitch = -0.12;
      if (now && off < 1.7 && fast > 9 && doing.kind !== "show" && seen) {
        start("show", 2.5);
        shake(10, [0, 0, 0.4 * S], 1.2);
        body.v[1] += 0.9 * S;
      }
      calm = now && off < 0.62 && fast < 1.5 && doing.kind !== "show" ? calm + dt : 0;
      if (calm > 0.45 || (heldBy && now)) {
        calm = 0;
        homesick = 0;
        start("none", 0);
        enter("hand");
      } else if (doing.kind === "none") {
        next -= dt;
        if (next <= 0 && off > 1.2) choose();
      }
    } else if (mode === "walk") {
      const to = w.perches[perch];
      const dir = Math.sign(to - gx) || 1;
      const left = Math.abs(to - gx);
      toPsi = left < 0.12 * S ? rest : dir > 0 ? 0.2 : Math.PI - 0.2;
      toTilt = left < 0.12 * S ? TILT : 0.46;
      turnHz = 0.75;
      const turned = smoothstep(0.75, 0.3, Math.abs(psi.x - toPsi));
      const want = Math.min(0.62 * S, left * 2.4 + 0.06 * S) * turned * (1 + 0.22 * Math.sin(clock * 11));
      speed += (want - speed) * (1 - Math.exp(-dt * 7));
      gx += dir * Math.min(left, speed * dt);
      up = 0.25;
      setAim({ ...SPREAD, lift: 0.95 + 0.06 * Math.sin(clock * 3.1), sweep: -0.05, hind: 0.25, hz: 1 });
      breath = 0.7;
      busy = 1;
      if (left < 0.5 && Math.abs(psi.x - rest) < 0.12) {
        gx = to;
        settle();
      }
    } else if (mode === "warm") {
      const k = Math.min(1, t / warmFor);
      const crouch = smoothstep(warmFor - 0.17, warmFor - 0.02, t);
      up = TALL * (1 - 0.32 * crouch);
      setAim({ ...SPREAD, lift: lerp(0.4, 1.2, crouch), sweep: 0, hind: 0.2, hz: crouch > 0 ? 6 : 2.4, shake: 0.13 * smoothstep(0, 0.5, k) * (1 - crouch) });
      breath = 1;
      busy = 1;
      toPitch = 0.12 * crouch;
      if (rng() < dt * 26) shake(1, [0, 0, 0.2 * S], 0.8);
      if (t >= warmFor && !jumped) jump();
    }
    if (mode === "hand") {
      breath = 0.8;
      busy = 0.6;
      toPsi = Math.PI / 2 - clamp((now?.vx ?? 0) / S, -4, 4) * 0.06;
      toRoll = clamp((now?.vx ?? 0) / S, -4, 4) * 0.07;
      toPitch = clamp((now?.vy ?? 0) / S, -4, 4) * -0.05;
      toTilt = 1.08;
      setAim({ ...SPREAD, lift: SPREAD.lift + 0.16 * (1 - Math.cos(t * 1.9)) + clamp(fast * 0.09, 0, 0.75), hind: SPREAD.hind - clamp(fast * 0.03, 0, 0.2), hz: 2 });
      const over = !now || pushed || now.x > w.right + 0.5 * S || now.x < 4 || now.y < w.roof - 0.4 * S || now.y > w.ink.top + w.ink.height + 6;
      const home = !!now && !heldBy && Math.abs(-now.y + levelAt(ground, now.x)) < 0.45 * S && now.x > w.ink.left && now.x < w.ink.left + w.ink.width;
      homesick = home && fast < 0.5 && t > 2.4 ? homesick + dt : 0;
      if (now && fast > 9 && t > 0.7) {
        body.v = [now.vx * 0.3, -now.vy * 0.3, 0.8 * S];
        trip = "home";
        jump();
      } else if (over) leave("home", 0.16);
      else if (homesick > 0.9) {
        perch = nearest(body.at[0]);
        gx = w.perches[perch];
        settle();
        next = 2;
      }
    }
    if (mode === "fly" || mode === "land") {
      flying = grabbed === 0;
      breath = 1;
      const to = stand(gx);
      if (mode === "fly") {
        // It runs after a point on its way, never quite on it.
        while (mark < way.length - 1 && len(sub(way[mark], body.at)) < 1.12 * S) mark++;
        stepFlight(body, beat, way[mark], S, dt, rng);
        if (mark === way.length - 1 && len(sub(way[mark], body.at)) < 0.62 * S) enter("land");
      } else if (flying) {
        stepFlight(body, beat, add(to, [0, 0.05 * S, 0]), S, dt, rng, 20, 7.5);
        const d = len(sub(to, body.at)) / S;
        if ((d < 0.34 || t > 1.1) && gait.feet.every((f) => planted(f))) gait.feet.forEach((f, i) => lift(f, wantLetters(i, 0), [0, 0.09, 0.17][legPair(i)], 0.13));
      }
      const sp = Math.max(1, Math.hypot(body.v[0], body.v[2]));
      const lean = clamp(sp / (2.4 * S), 0, 1);
      toPsi = lerp(Math.PI / 2, Math.atan2(Math.max(0.35 * sp, 0.75 * sp - body.v[2] * 0.5), body.v[0]), lean);
      toTilt = 0.72;
      toPitch = mode === "land" ? 0.5 : 0.3 + 0.12 * Math.sin(beat.u * Math.PI * 2);
      toRoll = clamp((beat.push[0] / Math.max(0.3, beat.push[1])) * 0.55, -0.6, 0.6);
      turnHz = 1.7;
      turnZeta = 0.55;
      tail = 0.5 - 0.32 * Math.cos(beat.u * Math.PI * 2);
      setAim({ ...SPREAD, lift: 0.95, sweep: 0.05, hind: 0.25, hz: 2 });
      if (rng() < dt * 13) shake(1, [body.v[0] * 0.25, -0.3 * S, body.v[2] * 0.2], 0.7);
      if (mode === "land" && flying && gait.feet[0].t >= 1 && gait.feet[1].t >= 1 && gait.feet[5].t < 1) {
        // Got hold: the letters stop it, the body swings on.
        grabbed = clock;
        pitch.v -= 3.4;
        roll.v += clamp(body.v[0] / S, -3, 3) * 0.9 + (rng() < 0.5 ? -1.6 : 1.6);
        tailDown.v += 4;
        shake(16, [body.v[0] * 0.2, 0, 0.3 * S], 1.3);
        settle();
        rest = Math.PI / 2 + between(rng, -0.28, 0.28);
        next = between(rng, 1.8, 3);
        flying = false;
      }
    }

    if (!flying && mode !== "fly") {
      stepSpring(tall, up, dt, mode === "warm" ? 5 : 1.8, 0.8);
      const fresh = clock - grabbed < 1.8 && grabbed > 0;
      if (!fresh) grabbed = 0;
      // Also while it warms up there: the letters may be far away.
      const clung = mode === "hand" || (mode === "warm" && onHand.some(Boolean));
      const h = clung ? hand ?? last : null;
      const to: V3 = h ? [h.x, -h.y + 0.1 * S, 0.24 * S] : stand(gx);
      to[1] += 0.008 * S * Math.sin(clock * 5.6) * air;
      // Climbing over it comes slowly, foot by foot; once there it hangs on.
      const [hz, zeta] = fresh ? [2.1, 0.24] : mode === "hand" ? [lerp(0.8, 3.1, smoothstep(0.3, 1.3, t)), 0.62] : mode === "warm" ? [5, 0.7] : [1.9, 0.75];
      for (let j = 0; j < 3; j++) {
        const s = { x: body.at[j], v: body.v[j] };
        stepSpring(s, to[j], dt, hz, zeta);
        body.at[j] = s.x;
        body.v[j] = s.v;
      }
      if (mode === "warm") body.at[1] += Math.sin(clock * 85) * aim.shake * 0.035 * S;
      const before = gait.feet.map((f) => f.t);
      stepGait(gait, dt, S, mode === "walk" && speed > 0.15 * S, clung ? wantHand : wantLetters, clung ? 0.9 : 1);
      gait.feet.forEach((f, i) => {
        if (f.t < before[i]) onHand[i] = clung;
      });
    } else {
      // In the air the legs hang and trail.
      gait.feet.forEach((f, i) => {
        if (!planted(f)) return;
        const [hx, hy, hz] = HANG[legPair(i)];
        const reach = len(sub(f.at, body.at)) / S;
        const to = place(body.at, axes, [hx * legSide(i), hy, hz], S);
        const k = mode === "fly" && t < 0.09 && reach < 0.62 ? 0 : 1 - Math.exp(-dt * 17);
        f.at = add(f.at, sub(to, f.at), k);
        f.to = [...f.at];
      });
      if (!gait.feet.every((f) => planted(f))) stepGait(gait, dt, S, false, wantLetters);
    }
    stepSpring(psi, toPsi, dt, turnHz, turnZeta);
    stepSpring(tilt, toTilt, dt, turnHz, 0.8);
    stepSpring(pitch, toPitch, dt, flying ? 2.6 : 1.9, flying ? 0.45 : 0.3);
    stepSpring(roll, toRoll, dt, flying ? 2 : 1.7, flying ? 0.5 : 0.28);
    stepSpring(tailDown, tail, dt, 2.4, 0.3);
    stepSpring(tailSide, 0.04 - clamp(psi.v, -3, 3) * 0.09, dt, 1.7, 0.4);
    axes = axesFrom(psi.x, tilt.x, pitch.x, roll.x);
    stepWings(wings, dt, aim, flying ? beat : null);

    // Head and feelers: to the hand when there is one, else combing the air.
    air += (breath - air) * (1 - Math.exp(-dt * 1.6));
    stirring += (busy - stirring) * (1 - Math.exp(-dt * 4));
    let [side, high] = [0, 0];
    if (now && off < 2.6 && mode !== "hand" && !flying) {
      const d = sub([now.x, -now.y, 0.35 * S], body.at);
      const l = len(d) || 1;
      side = clamp((d[0] * axes[0][0] + d[1] * axes[0][1] + d[2] * axes[0][2]) / l, -1, 1);
      high = clamp((d[0] * axes[1][0] + d[1] * axes[1][1] + d[2] * axes[1][2]) / l, -0.6, 1);
    }
    stepSpring(yaw, side * 0.24, dt, 1.6, 0.8);
    stepSpring(nod, high * 0.22, dt, 1.6, 0.8);
    feel.forEach((f, s) => {
      const sign = s ? 1 : -1;
      const comb = stirring * (0.17 * Math.sin(clock * 4.3 + s * 2.1) + 0.09 * Math.sin(clock * 9.1 + s));
      stepSpring(f.out, clamp(f.base + sign * side * 0.2 + comb, 0.5, 1) + (flying ? 0.25 : 0), dt, 3, 0.6);
      stepSpring(f.up, f.lift + high * 0.5 + stirring * 0.13 * Math.sin(clock * 5.2 + s * 1.3) - (flying ? 0.1 : 0), dt, 3, 0.6);
    });
    return !still(off);
  };
  const still = (off: number): boolean => {
    if (mode !== "sit" || doing.kind !== "none" || heldBy || clock < dust.until || glow > 0 || calm > 0) return false;
    if (off < 2.6 || next < 0.35) return false;
    const slow = [psi, tilt, pitch, roll, tailDown, tailSide, yaw, nod, tall].every((s) => Math.abs(s.v) < 0.03);
    return slow && len(body.v) < 1.2 && gait.feet.every((f) => planted(f)) && wingsRest(wings, SPREAD) && stirring < 0.05;
  };

  const over = (x: number, y: number) => Math.abs(x - body.at[0]) < Math.max(0.95 * S, 34) && Math.abs(-y - body.at[1]) < Math.max(0.62 * S, 34);
  return {
    step,
    dust,
    over,
    /** Seconds until it does something by itself. */
    get rest() {
      return Math.max(0.05, next - 0.3);
    },
    get clock() {
      return clock;
    },
    get mode() {
      return mode;
    },
    get at() {
      return body.at;
    },
    get v() {
      return body.v;
    },
    get glow() {
      return glow;
    },
    get size() {
      return S;
    },
    get flying() {
      return mode === "fly" || (mode === "land" && grabbed === 0);
    },
    /** The frames slept this long. */
    nap(s: number) {
      clock += s;
      next -= s;
    },
    move(to: World, on: Ground) {
      const moved = to.size !== w.size || to.perches[to.home] !== w.perches[w.home] || to.ink.top !== w.ink.top;
      w = to;
      ground = on;
      S = w.size;
      perch = Math.min(perch, w.perches.length - 1);
      if (!moved && mode !== "sit" && mode !== "hatch") return;
      gx = w.perches[perch];
      if (mode !== "hatch") settle();
      onHand.fill(false);
      heldBy = false;
      body.at = stand(gx);
      body.v = [0, 0, 0];
      gait.feet.splice(0, 6, ...newGait([0, 1, 2, 3, 4, 5].map((i) => wantLetters(i, 0))).feet);
    },
    onWave(f: (from: V3) => void) {
      wave = f;
    },
    /** A knock on the title or on itself. */
    knock() {
      if (mode === "hatch") {
        hurry = true;
        queued = true;
        shake(8, [0, 0.3 * S, 0.2 * S], 1);
        body.v[1] -= 0.6 * S;
        return;
      }
      knock();
      if (mode === "warm" || mode === "fly" || mode === "land") return;
      go = (go % 3) + 1;
      if (go < 3) leave(go === 1 ? "round" : "out", mode === "hand" ? 0.45 : 0.78);
      else {
        if (mode !== "sit") settle();
        start("show", 3.9);
        next = 4;
        wave?.(body.at);
      }
    },
    grip(x: number, y: number): boolean {
      if (!over(x, y) || (mode !== "sit" && mode !== "hand")) return false;
      heldBy = true;
      return true;
    },
    letGo(carried: boolean) {
      heldBy = false;
      if (mode === "hand" && carried) leave("home", 0.2);
    },
    planted: (i: number) => planted(gait.feet[i]),
    jumpTo(what: string) {
      if (what === "hatch") {
        fill = 0;
        hurry = false;
        enter("hatch");
      } else if (what === "walk") {
        const i = perch > 0 ? perch - 1 : Math.min(perch + 1, w.perches.length - 1);
        if (fill < 1) fill = 1;
        settle();
        walkTo(i);
      } else {
        fill = 1;
        settle();
        if (what === "next") {
          perch = (perch + 1) % w.perches.length;
          gx = w.perches[perch];
          body.at = stand(gx);
          gait.feet.splice(0, 6, ...newGait([0, 1, 2, 3, 4, 5].map((i) => wantLetters(i, 0))).feet);
          next = 60;
          return;
        }
        if (what === "wait") next = 60;
        else start(what as Doing, { pump: 5, show: 2.5, shiver: 0.7, comb: 2, breathe: 3 }[what] ?? 1);
      }
    },
    posture(): Posture {
      const breathing = 0.5 - 0.5 * Math.cos(clock * (mode === "hatch" ? 7.2 : 5.6));
      const folds = (1 - fill) ** 0.8;
      return {
        size: S, at: body.at, axes,
        tail: { down: tailDown.x, side: tailSide.x, breath: breathing * Math.min(1, air * 1.1) },
        head: { yaw: yaw.x, pitch: nod.x },
        feelers: feel.map((f) => ({ out: f.out.x, up: f.up.x, curl: 0.3 + 0.1 * FEELER.parts * 0.2 })),
        feet: gait.feet.map((f) => f.at),
        wings: wings.wings, fill, folds,
      };
    },
  };
}
export type Moth = ReturnType<typeof createMoth>;
export type { Rect };
