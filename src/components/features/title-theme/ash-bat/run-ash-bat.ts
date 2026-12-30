/** Puts it together: the knocking, the three strokes, the hand on the bat, and what is drawn when. */
import { clamp, containLeft, createRng, heroLogoElement, loadReadableCopy, randomSeed, relRect, runProp, sizeGlCanvas, stepSpring, type PointerSample, type Rect, type Spring } from "../kit";
import { piecemeal } from "../beast-case/piecemeal";
import { Boards } from "./boards";
import { drawBodies, driveOut, flipUp, placeBodies, pocket, resting, stepBodies, thump, type Body, type Sky } from "./bodies";
import { drawCanopy, shake, stepCanopy, type Falling } from "./canopy";
import { blow, debrisAtRest, drawDebris, drawLeaf, dropLeaf, dust, layLeaves, noDebris, splinters, stepDebris, stir } from "./debris";
import { keepOff, strictAt } from "./keep";
import { behind, onBat, outline, project, type V3 } from "./layout";
import { cutLetters, type LetterSheet } from "./letters";
import { KNOCK, knockLift, planStroke, pose, REST_ROLL, ROUND, six, strength, strokeFor, through, type Plan, type Six, type Stroke } from "./motion";
import type { AshBatParams } from "./params";
import { buildScene, DUSK, duskAt, type Scene } from "./scene";
import { paintSheet, SHADE } from "./sprites";
import { createStage, type BatShot, type Stage } from "./stage";

type Mode =
  | { kind: "rest" }
  | { kind: "round"; t: number; i: number; struck: boolean }
  | { kind: "held"; t: number; from: Six; x: Spring; y: Spring; dx: number; dy: number; pressX: number; pressY: number }
  | { kind: "drop"; t: number; T: number; from: Six; power: number }
  | { kind: "stroke"; t: number; plan: Plan; struck: boolean; flown: boolean; power: number; target: Body | null };

const MAX_PIXELS = 2_600_000;

