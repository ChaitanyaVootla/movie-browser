/**
 * The soot sprites' minds and bodies (no drawing, no DOM). A small crowd lives
 * on the title's top line (`ledge.ts`): they stroll in short hopping bouts,
 * stop and look about, blink; carriers walk slow and low under a lump of coal
 * and now and then tire, the coal comes down on them and squashes them flat,
 * then they puff back up and lift it again. They are shy: a pointer coming
 * close freezes the near ones, eyes wide, and they scuttle to a letter and sink
 * behind it, peeking over its top, until it goes. Thrown star candy beats
 * shyness: everyone drops what it is doing and swarms, each takes one, carries
 * it off and eats it; carriers then go back for their coal.
 *
 * Rules the scheduler keeps: at least two stand still at any time in ordinary
 * life, and at least one even in a swarm; every start and stop is eased
 * (`gait.ts`), sinking and rising are critically damped springs.
 *
 * Units: CSS px in the ledge's frame (the logo's drawn rectangle), seconds.
 */

import { advanceGait, bodyX, gaitDone, GAITS, hopY, stopAfterThisStep, xAfterStep } from "./gait";
import { groundAt, segmentOf, standRange, type Ledge } from "./ledge";
import { GRAVITY, lookAt, puff, setMode, stepSpring, type Candy, type Sprite, type World } from "./crowd-core";
import { peekDepth, think, throwOffCoal } from "./minds";

export * from "./crowd-core";

/** Body sizes across the crowd, so it is a crowd and not a row of copies. */
const SIZE_MIX = [1.06, 0.93, 1.0, 0.88, 1.1, 0.95, 1.02, 0.9, 0.98];

/** Where n sprites start: spread over the ledge, jittered, carriers spread among them. */
export function makeCrowd(ledge: Ledge, count: number, carriers: number, size: number, random: () => number): Sprite[] {
  const total = ledge.segments.reduce((s, g) => s + (g.to - g.from), 0);
  const sprites: Sprite[] = [];
  const carrierIdx = new Set<number>();
  for (let k = 0; k < carriers; k++) carrierIdx.add(Math.round(((k + 0.5) * count) / Math.max(1, carriers) - 0.5));
  for (let i = 0; i < count; i++) {
    // Position along the ledge's total length, then onto its segment.
    let along = ((i + 0.5) / count + (random() - 0.5) * (0.5 / count)) * total;
    let seg = ledge.segments[0];
    for (const g of ledge.segments) {
      if (along <= g.to - g.from) {
        seg = g;
        break;
      }
      along -= g.to - g.from;
    }
    const s = size * SIZE_MIX[i % SIZE_MIX.length];
    const [lo, hi] = standRange(seg, s);
    const x = Math.max(lo, Math.min(hi, seg.from + along));
    const carrier = carrierIdx.has(i);
    sprites.push({
      id: i,
      size: s,
      look: i % 2,
      boil: random() * 4,
      carrier,
      x,
      facing: random() < 0.5 ? -1 : 1,
      gait: null,
      stopSoon: false,
      after: null,
      raise: 0,
      raiseV: 0,
      sy: carrier ? 0.94 : 1,
      syV: 0,
      syTarget: 1,
      sink: 0,
      sinkV: 0,
      sinkTarget: 0,
      load: carrier ? "coal" : null,
      loadShape: i % 3,
      lift: carrier ? 1 : 0,
      liftV: 0,
      liftTarget: carrier ? 1 : 0,
      loadScale: 1,
      tilt: 0,
      tiltV: 0,
      shake: 0,
      eyeX: random() * 2 - 1,
      eyeY: 0,
      eyeTX: 0,
      eyeTY: 0,
      nextLook: random() * 1.5,
      open: 1,
      blinkAt: 1 + random() * 4,
      wide: 0,
      wideTarget: 0,
      squint: 0,
      squintTarget: 0,
      mode: "idle",
      modeT: 0,
      // Rest a while first, one after another.
      wait: 1 + i * 0.7 + random() * 1.5,
      coal: null,
      candy: null,
      spot: null,
      duckIn: 0,
      ducking: false,
      safeFor: 0,
      calm: 0,
      puffed: false,
    });
  }
  return sprites;
}

export function makeWorld(ledge: Ledge, sprites: Sprite[], random: () => number): World {
  return { ledge, sprites, candies: [], coals: [], puffs: [], random, t: 0, threat: null, shyR: 0, scrollHide: false, scrollLook: false, cheap: false };
}

