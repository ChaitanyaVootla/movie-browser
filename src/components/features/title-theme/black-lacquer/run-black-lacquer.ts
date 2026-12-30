/** The lacquer's runner: time, the hand, the clicks, and when to draw. What it decides with is in the pure files next to it. */
import {
  between, clamp, createRng, devQuery, heroLogoElement, loadReadableCopy, randomSeed, readAlpha, relRect, runProp, sizeGlCanvas, smoothstep, unionRect, viewPicture,
  type LogoLedge, type Point, type PropApi, type PropDef, type Rect,
} from "../kit";
import { listenOnControls } from "./controls";
import { createDrops, FALL_S, type Drop, type Ground } from "./drops";
import { follow, isStill, release, takeUp, work, type Hand } from "./hand";
import { bakeKeep, composeLacquer, onHer, onText, outline, PICTURE, rim, roomBelow, satellites, type Drip, type Keep, type LacquerScene } from "./layout";
import { gapsBetween, nearFrom, NOBODY_NEAR, paintBlack, type Near } from "./letters";
import type { BlackLacquerParams } from "./params";
import { curtainAt, curtainEnd, curtainFingers, grownDrips, heavyDrip, LET_GO, letGo, RUN, risingStrip, sheetDrips, sheetTop, slideAt, windowOf } from "./pour";
import { MAX_POINTS } from "./shaders";
import { around, both, createStage, EVERYWHERE, type Area, type Fall, type Stage } from "./stage";
import { CROWN_S, crownAt, goOf, hurryOf, OPENING, phaseAt, THIRD } from "./story";
import { areaOf, directionAt, lengthOf, letFly, LONGEST, pointAt, sample, straightSlash, type PathPoint, type Slash } from "./strokes";

/** Ripples have died, and an opening has closed and levelled out, this long after. */
const RIPPLE_S = 1.5;
const CLOSING_S = 5.4;
const SHOVE_HOLD_S = 1.3;
/** Some places of a wound let go this much sooner than the last (see SLASH). */
const EARLY_S = 0.9;

/** A part of the lacquer that something was done to. */
interface Wound {
  area: Area;
  /** When it was last touched. */
  from: number;
  /** When its first part may begin to close, and its last. */
  opens: number;
  until: number;
  /** Bare ground, px². */
  open: number;
}
interface Crown {
  x: number;
  y: number;
  r: number;
  from: number;
  seed: number;
  burst: boolean;
}
interface Run {
  drip: number;
  from: number;
  /** Heavy: how far it will come down (px). Else it only lets a drop go. */
  far: number;
  heavy: boolean;
  fell: boolean;
}
export function runBlackLacquer(pool: HTMLElement, signBox: HTMLElement, canvasClass: string, params: BlackLacquerParams): () => void {
  const canvas = document.createElement("canvas");
  canvas.className = canvasClass;
  pool.append(canvas);
  const sign = document.createElement("canvas");
  sign.className = canvasClass;
  signBox.append(sign);
  const stop = runProp<LacquerScene>(pool, (api) => createLacquer(api, { pool, canvas, sign }, params));
  return () => {
    stop();
    canvas.remove();
    sign.remove();
  };
}

