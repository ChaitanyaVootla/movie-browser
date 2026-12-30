/**
 * Who flies when. Pure numbers, no DOM: the runner feeds it the hand and the clock and sends `fill` to the GPU. Three
 * kinds share one pool: the photo's painted bats (each leaves a hole until it is back), the roost under the letters, and
 * the cape's pieces (sorted by when they leave: low and near the title first).
 */
import { clamp, createRng, lerp, type Rect } from "../kit";
import { LAST_TO_LEAVE } from "./cape";
import { createFlight } from "./flight";
import { createPool, createWriter } from "./pool";
import { LENS, RUSH } from "./rush";
import type { V3 } from "./skeleton";
import { Mode, SHOW, type CapeState, type Hand, type Shared, type World } from "./world";

export type Flock = ReturnType<typeof createFlock>;

export function createFlock(W: World, seed: number) {
  const rng = createRng(seed);
  const r = (a: number, b: number) => a + (b - a) * rng();
  const p = createPool(W, rng);
  const { n, nPainted, nRoost, nSwarm, roost0, swarm0, mode, x, y, z, vx, vy, vz } = p;
  const s: Shared = { time: 0, hand: null, handZ: 0, ball: false, followers: 0, show: null, closing: null };
  const cape: CapeState = { gone: 0, whole: 0 };
  const flash = { x: 0, y: 0, at: -9 };
  /** The middle of those that follow the hand: the light stands behind them. */
  const middle = { x: 0, y: 0 };
  let ballAt = 0;
  let quietAt = 0;

  const freeHold = (): number => {
    const taken = new Set(Array.from(p.holdOf.subarray(roost0, swarm0)));
    const free = W.holds.map((_, h) => h).filter((h) => !taken.has(h));
    return free.length ? free[Math.floor(rng() * free.length)] : -1;
  };
  const flight = createFlight(W, p, s, rng, freeHold);

  const countIf = (is: (m: Mode) => boolean): number => {
    let c = 0;
    for (let i = 0; i < n; i++) if (is(mode[i])) c++;
    return c;
  };
  /** Off it goes, from wherever it is. */
  const launch = (i: number, to: Mode) => {
    if (mode[i] === Mode.Home) {
      [x[i], y[i], z[i]] = p.homeOf(i);
      const nose = i < nPainted ? W.painted[i].nose : null;
      const a = r(-2.9, -1.1);
      const v = r(120, 300) * W.k;
      [vx[i], vy[i], vz[i]] = nose ? [nose[0] * 170 * W.k, nose[1] * 170 * W.k, 60] : [Math.cos(a) * v - 90 * W.k, Math.sin(a) * v * 0.8, r(-140, 260)];
      const l = Math.hypot(vx[i], vy[i], vz[i]) || 1;
      [p.hx[i], p.hy[i], p.hz[i]] = [vx[i] / l, vy[i] / l, vz[i] / l];
      [p.ux[i], p.uy[i], p.uz[i]] = [0, -0.3, Math.sign(p.tilt[i])];
      p.foldL[i] = p.foldR[i] = 0.25;
    } else if (mode[i] === Mode.Hang || mode[i] === Mode.Land) {
      // It lets go and drops before the wings catch it.
      vy[i] = r(150, 240) * W.k;
      vx[i] = r(-90, 90) * W.k;
      vz[i] = r(40, 160);
      p.stretch[i] = 0;
    }
    mode[i] = to;
    p.since[i] = s.time;
    p.until[i] = Infinity;
  };
  const roam = (i: number, points: readonly V3[]) => {
    launch(i, Mode.Roam);
    points.slice(0, 3).forEach((q, j) => p.way.set(q, i * 9 + j * 3));
    p.leg[i] = 0;
    p.legs[i] = Math.min(3, points.length);
  };
  const follow = (i: number) => {
    launch(i, Mode.Follow);
    if (i >= swarm0) p.out[i] = 1;
  };
  /** A way across the dark, past the title, and round behind him. */
  const crossing = (i: number): V3[] => {
    const t = W.title;
    if (W.phone)
      // Large and near through the clear sky beside him; under it are only words.
      return [
        [W.width * r(0.14, 0.38), t.top * r(0.35, 0.75), r(180, 420)],
        [W.width * r(0.02, 0.26), t.top * r(0.15, 0.6), r(120, 520)],
        [W.width * r(0.5, 0.7), t.top * r(0.05, 0.4), r(-420, -200)],
      ];
    // Above the letters: under them are words.
    const yy = t.top - r(20, 150) * W.k;
    return [
      [t.left + t.width * r(0.55, 1.05), yy, r(60, 330)],
      [t.left + t.width * r(0.05, 0.45), t.top + r(-150, 70) * W.k, r(-260, 240)],
      [lerp(x[i], W.width * 0.7, 0.4), W.height * r(0.1, 0.4), r(-420, -160)],
    ];
  };
  /** Off to the far swarm, from where it is seen now. */
  const joinRush = (i: number) => {
    if (mode[i] === Mode.Rush || mode[i] === Mode.Gone) return;
    launch(i, Mode.Rush);
    const w = (LENS - z[i]) / LENS;
    p.way[i * 9] = W.eye[0] + (x[i] - W.eye[0]) / w;
    p.way[i * 9 + 1] = W.eye[1] + (y[i] - W.eye[1]) / w;
  };
  const nextAtHome = (): number => {
    for (let j = 0; j < nSwarm; j++) if (mode[swarm0 + j] === Mode.Home) return swarm0 + j;
    return -1;
  };

  /** The cave show's own clock: who leaves, when they turn back, how the cape closes and falls apart again. */
  function stepShow(): void {
    const { show, time } = s;
    if (show) {
      const t = time - show.at;
      const upTo = Math.ceil(nSwarm * clamp((t - 0.03) / (show.rush ? RUSH.out : SHOW.out), 0, 1) ** 0.85);
      const [back, spread] = show.rush ? [RUSH.back, RUSH.backSpread] : [SHOW.back, SHOW.backSpread];
      for (; show.next < upTo; show.next++) {
        const i = swarm0 + show.next;
        if (show.rush) joinRush(i);
        else if (mode[i] === Mode.Home) launch(i, Mode.Vortex);
        else mode[i] = Mode.Vortex;
        p.out[i] = 1;
        p.until[i] = show.at + back + (1 - show.next / nSwarm) * spread;
      }
      if (t > back && !s.closing) s.closing = { stage: 0, at: time, next: 0 };
    }
    let last = nSwarm - 1;
    while (last >= 0 && !p.out[swarm0 + last]) last--;
    const c = s.closing;
    if (!c) {
      cape.gone = last < 0 ? 0 : W.pieces[last].leaves + 0.004;
      cape.whole = 0;
    } else if (c.stage === 0) {
      cape.gone = LAST_TO_LEAVE + 0.004;
      cape.whole = last < 0 ? 1 : clamp(1 - W.pieces[last].leaves - 0.004, 0, 1);
      if (last < 0) s.closing = { stage: 1, at: time, next: 0 };
    } else if (c.stage === 1) {
      cape.gone = 0;
      cape.whole = 1;
      s.show = null;
      if (time - c.at > SHOW.whole) s.closing = { stage: 2, at: time, next: 0 };
    } else {
      const k = clamp((time - c.at) / SHOW.crumble, 0, 1);
      cape.whole = 1 - k;
      while (c.next < nSwarm && W.pieces[c.next].leaves < k) {
        // One in four really flies: a short turn in the light and back.
        const i = swarm0 + c.next++;
        if (c.next % 4 === 0 && mode[i] === Mode.Home) {
          // On a phone the words begin under the picture: there they turn higher.
          const [hx, h] = [W.pieces[i - swarm0].x, W.phone ? W.title.top * 0.8 : W.height];
          roam(i, [[hx + r(-190, 90) * W.k, h * r(0.55, 0.98), r(0, 320)], [hx + r(-60, 160) * W.k, h * r(0.6, 1), r(-200, 60)]]);
        }
      }
      if (k >= 1) s.closing = null;
    }
  }

  function step(now: number, dt: number): boolean {
    s.time = now;
    const { hand } = s;
    if (hand) {
      // The last speed counts only while it moves.
      const rest = Math.exp(-dt * 9);
      hand.vx *= rest;
      hand.vy *= rest;
    }
    s.handZ += ((hand?.behind ? -190 : 70) - s.handZ) * (1 - Math.exp(-dt * 7));
    if (s.ball && !s.show && !s.closing) {
      // The longer it is held, the more come out of the cape.
      const want = Math.min(nSwarm * 0.42, 10 + (now - ballAt) * 85);
      for (let c = 0; c < 4 && s.followers - nRoost < want; c++, s.followers++) {
        const i = nextAtHome();
        if (i < 0) break;
        follow(i);
      }
    }
    let busy = false;
    flight.next();
    let [count, sum, sx, sy] = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      if (mode[i] === Mode.Home) continue;
      if (mode[i] === Mode.Follow) {
        count++;
        // Those still on their way hardly count.
        const near = 1 / (1 + ((x[i] - (hand?.x ?? x[i])) ** 2 + (y[i] - (hand?.y ?? y[i])) ** 2) / (150 * W.k) ** 2);
        [sum, sx, sy] = [sum + near, sx + x[i] * near, sy + y[i] * near];
      }
      if (flight.step(i, dt)) busy = true;
    }
    s.followers = count;
    if (count) [middle.x, middle.y] = [sx / sum, sy / sum];
    if (!s.ball && count && now > quietAt) for (let i = 0; i < n; i++) if (mode[i] === Mode.Follow) p.until[i] = now + rng() * 0.6;
    if (s.show || s.closing || cape.gone > 0 || count) stepShow();
    return busy || !!s.show || !!s.closing || s.ball;
  }

  return {
    count: n,
    /** Every bat twice (itself and across the funnel), and again those over the letters. */
    capacity: n * 4,
    cape: cape as Readonly<CapeState>,
    flash: flash as Readonly<typeof flash>,
    middle: middle as Readonly<typeof middle>,
    step,
    /** Writes the bats in view; the buffer holds at least `capacity * STRIDE` numbers. */
    fill: createWriter(p, W, s),
    /** 1 while a painted bat is out of the picture (in the cave show the cape opens by itself). */
    away: (i: number): number => (mode[i] === Mode.Home || s.show || s.closing ? 0 : 1),
    hanging: (): number => countIf((m) => m === Mode.Hang),
    flying: (): number => countIf((m) => m !== Mode.Hang && m !== Mode.Home),
    playing: (): boolean => !!s.show || !!s.closing || s.ball,
    get followers() {
      return s.followers;
    },
    /** The hand moves over the hero: the nearest drop and follow, and while it keeps moving more come. False when no one cares. */
    lead: (h: Hand, now: number, most: number, scare: number): boolean => {
      s.time = now;
      s.hand = h;
      if (s.show || s.closing) return true;
      let came = false;
      for (let i = roost0; i < swarm0; i++)
        if ((mode[i] === Mode.Hang || mode[i] === Mode.Land) && Math.hypot(x[i] - h.x, y[i] - h.y) < scare) {
          follow(i);
          came = true;
        }
      if (!came && s.followers === 0) return false;
      if (Math.hypot(h.vx, h.vy) > 40) quietAt = now + 2.4;
      else if (came) quietAt = Math.max(quietAt, now + 2.4);
      if (s.followers < most && rng() < 0.3) {
        const q = Math.floor(rng() * nPainted);
        const i = mode[q] === Mode.Home && rng() < 0.4 ? q : nextAtHome();
        if (i >= 0) follow(i);
      }
      return true;
    },
    /** Held: everyone out of the roost, and the cape sends more and more. */
    gather: (h: Hand, now: number) => {
      s.hand = h;
      if (s.ball) return;
      s.time = now;
      s.ball = true;
      ballAt = now;
      if (s.show || s.closing) return;
      for (let i = 0; i < swarm0; i++) if (mode[i] !== Mode.Follow) follow(i);
    },
    /** Let go: they burst out of the hand, along the throw. */
    burst: (h: Hand, now: number) => {
      s.time = now;
      s.hand = h;
      if (!s.ball) return;
      s.ball = false;
      const v = Math.hypot(h.vx, h.vy);
      const cut = v > 1500 ? 1500 / v : 1;
      [flash.x, flash.y, flash.at] = [h.x + h.vx * cut * 0.12, h.y + h.vy * cut * 0.12, now];
      for (let i = 0; i < n; i++) {
        if (mode[i] !== Mode.Follow) continue;
        const [dx, dy, dz] = [x[i] - h.x, y[i] - h.y, z[i] - s.handZ];
        const d = Math.hypot(dx, dy, dz) || 1;
        const push = r(260, 820) * W.k;
        const k = cut * r(0.55, 1.15);
        vx[i] = h.vx * k + (dx / d) * push;
        vy[i] = h.vy * k + (dy / d) * push;
        vz[i] = (dz / d) * push * 1.2 + r(-120, 420);
        mode[i] = Mode.Burst;
        p.since[i] = now;
        p.until[i] = now + 0.55 + (i >= swarm0 ? (1 - (i - swarm0) / nSwarm) * 0.9 : r(0.2, 1));
      }
    },
    leave: () => {
      s.hand = null;
    },
    /** The cave, or the rush at the lens. False while it is already running (then the click only scatters them). */
    cave: (now: number, rush: boolean): boolean => {
      s.time = now;
      if (s.show || (s.closing && s.closing.stage === 0)) return false;
      s.ball = false;
      s.closing = null;
      cape.whole = 0;
      s.show = { at: now, next: 0, rush };
      for (let i = 0; i < swarm0; i++) {
        if (rush) joinRush(i);
        else launch(i, Mode.Vortex);
        p.until[i] = now + (rush ? RUSH.back : SHOW.back) + r(0.1, 0.9);
      }
      return true;
    },
    scatter: (px: number, py: number) => {
      for (let i = 0; i < n; i++) {
        if (mode[i] === Mode.Home || mode[i] === Mode.Hang) continue;
        const [dx, dy] = [x[i] - px, y[i] - py];
        const d = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 1 - d / (320 * W.k)) * 1500 * W.k;
        vx[i] += (dx / d) * push;
        vy[i] += (dy / d) * push;
        vz[i] += push * (rng() - 0.3);
      }
    },
    /** `count` bats peel off him and cross the dark; one roosting bat may change its place. */
    peel: (now: number, count: number, move: boolean) => {
      s.time = now;
      if (s.show || s.closing || s.ball) return;
      for (let c = 0; c < count; c++) {
        const q = Math.floor(rng() * nPainted);
        const i = c === 0 && mode[q] === Mode.Home ? q : swarm0 + Math.floor(rng() * nSwarm);
        if (mode[i] !== Mode.Home) continue;
        launch(i, Mode.Roam);
        roam(i, crossing(i));
      }
      if (!move || !nRoost) return;
      const i = roost0 + Math.floor(rng() * nRoost);
      if (mode[i] !== Mode.Hang) return;
      const h = freeHold();
      roam(i, [[W.title.left + W.title.width * r(0.3, 1.1), W.title.top - r(60, 150) * W.k, r(80, 380)], [W.width * r(0.45, 0.6), W.height * r(0.2, 0.6), r(-300, 0)]]);
      if (h >= 0) p.holdOf[i] = h;
    },
    /** For a still picture: whoever is just crossing these boxes stays at home. */
    clear: (boxes: readonly Rect[], margin: number) => {
      for (let i = 0; i < n; i++) {
        if (mode[i] === Mode.Home || mode[i] === Mode.Hang) continue;
        if (boxes.some((b) => x[i] > b.left - margin && x[i] < b.left + b.width + margin && y[i] > b.top - margin && y[i] < b.top + b.height + margin)) mode[i] = Mode.Home;
      }
    },
    /** One hanging bat shuffles and opens a wing. */
    fidget: (now: number) => {
      s.time = now;
      if (!nRoost) return;
      const i = roost0 + Math.floor(rng() * nRoost);
      if (mode[i] !== Mode.Hang) return;
      p.stretch[i] = now + 1.5;
      p.turnTo[i] = clamp(p.turnTo[i] + r(-0.5, 0.5), -1, 1);
    },
  };
}