/** The body's bottom (where it meets the ground, or would), px. */
export function bottomOf(world: World, s: Sprite): number {
  return groundAt(world.ledge, s.x) - s.raise - (s.gait ? hopY(s.gait) : 0) + s.sink;
}

/**
 * Throw candy from (x, y) (ledge frame). One star per sprite lands on the
 * ledge around the point under the throw; every sprite drops what it is doing.
 */
export function throwCandy(world: World, x: number, y: number): void {
  const { ledge, sprites, random } = world;
  if (!sprites.length) return;
  const all = ledge.segments;
  const lo = all[0].from;
  const hi = all[all.length - 1].to;
  const size = sprites.reduce((m, s) => m + s.size, 0) / sprites.length;
  const n = sprites.length;
  const spread = size * 0.85;
  const centre = Math.max(lo + spread * (n / 2), Math.min(hi - spread * (n / 2), x));
  const fresh: Candy[] = [];
  for (let k = 0; k < n; k++) {
    const want = centre + (k - (n - 1) / 2) * spread + (random() - 0.5) * size * 0.4;
    const seg = segmentOf(ledge, want);
    const [a, b] = standRange(seg, size * 0.6);
    const landX = Math.max(a, Math.min(b, want));
    const restY = groundAt(ledge, landX) - size * 0.2;
    // A low toss: its top a little over the higher of the two ends, so it never sails up under the navbar.
    const top = Math.min(y, restY) - size * (1.1 + random() * 0.7);
    const vy = -Math.sqrt(2 * GRAVITY * Math.max(0, y - top));
    const T = -vy / GRAVITY + Math.sqrt((2 * Math.max(0, restY - top)) / GRAVITY);
    fresh.push({
      x,
      y,
      vx: (landX - x) / Math.max(0.2, T),
      vy,
      landX,
      restY,
      landed: false,
      bounced: false,
      angle: random() * Math.PI,
      spin: (random() - 0.5) * 14,
      color: Math.floor(random() * 5),
      claimedBy: -1,
      taken: false,
      gone: false,
    });
  }
  world.candies.push(...fresh);
  // Nearest first: each sprite claims the nearest free star.
  const pairs: { s: Sprite; c: Candy; d: number }[] = [];
  for (const s of sprites) for (const c of fresh) pairs.push({ s, c, d: Math.abs(c.landX - s.x) });
  pairs.sort((a, b) => a.d - b.d);
  const claimed = new Set<Sprite>();
  for (const { s, c } of pairs) {
    if (claimed.has(s) || c.claimedBy >= 0) continue;
    if (s.candy && !s.candy.taken) s.candy.claimedBy = -1;
    if (s.load === "candy") continue; // already has one, keeps it
    c.claimedBy = s.id;
    s.candy = c;
    claimed.add(s);
  }
  const ranked = [...claimed].sort((a, b) => Math.abs((a.candy?.landX ?? 0) - a.x) - Math.abs((b.candy?.landX ?? 0) - b.x));
  ranked.forEach((s, rank) => {
    if (s.mode === "tired") s.liftTarget = 0;
    throwOffCoal(world, s);
    s.gait = null;
    s.spot = null;
    s.sinkTarget = 0;
    s.wideTarget = 0.7;
    s.squintTarget = 0;
    s.shake = 0;
    s.syTarget = 1;
    setMode(s, "eyeing", 0.12 + rank * 0.11 + random() * 0.2);
  });
}