function createLacquer(api: PropApi<LacquerScene>, { pool, canvas, sign }: Record<"pool", HTMLElement> & Record<"canvas" | "sign", HTMLCanvasElement>, params: BlackLacquerParams): PropDef<LacquerScene> {
  const rng = createRng(Number(devQuery()?.get("lacquerSeed")) || randomSeed());
  const section = pool.closest("section");
  let disposed = false;
  let scene: LacquerScene | null = null;
  let stage: Stage | null = null;
  let takeDown: (() => void) | null = null;
  let photoFor = "";
  let logo: HTMLImageElement | null = null;
  let logoFor = "";
  let near: Near = NOBODY_NEAR;
  let keep: Keep | null = null;
  let base: number[] = [0.03, 0.025, 0.02];

  /** Seconds on the lacquer's own clock; it stands still while nothing is drawn. */
  let clock = 0;
  /** The fields count from the last time they were level: half floats do not hold big numbers. */
  let levelAt = 0;
  const at = () => clock - levelAt + 10;
  const level = () => {
    levelAt = clock;
    stage?.level();
  };
  let last = 0;
  let drips: Drip[] = [];
  let runs: Run[] = [];
  let slashes: Slash[] = [];
  let crowns: Crown[] = [];
  let wounds: Wound[] = [];
  const drops = createDrops(rng);
  let hand: Hand | null = null;
  /** The cut the hand is drawing. */
  let drawn: Slash | null = null;
  /** When a hand that had moved let go: the click that follows is none. */
  let strokeAt = -Infinity;
  let clicks = 0;
  let touched = false;
  /** When it moves next by itself. */
  let next = Infinity;
  let turn = 0;
  let third: { from: number; done: number; gaps: (readonly [Point, Point])[]; slid: number; levelled: boolean } | null = null;
  let letters = 0;
  /** Where the light and the dent under the hand are, and where they want to be. */
  const swing = { x: 0, y: 0, tx: 0, ty: 0 };
  const dent = { x: 0, y: 0, deep: 0, tx: 0, ty: 0, want: 0, until: 0 };
  let area: Area | null = null;
  let shapeMoved = false;
  let size = "";
  let owed = 0;

  const phase = () => (third ? phaseAt(clock - third.from) : null);
  /** The sheet is on its way or gone: nothing to cut. */
  const gone = () => {
    const p = phase();
    return p === "slide" || p === "bare";
  };
  const hurt = (a: Area, hold: number, open: number) => {
    wounds.push({ area: a, from: clock, opens: clock + hold, until: clock + hold, open });
    area = both(area, a);
    // Many small ones count as one.
    if (wounds.length > 14) {
      const [p, q, ...others] = wounds;
      wounds = [{ area: both(p.area, q.area) ?? p.area, from: Math.max(p.from, q.from), opens: Math.min(p.opens, q.opens), until: Math.max(p.until, q.until), open: p.open + q.open }, ...others];
    }
  };

  const ground: Ground = {
    wet: (x, y) => {
      if (!scene) return false;
      const p = phase();
      if (p === "slide" || p === "bare") return onText(scene, x, y) || y > rim({ ...scene.edge, strip: scene.edge.floor }, x);
      return outline(scene, drips, x, y) < 1;
    },
    taboo: (x, y) => scene !== null && onHer(scene, x, y, 8) && y < rim(scene.edge, x) - 3,
    landed: (d: Drop, wet: boolean) => {
      if (!wet || !stage) return;
      const r = d.r * 1.5 + 2;
      const a = around(null, d.x, d.y, r * 4 + 20);
      stage.slash({ kind: 3, points: [d.x, d.y, 0, r], side: 1, until: 0, kick: 16, seed: 0, lip: clamp(d.r * 0.07, 0.1, 0.55) }, letters, a);
      hurt(a, 0, 0);
    },
  };

  /** Applies a cut as far as its head has come. */
  const apply = (c: Slash) => {
    if (!stage || c.head < 3) return;
    const points = sample(c, MAX_POINTS);
    let a: Area | null = null;
    for (let i = 0; i < points.length; i += 4) a = around(a, points[i], points[i + 1], 46);
    if (!a) return;
    stage.slash({ kind: 0, points, side: c.side, until: at() + c.hold, seed: c.seed, lip: 0.95 }, letters, a);
    area = both(area, a);
  };
  const boundsOf = (path: readonly PathPoint[], by: number): Area => path.reduce<Area | null>((a, p) => around(a, p.x, p.y, by), null) ?? around(null, 0, 0, 0);
  const finish = (c: Slash) => {
    apply(c);
    hurt(boundsOf(c.path, 52), c.hold - EARLY_S, areaOf(c));
  };
  const throwFrom = (c: Slash, speed: number) => {
    if (c.thrown || !scene) return;
    c.thrown = true;
    const s = Math.max(0, c.head - 26);
    const p = pointAt(c.path, s);
    if (outline(scene, drips, p.x, p.y) > 6 || onText(scene, p.x, p.y)) return;
    const d = directionAt(c.path, s);
    const many = Math.round(clamp(5 + speed / 420, 6, 14) * (scene.phone ? 0.7 : 1));
    drops.throwFan(p.x, p.y, d.x, d.y, clamp(speed * 0.24, 300, 760), many, scene.phone ? 4.6 : 7.4, 0.42);
  };

  const cutFrom = (path: PathPoint[], speed: number): Slash => ({
    path, wide: (scene?.phone ? 3.4 : 4.4) + clamp(speed / 1200, 0, 2.6), side: rng() < 0.5 ? 1 : -1, seed: rng() * 40, hold: between(rng, 2.2, 3.4), head: lengthOf(path), loose: false, speed, thrown: false,
  });

  const fast = (s: LacquerScene) => (s.phone ? 520 : 780);
  const fly = (path: PathPoint[], speed: number) => {
    const c = drawn?.path === path ? drawn : cutFrom(path, speed);
    drawn = null;
    letFly(c, speed);
    slashes.push(c);
  };
  const stepHand = (s: LacquerScene, dt: number) => {
    const h = hand;
    if (!h) return;
    const speed = h.speed;
    const { mode, ended } = work(h, performance.now(), dt, fast(s));
    if (ended) fly(ended, Math.max(speed, 700));
    if (h.cut) {
      if (drawn?.path !== h.cut) drawn = cutFrom(h.cut, Math.max(h.speed, 700));
      drawn.wide = Math.max(drawn.wide, (s.phone ? 3.4 : 4.4) + clamp(h.speed / 1200, 0, 2.6));
      drawn.head = lengthOf(h.cut);
      apply(drawn);
      if (drawn.head > LONGEST) {
        throwFrom(drawn, h.speed);
        finish(drawn);
        h.cut = h.cut.slice(-1).map((p) => ({ ...p, s: 0 }));
        drawn = cutFrom(h.cut, h.speed);
      }
      h.tool = { ...h.to };
    } else if (mode === "shove") {
      if (h.way < h.after) h.tool = { ...h.to };
      // Heavy: the tool comes after the finger.
      const k = 1 - Math.exp(-dt * 13);
      const to = { x: h.tool.x + (h.to.x - h.tool.x) * k, y: h.tool.y + (h.to.y - h.tool.y) * k };
      const step = Math.hypot(to.x - h.tool.x, to.y - h.tool.y);
      if (step > 0.4 && stage) {
        const r = s.phone ? 15 : 22;
        h.slid += step;
        const a = around(around(null, h.tool.x, h.tool.y, r + 56), to.x, to.y, r + 56);
        stage.slash({ kind: 1, points: [h.tool.x, h.tool.y, h.slid - step, r, to.x, to.y, h.slid, r], side: 1, until: at() + SHOVE_HOLD_S + EARLY_S, seed: 3.7, lip: 0.8 }, letters, a);
        hurt(a, SHOVE_HOLD_S, step * r * 1.7);
        h.tool = to;
      }
    }
  };

  const stepSlashes = (dt: number) => {
    for (const c of slashes) {
      const total = lengthOf(c.path);
      c.head = Math.min(total, Math.max(c.head, 1) + c.speed * dt);
      if (c.head > total * 0.8) throwFrom(c, c.speed * 0.8);
      if (c.head >= total) finish(c);
      else apply(c);
    }
    if (slashes.length) slashes = slashes.filter((c) => c.head < lengthOf(c.path));
  };

  const stepCrowns = (s: LacquerScene) => {
    for (const c of crowns) {
      const t = clock - c.from;
      if (t < 0 || !stage) continue;
      const wet = ground.wet(c.x, c.y);
      if (!c.burst) {
        c.burst = true;
        if (!wet) {
          drops.add({ x: c.x, y: c.y, r: c.r * 0.5, mode: "bead", lit: true, life: between(rng, 6, 8) });
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + rng();
            drops.throwFan(c.x, c.y, Math.cos(a), Math.sin(a), 210, 1, c.r * 0.16, 0.4);
          }
          continue;
        }
        // The ring that runs out through the lacquer.
        const far = around(null, c.x, c.y, c.r * 7);
        stage.slash({ kind: 3, points: [c.x, c.y, 0, c.r * 0.9], side: 1, until: 0, kick: 110, seed: 0, lip: 0 }, letters, far);
        hurt(around(null, c.x, c.y, 330), 0, 0);
        const n = s.phone ? 8 : 12;
        for (let i = 0; i < n; i++) {
          const a = ((i + rng() * 0.7) / n) * Math.PI * 2;
          drops.throwFan(c.x + Math.cos(a) * c.r * 0.7, c.y + Math.sin(a) * c.r * 0.7, Math.cos(a), Math.sin(a), between(rng, 180, 420), 1, c.r * between(rng, 0.1, 0.24), 0.3);
        }
      }
      if (wet) {
        const a = around(null, c.x, c.y, c.r + 40);
        stage.slash({ kind: 2, points: [c.x, c.y, 0, Math.max(3, c.r * crownAt(t))], side: 1, until: at() + 0.75, seed: c.seed, lip: 1.15 }, letters, a);
        area = both(area, a);
        if (t >= CROWN_S) hurt(a, 0.75, c.r * c.r * 3);
      }
    }
    if (crowns.length) crowns = crowns.filter((c) => clock - c.from < CROWN_S && (!c.burst || ground.wet(c.x, c.y)));
  };

  const freeBelow = (s: LacquerScene, d: Drip): boolean => {
    for (let y = d.tip; y < rim(s.edge, d.x); y += 8) if (onHer(s, d.x, y, 12)) return false;
    return true;
  };
  const edgeDrips = (s: LacquerScene) => s.drips.flatMap((d, i) => (d.lift === 0 ? [i] : []));
  const drain = (s: LacquerScene, i: number, wait: number) => {
    if (runs.some((r) => r.drip === i)) return;
    runs.push({ drip: i, from: clock + wait, far: 0, heavy: false, fell: !freeBelow(s, drips[i]) });
  };
  const gather = (s: LacquerScene, i: number) => {
    if (runs.some((r) => r.drip === i)) return;
    const far = Math.min(roomBelow(s.edge, s.view, drips[i]), s.h * 0.24);
    if (far > s.edge.unit * 2.5) runs.push({ drip: i, from: clock, far, heavy: true, fell: true });
    else drain(s, i, 0);
  };

  const stepRuns = (s: LacquerScene) => {
    for (const r of runs) {
      const t = clock - r.from;
      if (t < 0) continue;
      const d = s.drips[r.drip];
      const was = drips[r.drip];
      const now = { ...was };
      if (r.heavy) {
        const { down, fat } = heavyDrip(t);
        now.tip = d.tip + r.far * down;
        now.bulb = d.bulb + 0.55 * fat;
        now.r = d.r * (1 + 0.1 * fat);
        if (t > RUN.end) Object.assign(d, { tip: now.tip, bulb: now.bulb });
      } else {
        const g = letGo(t, d.r);
        now.tip = d.tip + g.longer;
        now.bulb = d.bulb + g.fat;
        if (!r.fell && t >= LET_GO) {
          r.fell = true;
          drops.add({ x: d.x, y: now.tip + d.r * 1.3, r: d.r * 0.62, mode: "run", lit: true, vy: 90, goal: rim(s.edge, d.x) + 2 });
        }
      }
      drips[r.drip] = now;
      shapeMoved = true;
      const by = d.r * 2.4 + 16;
      area = both(area, around(around(around(null, d.x, was.tip, by), d.x, now.tip, by), d.x, r.heavy ? d.y0 : d.tip - d.r * 3, by));
    }
    if (runs.length) runs = runs.filter((r) => clock - r.from < (r.heavy ? RUN.end : LET_GO + 2.2));
  };

  const showSign = (path: string | null) => {
    sign.style.opacity = path ? "1" : "0";
    sign.style.clipPath = path ?? "";
  };
  /** The letters are black where the yellow is bare. */
  const invert = (s: LacquerScene, fall: Fall, fingers: readonly Drip[]) => {
    if (!s.ink) return;
    const [left, top, w, h] = [s.ink.left - 2, s.ink.top - 2, s.ink.width + 4, s.ink.height + 4];
    const n = Math.ceil(w / 7);
    /** One bare part between two lines. */
    const part = (from: (x: number) => number, to: (x: number) => number) => {
      const at = (i: number, f: (x: number) => number) => `${((i / n) * w).toFixed(1)} ${clamp(f(left + (i / n) * w) - top, 0, h).toFixed(1)}`;
      const upper = Array.from({ length: n + 1 }, (_, i) => at(i, from));
      const lower = Array.from({ length: n + 1 }, (_, i) => at(n - i, (x) => Math.max(from(x), to(x))));
      return `M${[...upper, ...lower].join("L")}Z`;
    };
    const parts: string[] = [];
    if (fall.kind === 1) parts.push(part(() => -9, (x) => sheetTop(s, fall.at, x)));
    const strip = fall.strip ?? s.edge.strip;
    if (s.phone) parts.push(part((x) => windowOf(s, fall.at * (2 - fall.kind), strip, x)[0], (x) => windowOf(s, fall.at * (2 - fall.kind), strip, x)[1]));
    else if (fall.kind === 2) parts.push(part((x) => curtainEnd(s, fall.at, fingers, x), () => 1e4));
    showSign(`path("${parts.join("")}")`);
  };

  /** The sheet draws in before it comes down to her. */
  const sheetRight = (s: LacquerScene, slide: number) => s.w + 60 + (s.herLeft - 12 - s.w - 60) * smoothstep(0, s.h * 0.1, slide);
  const stepThird = (s: LacquerScene): Fall | null => {
    if (!third || !stage) return null;
    const t = clock - third.from;
    const p = phaseAt(t);
    if (p === "cuts") {
      letters = 1;
      while (third.done < THIRD.cuts.length && t >= THIRD.cuts[third.done]) {
        const [a, b] = third.gaps[third.done];
        const down = third.done % 2 === 0;
        slashes.push(straightSlash(down ? a : b, down ? b : a, 0.02, s.phone ? 3.6 : 5.6, third.done + rng(), 6, s.phone ? 2400 : 3400));
        third.done++;
      }
      if (third.done === THIRD.cuts.length && t >= THIRD.long) {
        third.done++;
        const ink = s.ink ?? { left: s.w * 0.05, top: s.h * 0.25, width: s.w * 0.4, height: s.h * 0.3 };
        const y = ink.top + ink.height;
        slashes.push(straightSlash({ x: Math.max(8, ink.left - 34), y: y + (s.phone ? 7 : 12) }, { x: ink.left + ink.width + (s.phone ? 26 : 90), y: y - ink.height * 0.16 }, 0.03, s.phone ? 5 : 8.5, 0.4, 6, s.phone ? 2200 : 4200));
      }
      return null;
    }
    if (p === "slide") {
      letters = 2;
      const down = slideAt(t - THIRD.slide, s.h);
      const was = third.slid;
      stage.slide(down - was, at());
      third.slid = down;
      drops.carry(down - was);
      const fall: Fall = { kind: 1, at: down, right: sheetRight(s, down) };
      invert(s, fall, []);
      area = EVERYWHERE;
      shapeMoved = true;
      return fall;
    }
    if (!third.levelled) {
      third.levelled = true;
      level();
      wounds = [];
      slashes = [];
      area = EVERYWHERE;
      shapeMoved = true;
      showSign("none");
    }
    if (p === "bare") return { kind: 1, at: slideAt(9, s.h), right: 0 };
    letters = 0;
    if (p === "curtain") {
      const front = curtainAt(t - THIRD.curtain, s.h);
      area = EVERYWHERE;
      shapeMoved = true;
      return { kind: 2, at: front, strip: s.phone ? risingStrip(s, t - THIRD.curtain) : undefined };
    }
    third = null;
    showSign(null);
    area = EVERYWHERE;
    shapeMoved = true;
    rest(1);
    return null;
  };

  const rest = (k: number) => {
    next = params.again > 0 ? clock + params.again * between(rng, 0.7, 1.5) * k : Infinity;
  };

  /** Something small by itself, never the same twice in a row. */
  const byItself = (s: LacquerScene) => {
    turn++;
    if (turn === 1) {
      gather(s, Math.min(s.drips.length - 1, s.heavy));
      next = clock + OPENING.cut;
      return;
    }
    if (turn % 2 === 0) {
      const [a, b] = s.free;
      const back = turn % 4 === 0;
      const slip = turn === 2 ? 0 : between(rng, -8, 8);
      slashes.push({ ...straightSlash({ x: (back ? b : a).x, y: (back ? b : a).y + slip }, { x: (back ? a : b).x, y: (back ? a : b).y - slip }, back ? -0.03 : 0.03, s.phone ? 3.4 : 4.8, rng() * 30, OPENING.hold, 1500), thrown: true });
    } else {
      const all = edgeDrips(s);
      const i = all[Math.floor(rng() * all.length)];
      if (rng() < 0.5) gather(s, i);
      else drain(s, i, 0);
    }
    rest(touched ? 1.5 : 1);
  };

  const step = (now: number): boolean => {
    const s = scene;
    if (!s || !stage) return false;
    const dt = last && now - last < 400 ? (now - last) / 1000 : 1 / 60;
    last = now;
    clock += Math.min(dt, 0.1);
    if (clock > next && !third && !hand) byItself(s);

    stepHand(s, dt);
    stepSlashes(dt);
    stepCrowns(s);
    stepRuns(s);
    const fall = stepThird(s);
    for (const d of drops.list) if (d.mode !== "bead" || d.age < 0.6 || d.age > d.life) area = around(area, d.x, d.y, d.r * 5 + 90 * (d.mode === "fall" ? 1 : 0) + Math.max(0, d.z) + 12);
    drops.step(Math.min(dt, 0.05), ground);
    for (const d of drops.list) if (d.mode !== "bead" || d.age < 0.6 || d.age > d.life) area = around(area, d.x, d.y, d.r * 5 + 90 * (d.mode === "fall" ? 1 : 0) + Math.max(0, d.z) + 12);

    if (shapeMoved) {
      const fingers = fall?.kind === 2 ? curtainFingers(s, clock - (third?.from ?? 0) - THIRD.curtain) : [];
      const own = fall?.kind === 2 ? grownDrips(drips, fall.at, s.h) : fall?.kind === 1 ? sheetDrips(drips, fall.at, s.herLeft - 12, s.h) : drips;
      stage.rest([...fingers, ...own], fall ?? { kind: 0, at: 0 });
      if (fall?.kind === 2) {
        invert(s, fall, fingers);
        drops.cover((x, y) => y < fall.at - 10 && outline(s, own, x, y) < 0);
      }
      shapeMoved = false;
    }

    // What still ripples, closes or levels out.
    const before = wounds.length;
    wounds = wounds.filter((w) => clock < w.until + CLOSING_S);
    owed += Math.min(dt, 0.05);
    let busy: Area | null = null;
    let quick = false;
    let calm = Infinity;
    for (const w of wounds) {
      const ripples = clock - w.from < RIPPLE_S;
      if (ripples || clock > w.opens - 0.1) {
        busy = both(busy, w.area);
        if (ripples || clock < w.until + 3.4) quick = true;
      } else calm = Math.min(calm, w.opens - 0.1 - clock);
    }
    for (const c of slashes) busy = both(busy, boundsOf(c.path, 40));
    if (drawn) busy = both(busy, boundsOf(drawn.path, 40));
    const moves = fall?.kind !== 1;
    if (busy && moves && (quick || owed > 0.045)) {
      const most = (s.phone ? s.w * (s.h - s.edge.strip) : s.edge.x1 * s.h) / 3;
      const open = wounds.reduce((sum, w) => sum + (clock < w.until + 1.5 ? w.open : 0), 0);
      stage.flow(Math.min(owed, 0.06), at(), busy, letters, third ? 1 : hurryOf(open, most), 1);
      area = both(area, busy);
      owed = 0;
    } else if (!busy) owed = 0;
    if (before > 0 && wounds.length === 0 && !slashes.length && !hand && !crowns.length) {
      level();
      area = EVERYWHERE;
    }

    // The light follows the hand, the surface gives under it.
    const ease = 1 - Math.exp(-dt * 7);
    if (clock > dent.until) dent.want = 0;
    const sways = Math.abs(swing.tx - swing.x) + Math.abs(swing.ty - swing.y) > 0.004;
    if (sways) {
      swing.x += (swing.tx - swing.x) * ease;
      swing.y += (swing.ty - swing.y) * ease;
      area = EVERYWHERE;
    }
    const presses = Math.abs(dent.want - dent.deep) > 0.003 || (dent.deep > 0 && Math.hypot(dent.tx - dent.x, dent.ty - dent.y) > 0.4);
    if (presses) {
      const wide = s.edge.unit * 9;
      area = around(area, dent.x, dent.y, wide);
      const k = 1 - Math.exp(-dt * 16);
      dent.x += (dent.tx - dent.x) * k;
      dent.y += (dent.ty - dent.y) * k;
      dent.deep += (dent.want - dent.deep) * ease;
      if (dent.want === 0 && dent.deep < 0.004) dent.deep = 0;
      area = around(area, dent.x, dent.y, wide);
    }
    if (area) {
      stage.draw(drops.list, { swing: [swing.x, swing.y], hand: [dent.x, dent.y, dent.deep, s.edge.unit * 2.6], live: wounds.length + slashes.length + crowns.length > 0 || hand !== null || (third !== null && phase() !== "bare") }, area);
      area = null;
    }

    const bare = phase() === "bare";
    if (hand || slashes.length || crowns.length || runs.some((r) => clock > r.from) || quick || drops.moving || sways || presses || dent.deep > 0 || (third && !bare)) return true;
    let wait = next - clock;
    if (busy) wait = Math.min(wait, 0.05);
    wait = Math.min(wait, calm, drops.rest);
    for (const r of runs) wait = Math.min(wait, r.from - clock);
    if (third) wait = Math.min(wait, THIRD.curtain - (clock - third.from));
    if (Number.isFinite(wait)) {
      wait = Math.max(0.05, wait);
      // The clock has to know that it slept.
      owed = busy ? wait : 0;
      clock += wait - 1 / 60;
      for (const d of drops.list) d.age += wait - 1 / 60;
      last = 0;
      sleeping = { from: performance.now(), wait };
      api.wakeIn(wait * 1000);
    }
    return false;
  };
  /** The clock runs ahead to the next event when it sleeps; an early wake takes the rest back. */
  let sleeping: { from: number; wait: number } | null = null;
  const awake = () => {
    if (!sleeping) return;
    const slept = Math.min(sleeping.wait, (performance.now() - sleeping.from) / 1000);
    const back = sleeping.wait - slept;
    sleeping = null;
    if (back < 0.03) return;
    clock -= back;
    for (const d of drops.list) d.age -= back;
  };

  const composed = (s: LacquerScene) => {
    if (!stage) return;
    level();
    const [a, b] = s.free;
    const c = straightSlash(a, b, 0.03, s.phone ? 3.8 : 6, 4, 1, 1);
    c.head = lengthOf(c.path);
    apply(c);
    stage.draw(drops.list, { swing: [0, 0], hand: [0, 0, 0, 1], live: true }, EVERYWHERE);
    area = null;
  };

  /** Everything that depends on the layout. */
  const lay = (s: LacquerScene) => {
    if (logo && s.ink) {
      const [w, h] = [Math.max(8, Math.round(s.ink.width)), Math.max(8, Math.round(s.ink.height))];
      const alpha = readAlpha(logo, w, h);
      near = alpha ? nearFrom(alpha, w, h, s.ink) : NOBODY_NEAR;
      paintBlack(sign, logo, s.ink, Math.max(1, canvas.width / s.w));
    }
    const cell = Math.max(s.phone ? 2 : 3, s.w / 480);
    keep = bakeKeep(s, Math.ceil(s.w / cell), Math.ceil(s.h / cell), near);
    if (!stage) return;
    stage.fit(s, keep, canvas.width, canvas.height, base);
    if (size !== `${s.w}x${s.h}`) {
      size = `${s.w}x${s.h}`;
      drips = s.drips.map((d) => ({ ...d }));
      runs = [];
      wounds = [];
      slashes = [];
      crowns = [];
      hand = drawn = third = null;
      letters = 0;
      drops.clear();
      for (const b of satellites(s)) drops.add({ ...b, mode: "bead", lit: true, age: 1, life: Infinity });
      showSign(null);
      level();
    }
    stage.rest(drips, { kind: 0, at: 0 });
    if (api.reducedMotion) composed(s);
    else {
      stage.draw(drops.list, { swing: [swing.x, swing.y], hand: [0, 0, 0, 1], live: wounds.length > 0 }, EVERYWHERE);
      if (third) shapeMoved = true;
      area = EVERYWHERE;
      api.wake();
    }
  };

  const begin = (made: Stage) => {
    if (disposed || !scene) return;
    stage = made;
    size = "";
    next = params.first > 0 ? clock + params.first : Infinity;
    lay(scene);
    canvas.style.opacity = "1";
    if (!api.reducedMotion) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  };

  const load = (img: HTMLImageElement) => {
    const src = img.currentSrc || img.src;
    if (src === photoFor) return;
    photoFor = src;
    void loadReadableCopy(img, "lacquer").then(async (copy) => {
      if (disposed || photoFor !== src || !copy) return;
      await copy.decode().catch(() => undefined);
      if (disposed || photoFor !== src) return;
      takeDown?.();
      stage = null;
      takeDown = createStage(canvas, copy, begin);
    });
  };
  const readLogo = (s: LacquerScene) => {
    const el = section && heroLogoElement(section);
    if (!(el instanceof HTMLImageElement) || !s.ink) return;
    const src = el.currentSrc || el.src;
    if (src === logoFor) return;
    logoFor = src;
    void loadReadableCopy(el, "lacquer").then((copy) => {
      if (disposed || logoFor !== src || !copy || !scene) return;
      logo = copy;
      lay(scene);
    });
  };

  const measure = (l: LogoLedge, hero: HTMLElement, origin: DOMRect): LacquerScene | null => {
    const shown = viewPicture(hero, origin, PICTURE.name, PICTURE);
    if (!shown) return null;
    load(shown.img);
    const under = l.ink ? l.ink.top + l.ink.height : 0;
    const texts: Rect[] = [];
    for (const el of hero.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], button")) {
      if (el.closest("[aria-hidden='true']")) continue;
      const r = relRect(el.getBoundingClientRect(), origin);
      if (r.width > 8 && r.height > 8 && r.top >= under - 4 && r.top < l.height) texts.push(r);
    }
    const { view } = shown;
    return composeLacquer({
      w: l.width, h: l.height, phone: l.phone, ink: l.ink, quiet: unionRect(texts),
      picture: { x: view.x, y: view.y, w: view.scale * PICTURE.width, h: view.scale * PICTURE.height },
    });
  };

  const playable = (x: number, y: number) => scene !== null && y > (scene.phone ? 0 : 64) && y < scene.h && !onText(scene, x, y);
  const spot = (s: LacquerScene): Point => (s.phone ? { x: s.w * 0.3, y: s.edge.strip + 6 } : { x: s.edge.x1 - 90, y: s.h * 0.36 });

  const press = (x: number, y: number, now: number): boolean => {
    if (!scene || !stage || y < 0 || y > scene.h) return false;
    // Nothing to cut while the sheet comes down.
    if (third && phase() !== "curtain") return true;
    touched = true;
    awake();
    hand = takeUp(x, y, now);
    rest(1.2);
    return true;
  };
  const drag = (x: number, y: number, now: number) => {
    if (!hand) return;
    follow(hand, x, y, now);
    dent.want = 0;
  };
  /** True when it had moved. */
  const letGoOf = (): boolean => {
    const h = hand;
    hand = null;
    if (!h || !scene || isStill(h)) return false;
    strokeAt = performance.now();
    const path = release(h, fast(scene));
    if (path) fly(path, Math.max(h.speed, 900));
    drawn = null;
    api.wake();
    return true;
  };
  let corner = { left: 0, top: 0 };
  const offControls = section
    ? listenOnControls(section, {
        begin: (x, y, now) => {
          corner = pool.getBoundingClientRect();
          if (press(x - corner.left, y - corner.top, now)) api.wake();
        },
        move: (x, y, now) => drag(x - corner.left, y - corner.top, now),
        end: letGoOf,
      })
    : null;

  const startThird = (s: LacquerScene) => {
    const ink = s.ink ?? { left: s.w * 0.05, top: s.h * 0.25, width: s.w * 0.4, height: s.h * 0.3 };
    third = { from: clock, done: 0, gaps: gapsBetween(near, ink, THIRD.cuts.length), slid: 0, levelled: false };
    if (drawn) finish(drawn);
    hand = drawn = null;
    runs = runs.filter((r) => !r.heavy);
    next = Infinity;
  };
  const fallAt = (x: number, y: number, r: number, wait: number) => {
    drops.add({ x, y, r: r * 0.55, mode: "fall", age: -wait });
    crowns.push({ x, y, r, from: clock + wait + FALL_S, seed: rng() * 50, burst: false });
  };

  return {
    id: "black-lacquer",
    maxDpr: 2,
    place: measure,
    paint: (s, dpr) => {
      scene = s;
      sizeGlCanvas(canvas, s.w, s.h, dpr, 1_500_000);
      const rgb = getComputedStyle(pool).getPropertyValue("--hero-base-rgb").trim().split(/[\s,]+/).map(Number);
      if (rgb.length >= 3 && rgb.every(Number.isFinite)) base = rgb.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      readLogo(s);
      lay(s);
    },
    frame: (now) => {
      awake();
      return step(now);
    },
    still: () => undefined,
    box: () => {
      if (!scene || !stage) return null;
      const p = spot(scene);
      const r = scene.phone ? 34 : 60;
      return { left: p.x - r, top: p.y - r, width: r * 2, height: r * 2 };
    },
    clickAt: () => scene && spot(scene),
    cursor: (x, y) => (scene && playable(x, y) && !(onHer(scene, x, y) && y < rim(scene.edge, x)) ? "crosshair" : null),
    onPointer: (p) => {
      if (!scene || !stage) return false;
      swing.tx = clamp((p.x / scene.w) * 2 - 1, -1, 1);
      swing.ty = clamp((p.y / scene.h) * 2 - 1, -1, 1);
      const on = playable(p.x, p.y) && !gone() && outline(scene, drips, p.x, p.y) < -4;
      if (on) {
        if (dent.deep < 0.01) Object.assign(dent, { x: p.x, y: p.y });
        Object.assign(dent, { tx: p.x, ty: p.y, want: 0.2, until: clock + 1.2 });
      } else dent.want = 0;
      return p.y < scene.h + 40;
    },
    // Not only where the hand would be shown: everybody goes through the title first.
    onPress: (x, y) => press(x, y, performance.now()),
    onDrag: (p) => {
      if (section && section.style.cursor === "grabbing") section.style.cursor = "crosshair";
      drag(p.x, p.y, p.movedAt);
    },
    onRelease: () => void letGoOf(),
    onClick: (x, y) => {
      if (!scene || !stage || !playable(x, y) || performance.now() - strokeAt < 350) return false;
      const s = scene;
      touched = true;
      if (third) return true;
      awake();
      clicks++;
      const go = goOf(clicks);
      const all = edgeDrips(s);
      if (go === 3) startThird(s);
      else {
        const r = s.phone ? 17 : 27;
        const her = onHer(s, x, y) && y < rim(s.edge, x);
        if (!her) {
          fallAt(x, y, r, 0);
          if (go === 2) {
            // What it throws up in the middle comes down again beside it.
            const side = x > s.edge.x1 - 80 ? -1 : 1;
            fallAt(x + side * r * 1.9, y + r * 0.5, r * 0.66, 0.42);
            fallAt(x + side * r * 0.4, y - r * 1.5, r * 0.4, 0.74);
          }
        }
        const by = all.sort((a, b) => Math.abs(s.drips[a].x - x) - Math.abs(s.drips[b].x - x));
        if (go === 1) by.slice(0, 2).forEach((i, k) => drain(s, i, 0.4 + k * 0.45));
        else [...by].sort((a, b) => s.drips[a].x - s.drips[b].x).forEach((i, k) => drain(s, i, 0.5 + k * 0.22));
        rest(1.4);
      }
      api.wake();
      return true;
    },
    force: {
      drip: () => {
        turn = 0;
        next = clock;
        api.wake();
      },
      cut: () => {
        turn = 1;
        next = clock;
        api.wake();
      },
      third: () => {
        if (scene) startThird(scene);
        api.wake();
      },
    },
    dispose: () => {
      disposed = true;
      offControls?.();
      takeDown?.();
    },
  };
}
