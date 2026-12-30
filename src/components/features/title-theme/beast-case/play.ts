/** The game: a case that will not stay shut. Press it down and it opens again, and each time more gets out. Pure: no DOM, no GL. */
import { clamp, smoothstep } from "../kit";
import { createActs, FRONT } from "./acts";
import { caseStirs, knock, lidRoom, poseCase, stepCase } from "./case-body";
import { solveCase } from "./case-pose";
import { HALF, RIM } from "./case-shape";
import { letGo, stepScraps } from "./debris";
import type { HeroScene } from "./layout";
import { lootStirs, stepLoot } from "./loot";
import { hold, jumpTo, nifflerPose, nifflerStirs, stepNiffler } from "./niffler";
import { BONE } from "./niffler-bones";
import { carry, solveNiffler } from "./niffler-pose";
import { apply, sub, turned, type V3 } from "./vec";
import { foldedWings } from "./wings";
import { createWorld, type Act } from "./world";

export function createPlay(rng: () => number) {
  const w = createWorld(rng);
  const p = w;
  const { body, beast, bones, wings, loot, scraps, cues, scale, air, layerOf } = w;
  const { force: ACTS, claws, goHome, settleDown, rim, flip, hide, drum } = createActs(w);
  let last: Act = "claws";
  let under = 0;
  /** When the hand last pressed (-1 = just now, the clock may have slept), and how often in a row it was too quick. */
  let pressed = 0;
  let pent = 0;
  let asked = 0;
  const nextAct = (): Act => {
    if (p.goes <= 3) return (["bill", "thief", "wings"] as const)[p.goes - 1];
    const others = (["bill", "thief", "thief", "wings"] as const).filter((a) => a !== last);
    return others[Math.floor(rng() * others.length)];
  };

  // ---- the visitor's hand
  /** Pressed down: the claws go, it snaps shut, both latches bite. */
  const shut = (then: () => void, wait: number) => {
    p.resting = false;
    hide(7);
    body.push = 0;
    body.pull = null;
    body.lidV -= 7;
    const bite = (side: 0 | 1) => () => {
      body.open[side] = false;
      body.hasps[side].v -= 30;
      knock(body, 0.25, side ? 0.4 : -0.4);
    };
    cues.start([[0.1, bite(0)], [0.17, bite(1)], [wait, then]]);
  };
  const press = () => {
    if (p.out) return goHome();
    const soon = p.goes > 0 && (pressed < 0 || p.time - pressed < 1.8);
    pressed = -1;
    if (!p.resting && (p.act === "wings" || p.act === "thief")) return knock(body, 0.8, rng() - 0.5);
    // Pressed again before anything is out: it is knocked back and tries again. Held shut too often, more comes.
    if (soon && ++pent < 3) return shut(ACTS[last], 0.55);
    pent = asked = 0;
    p.goes++;
    last = nextAct();
    shut(ACTS[last], last === "wings" ? 1 : 0.72);
  };
  const grab = () => {
    if (p.out || p.act === "wings") return false;
    p.held = true;
    p.resting = false;
    cues.clear();
    return true;
  };
  const pull = (to: number) => {
    if (!p.held) return;
    if (!body.open[0] || !body.open[1]) {
      for (const i of [0, 1] as const) if (!body.open[i]) flip(i)();
    }
    if (to > 0.12 && beast.wants.y > -50) hide(5);
    body.pull = to;
  };
  const letDown = () => {
    if (!p.held) return;
    p.held = false;
    body.pull = null;
    body.lidV -= body.lid > 0.5 ? 6 : 2;
    cues.start([[0.9, () => knock(body, 0.5, 0.6)], [1.1, () => knock(body, 0.7, -0.5)], [1.5, settleDown]]);
  };

  // ---- time
  const invite = () => {
    const n = rng();
    // Seldomer the longer nobody takes it up.
    const wait = 2.6 + rng() * 4 + Math.min(7, p.goes * 0.6) + Math.min(12, asked++ * 0.7);
    p.nextRest = p.time + wait;
    if (n < 0.34) cues.start([[0, drum(0, 1)], [0.7 + rng() * 0.4, drum(0, 0)], [0.9, () => rim(1, -0.9 + rng() * 0.7, 0.2, 6)]]);
    else if (n < 0.62) cues.start([[0, () => knock(body, 0.5, -0.6)], [0.16, () => knock(body, 0.8, 0.7)], [0.5 + rng() * 0.2, () => knock(body, 0.6, -0.4)]]);
    else {
      const x = -2.9 + rng() * 0.8;
      cues.start([[0, () => rim(0, x, 0.26, 7)], [0.34, () => rim(0, x + 0.3, 0.12, 4)], [0.52, () => rim(0, x, 0.14, 5)], [0.8, drum(0, 0.8)], [1.3, drum(0, 0)], [1.36, () => knock(body, 0.45, -0.7)]]);
    }
  };
  /** The lid lies on whatever looks out: how far that holds it open. */
  const lean = (): number => {
    if (p.out || beast.now.y.x < -44) return 0;
    let most = 0;
    const back = turned(w.box.turn);
    const over = (v: V3, r: number) => {
      const q = apply(back, sub(v, w.box.at));
      const y = q[1] / w.box.unit + (r * beast.size) / w.box.unit - RIM - 0.06;
      const z = q[2] / w.box.unit + HALF.z;
      if (y > 0 && z > 1 && z < 7.4) most = Math.max(most, Math.atan2(y, Math.min(z, 6.6)));
    };
    over(carry(bones, BONE.head, [31, 20, 0], beast.size), 8.4);
    over(carry(bones, BONE.neck, [21, 18, 0], beast.size), 8.4);
    over(carry(bones, BONE.chest, [10, 17, 0], beast.size), 10.5);
    if (p.act === "thief" || p.act === "bill") over(carry(bones, BONE.loin, [-6, 18, 0], beast.size), 12);
    for (const h of beast.hands) if (h.goal.on === "rim") over(h.at, 2.8);
    return most;
  };

  function step(s: HeroScene, dt: number, now: number): void {
    w.scene = s;
    p.time = now;
    if (pressed < 0) pressed = now;
    if (p.resting && cues.done && p.nextRest > 0 && now > p.nextRest) invite();
    cues.step(dt);
    if (!p.out) beast.size = s.unit * 0.08;
    // The lid slides off his back: it falls only once he is clear of it.
    if (!p.out) under = lean();
    else if (!beast.leap || beast.leap.t > 0.92 || p.over > 0) under = 0;
    body.push = under;
    if (body.pull === null && !p.held && lidRoom(body) < 0.1) body.push = Math.min(body.push, 0.09);
    stepCase(body, dt);
    if (body.clack > 1.2) p.shudder = Math.max(p.shudder, Math.min(2, body.clack * 0.22));
    // The wings
    if (p.act === "wings") {
      const t = cues.time;
      const back = smoothstep(3.86, 4.5, t);
      wings.rise = smoothstep(1.16, 1.75, t) * (1 - smoothstep(4.02, 4.56, t));
      wings.open = smoothstep(1.42, 2.25, t) * (1 - back);
      wings.fan = clamp((t - 1.5) / 1, 0, 1) * (1 - smoothstep(3.8, 4.35, t));
      const to = p.beatFrom;
      const was = wings.beat;
      wings.beat += (to - wings.beat) * (1 - Math.exp(-dt * (to < 0 ? 8.5 : 6)));
      wings.rush = dt > 0 ? wings.rush + ((wings.beat - was) / dt - wings.rush) * (1 - Math.exp(-dt * 22)) : 0;
      const up = Math.max(0, -wings.rush) * 5.2 * scale() * wings.open;
      body.lift += (up - body.lift) * (1 - Math.exp(-dt * (up > body.lift ? 9 : 4.5)));
    } else {
      Object.assign(wings, foldedWings());
      body.lift *= Math.exp(-dt * 16);
      if (body.lift < 0.05) body.lift = 0;
    }
    w.box = solveCase(poseCase(body, s.unit, w.pose), s.foot, s.unit);
    // He
    if (p.over !== p.wantOver) p.over = beast.leap ? (p.wantOver ? Math.max(p.over, smoothstep(0, 0.9, beast.leap.t)) : Math.min(p.over, 1 - smoothstep(0.1, 1, beast.leap.t))) : p.wantOver;
    stepNiffler(beast, w.ground(), w.box, bones, dt);
    solveNiffler(bones, nifflerPose(beast));
    // The letter
    const home = w.lootHome();
    if (loot.state === "tugged") {
      const k = 1 - Math.exp(-dt * 24);
      loot.x += (home.x + loot.vx - loot.x) * k;
      loot.y += (home.y - Math.abs(loot.vx) * 0.25 - loot.y) * k;
      loot.turn += (loot.spin - loot.turn) * k;
    } else if (loot.state === "held" || loot.state === "pocket") {
      const pocket = loot.state === "pocket";
      const c = layerOf(carry(bones, BONE.chest, pocket ? [6, 6, 0] : [13, -3, 0], beast.size));
      const k = 1 - Math.exp(-dt * (pocket ? 14 : 20));
      loot.x += (c.x - loot.x) * k;
      loot.y += (c.y - loot.y) * k;
      loot.turn += ((pocket ? 1.4 : -0.35) - loot.turn) * k;
      loot.size += ((pocket ? 0.3 : 0.95) - loot.size) * k;
      loot.seen = pocket ? clamp(loot.seen - dt * 5, 0, 1) : 1;
    }
    if (stepLoot(loot, home, dt)) p.shudder = Math.max(p.shudder, 2);
    // Light and air
    const ease = (a: number, b: number, rate: number) => a + (b - a) * (1 - Math.exp(-dt * rate));
    p.storm = ease(p.storm, p.wantStorm, p.wantStorm > p.storm ? 4 : 2.2);
    if (p.storm < 0.003 && !p.wantStorm) p.storm = 0;
    p.flash = p.flash < 0.01 ? 0 : p.flash * Math.exp(-dt * 6.5);
    p.blast = p.blast < 0.01 ? 0 : p.blast * Math.exp(-dt * 1.1);
    p.gust = ease(p.gust, p.held && body.lid > 0.5 ? 0.55 * Math.min(1, body.lid) : 0, 1.6);
    if (p.held && body.lid > 0.75 && rng() < dt * 7) letGo(scraps, 1, { ...air(), gust: 420 * scale() }, scale(), rng, [0, 1, 1, 2]);
    p.shudder = p.shudder < 0.05 ? 0 : p.shudder * Math.exp(-dt * 7);
    stepScraps(scraps, air(), scale(), dt);
  }
  const stirs = (): boolean =>
    p.held || !cues.done || p.act === "wings" || caseStirs(body) || (beast.now.y.x > -50 && nifflerStirs(beast)) || beast.leap !== null || lootStirs(loot) || scraps.length > 0 || p.storm > 0 || p.flash > 0 || p.shudder > 0 || p.gust > 0.02 || p.blast > 0;

  return Object.assign(p, {
    step, stirs, press, grab, pull, letDown, force: ACTS,
    first: () => claws(true),
    /** The composed picture for people who asked for no motion: ajar, two hands on the rim. */
    settle(s: HeroScene) {
      body.open = [true, false];
      body.hasps[0].x = 2.45;
      beast.rimX = -1.6;
      beast.wantYaw = beast.yaw = FRONT;
      hold(beast, "claws");
      jumpTo(beast);
      for (const i of [0, 1] as const) rim(i, i ? -0.6 : -2.4, 0.1, 0);
      for (let i = 0; i < 40; i++) step(s, 1 / 60, 0);
    },
  });
}
export type Play = ReturnType<typeof createPlay>;