export function runAshBat(layer: HTMLElement, className: string, params: AshBatParams): () => void {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  layer.append(canvas);

  return runProp<Scene>(layer, (api) => {
    const seed = api.reducedMotion ? 7 : randomSeed();
    const rng = createRng(seed);
    const boards = new Boards();
    const debris = noDebris();
    const stops: (() => void)[] = [];
    let gone = false;
    let stage: Stage | null = null;
    let logo: { img: HTMLImageElement; src: string; wide: number; sheet: LetterSheet | null } | null = null;
    let hidden = false;
    let bodies: Body[] = [];
    let falling: Falling[] = [];
    let mode: Mode = { kind: "rest" };
    let now6: Six | null = null;
    let nudge: Spring = { x: 0, v: 0 };
    let near = false;
    let goes = 0;
    let rounds = 0;
    let touched = false;
    let again = false;
    /** Seconds until the next round of knocks. */
    let quiet = 2.3;
    let slept = 0;
    let held = { x: 0, y: 0 };
    /** A leaf has come down on the wood; the first real knock shakes it off. */
    let guest = true;

    const hideLogo = (on: boolean) => {
      if (on === hidden || !logo) return;
      hidden = on;
      logo.img.style.opacity = on ? "0" : "";
    };
    const sky = (s: Scene): Sky => ({ camera: s.camera, hero: { left: 0, top: 0, width: s.width, height: s.height }, gaps: s.gaps, faces: s.faces, low: s.low, beside: s.beside });
    /** Where the stroke has the bat at `t`, clear of the two people. */
    const strokeAt = (s: Scene, plan: Plan, t: number): Six => keepOff(s.keep, s.camera, through(plan.keys, t), s.bat.length, strictAt(s.keep, plan.keys[0][1], t));
    const restSix = (s: Scene): Six => {
      const r = six(s.bat.rest, REST_ROLL);
      return [r[0], r[1], r[2], r[3] + nudge.x * 0.03, r[4] + nudge.x * 0.02, r[5] - nudge.x * 0.22];
    };

    const readLogo = (img: HTMLImageElement, wide: number) => {
      const mine = { img, src: img.currentSrc || img.src, wide, sheet: null as LetterSheet | null };
      hideLogo(false);
      logo = mine;
      bodies = [];
      void loadReadableCopy(img, "bear").then((copy) => {
        if (!copy || gone || logo !== mine) return;
        stops.push(piecemeal(cutLetters(copy, wide), (sheet) => {
          if (gone || logo !== mine || !sheet) return;
          mine.sheet = sheet;
          stage?.sheet("logo", sheet.canvas);
          const s = api.scene();
          if (s) bodies = placeBodies(sheet.letters, s.logo);
        }));
      });
    };

    const start = (s: Scene, stroke: Stroke, power: number) => {
      const balls = bodies.filter((b) => !b.l.row && b.l.round).sort((a, b) => a.x - b.x);
      const target = balls[balls.length - 1] ?? bodies[Math.floor(bodies.length * 0.4)] ?? null;
      const at: V3 = target ? [target.x, target.y, 0] : [s.ink.left + s.ink.width * 0.6, s.ink.top + s.ink.height * 0.3, 0];
      mode = { kind: "stroke", t: 0, plan: planStroke(stroke, now6 ?? restSix(s), s.bat, s.camera, s.ink, at, power), struck: false, flown: false, power, target };
      api.wake();
    };
    const go = (power = 1) => {
      const s = api.scene();
      if (!s) return;
      touched = true;
      if (mode.kind === "stroke") {
        again = mode.t > mode.plan.hit;
        return;
      }
      start(s, strokeFor(goes++), power);
    };

    /** The bat comes down on the letters. */
    const tok = (s: Scene, power: number, leaves = power) => {
      const { x, y } = s.bat.knock;
      thump(bodies, x, y, power, s.ink.width * 0.34, rng);
      dust(debris, x, y, s.ink.width * 0.16, power * 0.8, rng);
      stir(debris, x, y, leaves, s.ink.width * 0.5, rng);
    };
    const strike = (s: Scene, m: Extract<Mode, { kind: "stroke" }>) => {
      const { ink } = s;
      const [cx, cy] = [ink.left + ink.width * 0.55, ink.top + ink.height * 0.5];
      if (m.plan.stroke === "drive") {
        driveOut(bodies, sky(s), m.power, rng);
        dust(debris, cx, cy + ink.height * 0.3, ink.width * 0.9, 1.2, rng);
        dust(debris, cx, cy, ink.width * 0.6, 0.8, rng, 30);
        splinters(debris, ink.left + ink.width * 0.75, cy, 20, 9, rng);
      } else if (m.plan.stroke === "chop") {
        const hit = flipUp(bodies, ink.left + ink.width * 0.66, sky(s), m.power, rng);
        dust(debris, cx, ink.top + ink.height * 0.2, ink.width * 0.8, 1.2, rng);
        splinters(debris, hit?.x ?? cx, ink.top, 20, 14, rng);
      } else if (m.target) {
        pocket(m.target, sky(s), 1.3);
        thump(bodies, m.target.x, m.target.y, 0.5, ink.width * 0.16, rng);
        dust(debris, m.target.x, m.target.y, ink.width * 0.12, 0.7, rng);
        splinters(debris, m.target.x, m.target.y, 10, 6, rng);
      }
      blow(debris, 1, rng);
      stir(debris, cx, cy, m.plan.stroke === "cue" ? 0.4 : 1.5, ink.width, rng);
    };

    const GUEST = { t: 0.655, turn: [1.0, -0.25, 1.75] as V3 };
    const guestAt = (s: Scene): V3 => {
      const [x, y, k] = project(s.camera, onBat(pose(now6 ?? restSix(s)), s.bat.length, GUEST.t));
      return [x, y - 0.041 * s.bat.length * k * 0.84, 0];
    };
    const shakeOff = (s: Scene) => {
      if (!guest) return;
      guest = false;
      const at = guestAt(s);
      dropLeaf(debris, at[0], at[1] - 4, s.floor, s.leaf, rng);
      const l = debris.loose[debris.loose.length - 1];
      Object.assign(l, { kind: 1, size: s.leaf * 1.05, age: 0.25, p: [at[0], at[1], 0], v: [40, -190, 60], turn: [...GUEST.turn] });
    };

    const step = (s: Scene, dt: number) => {
      const rest = restSix(s);
      if (mode.kind === "round") {
        const k = ROUND[mode.i];
        mode.t += dt;
        const lift = knockLift(mode.t - k.wait);
        now6 = [rest[0], rest[1], rest[2], rest[3] + k.near * lift, rest[4] + k.lift * lift, rest[5] - 0.25 * k.lift * lift];
        if (!mode.struck && mode.t - k.wait >= KNOCK.hit) {
          mode.struck = true;
          tok(s, k.power);
          if (mode.i === 2) shakeOff(s);
          if (mode.i === 2) for (let i = 0; i < 2; i++) dropLeaf(debris, s.ink.left + s.ink.width * (0.55 + 0.75 * rng()), -20 - 90 * i, s.floor, s.leaf, rng);
        }
        if (mode.t - k.wait >= KNOCK.done) {
          if (mode.i < 2) mode = { kind: "round", t: 0, i: mode.i + 1, struck: false };
          else {
            mode = { kind: "rest" };
            rounds++;
            quiet = params.quiet * (0.75 + 0.7 * rng());
          }
        }
      } else if (mode.kind === "stroke") {
        const m = mode;
        m.t += dt;
        now6 = strokeAt(s, m.plan, m.t);
        if (m.t > 0.16) shakeOff(s);
        if (!m.struck && m.t >= m.plan.hit) {
          m.struck = true;
          strike(s, m);
        }
        if (m.plan.stroke === "cue" && !m.flown && m.t >= m.plan.hit + 0.62) {
          m.flown = true;
          const from = (s.low === null ? null : s.beside) ?? s.gaps[s.gaps.length - 1];
          falling = shake({ camera: s.camera, hero: [s.width, s.height], crowns: s.crowns, from, leaf: s.leaf * (s.phone ? 1.75 : 1.15), faces: s.faces, words: s.words, few: s.phone }, rng);
          const [x, y, z] = behind(s.camera, from[0], from[1], 0.4);
          splinters(debris, x, y, z, 10, rng);
        }
        if (m.t >= m.plan.end) {
          mode = { kind: "rest" };
          // The title is whole again: no leaf may land on it now.
          tok(s, 0.5, 0.16);
          quiet = Math.max(6, params.quiet) * (0.9 + 0.7 * rng());
          if (again) {
            again = false;
            start(s, strokeFor(goes++), 1);
          }
        }
      } else if (mode.kind === "held") {
        const m = mode;
        m.x = stepSpring(m.x, m.dx, dt, 4.6, 0.82);
        m.y = stepSpring(m.y, m.dy, dt, 4.6, 0.82);
        now6 = heldAt(s, m, rest);
        if (Math.hypot(m.x.x, m.y.x) > 40) shakeOff(s);
      } else if (mode.kind === "drop") {
        mode.t += dt;
        const u = clamp(mode.t / mode.T, 0, 1);
        const from = mode.from;
        now6 = rest.map((v, k) => from[k] + (v - from[k]) * u * u) as unknown as Six;
        if (u >= 1) {
          tok(s, mode.power);
          mode = { kind: "rest" };
          quiet = Math.max(6, params.quiet);
        }
      } else now6 = rest;
      for (const d of stepBodies(bodies, dt, sky(s), rng)) {
        dust(debris, d.x, d.y, d.wide, 0.25 * d.power, rng);
        thump(bodies, d.x, d.y, 0.16, d.wide * 1.2, rng);
        stir(debris, d.x, d.y, 0.35, s.ink.width * 0.12, rng);
      }
      stepDebris(debris, dt);
      falling = stepCanopy(falling, dt, [s.width, s.height], s.camera);
    };

    /** Pulled by the hand: the grabbed spot stays under it, the barrel turns out towards us when it is drawn back. */
    const heldAt = (s: Scene, m: Extract<Mode, { kind: "held" }>, rest: Six): Six => {
      const L = s.bat.length;
      const p = pose([m.from[0], m.from[1], m.from[2], rest[3] + clamp((-m.x.x / L) * 1.3, -0.5, 0.75), rest[4] + clamp((-m.y.x / L) * 0.8, -0.12, 0.7), 0]);
      const g = onBat(p, L, m.t);
      const [sx, sy, k] = project(s.camera, g);
      return [p.x + (m.pressX + m.x.x - sx) / k, p.y + (m.pressY + m.y.x - sy) / k, p.z, p.yaw, p.pitch, m.from[5] + (m.x.x / L) * 1.6];
    };

    const onWood = (s: Scene, x: number, y: number, at = now6 ? pose(now6) : s.bat.rest): number | null => {
      const o = outline(s.camera, at, s.bat.length);
      let best: { t: number; d: number } | null = null;
      const slack = s.phone ? 16 : 7;
      o.forEach((q, i) => {
        const d = Math.hypot(q.x - x, q.y - y) - q.r - slack;
        if (d < 0 && (!best || d < best.d)) best = { t: i / (o.length - 1), d };
      });
      return best === null ? null : (best as { t: number }).t;
    };
    const onTitle = (s: Scene, x: number, y: number): boolean => x > s.ink.left - 8 && x < s.ink.left + s.ink.width + 8 && y > s.ink.top - 8 && y < s.ink.top + s.ink.height + 8;

    /** The bat now and, when it is fast, where it was a moment ago: a smear, not a row of bats. */
    const bats = (s: Scene): BatShot[] => {
      const at = now6 ?? restSix(s);
      const shot = (v: Six, alpha: number): BatShot => ({ pose: pose(v), roll: v[5], alpha });
      if (mode.kind !== "stroke") return [shot(at, 1)];
      const { plan, t } = mode;
      const end = (v: Six) => project(s.camera, onBat(pose(v), s.bat.length, 0.92));
      const [a, b] = [end(at), end(strokeAt(s, plan, t - 0.016))];
      const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const thick = 0.084 * s.bat.length * a[2];
      if (gap < thick * 0.3) return [shot(at, 1)];
      const n = Math.min(26, Math.max(4, Math.ceil(gap / 6)));
      // So many of them lie on top of each other that together they are nearly solid.
      const strong = 1 - 0.1 ** (1 / clamp((n * thick) / gap, 1, n));
      // How far it is kept off is worked out at both ends only: it hardly changes in a hundredth of a second.
      const [t0, a0] = [t - 0.011, strokeAt(s, plan, t - 0.011)];
      const [b0, b1] = [through(plan.keys, t0), through(plan.keys, t)];
      return Array.from({ length: n }, (_, i) => {
        const u = i / (n - 1);
        return shot(through(plan.keys, t0 + 0.011 * u).map((v, k) => v + (a0[k] - b0[k]) * (1 - u) + (at[k] - b1[k]) * u) as unknown as Six, strong);
      });
    };

    const draw = (s: Scene) => {
      if (!stage?.ready) return;
      const awake = bodies.some((b) => !resting(b));
      const passed = mode.kind === "stroke" && mode.t >= mode.plan.behind[0] && mode.t < mode.plan.behind[1];
      const dusk = (x: number) => duskAt(s, x);
      boards.clear();
      drawCanopy(falling, boards, s.camera, s.words, dusk, "back");
      if (awake) drawBodies(bodies, boards, s.camera, (b) => !passed || b.way.kind === "home" || b.way.kind === "away");
      const at = now6 ?? restSix(s);
      const off = Math.abs(at[4] - s.bat.rest.pitch) * 4 + Math.abs(at[3] - s.bat.rest.yaw) * 2 + Math.hypot(at[0] - s.bat.rest.x, at[1] - s.bat.rest.y) / 60;
      const close = clamp(1 - off, 0, 1);
      if (close > 0 && !passed) shade(s, close);
      const before = boards.runs.length;
      if (awake && passed) drawBodies(bodies, boards, s.camera, (b) => b.way.kind === "coin" || b.way.kind === "fall" || b.way.kind === "toss");
      drawDebris(debris, boards, s.camera, dusk);
      drawCanopy(falling, boards, s.camera, s.words, dusk, "front");
      if (guest) drawLeaf(boards, guestAt(s), GUEST.turn, s.leaf * 1.05, 1, dusk);
      stage.draw({ hero: [s.width, s.height], camera: s.camera, view: s.view, boards, before, length: s.bat.length, bats: bats(s), dusk: [DUSK, s.ink.left + s.ink.width * 0.95], contact: close, floor: s.bat.knock.y });
      hideLogo(awake);
    };
    /** Its shade on the letters under it. */
    const shade = (s: Scene, close: number) => {
      boards.use("sprites");
      const line = outline(s.camera, s.bat.rest, s.bat.length);
      for (let i = 4; i < 40; i += 3) {
        const o = line[i];
        if (o.x > s.ink.left + s.ink.width * 1.04) break;
        boards.flat([o.x, o.y + o.r * 0.95, 0], [s.ink.width * 0.09, 0, 0], [0, o.r * 0.55, 0], SHADE, [1, 1, 1, 0.42 * close]);
      }
    };

    const compose = () => {
      const s = api.scene();
      if (!s || !stage?.ready) return;
      now6 = restSix(s);
      draw(s);
    };

    return {
      id: "ash-bat",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const img = heroLogoElement(section);
        if (!(img instanceof HTMLImageElement) || !img.naturalWidth) return null;
        const rect: Rect = containLeft(img.naturalWidth, img.naturalHeight, relRect(img.getBoundingClientRect(), origin));
        const s = buildScene(ledge, section, origin, rect, params.size);
        if (s && (!logo || logo.img !== img || logo.src !== (img.currentSrc || img.src))) readLogo(img, rect.width * Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
        return s;
      },
      paint: (s, dpr) => {
        sizeGlCanvas(canvas, s.width, s.height, dpr, MAX_PIXELS);
        debris.lying = layLeaves(s.leaves);
        mode = { kind: "rest" };
        now6 = null;
        falling = [];
        bodies = logo?.sheet ? placeBodies(logo.sheet.letters, s.logo) : [];
        if (!stage) {
          stage = createStage(canvas, () => {
            compose();
            if (!api.reducedMotion) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
            canvas.style.opacity = "1";
            api.wake();
          });
          stops.push(piecemeal(paintSheet(5), (sheet) => {
            if (!sheet || gone) return;
            stage?.sheet("sprites", sheet);
            compose();
          }));
        }
        compose();
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !stage?.ready) return false;
        // Time asleep counts as quiet.
        const gap = slept ? (now - slept) / 1000 : 0;
        slept = 0;
        quiet -= gap || dt;
        nudge = stepSpring(nudge, near && mode.kind === "rest" ? 1 : 0, dt, 2.6, 0.6);
        const still = mode.kind === "rest";
        if (still && params.quiet > 0 && quiet <= 0) {
          if (!touched && params.rounds > 0 && rounds >= params.rounds) {
            touched = true;
            start(s, "drive", 0.95);
          } else mode = { kind: "round", t: 0, i: 0, struck: false };
        }
        step(s, dt);
        draw(s);
        const busy = mode.kind !== "rest" || bodies.some((b) => !resting(b)) || !debrisAtRest(debris) || falling.length > 0 || Math.abs(nudge.v) > 0.004 || Math.abs(nudge.x - (near ? 1 : 0)) > 0.004;
        if (!busy && params.quiet > 0) {
          slept = now;
          api.wakeIn(Math.max(60, quiet * 1000));
        }
        return busy;
      },
      still: compose,
      box: () => api.scene()?.bat.box ?? null,
      onPointer: (p: PointerSample) => {
        const s = api.scene();
        if (!s) return false;
        const over = onWood(s, p.x, p.y) !== null;
        if (over === near) return false;
        near = over;
        return true;
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s) return null;
        return onWood(s, x, y) !== null ? "grab" : onTitle(s, x, y) ? "pointer" : null;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        // In mid-swing people click again where the bat lay, not where it is.
        const spot = mode.kind === "stroke" && onWood(s, x, y, s.bat.rest) !== null;
        if (!spot && onWood(s, x, y) === null && !onTitle(s, x, y)) return false;
        go();
        return true;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || mode.kind === "stroke") return false;
        const t = onWood(s, x, y);
        if (t === null) return false;
        const from = now6 ?? restSix(s);
        const [sx, sy] = project(s.camera, onBat(pose(from), s.bat.length, t));
        mode = { kind: "held", t, from, x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, dx: 0, dy: 0, pressX: sx, pressY: sy };
        held = { x, y };
        api.wake();
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!s || mode.kind !== "held") return;
        touched = true;
        mode.dx = clamp(p.x - held.x, -s.bat.length * 0.7, s.bat.length * 0.5);
        mode.dy = clamp(p.y - held.y, -s.height * 0.6, s.ink.height * 0.4);
      },
      onRelease: (p) => {
        const s = api.scene();
        if (!s || mode.kind !== "held") return;
        const m = mode;
        const pull = Math.hypot(m.x.x, m.y.x) / s.bat.length;
        const speed = p ? Math.hypot(p.vx, p.vy) : 0;
        mode = { kind: "rest" };
        if (p && (pull > 0.12 || (speed > 520 && pull > 0.03))) {
          start(s, strokeFor(goes++), strength(pull, speed));
          return;
        }
        const from = now6 ?? restSix(s);
        mode = { kind: "drop", t: 0, T: 0.1 + Math.min(0.2, pull), from, power: clamp(pull * 9, 0.1, 0.9) };
        api.wake();
      },
      clickAt: () => {
        const s = api.scene();
        if (!s) return null;
        const [x, y] = project(s.camera, onBat(s.bat.rest, s.bat.length, 0.72));
        return { x, y };
      },
      force: {
        knock: () => {
          mode = { kind: "round", t: 0, i: 0, struck: false };
          api.wake();
        },
        drive: () => void ((goes = 0), go()),
        chop: () => void ((goes = 1), go()),
        cue: () => void ((goes = 2), go()),
      },
      dispose: () => {
        gone = true;
        hideLogo(false);
        stops.forEach((stop) => stop());
        stage?.dispose();
        canvas.remove();
      },
    };
  });
}
