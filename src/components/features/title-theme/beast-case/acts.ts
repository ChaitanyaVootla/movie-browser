/** What gets out, act by act: claws, a bill, the thief himself, and something far too big. Each is a script of timed cues. */
import { knock } from "./case-body";
import { onBox } from "./case-pose";
import { RIM } from "./case-shape";
import { dropFeather, letGo } from "./debris";
import { bridge, enterCase, leaveCase } from "./doorway";
import { throwHome } from "./loot";
import { hold, leapTo, send } from "./niffler";
import { BONE } from "./niffler-bones";
import { carry } from "./niffler-pose";
import type { TitleScene } from "./layout";
import type { V3 } from "./vec";
import type { Act, World } from "./world";

export const FRONT = -Math.PI / 2 - 0.36;
const LEFT = -2.62;

export function createActs(w: World) {
  const p = w;
  const { body, beast, bones, loot, scraps, cues, rng, scale, air, layerOf } = w;

  // ---- small things he does
  const rim = (side: 0 | 1, x: number, takes = 0.22, lift = 7) => send(beast, side, { on: "rim", x }, takes, lift);
  const tuck = (takes = 0.12) => ([0, 1] as const).forEach((i) => send(beast, i, { on: "chest", p: [12, -9, 6], curl: 0.8 }, takes, 2));
  const flip = (side: 0 | 1) => () => {
    body.open[side] = true;
    body.hasps[side].v += 34;
    knock(body, 0.32, side ? 0.6 : -0.6);
  };
  const sniff = (s: number) => () => (beast.sniffs = s);
  /** The lid flies up, and for a moment all that light is in the street; then it falls on whatever is in the way. */
  const burst = (to: number, n: number) => () => {
    flip(0)();
    flip(1)();
    knock(body, 1.2, rng() - 0.5);
    body.pull = to;
    p.gust = Math.max(p.gust, 0.9);
    p.shudder = Math.max(p.shudder, 2.5);
    letGo(scraps, n, { ...air(), gust: 640 * scale() }, scale(), rng, [0, 0, 1, 1, 2]);
  };
  const letFall = () => {
    body.pull = null;
    body.lidV -= 3;
  };
  const hide = (hz = 5) => {
    hold(beast, "hidden", {}, hz, 1);
    beast.sniffs = 0;
    beast.gaze = null;
    tuck();
  };
  /** Somebody looks: everything about him stops. */
  const freeze = () => {
    beast.sniffs = 0;
    for (const h of beast.hands) h.feel = 0;
    beast.shiver = 0.5;
  };
  const drum = (side: 0 | 1, on: number) => () => (beast.hands[side].feel = on);
  const rest = () => {
    p.resting = true;
    p.act = null;
    p.nextRest = p.time + 1.6 + rng() * 2.4;
  };

  // ---- the acts
  /** By itself: it rattles, a latch gives way, and claws come over the edge and feel about. */
  const claws = (first: boolean) => {
    p.act = "claws";
    p.resting = false;
    beast.rimX = -1.6;
    beast.wantYaw = FRONT;
    const t = first ? 0 : 0.3;
    cues.start([
      [t, () => knock(body, 0.45, -0.7)],
      [t + 0.19, () => knock(body, 0.7, 0.5)],
      [t + 0.62, () => knock(body, 1, -0.9)],
      [t + 0.98, flip(0)],
      [t + 1.18, () => { hold(beast, "claws", {}, 2.6); jumpUp("claws", 0.8); }],
      [t + 1.42, () => rim(0, -2.2, 0.34, 3)],
      [t + 1.86, () => rim(0, -1.75, 0.15, 5)],
      [t + 2.05, () => rim(0, -2.45, 0.2, 6)],
      [t + 2.3, drum(0, 1)],
      [t + 2.75, () => rim(1, -0.55, 0.3, 4)],
      [t + 3.1, drum(0, 0)],
      [t + 3.2, () => { knock(body, 0.4, -0.3); beast.shiver = 0.6; }],
      [t + 3.5, rest],
    ]);
  };
  /** Puts his body near a carriage at once: down there nobody sees him move. */
  const jumpUp = (_: string, k: number) => {
    for (const key of ["f", "y", "s", "pitch", "loin", "chest", "neck", "nod"] as const) beast.now[key].x += (beast.wants[key] - beast.now[key].x) * k;
  };
  const bill = () => {
    p.act = "bill";
    p.resting = false;
    beast.rimX = -1.2;
    beast.wantYaw = LEFT;
    cues.start([
      [0, () => knock(body, 0.5, 0.6)],
      [0.17, () => knock(body, 0.8, 0.8)],
      [0.36, burst(1.05, 7)],
      // Up he comes with it, sees who is there, and gets the lid on his head.
      [0.42, () => { Object.assign(beast.now.s, { x: 26, v: 0 }); hold(beast, "peek", { turn: -0.2, y: -16, f: -30 }, 4.6, 0.55); }],
      [0.7, () => hold(beast, "peek", { turn: 0.8, tilt: 0.24, y: -15, f: -30 }, 6, 0.7)],
      [0.6, () => rim(1, 0.35, 0.16, 8)],
      [0.66, () => rim(0, -3, 0.16, 8)],
      [0.94, letFall],
      [1.12, () => { hold(beast, "tip", {}, 6, 0.6); beast.shiver = 1; knock(body, 0.5, 0.2); }],
      // First only the bill, low over the edge.
      [1.5, sniff(0.32)],
      [1.78, sniff(0.2)],
      [2.1, () => { hold(beast, "peek", { turn: 0.25 }, 2.7, 0.62); }],
      [2.45, sniff(0.45)],
      [2.7, () => hold(beast, "peek", { turn: 0.35, nod: 0.22, y: -21 }, 2.2, 0.6)],
      [3.05, sniff(0.5)],
      [3.35, () => hold(beast, "peek", { turn: -0.15, nod: 0.05, y: -21 }, 3.4, 0.6)],
      [3.55, sniff(0.24)],
      // He notices he is being looked at.
      [3.95, () => { freeze(); hold(beast, "peek", { turn: 0.75, tilt: 0.24, nod: 0.02, y: -21 }, 6, 0.7); }],
      [4.95, () => hold(beast, "peek", { turn: 0.7, tilt: 0.2, nod: 0, y: -31 }, 1.1, 1)],
      [5.6, () => { hide(6); }],
      [6.2, settleDown],
    ]);
  };
  /** Both hands on the edge under a lid that lies on them: so it waits. */
  const settleDown = () => {
    beast.rimX = -1.6;
    beast.wantYaw = FRONT;
    hold(beast, "claws", {}, 3);
    jumpUp("claws", 0.9);
    cues.start([
      [0.35, () => rim(0, -2.5, 0.3, 3)],
      [0.6, () => rim(1, -0.6, 0.3, 3)],
      [1, rest],
    ]);
  };
  const thief = () => {
    p.act = "thief";
    p.resting = false;
    beast.rimX = -1.1;
    beast.wantYaw = LEFT;
    const t = w.scene?.title;
    const road = w.scene?.road;
    const at = road ? 3.3 : 1.74;
    cues.start([
      [0, () => knock(body, 0.8, -0.8)],
      [0.16, () => knock(body, 1, 0.8)],
      [0.36, burst(1.2, 9)],
      [0.74, letFall],
      [0.46, () => { hold(beast, "peek", {}, 4, 0.55); jumpUp("peek", 0.5); rim(0, -2.7, 0.16, 9); rim(1, 0.5, 0.2, 9); }],
      [0.85, sniff(0.4)],
      // He is rather too round for it.
      [1.05, () => hold(beast, "waist", { swing: 0.5, roll: 0.18 }, 3, 0.6)],
      [1.3, () => hold(beast, "waist", { swing: -0.55, roll: -0.2, f: -15 }, 3.4, 0.6)],
      [1.52, () => hold(beast, "waist", { swing: 0.5, roll: 0.16, f: -10, y: -6 }, 3.6, 0.6)],
      [1.74, () => { knock(body, 0.5, -0.4); out(road ?? null); }],
      ...(road
        ? ([
            [2.14, () => { hold(beast, "crouch", { turn: 0.2 }, 6, 0.7); freeze(); }],
            [2.4, () => { hold(beast, "up", { turn: -0.35 }, 3.8, 0.55); paws(); }],
            [2.58, sniff(0.36)],
            [2.86, () => { hold(beast, "up", { turn: 0.2, nod: -0.2 }, 3, 0.6); beast.sniffs = 0.26; }],
          ] as const)
        : []),
      ...(road || !t
        ? ([
            [3.2, () => { hold(beast, "crouch", {}, 7, 0.8); drop(); }],
            [3.32, () => (t ? climb(t.step) : goHome())],
          ] as const)
        : []),
      // Where the title lies under the case he is up there with one leap, else by way of its last line.
      ...(t && !isBelow(t)
        ? ([
            [at + 0.6, () => { hold(beast, "stand", { nod: 0.25 }, 5, 0.6); beast.sniffs = 0.3; }],
            [at + 0.84, () => hold(beast, "crouch", { pitch: 0.2 }, 8, 0.8)],
            [at + 0.94, () => climb(t.stand)],
          ] as const)
        : []),
      [t && isBelow(t) ? at + 0.75 : at + 1.5, () => (t?.steal ? steal() : t ? admire() : undefined)],
    ]);
  };
  const paws = () => ([0, 1] as const).forEach((i) => send(beast, i, { on: "chest", p: [9, -8, 5.5], curl: 0.7 }, 0.2, 4));
  const drop = () => ([0, 1] as const).forEach((i) => send(beast, i, { on: "floor" }, 0.12, 2));
  const out = (road: V3 | null) => {
    const s = w.scene;
    if (!s) return;
    p.out = true;
    leaveCase(beast);
    hold(beast, "run", {}, 6, 0.8);
    beast.wantYaw = LEFT - 0.2;
    if (road) leapTo(beast, road, beast.size, 34 * scale(), 0.4);
    else if (s.title) climb(isBelow(s.title) ? s.title.stand : s.title.step, 44);
    else goHome();
  };
  const isBelow = (t: TitleScene) => t.ground.body(t.stand) < (w.scene?.foot[1] ?? 0);
  const climb = (x: number, more = 0) => {
    const t = w.scene?.title;
    if (!t) return;
    hold(beast, "run", {}, 7, 0.8);
    beast.wantYaw = x > beast.at[0] ? -0.3 : -Math.PI + 0.3;
    p.wantOver = 1;
    bridge(beast, [x, t.ground.body(x), 0], t.size, 0.5, Math.abs(t.ground.body(x) - beast.at[1]) * 0.16 + (26 + more) * scale());
  };
  /** The C: he takes hold of it, pulls, pulls, and falls over backwards with it. */
  const steal = () => {
    const grip = (dx: number, dy: number, takes = 0.2) => {
      const h = w.scene?.title?.letter;
      if (!h) return;
      for (const i of [0, 1] as const) send(beast, i, { on: "thing", at: [loot.x + h.width * (i ? 0.02 : 0.46) + dx, -(loot.y - h.height * (i ? 0.5 : 0.08)) + dy, i ? -5 : 7], from: [-1, i ? -0.55 : -0.12, 0], curl: 0.95 }, takes, 3);
    };
    const tug = (dx: number, turn: number) => () => {
      loot.state = "tugged";
      loot.vx = dx * scale();
      loot.spin = turn;
      p.shudder = Math.max(p.shudder, Math.abs(dx) * 0.16);
      hold(beast, "lean", { f: -17 + dx * 0.55, pitch: 0.72 + dx * 0.018, nod: -0.3 - dx * 0.01 }, 5, 0.5);
    };
    cues.start([
      [0, () => { beast.wantYaw = -Math.PI + 0.42; hold(beast, "lean", {}, 3.4, 0.6); beast.sniffs = 0.42; }],
      [0.16, () => grip(0, 0, 0.26)],
      [0.52, freeze],
      [0.7, tug(4, 0.07)],
      [0.86, tug(0, 0)],
      [1.0, tug(7, 0.13)],
      [1.18, tug(1, 0.02)],
      [1.38, tug(12, 0.24)],
      [1.62, () => {
        loot.state = "held";
        p.shudder = 3;
        hold(beast, "up", { pitch: 1.5, f: -9, nod: -0.3 }, 4.5, 0.42);
        ([0, 1] as const).forEach((i) => send(beast, i, { on: "chest", p: [5, -13, 7.5], curl: 0.6 }, 0.2, 6));
      }],
      [1.98, () => { hold(beast, "up", { nod: -0.75, turn: 0.1 }, 3.4, 0.6); beast.sniffs = 0.34; loot.glint = 1; }],
      [2.55, () => {
        loot.state = "pocket";
        hold(beast, "up", { nod: -0.85, pitch: 1.2 }, 4, 0.6);
        ([0, 1] as const).forEach((i) => send(beast, i, { on: "chest", p: [2, -12.5, 3.5], curl: 0.9 }, 0.24, 2));
      }],
      [2.85, () => { send(beast, 0, { on: "chest", p: [4, -14, 4], curl: 0.4 }, 0.12, 5); hold(beast, "up", { roll: 0.08, nod: -0.7 }, 5, 0.5); }],
      [3.0, () => { send(beast, 0, { on: "chest", p: [2, -12.5, 3.5], curl: 0.4 }, 0.1, 5); hold(beast, "up", { roll: -0.06, nod: -0.7 }, 5, 0.5); }],
      // Nothing happened here.
      [3.28, () => { freeze(); beast.wantYaw = -1.9; hold(beast, "up", { nod: -0.42, tilt: 0.12 }, 6, 0.7); }],
      [4.0, () => scurry()],
    ]);
  };
  const admire = () => cues.start([
    [0, () => { hold(beast, "up", {}, 3, 0.6); paws(); beast.sniffs = 0.5; }],
    [1.1, () => { freeze(); beast.wantYaw = -1.9; }],
    [2, () => scurry()],
  ]);
  /** Along the top of the title, letter by letter, and back again before anybody says anything. */
  const scurry = () => {
    const t = w.scene?.title;
    if (!t) return goHome();
    drop();
    cues.start([
      [0.1, () => climb(t.run[1])],
      [0.62, () => { beast.wantYaw = -Math.PI + 0.25; hold(beast, "run", { nod: -0.25 }, 6, 0.8); beast.v = -150 * t.size; }],
      [0.62 + (t.run[1] - t.run[0]) / (150 * t.size), () => { beast.v = 0; hold(beast, "stand", { nod: -0.35 }, 4, 0.6); beast.sniffs = 0.4; }],
      [1.05 + (t.run[1] - t.run[0]) / (150 * t.size), () => { freeze(); hold(beast, "up", { turn: -0.4 }, 4, 0.55); beast.wantYaw = -2.2; paws(); }],
      [1.7 + (t.run[1] - t.run[0]) / (150 * t.size), goHome],
    ]);
  };
  /** Caught: he jumps, turns about, and dives back in with what he has. */
  const goHome = () => {
    const s = w.scene;
    if (!s) return;
    p.act = "thief";
    p.resting = false;
    drop();
    beast.sniffs = 0;
    beast.v = 0;
    beast.gaze = null;
    if (loot.state === "tugged" || loot.state === "held") {
      const c = layerOf(carry(bones, BONE.chest, [24, 10, 0], beast.size));
      throwHome(loot, loot.x || c.x, loot.y || c.y);
      loot.size = 1;
    }
    cues.start([
      [0, () => { beast.shiver = 1; beast.now.y.v += 70; hold(beast, "crouch", {}, 9, 0.7); }],
      [0.14, () => {
        beast.wantYaw = -0.45;
        hold(beast, "run", {}, 7, 0.8);
        const door = onBox(w.box, [-0.8, RIM + 0.9, 0.4]);
        p.wantOver = 0;
        bridge(beast, door, s.unit * 0.08, 0.62, 64 * scale());
      }],
      [0.34, () => { body.open = [true, true]; body.pull = 1.15; }],
      [0.77, () => {
        p.out = false;
        enterCase(beast, w.box);
        hold(beast, "hidden", { pitch: -1.15, nod: -0.4, f: beast.now.f.x + 16, s: beast.now.s.x }, 4.4, 1);
        tuck();
        p.gust = Math.max(p.gust, 0.5);
        letGo(scraps, 4, { ...air(), gust: 520 * scale() }, scale(), rng, [1, 1, 2]);
      }],
      [0.98, () => { body.pull = null; body.lidV -= 4; }],
      [1.5, () => knock(body, 0.5, 0.5)],
      [1.72, () => knock(body, 0.8, -0.5)],
      [1.95, () => {
        body.lidV += 5.5;
        const a = air();
        if (loot.state === "pocket") throwHome(loot, a.x - 30 * scale(), a.y);
      }],
      [2.5, settleDown],
    ]);
  };
  /** Something far too big for a case. */
  const storm = () => {
    p.act = "wings";
    p.resting = false;
    const beat = (raised: number) => () => { p.beatFrom = raised; };
    cues.start([
      [0, () => { p.wantStorm = 0.35; body.nod.v += 0.5; }],
      [0.25, () => knock(body, 0.35, 0.3)],
      [0.5, () => knock(body, 0.5, -0.6)],
      [0.68, () => knock(body, 0.8, 0.8)],
      [0.86, () => knock(body, 1.1, -0.8)],
      [1.12, () => {
        flip(0)(); flip(1)();
        body.pull = 1.9;
        p.wantStorm = 1;
        p.flash = 1;
        p.blast = 1;
        p.gust = 1.25;
        p.shudder = 3;
        letGo(scraps, 22, { ...air(), gust: 760 * scale() }, scale(), rng, [0, 0, 1, 1, 1, 2]);
      }],
      [1.2, beat(0.9)],
      [2.55, () => { beat(-1)(); p.gust = 1.5; p.shudder = 5; letGo(scraps, 10, { ...air(), gust: 700 * scale() }, scale(), rng, [0, 1, 1, 2]); }],
      [2.98, beat(1)],
      [3.36, () => { beat(-1)(); p.flash = 1; p.gust = 1.6; p.shudder = 6; }],
      [3.74, beat(0.5)],
      [4.02, () => { p.wantStorm = 0.4; }],
      [4.5, () => { p.wantStorm = 0; body.pull = null; body.lidV -= 9; p.shudder = 4; const s = w.scene; if (s) dropFeather(scraps, s.body.left + s.body.width * 0.62, Math.max(30, s.body.top - 250 * scale()), scale()); }],
      [5.6, settleDown],
    ]);
  };
  const force: Record<Act, () => void> = { claws: () => claws(false), bill, thief, wings: storm };
  return { force, claws, goHome, settleDown, rim, flip, hide, drum };
}