/** One step of the whole crowd. */
export function stepWorld(world: World, dt: number): void {
  world.t += dt;
  const { sprites, random } = world;
  for (const s of sprites) think(world, s, dt);

  for (const s of sprites) {
    // Walking.
    if (s.gait) {
      const g = s.gait;
      const landed = advanceGait(g, dt);
      if (landed > 0 && !gaitDone(g)) {
        s.syV -= g.kind === "bound" ? 2.6 : g.kind === "laden" ? 0.9 : 1.3;
        if (s.stopSoon) stopAfterThisStep(g);
        else if (g.kind === "stroll" || g.kind === "laden") {
          // Do not walk into a neighbour: stop at the end of this step instead.
          const next = xAfterStep(g, g.i + 1);
          const near = sprites.some((o) => o !== s && o.sink < o.size * 0.4 && (o.x - s.x) * g.dir > 0 && Math.abs(o.x - next) < (o.size + s.size) * 0.46);
          if (near) stopAfterThisStep(g);
          else if (s.load === "coal" && s.mode === "walk" && random() < 0.05) {
            stopAfterThisStep(g);
            s.after = "tired";
          }
        }
      }
      s.x = bodyX(g);
      if (gaitDone(g)) {
        s.syV -= g.kind === "bound" ? 2 : 1;
        s.gait = null;
        const after = s.after;
        s.after = null;
        if (after === "tired") setMode(s, "tired");
        else if (after === "hiding" && s.mode === "flee") {
          setMode(s, "hiding");
          s.duckIn = 1 + random() * 1.5;
        } else if (after === "pick" && s.mode === "rush" && s.candy?.landed) setMode(s, "pick");
      }
    }
    const style = s.gait ? GAITS[s.gait.kind] : null;
    [s.raise, s.raiseV] = stepSpring(s.raise, s.raiseV, style ? style.raise * s.size : 0, 26, 1, dt);
    if (s.raise < 0) s.raise = 0;
    // Breathing: a slow soft swell.
    const breathe = 0.022 * Math.sin(world.t * 3.4 + s.id * 1.7);
    [s.sy, s.syV] = stepSpring(s.sy, s.syV, (s.load === "coal" && s.mode !== "tired" ? 0.94 : 1) * s.syTarget + breathe, 15, 0.42, dt);
    s.sy = Math.max(0.45, Math.min(1.25, s.sy));
    [s.sink, s.sinkV] = stepSpring(s.sink, s.sinkV, s.sinkTarget, s.mode === "eyeing" ? 14 : 8.5, 1, dt);
    if (s.sink < 0) s.sink = 0;
    [s.lift, s.liftV] = stepSpring(s.lift, s.liftV, s.liftTarget, 9, 0.9, dt);
    // The load sways with the steps and lags the walk.
    let tiltTarget = 0;
    if (s.gait) tiltTarget = -s.gait.dir * (s.gait.kind === "laden" ? 0.1 : 0.05) + 0.06 * Math.sin(Math.PI * 2 * (s.gait.i + s.gait.u) * 0.5);
    if (s.shake > 0) tiltTarget += 0.05 * Math.sin(world.t * 13);
    [s.tilt, s.tiltV] = stepSpring(s.tilt, s.tiltV, tiltTarget, 10, 0.32, dt);

    // Eyes.
    if (s.mode === "idle" || s.mode === "walk") {
      s.nextLook -= dt;
      if (s.gait) {
        s.eyeTX = s.gait.dir * 0.85;
        s.eyeTY = 0.1;
      } else if (world.threat && Math.hypot(world.threat.x - s.x, world.threat.y - groundAt(world.ledge, s.x)) < world.shyR * 2.6) {
        lookAt(s, world.threat.x, world.threat.y, groundAt(world.ledge, s.x) - s.size * 0.6);
      } else if (s.nextLook <= 0) {
        s.nextLook = 0.7 + random() * 1.8;
        s.eyeTX = random() * 2 - 1;
        s.eyeTY = random() * 0.8 - 0.55;
      }
      if (world.scrollLook) s.eyeTY = -1;
    }
    const eyeEase = 1 - Math.exp(-dt / 0.09);
    s.eyeX += (s.eyeTX - s.eyeX) * eyeEase;
    s.eyeY += (s.eyeTY - s.eyeY) * eyeEase;
    if (!s.gait && Math.abs(s.eyeX) > 0.35) s.facing = s.eyeX > 0 ? 1 : -1;
    s.wide += (s.wideTarget - s.wide) * (1 - Math.exp(-dt / 0.08));
    s.squint += (s.squintTarget - s.squint) * (1 - Math.exp(-dt / 0.1));
    s.blinkAt -= dt;
    if (s.blinkAt <= 0) {
      const b = -s.blinkAt;
      // A quick, soft blink (~0.16 s).
      s.open = b < 0.16 ? Math.abs(Math.cos((b / 0.16) * Math.PI)) * 0.92 + 0.08 : 1;
      if (b >= 0.16) {
        s.open = 1;
        s.blinkAt = 1.6 + random() * 3.8;
      }
    }
  }

  // Candy, dropped coal, soot.
  for (const c of world.candies) {
    if (c.taken || c.landed) continue;
    c.vy += GRAVITY * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
    if (c.vy > 0 && c.y >= c.restY && Math.abs(c.x - c.landX) < 40) {
      c.y = c.restY;
      if (!c.bounced && c.vy > 160) {
        c.bounced = true;
        c.vy = -c.vy * 0.28;
        c.vx *= 0.3;
        c.spin *= 0.4;
      } else {
        c.landed = true;
        c.x = c.landX;
        c.vx = 0;
        c.vy = 0;
      }
    }
    if (c.y > world.ledge.height + 600) c.gone = true;
  }
  // An unclaimed star fades out of the game; a taken and eaten one is gone.
  world.candies = world.candies.filter((c) => !c.gone && !(c.claimedBy < 0 && c.landed));
  for (const k of world.coals) {
    if (k.landed) continue;
    k.vy += GRAVITY * dt;
    k.y += k.vy * dt;
    k.angle *= 1 - dt * 2;
    if (k.y >= k.restY) {
      k.y = k.restY;
      if (k.vy > 140) {
        k.vy = -k.vy * 0.22;
        puff(world, k.x, k.restY + 4, 4, 18);
      } else {
        k.vy = 0;
        k.landed = true;
      }
    }
  }
  for (const p of world.puffs) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 2.2;
    p.vy = p.vy * (1 - dt * 2.2) - 4 * dt;
  }
  world.puffs = world.puffs.filter((p) => p.life < p.max);
}

