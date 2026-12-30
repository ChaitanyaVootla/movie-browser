/** One bat, one step: what it wants (round the hand, in the funnel, on its way, home), how it gets there, and how it sits. Pure. */
import { clamp, lerp, smoothstep, type Rng } from "../kit";
import type { Pool } from "./pool";
import { LENS, RUSH, rushAt, rushJoin } from "./rush";
import type { V3 } from "./skeleton";
import { FEET, funnelOf, LENGTH, Mode, type Shared, type World } from "./world";

export interface Flight {
  /** False when it hangs and nothing on it moves. */
  step: (i: number, dt: number) => boolean;
  /** A new frame begins. */
  next: () => void;
}

export function createFlight(W: World, p: Pool, s: Shared, rng: Rng, freeHold: () => number): Flight {
  const { x, y, z, vx, vy, vz, hx, hy, hz, ux, uy, uz, mode, size, foldL, foldR } = p;
  const roosts = (i: number) => i >= p.roost0 && i < p.swarm0;
  const cone = funnelOf(W);
  // Where it should be, how fast that place moves, how fast it may go and how hard it pulls. Shared, so nothing is allocated per bat.
  let [gx, gy, gz, mx, my, mz, speed, force] = [0, 0, 0, 0, 0, 0, 0, 0];
  /** Hundreds in the cave: each thinks every third frame and only glides in between. What it has not thought about yet, s. */
  const owed = new Float32Array(p.n);
  let turn = 0;
  // The easings of this step, the same for all: worked out once.
  let [easedFor, easeTurn, easeFold] = [0, 0, 0];

  function round(i: number): void {
    const o = i * 6;
    const pl = p.plane;
    const ring = p.ring[i];
    const reach = (s.ball ? 26 + 7.4 * Math.sqrt(s.followers) : 46 + 5 * Math.sqrt(s.followers)) * W.k * ring ** 0.6;
    const w = (s.ball ? 4.6 : 3) * (0.75 + 0.5 * ring);
    const a = p.spin[i] + s.time * w;
    const c = Math.cos(a) * reach;
    const d = Math.sin(a) * reach;
    const h = s.hand;
    // Those further back in the stream trail behind the hand.
    const lag = s.ball ? 0.05 : 0.14 * ring;
    gx = (h ? h.x - h.vx * lag : x[i]) + pl[o] * c + pl[o + 3] * d;
    gy = (h ? h.y - h.vy * lag : y[i]) + pl[o + 1] * c + pl[o + 4] * d;
    gz = s.handZ + (pl[o + 2] * c + pl[o + 5] * d) * 1.5;
    mx = (pl[o + 3] * c - pl[o] * d) * w;
    my = (pl[o + 4] * c - pl[o + 1] * d) * w;
    mz = (pl[o + 5] * c - pl[o + 2] * d) * w * 1.5;
    speed = 1250 * W.k + 350;
    force = s.ball ? 13 : 7.5;
  }

  /** The cave: arms of bats winding down a funnel that stands on the title. Hollow, so the picture shows between them. */
  function funnel(i: number): void {
    const lean = s.hand ? clamp((s.hand.x - cone.x) * 0.22, -120, 120) : 0;
    const h = p.high[i];
    const wide = p.wall[i] * (1 - 0.34 * h);
    const w = 3.7;
    const a = p.arm[i] + (s.time - (s.show?.at ?? s.time)) * w;
    const c = Math.cos(a);
    const d = Math.sin(a);
    const rx = cone.wide * wide;
    const rz = 400 * wide;
    // Seen from a little below: what comes at us passes high, what goes away passes low, behind the letters.
    const rise = W.height * 0.06 * wide;
    gx = cone.x + lean * (1 - h) + c * rx;
    gy = cone.y + h * cone.tall - d * rise;
    gz = d * rz;
    mx = -d * rx * w;
    my = -c * rise * w;
    mz = c * rz * w;
    speed = 1800 * W.k + 300;
    force = 7;
  }

  /** The second click: along the plan of the rush. Its speed is only what it is seen to do. */
  const seat = { spin: 0, ring: 0, lane: 0 };
  const spot: V3 = [0, 0, 0];
  function rush(i: number, dt: number): boolean {
    const t = s.time - (s.show?.at ?? s.time);
    [seat.spin, seat.ring, seat.lane] = [p.spin[i], (p.ring[i] - 0.4) / 0.6, p.lane[i]];
    if (!rushAt(W.rush, seat, t, spot)) {
      mode[i] = Mode.Gone;
      return true;
    }
    const k = (s.time - p.since[i]) / RUSH.join;
    if (k < 1) rushJoin(W.rush, [p.way[i * 9], p.way[i * 9 + 1]], k, 150 * W.k * (0.7 + 0.6 * seat.ring), spot);
    const w = spot[2] / LENS;
    const nx = W.eye[0] + (spot[0] - W.eye[0]) * w;
    const ny = W.eye[1] + (spot[1] - W.eye[1]) * w;
    const nz = W.eye[2] - spot[2];
    vx[i] = (nx - x[i]) / dt;
    vy[i] = (ny - y[i]) / dt;
    vz[i] = (nz - z[i]) / dt;
    x[i] = nx;
    y[i] = ny;
    z[i] = nz;
    const v = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]) || 1;
    // Reared up a little as it comes: the open wings are what we see.
    const e = 1 - Math.exp(-dt * 9);
    hx[i] += ((vx[i] / v) * 0.7 - hx[i]) * e;
    hy[i] += ((vy[i] / v) * 0.5 - 0.6 - hy[i]) * e;
    hz[i] += (0.72 - hz[i]) * e;
    // Each banks its own way, steepest at the sides.
    ux[i] += (Math.cos(p.spin[i] + t * 2.3) * 0.6 + p.tilt[i] * 0.9 - ux[i]) * e;
    uy[i] += (-0.8 - uy[i]) * e;
    uz[i] += (-0.5 + 0.5 * p.lane[i] - uz[i]) * e;
    p.phase[i] = (p.phase[i] + dt * p.rate[i] * 1.15) % 1;
    foldL[i] *= 1 - e;
    foldR[i] *= 1 - e;
    return true;
  }
  /** Back from behind us: some are seen, down from the upper edge to their place on him; the rest are simply there again. */
  function comeBack(i: number): boolean {
    if (s.time < p.until[i]) return true;
    if (!roosts(i) && i % 5 > 1) {
      arrive(i);
      return true;
    }
    if (roosts(i) && p.holdOf[i] < 0) p.holdOf[i] = freeHold();
    // From past the lens, over the edges of the picture: large and blurred first, then smaller and smaller towards him.
    const [tx, ty] = p.homeOf(i);
    const depth = roosts(i) ? 0.9 : 0.35 + rng() * 0.5;
    const around = rng();
    const sx = roosts(i) ? tx + (rng() - 0.3) * 200 * W.k : lerp(0.46, 1.04, around) * W.width;
    const sy = roosts(i) || around < 0.72 ? -30 * W.k : lerp(-0.05, 0.6, rng()) * W.height;
    x[i] = W.eye[0] + ((sy < 0 ? sx : W.width * 1.04) - W.eye[0]) * depth;
    y[i] = W.eye[1] + (sy - W.eye[1]) * depth;
    z[i] = LENS * (1 - depth);
    vx[i] = (tx - x[i]) * (1 + rng());
    vy[i] = (ty - y[i]) * (0.4 + rng());
    vz[i] = -z[i] * 1.5;
    mode[i] = Mode.Return;
    p.since[i] = s.time;
    p.until[i] = Infinity;
    return true;
  }

  function aim(i: number): void {
    mx = my = mz = 0;
    if (mode[i] === Mode.Follow) return round(i);
    if (mode[i] === Mode.Vortex) return funnel(i);
    if (mode[i] === Mode.Roam) {
      const q = i * 9 + p.leg[i] * 3;
      [gx, gy, gz] = [p.way[q], p.way[q + 1], p.way[q + 2]];
      speed = (430 + 60 * p.lane[i]) * W.k + 60;
      force = 2.6;
      return;
    }
    const home = p.homeOf(i);
    gx = home[0];
    gy = home[1];
    gz = home[2];
    // A roosting bat comes in from below.
    if (roosts(i)) gy += 26 * W.k;
    speed = (s.show || s.closing ? 1500 : 760) * W.k + 80;
    force = 5;
  }

  function arrive(i: number): void {
    if (!roosts(i)) {
      mode[i] = Mode.Home;
      p.out[i] = 0;
      return;
    }
    mode[i] = Mode.Land;
    p.since[i] = s.time;
    p.turnTo[i] = (rng() - 0.5) * 1.8;
  }

  /** Feet on the letter: it swings to rest, turns, and now and then opens one wing. */
  function hang(i: number, dt: number): boolean {
    const landing = mode[i] === Mode.Land;
    const h = W.holds[p.holdOf[i]];
    if (landing && s.time - p.since[i] > 0.5) mode[i] = Mode.Hang;
    const q = landing ? 1 - Math.exp(-dt * 11) : 1;
    x[i] += (h.x - x[i]) * q;
    // As long as this place has room for, or it would hang into the words below.
    size[i] += (h.length / LENGTH - size[i]) * q;
    y[i] += (h.y + size[i] * FEET - y[i]) * q;
    z[i] += (6 - z[i]) * q;
    vx[i] = vy[i] = vz[i] = 0;
    const left = p.stretch[i] - s.time;
    const sway = left > 0 ? Math.sin(left * 7) * 0.07 * Math.min(1, left) : 0;
    const e = 1 - Math.exp(-dt * 9);
    hx[i] += (sway - hx[i]) * e;
    hy[i] += (1 - hy[i]) * e;
    hz[i] += (0.1 - hz[i]) * e;
    ux[i] += (Math.sin(p.turnTo[i]) - ux[i]) * e;
    uy[i] += (0 - uy[i]) * e;
    uz[i] += (-Math.cos(p.turnTo[i]) - uz[i]) * e;
    // One wing opens, holds, and is folded away again.
    const open = left > 0 ? smoothstep(1.5, 1.15, left) * smoothstep(0, 0.45, left) * 0.66 : 0;
    const w = 1 - Math.exp(-dt * 10);
    const [goL, goR] = [Math.min(p.restL[i], 1 - (p.lane[i] < 0 ? open : 0)), Math.min(p.restR[i], 1 - (p.lane[i] >= 0 ? open : 0))];
    foldL[i] += (goL - foldL[i]) * w;
    foldR[i] += (goR - foldR[i]) * w;
    return landing || left > -0.3 || Math.abs(foldL[i] - goL) + Math.abs(foldR[i] - goR) > 0.01;
  }

  function step(i: number, frame: number): boolean {
    if (mode[i] === Mode.Hang || mode[i] === Mode.Land) return hang(i, frame);
    if (mode[i] === Mode.Rush) return rush(i, frame);
    if (mode[i] === Mode.Gone) return comeBack(i);
    let dt = frame;
    // Not those round the hand: they answer at once.
    if (i >= p.swarm0 && mode[i] !== Mode.Follow && mode[i] !== Mode.Roam) {
      owed[i] += frame;
      if ((i + turn) % 3 && owed[i] < 0.045) {
        x[i] += vx[i] * frame;
        y[i] += vy[i] * frame;
        z[i] = Math.min(900, z[i] + vz[i] * frame);
        p.phase[i] = (p.phase[i] + frame * p.rate[i]) % 1;
        return true;
      }
      dt = owed[i];
    }
    owed[i] = 0;
    if (dt !== easedFor) {
      easedFor = dt;
      easeTurn = 1 - Math.exp(-dt * 10);
      easeFold = 1 - Math.exp(-dt * 13);
    }
    if (s.time > p.until[i] && mode[i] !== Mode.Return) {
      mode[i] = Mode.Return;
      p.since[i] = s.time;
      p.until[i] = Infinity;
      if (roosts(i) && p.holdOf[i] < 0) p.holdOf[i] = freeHold();
    }
    const m = mode[i];
    let ax = 0;
    let ay = 0;
    let az = 0;
    if (m === Mode.Burst) {
      const drag = Math.exp(-dt * 1.5);
      vx[i] *= drag;
      vy[i] = vy[i] * drag - 30 * dt;
      vz[i] *= drag;
    } else {
      aim(i);
      const dx = gx - x[i];
      const dy = gy - y[i];
      const dz = gz - z[i];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (m === Mode.Roam && d < 70 * W.k + 20) {
        if (++p.leg[i] >= p.legs[i]) p.until[i] = s.time;
      } else if (m === Mode.Return && (d < 20 * W.k + 6 || s.time - p.since[i] > 4)) {
        arrive(i);
        return true;
      }
      const v = Math.min(speed, d * (m === Mode.Return || m === Mode.Roam ? 3.4 : force * 0.9)) / d;
      ax = (dx * v + mx - vx[i]) * force;
      ay = (dy * v + my - vy[i]) * force;
      az = (dz * v + mz - vz[i]) * force;
      const most = 9000 * W.k;
      const a = Math.sqrt(ax * ax + ay * ay + az * az);
      if (a > most) {
        ax *= most / a;
        ay *= most / a;
        az *= most / a;
      }
    }
    // They never fly straight.
    const j = (m === Mode.Vortex ? 380 : 620) * W.k;
    ax += Math.sin(s.time * 9.1 + p.spin[i] * 5) * j;
    ay += Math.sin(s.time * 11.7 + p.spin[i] * 9) * j;
    vx[i] += ax * dt;
    vy[i] += ay * dt;
    vz[i] += az * dt;
    // The frames it glided through have moved it already.
    x[i] += vx[i] * frame;
    y[i] += vy[i] * frame;
    z[i] = Math.min(900, z[i] + vz[i] * frame);
    const v = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]) || 1;
    const e = easeTurn;
    if (v > 30) {
      // Turned a little to us or away from us: a bat is its two open wings.
      const face = Math.sign(p.tilt[i]) * (m === Mode.Vortex ? 0.5 : 0.95);
      hx[i] += ((vx[i] / v) * 0.8 - hx[i]) * e;
      hy[i] += ((vy[i] / v) * 0.8 - 0.12 - hy[i]) * e;
      hz[i] += (vz[i] / v + face - hz[i]) * e;
    }
    const g = 1700 * W.k;
    const tilt = p.tilt[i];
    ux[i] += (clamp(ax / g, -1.4, 1.4) - ux[i]) * e;
    uy[i] += (-Math.cos(tilt) + clamp(ay / g, -0.8, 0.8) - uy[i]) * e;
    uz[i] += (Math.sin(tilt) - uz[i]) * e;
    p.phase[i] = (p.phase[i] + frame * p.rate[i] * (1 + 0.45 * Math.min(1, Math.abs(ax) / 5000))) % 1;
    const shut = m === Mode.Return && i >= p.swarm0 ? 0.3 : 0;
    const o = easeFold;
    foldL[i] += (shut - foldL[i]) * o;
    foldR[i] += (shut - foldR[i]) * o;
    return true;
  }
  return { step, next: () => void turn++ };
}
