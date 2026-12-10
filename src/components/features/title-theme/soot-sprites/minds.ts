/**
 * What each soot sprite decides, one call per frame (`think`): stroll, rest
 * and look about; tire under the coal; freeze, run to a letter and hide from a
 * pointer, peek, come back; swarm to candy, carry it off and eat it; go back
 * for the coal. Pure (no DOM).
 *
 * Rules kept here: a sprite starts walking only while at least two others
 * stand still (one in a swarm or a fright), so the group never all moves at once.
 */

import { xAfterStep } from "./gait";
import { groundAt, segmentOf, standRange } from "./ledge";
import { lookAt, movingCount, puff, setMode, startGait, type LooseCoal, type Sprite, type World } from "./crowd-core";

function threatened(world: World, s: Sprite, eyeY: number): boolean {
  if (world.scrollHide) return true;
  const p = world.threat;
  if (!p || world.shyR <= 0) return false;
  return Math.hypot(p.x - s.x, p.y - eyeY) < world.shyR;
}

/** A free, deep enough hiding spot, preferring cover, closeness, and the side away from the pointer. */
function pickSpot(world: World, s: Sprite): { x: number; depth: number } | null {
  const seg = segmentOf(world.ledge, s.x);
  const p = world.threat;
  let best: { x: number; depth: number } | null = null;
  let bestScore = -Infinity;
  for (const spot of world.ledge.hideSpots) {
    if (spot.x < seg.from || spot.x > seg.to || spot.depth < s.size * 0.45) continue;
    if (world.sprites.some((o) => o !== s && o.spot && Math.abs(o.spot.x - spot.x) < (o.size + s.size) * 0.45)) continue;
    const travel = Math.abs(spot.x - s.x);
    if (travel > s.size * 5) continue;
    let score = spot.cover * 2 - travel / (s.size * 2.5);
    if (p) {
      const now = Math.abs(p.x - s.x);
      const then = Math.abs(p.x - spot.x);
      score += then >= now ? 0.6 : -1.2 * (1 - then / Math.max(1, now));
    }
    if (score > bestScore) {
      bestScore = score;
      best = { x: spot.x, depth: spot.depth };
    }
  }
  return best;
}

export function peekDepth(s: Sprite): number {
  const room = s.spot ? s.spot.depth : s.size;
  return Math.min(s.size * 0.56, room - 1);
}
function duckDepth(s: Sprite): number {
  const room = s.spot ? s.spot.depth : s.size;
  return Math.max(peekDepth(s), Math.min(s.size * 1.02, room - 1));
}

function idleWait(world: World, s: Sprite): number {
  return (s.carrier ? 2.2 : 1.3) + world.random() * (s.carrier ? 3.6 : 3.2);
}

/** A stroll target: a short way off, not onto a neighbour. */
function strollTarget(world: World, s: Sprite): number | null {
  const seg = segmentOf(world.ledge, s.x);
  const [lo, hi] = standRange(seg, s.size);
  for (let tries = 0; tries < 6; tries++) {
    const dir = world.random() < 0.5 ? -1 : 1;
    const dist = s.size * (1 + world.random() * 3);
    const x = Math.max(lo, Math.min(hi, s.x + dir * dist));
    if (Math.abs(x - s.x) < s.size * 0.6) continue;
    const blocked = world.sprites.some((o) => {
      if (o === s || o.sink > o.size * 0.4) return false;
      const gap = (o.size + s.size) * 0.5;
      const ox = o.gait ? xAfterStep(o.gait, o.gait.n) : o.x;
      const between = (ox - s.x) * (x - ox) > 0;
      return Math.abs(ox - x) < gap * 1.05 || between;
    });
    if (!blocked) return x;
  }
  return null;
}

export function enterHide(world: World, s: Sprite) {
  setMode(s, "startle", 0.22 + world.random() * 0.25);
  // They come back one by one, not all at once.
  s.calm = world.random() * 0.9;
  s.wideTarget = 1;
  s.squintTarget = 0;
}