/** Development and tests: send the first resting carrier into its tired squash now. */
export function tireOne(world: World): boolean {
  const s = world.sprites.find((k) => k.load === "coal" && k.mode === "idle" && !k.gait);
  if (!s) return false;
  setMode(s, "tired");
  return true;
}

/**
 * Nothing walks, flies or springs fast: only breathing, blinks and glances.
 * The loop may draw at half rate then (the boil is 8 fps anyway).
 */
export function calm(world: World): boolean {
  if (busy(world)) return false;
  for (const s of world.sprites) {
    if (s.gait || s.shake > 0 || s.mode === "startle") return false;
    if (Math.abs(s.sinkV) > 4 || Math.abs(s.liftV) > 0.25 || Math.abs(s.syV) > 0.5 || Math.abs(s.raiseV) > 4 || Math.abs(s.tiltV) > 0.2) return false;
  }
  return true;
}

/** True while anything is in flight or settling (the loop may slow down when false). */
export function busy(world: World): boolean {
  return world.candies.some((c) => !c.landed && !c.taken) || world.coals.some((k) => !k.landed) || world.puffs.length > 0;
}

/**
 * The composed still (reduced motion, frame governor level 3): spread out,
 * the carriers holding their coal up, one peeking over a letter, eyes in
 * different directions.
 */
export function composeStill(world: World): void {
  const looks: [number, number][] = [
    [0.7, -0.3],
    [-0.6, 0.1],
    [0.2, -0.7],
    [-0.9, -0.2],
    [0.8, 0.2],
    [-0.3, -0.6],
    [0.5, 0],
    [-0.7, -0.4],
    [0.1, 0.3],
  ];
  const spots = world.ledge.hideSpots.filter((p) => p.depth > 8);
  let hider: Sprite | null = null;
  for (const s of world.sprites) {
    if (s.carrier || !spots.length) continue;
    if (!hider || Math.abs(s.x - spots[0].x) < Math.abs(hider.x - spots[0].x)) hider = s;
  }
  world.sprites.forEach((s, i) => {
    s.gait = null;
    s.raise = 0;
    s.sy = s.load === "coal" ? 0.94 : 1;
    s.lift = s.load ? 1 : 0;
    s.tilt = s.load === "coal" ? (i % 2 ? 0.05 : -0.04) : 0;
    s.open = 1;
    s.wide = 0;
    s.squint = 0;
    const [ex, ey] = looks[i % looks.length];
    s.eyeX = ex;
    s.eyeY = ey;
    s.facing = ex >= 0 ? 1 : -1;
    s.sink = 0;
  });
  if (hider && spots.length) {
    const near = spots.reduce((a, b) => (Math.abs(b.x - (hider?.x ?? 0)) < Math.abs(a.x - (hider?.x ?? 0)) ? b : a));
    const clash = world.sprites.some((o) => o !== hider && Math.abs(o.x - near.x) < (o.size + (hider?.size ?? 0)) * 0.5);
    if (!clash) {
      hider.x = near.x;
      hider.spot = { x: near.x, depth: near.depth };
      hider.sink = peekDepth(hider);
      hider.eyeX = 0.6;
      hider.eyeY = -0.5;
      hider.wide = 0.6;
    }
  }
}