export function throwOffCoal(world: World, s: Sprite) {
  if (s.load !== "coal") return;
  const ground = groundAt(world.ledge, s.x);
  const top = ground - s.size * s.sy - s.size * 0.25 * s.lift;
  const seg = segmentOf(world.ledge, s.x);
  const [lo, hi] = standRange(seg, s.size);
  const x = Math.max(lo, Math.min(hi, s.x - s.facing * s.size * 0.7));
  const coal: LooseCoal = { x, y: top - s.size * 0.35, vy: -60, restY: groundAt(world.ledge, x) - s.size * 0.4, angle: s.tilt, shape: s.loadShape, landed: false, owner: s.id };
  world.coals.push(coal);
  s.coal = coal;
  s.load = null;
  s.lift = 0;
  s.liftTarget = 0;
  s.syTarget = 1;
}

export function think(world: World, s: Sprite, dt: number) {
  const { random } = world;
  const ground = groundAt(world.ledge, s.x);
  const eyeY = ground - s.size * 0.6 + s.sink;
  const danger = threatened(world, s, eyeY);
  if (danger) s.safeFor = 0;
  else s.safeFor += dt;
  s.wait -= dt;
  s.modeT += dt;
  const n = world.sprites.length;

  switch (s.mode) {
    case "idle": {
      s.wideTarget = 0;
      s.squintTarget = 0;
      if (danger) return enterHide(world, s);
      if (s.wait > 0) return;
      if (s.load === "candy") return setMode(s, "eat", 0.6 + random() * 1.2);
      if (s.coal && !s.load) {
        if (movingCount(world) < n - 2) {
          startGait(world, s, "stroll", s.coal.x, "lift");
          setMode(s, "fetch");
        } else s.wait = 0.4;
        return;
      }
      if (s.load === "coal" && random() < 0.32) return setMode(s, "tired");
      if (movingCount(world) >= n - 2) {
        s.wait = 0.3 + random() * 0.6;
        return;
      }
      const to = strollTarget(world, s);
      if (to === null) {
        s.wait = 0.5 + random();
        return;
      }
      startGait(world, s, s.load === "coal" ? "laden" : "stroll", to, "idle");
      setMode(s, "walk");
      return;
    }
    case "walk":
    case "fetch":
    case "haul": {
      if (danger && s.mode !== "haul") {
        s.stopSoon = true;
        s.after = "startle";
      }
      if (!s.gait) {
        if (s.after === "startle" || danger) return enterHide(world, s);
        if (s.mode === "haul") return setMode(s, "eat", 1.1 + random() * 1.3);
        if (s.mode === "fetch") return setMode(s, "lift");
        return setMode(s, "idle", idleWait(world, s));
      }
      return;
    }
    case "tired": {
      const t = s.modeT;
      s.liftTarget = t < 1.75 ? 0 : 1;
      s.syTarget = t > 0.28 && t < 1.45 ? 0.58 : 1;
      s.squintTarget = t > 0.25 && t < 1.8 ? 1 : 0;
      s.shake = t > 0.55 && t < 1.4 ? s.size * 0.025 : 0;
      s.eyeTY = 0.3;
      if (t > 0.34 && !s.puffed) {
        s.puffed = true;
        puff(world, s.x, ground - s.size * 0.6, 5, 22);
      }
      if (t > 2.4) setMode(s, "idle", idleWait(world, s) + 0.5);
      return;
    }
    case "startle": {
      s.wideTarget = 1;
      if (world.threat) lookAt(s, world.threat.x, world.threat.y, eyeY);
      if (world.scrollLook || world.scrollHide) s.eyeTY = -1;
      if (!danger && s.safeFor > 0.3) return setMode(s, "idle", 0.6 + random());
      if (s.wait > 0) return;
      s.spot = pickSpot(world, s);
      if (s.spot && Math.abs(s.spot.x - s.x) > 2 && movingCount(world) < n - 1) {
        startGait(world, s, "scuttle", s.spot.x, "hiding", s.load === "coal" ? 0.7 : 1);
        setMode(s, "flee");
      } else {
        // No time or room to run: hide where it stands.
        if (!s.spot || Math.abs(s.spot.x - s.x) > 2) s.spot = { x: s.x, depth: world.ledge.lineBottom - ground - 1 };
        setMode(s, "hiding");
        s.duckIn = 1 + random() * 1.5;
      }
      return;
    }
    case "flee": {
      if (!s.gait) {
        setMode(s, "hiding");
        s.duckIn = 1 + random() * 1.5;
      }
      return;
    }
    case "hiding": {
      s.wideTarget = 0.6;
      s.duckIn -= dt;
      if (s.duckIn <= 0) {
        s.ducking = !s.ducking;
        s.duckIn = s.ducking ? 0.5 + random() * 0.5 : 1.3 + random() * 1.8;
      }
      s.sinkTarget = s.ducking ? duckDepth(s) : peekDepth(s);
      if (world.threat) lookAt(s, world.threat.x, world.threat.y, eyeY);
      if (world.scrollHide || world.scrollLook) s.eyeTY = -1;
      if (s.safeFor > 0.8 + s.calm) {
        setMode(s, "emerge");
        s.sinkTarget = 0;
        s.ducking = false;
      }
      return;
    }
    case "emerge": {
      s.wideTarget = 0.2;
      s.sinkTarget = 0;
      if (danger) {
        setMode(s, "hiding");
        s.duckIn = 0.8;
        return;
      }
      if (s.sink < 0.6 && Math.abs(s.sinkV) < 8) {
        s.spot = null;
        setMode(s, "idle", 0.5 + random() * 1.2);
      }
      return;
    }
    case "eyeing": {
      const c = s.candy;
      if (!c || c.gone || (c.taken && c.claimedBy !== s.id)) return setMode(s, "idle", 0.5 + random());
      lookAt(s, c.x, c.y, eyeY);
      s.wideTarget = 0.7;
      if (s.wait > 0 || s.sink > 2) return;
      if (movingCount(world) >= n - 1 && Math.abs(c.landX - s.x) > 2) {
        s.wait = 0.15;
        return;
      }
      startGait(world, s, "bound", c.landX, "pick");
      if (s.gait) setMode(s, "rush");
      return;
    }
    case "rush": {
      const c = s.candy;
      if (c) lookAt(s, c.x, c.y, eyeY);
      if (!s.gait) {
        if (!c || c.gone) return setMode(s, "idle", 1);
        if (c.landed) setMode(s, "pick");
      }
      return;
    }
    case "pick": {
      const c = s.candy;
      s.wideTarget = 0;
      if (!c || c.gone) return setMode(s, "idle", 0.5);
      if (s.modeT < 0.2) {
        s.syTarget = 0.78;
        s.eyeTY = 0.8;
        return;
      }
      if (!c.taken) {
        c.taken = true;
        s.load = "candy";
        s.loadScale = 1;
        s.lift = 0;
        s.liftTarget = 1;
        s.syTarget = 1;
        s.syV += 2.4;
        s.squintTarget = 1;
      }
      if (s.modeT > 0.6 && movingCount(world) < n - 1) {
        s.squintTarget = 0;
        const seg = segmentOf(world.ledge, s.x);
        const mid = (seg.from + seg.to) / 2;
        const away = s.x > mid ? -1 : 1;
        const dir = random() < 0.7 ? away : -away;
        startGait(world, s, "stroll", s.x + dir * s.size * (1.4 + random() * 2.2), "eat");
        setMode(s, "haul");
      }
      return;
    }
    case "eat": {
      s.wideTarget = 0;
      if (danger && s.wait > 0.4) return enterHide(world, s);
      s.eyeTY = -0.9;
      s.eyeTX = s.facing * 0.2;
      if (s.wait > 0) return;
      s.liftTarget = 0;
      s.squintTarget = 1;
      s.loadScale = Math.max(0, s.loadScale - dt / 0.35);
      if (s.loadScale <= 0 && s.load === "candy") {
        s.load = null;
        if (s.candy) s.candy.gone = true;
        s.candy = null;
        s.syV += 3.2;
      }
      if (s.load === null && s.wait < -0.9) setMode(s, "idle", 0.8 + random() * 1.2);
      return;
    }
    case "lift": {
      const c = s.coal;
      if (!c) return setMode(s, "idle", 1);
      if (s.modeT < 0.22) {
        s.syTarget = 0.76;
        s.eyeTY = 0.7;
        return;
      }
      if (s.load !== "coal") {
        s.load = "coal";
        s.loadShape = c.shape;
        world.coals = world.coals.filter((k) => k !== c);
        s.lift = 0;
        s.liftTarget = 1;
        s.squintTarget = 1;
      }
      s.syTarget = 0.94;
      if (s.modeT > 0.85) {
        s.coal = null;
        s.squintTarget = 0;
        setMode(s, "idle", idleWait(world, s));
      }
      return;
    }
  }
}
