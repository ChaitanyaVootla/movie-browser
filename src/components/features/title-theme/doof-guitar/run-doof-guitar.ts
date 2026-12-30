/** Runs the storm and the guitar in it: wind, sand on the ground, lightning, what rolls past, the fire, and their light on the picture and the title. */
import {
  between, clamp, clearOf, createGlProp, createPictureCanvas, createRng, faceCircles, fromPicture, heroLogoElement, loadReadableCopy, normalize3, randomSeed, relRect, rotation, runProp,
  sizeCanvas, sizeGlCanvas, styleWriter, toPicture, viewPicture, type FaceSpot, type GlProp, type PictureView, type Point, type Rect,
} from "../kit";
import { bit, DOT, stepBits, writeBits, type Bit } from "./bits";
import { GUITAR, GUITAR_FRAGMENT } from "./guitar.glsl";
import { readLetters, roomy } from "./letters";
import { createRig, hookAt, shove, stepRig, type RigShape } from "./motion";
import { createOverlayStage, MAX_DOTS, MAX_SOURCES, SOURCE, type OverlayStage, type RollShot } from "./overlay-stage";
import { paintCord, paintHook, paintPilot, paintStrings, project } from "./paint";
import type { DoofGuitarParams } from "./params";
import { GUN, PICTURE, SAND_Y, SIZE } from "./people";
import { createPictureStage, MASK_SIZE, peoplePixels, type PictureStage } from "./picture-stage";
import { CLOUD_FLOATS, createClouds, hasBody, kick, stepClouds, writeClouds } from "./clouds";
import { airBusy, bandOf, createAir, feedAir } from "./sand";
import { createSandStage, type SandStage } from "./sand-stage";
import { HALF, seatGuitar } from "./seat";
import { chromeAt, flameAt, newShow, ownTurn, play, settle, strum } from "./show";
import { boltDone, flicker, mayStrike, strike, type Bolt } from "./storm";
import { nearness, ride, setRolling, stepRoll, weedWire, wheelWire, type Body, type Roll } from "./weed";
import { blow, createWind, sandSpeed, stepWind } from "./wind";

interface Scene {
  view: PictureView | null;
  unit: number;
  /** The guitar's middle at rest, layer px. */
  cx: number;
  cy: number;
  /** The canvas of the guitar. */
  w: number;
  h: number;
  shape: RigShape;
  ink: Rect;
  /** Where text is read. */
  text: Rect;
  hero: { width: number; height: number };
  phone: boolean;
}
export interface DoofGuitarParts {
  layer: HTMLElement;
  rig: HTMLElement;
  guitar: HTMLCanvasElement;
  strings: HTMLCanvasElement;
  pilot: HTMLCanvasElement;
  cords: readonly [HTMLCanvasElement, HTMLCanvasElement];
  front: HTMLCanvasElement;
  params: DoofGuitarParams;
}
const CAM = 7;
/** How it hangs: necks up to the right, face turned a little away. */
const [ROLL, YAW, PITCH] = [0.2, -0.2, 0.12];
/** The guitar's canvas in units. */
const VIEW = { w: 2.86, h: 1.72 };
const CORD_W = 26;
/** Max and Furiosa in the still. */
const FACES: readonly FaceSpot[] = [[0.525, 0.22, 0.04], [0.43, 0.37, 0.04]];
/** Between two drawings: in plain weather (ms), while something burns or rolls (s); of the running sand (ms). */
const WEATHER_MS = 42;
const BUSY_S = 1 / 34;
const SAND_MS = 12;
/** Streaks and low waves need fewer pictures than what passes over them. */
const SHEET_MS = 26;
/** With no cloud in it the sand is drawn on every second frame of the screen: the nap ends just after the one it leaves out. */
const NAP_MS = 18;
const DARK = [0, 0, 0, 1] as const;
/** The clouds of the still drift slowly: px of wind between two drawings of them. */
const DRIFT = 45;

export function runDoofGuitar({ layer, rig, guitar, strings, pilot, cords, front, params }: DoofGuitarParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(randomSeed());
    const back = createPictureCanvas();
    const wires = { weed: weedWire(createRng(11)), wheel: wheelWire(createRng(5)) };
    const state = createRig();
    const wind = createWind();
    const show = newShow();
    const bits: Bit[] = [];
    const sources = new Float32Array(MAX_SOURCES * SOURCE);
    const dots = new Float32Array(MAX_DOTS * DOT);
    const move = styleWriter(rig, "transform");
    const moveCord = cords.map((c) => styleWriter(c, "transform"));
    const showPilot = styleWriter(pilot, "opacity");
    let picture: PictureStage | null = null;
    let overlay: OverlayStage | null = null;
    let sand: SandStage | null = null;
    let photo: HTMLImageElement | null = null;
    const air = createAir();
    const clouds = createClouds();
    const cloudShot = new Float32Array(CLOUD_FLOATS);
    let sheetAt = 0;
    /** Clock of the last dust the rolling thing threw up. */
    let kicked = 0;
    /** The far curtain of a hard gust, while it passes. */
    let curtain: { at: number; long: number } | null = null;
    let [nextCurtain, sandAt, sandFrom] = [5, 0, 0];
    /** Something burns, rolls or swings: the storm steps faster than in plain wind. */
    let quick = false;
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let [wanted, inkKey, drawn, strung] = ["", "", "", ""];
    let [disposed, live, shown, hung] = [false, false, false, false];
    let [hanging, napping] = [0, 0];
    let [clock, last, ratio, poll, count, tick] = [0, 0, 1, 0, 0, 0];
    let cordLen: [number, number] = [1, 1];
    let [ring, lamp, gasUntil, lastStrum] = [0, 0, 0, -9];
    /** What the two large canvases show now; empty = draw them again. */
    let [pictured, fronted] = ["", ""];
    /** How much sand lies on the guitar and on the letters; what falls off comes back with the wind. */
    let [dusted, pile] = [1, 1];
    let bolts: Bolt[] = [];
    let nextBolt = 4.4;
    let roll: Roll | null = null;
    let nextRoll = 7;
    let kind: Body = "weed";
    const loose = [strings, ...cords];
    for (const c of loose) c.style.opacity = "0";
    showPilot("0");
    let held: { x: number; y: number; ox: number; oy: number } | null = null;

    const add = (x: number, y: number, rx: number, ry: number, heat: number, smoke: number, vx: number, vy: number, firm: number) => {
      if (count < MAX_SOURCES) sources.set([x, y, rx, ry, heat, smoke, 0, 0, vx, vy, firm, 0], count++ * SOURCE);
    };
    const turn = () => rotation(YAW + state.yaw.x, PITCH + state.pitch.x, ROLL);
    /** A point of the guitar (its own units) on the page. */
    const onGuitar = (s: Scene, m: readonly number[], x: number, y: number): Point => {
      const q = project(m, x, y, 0, CAM);
      const [dx, dy] = [q.x * s.unit, -q.y * s.unit];
      const [c, n] = [Math.cos(state.a.x), Math.sin(state.a.x)];
      return { x: s.cx + state.x.x + dx * c - dy * n, y: s.cy + state.y.x + dx * n + dy * c };
    };
    const flashNow = () => bolts.reduce((k, b) => Math.max(k, clock > b.at ? flicker(b, clock - b.at) : 0), 0);

    function load(img: HTMLImageElement | null, phone: boolean): void {
      const src = img ? img.currentSrc || img.src : "none";
      if (wanted === src) return;
      const again = wanted !== "";
      wanted = src;
      if (again) return;
      void (img ? loadReadableCopy(img, "doof-guitar") : Promise.resolve(null)).then((copy) => {
        const mask = peoplePixels();
        if (disposed || !mask) return;
        picture = copy && !api.reducedMotion ? createPictureStage(back.el, copy, mask, phone) : null;
        if (!picture) back.remove();
        window.setTimeout(() => {
          if (disposed) return;
          const people = { w: MASK_SIZE[0], h: MASK_SIZE[1], data: mask };
          overlay = createOverlayStage(front, people, wires);
          window.setTimeout(() => {
            if (disposed) return;
            sand = createSandStage(people);
            const s = api.scene();
            if (s) dress(s, ratio);
            if (api.reducedMotion) composed();
            else api.wake();
          }, 30);
        }, 30);
      });
    }

    function dress(s: Scene, dpr: number): void {
      ratio = dpr;
      if (!overlay) return;
      overlay.size(s.hero.width, s.hero.height, sizeGlCanvas(front, s.hero.width, s.hero.height, dpr, 1_150_000), s.phone);
      overlay.lie(s.view ? [s.view.x, s.view.y, s.view.scale, 0] : [0, 0, 0, 0]);
      pictured = fronted = "";
      if (s.view && photo) sand?.place(bandOf(s.view, s.hero, s.phone ? 0 : endOfText(s)), photo, s.view, dpr, s.phone);
      const logo = heroLogoElement(layer.closest("section") ?? document);
      const key = [s.ink.left, s.ink.top, s.ink.width, dpr].map(Math.round).join();
      if (!(logo instanceof HTMLImageElement) || key === inkKey) return;
      inkKey = key;
      void loadReadableCopy(logo, "doof-guitar").then((copy) => {
        if (!copy || disposed || inkKey !== key) return;
        const box = roomy(s.ink);
        overlay?.ink(readLetters(copy, s.ink, Math.min(2, Math.max(1, dpr))), [box.left, box.top, box.width, box.height]);
        fronted = "";
        api.wake();
      });
    }

    /** Strings, cords and hooks wait for the guitar they hold: its shader compiles off the main thread. */
    function hang(): void {
      if (disposed || hung || gl?.lost) return;
      if (!gl?.ready) {
        hanging = window.setTimeout(hang, 50);
        return;
      }
      hung = true;
      show.nextOwn = Math.max(show.nextOwn, clock + 1.1);
      for (const c of loose) {
        c.style.opacity = "1";
        if (!api.reducedMotion) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
      }
      if (api.reducedMotion) showPilot("1");
      else api.wake();
    }
    /** The graphics card gave up: nothing may hang there in pieces. */
    function drop(): void {
      hung = false;
      for (const c of loose) c.style.opacity = "0";
      showPilot("0");
    }

    function pose(s: Scene, fine: boolean): void {
      const fire = Math.round(Math.min(1.2, lamp) * 12) / 12;
      const flash = Math.round(flashNow() * 6) / 6;
      const m = turn();
      const key = `${state.yaw.x.toFixed(2)}|${state.pitch.x.toFixed(2)}|${fire}|${flash}|${dusted.toFixed(1)}|${fine}`;
      if (key !== drawn && gl) {
        drawn = key;
        gl.draw({ uRot: m, uFire: fire, uFlash: flash, uSand: dusted, uFine: fine ? 1 : 0 });
      }
      const next = `${key}|${ring.toFixed(1)}`;
      if (next === strung || !ctx) return;
      strung = next;
      ctx.clearRect(0, 0, s.w, s.h);
      ctx.save();
      ctx.translate(s.w / 2, s.h / 2);
      paintStrings(ctx, m, CAM, s.unit, ring, fire);
      ctx.restore();
    }
    function put(s: Scene): void {
      const { x, y, a } = state;
      move(`translate3d(${(s.cx - s.w / 2 + x.x).toFixed(2)}px,${(s.cy - s.h / 2 + y.x).toFixed(2)}px,0) rotate(${a.x.toFixed(4)}rad)`);
      for (const i of [0, 1] as const) {
        const tie = s.shape.ties[i];
        const h = hookAt(s.shape, i, x.x, y.x, a.x);
        const [dx, dy] = [h.x - tie.x, h.y - tie.y];
        moveCord[i](`translate3d(${(s.cx + tie.x - CORD_W / 2).toFixed(2)}px,${(s.cy + tie.y).toFixed(2)}px,0) rotate(${Math.atan2(-dx, dy).toFixed(4)}rad) scaleY(${(Math.hypot(dx, dy) / cordLen[i]).toFixed(4)})`);
      }
    }

    function flash(s: Scene, at: number, power: number): void {
      if (!mayStrike(bolts, at)) return;
      const [l, , r] = s.view?.crop ?? [0, 0, 1];
      // The open sky right of Max most of the time, else the one on the left.
      const right = rng() < 0.7 || l > 0.2;
      const x = right ? between(rng, 900, 1190) : between(rng, 240, 400);
      const from = { x: clamp(x, l * SIZE.width + 20, r * SIZE.width - 20), y: -14 };
      bolts.push(strike(rng, at, from, { x: from.x + between(rng, -120, 90), y: between(rng, 300, 430) }, power));
    }
    /** What shaking does: sand off the strings and the horns. */
    function shed(s: Scene, k: number): void {
      const m = turn();
      const n = Math.round((s.phone ? 12 : 30) * k * dusted);
      for (let i = 0; i < n; i++) {
        const p = onGuitar(s, m, between(rng, -0.95, 0.95), between(rng, -0.1, 0.42));
        bits.push(bit(rng, "sand", p.x, p.y, state.x.v * 0.5 + between(rng, -50, 30), between(rng, -110, 10)));
      }
      dusted = Math.max(0.25, dusted - 0.3 * k);
    }

    function feed(s: Scene, level: number, dt: number): void {
      const m = turn();
      const k = s.unit / 105;
      const mouth = onGuitar(s, m, GUITAR.muzzle.x + 0.02, GUITAR.muzzle.y);
      const behind = onGuitar(s, m, GUITAR.muzzle.x - 0.5, GUITAR.muzzle.y);
      const len = Math.hypot(mouth.x - behind.x, mouth.y - behind.y) || 1;
      const [dx, dy] = [(mouth.x - behind.x) / len, (mouth.y - behind.y) / len];
      const spit = 0.86 + 0.2 * Math.sin(clock * 41) * Math.sin(clock * 17.3) + 0.22 * (rng() - 0.5);
      const v = (700 + 560 * level) * k * spit;
      for (let i = 0; i < 9; i++) {
        const far = (4 + i * 10.5 * (0.6 + 0.5 * level)) * k;
        const r = (5.5 + i * 2.1 * (0.6 + 0.4 * level)) * k;
        const off = between(rng, -0.1, 0.1) * far;
        add(mouth.x + dx * far - dy * off, mouth.y + dy * far + dx * off, r * 1.15, r, level * (1.5 - i * 0.05) * spit, 0.12, dx * v + between(rng, -60, 60) * k, dy * v + between(rng, -60, 60) * k, 0.72);
      }
      // The two stubs at the back answer every note.
      const young = show.notes.some((n) => clock >= n.at && clock < n.at + 0.1);
      if (young) for (const side of [1, -1]) {
        const e = onGuitar(s, m, -1.2, 0.24 * side);
        add(e.x, e.y, 7 * k, 6 * k, 0.95 * level, 0.5, -260 * k, -40 * side * k, 0.6);
      }
      for (let i = (s.phone ? 14 : 34) * level * dt + rng(); i > 1; i--) {
        const far = between(rng, 40, 150) * k;
        bits.push(bit(rng, "ember", mouth.x + dx * far, mouth.y + dy * far, dx * between(rng, 80, 520) * k, dy * between(rng, 80, 420) * k + between(rng, -90, 50) * k));
      }
    }

    function rolling(s: Scene, dt: number): void {
      if (!roll) {
        if (clock < nextRoll || !s.view || s.view.scale <= 0) return;
        startRoll(s);
        return;
      }
      const hit = stepRoll(roll, wind.gust, dt, rng);
      const g = grounds(s, roll);
      const size = sand?.band?.size ?? 0;
      // It throws up dust where it comes down, and drags some along while it stays low.
      if (size > 0 && (hit > 0.12 || (roll.h < roll.r * 0.5 && clock - kicked > 0.3)) && clock - kicked > 0.16) {
        kick(clouds, roll.x, roll.depth - 0.06, roll.r * nearness(roll.depth), size, clamp(hit, 0, 1), rng);
        kicked = clock;
      }
      if (hit > 0.2) {
        // Grains spray up where it comes down, and fall back.
        const r = roll.r * nearness(roll.depth);
        for (let i = Math.round((s.phone ? 9 : 24) * hit * shownAt(s, roll)); i > 0; i--) {
          bits.push(bit(rng, "sand", roll.x + between(rng, -0.6, 0.7) * r, g - rng() * 3, roll.vx * between(rng, 0.1, 0.7), -r * between(rng, 0.6, 3.4) * (0.5 + hit), g + between(rng, -2, 7)));
        }
      }
      if (roll.x < -roll.r * 1.5 || g - 2.4 * roll.r * nearness(roll.depth) > s.hero.height || shownAt(s, roll) <= 0) {
        roll = null;
        nextRoll = clock + between(rng, 13, 30);
      }
    }
    function startRoll(s: Scene): void {
      const r = (kind === "weed" ? 0.158 : 0.128) * (s.phone ? 219 : s.hero.height);
      const way = Math.max(300, s.hero.width - endOfText(s));
      const drift = s.phone ? 0.03 : clamp((0.4 * 760) / way, 0.2, 1.1);
      roll = setRolling(kind, s.hero.width + r, r, between(rng, 0.02, 0.16), drift, rng);
      kind = kind === "weed" ? "wheel" : "weed";
      blow(wind, clock, between(rng, 0.75, 1), 3.4);
    }
    const endOfText = (s: Scene) => s.text.left + s.text.width;
    const grounds = (s: Scene, b: Roll) => (s.view ? fromPicture(s.view, 0, SAND_Y + 6 + b.depth * (SIZE.height - SAND_Y)).y : s.hero.height);
    /** It is gone before it reaches the words. */
    const shownAt = (s: Scene, b: Roll) => (s.phone ? 1 : clamp((b.x - b.r * nearness(b.depth) - endOfText(s) - 6) / 90, 0, 1));

    function shotOf(s: Scene, b: Roll): RollShot {
      const near = nearness(b.depth);
      const ground = grounds(s, b);
      const r = b.r * near;
      const y = ground - ride(b) * near;
      const [cr, sr, cy, sy, cp, sp] = [Math.cos(b.roll), Math.sin(b.roll), Math.cos(b.yaw.x), Math.sin(b.yaw.x), Math.cos(b.pitch.x), Math.sin(b.pitch.x)];
      const high = clamp((b.h * near) / (r * 2.4), 0, 1);
      // The page grows dark to the left and at its lower edge, and so does what is in it.
      const u = b.x / s.hero.width;
      const dim = s.phone ? 0.85 : clamp((u - 0.3) / 0.28, 0.25, 1) * clamp(1.75 - y / s.hero.height, 0.35, 1);
      return {
        body: b.body,
        at: [b.x, y, r, shownAt(s, b)],
        // pitch * yaw * roll, by columns.
        turn: [cy * cr, cp * sr + sp * sy * cr, sp * sr - cp * sy * cr, -cy * sr, cp * cr - sp * sy * sr, sp * cr + cp * sy * sr, sy, -sp * cy, cp * cy],
        squash: Math.max(0, b.squash.x),
        dim,
        shade: [b.x - r * (0.35 + 0.8 * high), ground + 1, r * (1.05 + 0.5 * high), r * (0.2 + 0.08 * high)],
        shadeK: 0.8 * (1 - 0.75 * high) * dim * shownAt(s, b),
      };
    }

    function simulate(s: Scene, dt: number): boolean {
      clock += dt;
      count = 0;
      stepWind(wind, clock, dt, params.gust, rng);
      feedAir(air, wind.gust, dt);
      if (curtain && clock > curtain.at + curtain.long) curtain = null;
      if (!curtain && clock > nextCurtain && wind.gust > 0.72 && wind.goal > 0.7) {
        curtain = { at: clock, long: between(rng, 4.2, 5.6) };
        nextCurtain = clock + between(rng, 15, 32);
      }
      settle(show, clock, dt);
      if (params.alone > 0 && !held && hung) {
        const own = ownTurn(show, clock, params.alone, rng);
        if (own === "riff" && rng() < 0.6) nextBolt = Math.min(nextBolt, clock + between(rng, 0.7, 1.6));
      }
      const level = flameAt(show, clock);
      if (level > 0.02) {
        feed(s, level, dt);
        gasUntil = clock + 2.4;
        ring = Math.max(ring, 0.7 + 0.3 * Math.sin(clock * 40));
        for (const n of show.notes) if (n.at <= clock && n.at > clock - dt) {
          state.yaw.v -= 0.7 * n.power;
          shed(s, 0.35 * n.power);
        }
      }
      // The flame stutters, its light on the whole desert only breathes: it glows on between the notes.
      const beat = 0.88 + 0.05 * Math.sin(clock * 11) + 0.04 * Math.sin(clock * 17 + 1);
      lamp += (level * beat - lamp) * (1 - Math.exp(-dt * (level > lamp ? 16 : 2.4)));
      if (lamp < 0.004) lamp = 0;
      // The wind leans on it and lets go again.
      const lean = wind.gust * (0.62 + 0.38 * Math.sin(clock * 1.7) * Math.sin(clock * 0.9 + 2));
      const push = shove(level, lean, clock, s.unit / 105);
      state.yaw.v += lean * 0.34 * Math.sin(clock * 1.31) * dt;
      if (held) {
        const p = api.pointer();
        if (p) {
          const [tx, ty] = [clamp(p.x - held.ox, -0.42 * s.unit, 0.42 * s.unit), clamp(p.y - held.oy, -0.26 * s.unit, 0.4 * s.unit)];
          push.fx += (tx - state.x.x) * 90 - state.x.v * 9;
          push.fy += (ty - state.y.x) * 90 - state.y.v * 9;
        }
      }
      const moving = stepRig(state, s.shape, dt, push);
      ring = ring < 0.02 ? 0 : ring * Math.exp(-dt * 2.1);
      dusted = Math.min(1, dusted + dt * 0.03 * (0.3 + wind.gust));
      pile = Math.min(1, pile + dt * 0.05 * wind.gust);

      if (clock > nextBolt) {
        flash(s, clock, between(rng, 0.65, 1.1));
        if (rng() < 0.3) flash(s, clock + between(rng, 1.2, 1.7), between(rng, 0.4, 0.8));
        nextBolt = clock + between(rng, 4, 13);
      }
      bolts = bolts.filter((b) => !boltDone(clock - b.at));
      rolling(s, dt);
      // A few single grains fly high in a hard gust, and some come off the upper edges of the letters.
      if (wind.gust > 0.55) {
        if (rng() < (s.phone ? 1.2 : 3) * dt) bits.push(bit(rng, "grit", s.hero.width * between(rng, 0.3, 1.02), s.hero.height * between(rng, 0.05, 0.8), -sandSpeed(wind.gust) * between(rng, 0.9, 1.6), between(rng, -60, 30)));
        if (rng() < (s.phone ? 2 : 6) * dt * pile) bits.push(bit(rng, "sand", s.ink.left + rng() * s.ink.width, s.ink.top + between(rng, -2, 4), between(rng, -160, -60), between(rng, -70, 10)));
      }
      const c = chromeAt(show, clock, s.ink.left, s.ink.left + s.ink.width);
      const since = show.chromeAt === null ? -1 : clock - show.chromeAt;
      if (since > 0.35 && since < 1.45) {
        for (let i = (s.phone ? 40 : 130) * dt + rng(); i > 1; i--) bits.push(bit(rng, "chrome", c[0] + between(rng, -30, 46), s.ink.top + s.ink.height * between(rng, -0.1, 1.1), between(rng, -260, -40), between(rng, -70, 60)));
      }
      if (since > 4.2 && since < 6) blow(wind, clock, 1, 2);
      stepBits(bits, dt, -0.6 * sandSpeed(wind.gust));
      if (bits.length > MAX_DOTS) bits.splice(0, bits.length - MAX_DOTS);
      return moving && (level > 0.02 || held !== null || Math.abs(state.x.v) + Math.abs(state.y.v) > 26 || Math.abs(state.yaw.v) > 0.25);
    }

    /** The guitar's light: it sits in the flame, not at the mouth. x, y, strength, reach. */
    function glowOf(s: Scene): readonly [number, number, number, number] {
      const { x, y } = onGuitar(s, turn(), GUITAR.muzzle.x + 0.55, 0.32);
      return [x, y, lamp, (s.phone ? 330 : 270) * (s.view?.scale ?? 0.75)];
    }

    /** The sand on the ground, on every frame of the screen. False when it lies still. */
    function drift(s: Scene, at: number): boolean {
      if (!sand?.ready || sand.lost || !shown || !s.view) return false;
      if (!airBusy(air) && clouds.list.length === 0) {
        sand.clear();
        sandFrom = wind.blown;
        return false;
      }
      if (at - sandAt < SAND_MS) return true;
      const step = clamp((at - sandAt) / 1000, 0, 0.06);
      sandAt = at;
      // The storm itself steps half as often: go on from its last step.
      const ahead = clamp((at - last) / 1000, 0, 0.06);
      const speed = sandSpeed(wind.gust) * Math.min(1, wind.gust * 12);
      let far: readonly [number, number] = [0, 0];
      if (curtain) {
        const u = (clock + ahead - curtain.at) / curtain.long;
        far = [s.hero.width * (1.06 - 0.42 * u), Math.sin(Math.PI * clamp(u, 0, 1)) ** 1.4];
      }
      const { band } = sand;
      if (!band) return false;
      stepClouds(clouds, wind.gust, speed, { from: band.left + band.fade[0], to: band.left + band.width, size: band.size, narrow: s.phone }, step, rng);
      const sheet = at - sheetAt > SHEET_MS;
      if (sheet) sheetAt = at;
      sand.draw({
        air,
        time: (clock + ahead) % 900,
        blown: wind.blown - sandFrom + speed * ahead,
        speed,
        clouds: cloudShot,
        cloudCount: writeClouds(clouds, band, cloudShot),
        sheet,
        curtain: far,
        fire: lamp > 0 ? glowOf(s) : DARK,
        flash: flashNow(),
      });
      return true;
    }

    /** On to the next frame of the sand: at once while a cloud has body, else after a nap (the kit's own sleep is too long for sand). */
    function onward(): boolean {
      if (held || hasBody(clouds)) return true;
      napping = window.setTimeout(api.wake, NAP_MS);
      return false;
    }

    function draw(s: Scene, dt: number): void {
      if (!overlay || overlay.lost || !overlay.ready || (picture && !picture.ready)) return;
      const f = flashNow();
      const bolt = bolts.reduce<Bolt | null>((a, b) => (clock > b.at && (!a || flicker(b, clock - b.at) >= flicker(a, clock - a.at)) ? b : a), null);
      const v = s.view;
      const [gx, gy, , reach] = glowOf(s);
      const glow = { x: gx, y: gy };
      const scale = v?.scale ?? 0.75;
      const q = v ? toPicture(v, glow.x, glow.y) : glow;
      const seen = `${Math.floor(wind.blown / DRIFT)}`;
      if (v && picture && (lamp > 0 || f > 0 || seen !== pictured)) {
        picture.draw({ time: clock % 900, blown: wind.blown, crop: v.crop, fire: [q.x, q.y, lamp, reach / scale], bolt, flash: f });
        // One more after the last light has gone.
        pictured = lamp > 0 || f > 0 ? "" : seen;
      }
      const lively = clock < gasUntil || lamp > 0 || f > 0 || show.chromeAt !== null || roll !== null || bits.length > 0;
      const rest = pile.toFixed(1);
      if (!lively && rest === fronted) return;
      fronted = lively ? "" : rest;
      const heart = v && bolt ? fromPicture(v, bolt.heart.x, bolt.heart.y) : glow;
      const lit = (x: number, y: number) => lamp / (1 + ((x - glow.x) ** 2 + (y - glow.y) ** 2) / reach ** 2);
      overlay.draw({
        time: clock % 900,
        dt,
        hot: clock < gasUntil,
        gust: wind.gust,
        blown: wind.blown,
        sources,
        sourceCount: count,
        dots,
        dotCount: writeBits(bits, dots, lit),
        fire: [glow.x, glow.y, lamp, reach],
        bolt: [heart.x, heart.y, f, 0],
        chrome: chromeAt(show, clock, s.ink.left, s.ink.left + s.ink.width),
        pile,
        roll: roll && shotOf(s, roll),
      });
      if (shown) return;
      shown = true;
      if (picture) back.show(900);
      front.style.opacity = "1";
      if (!api.reducedMotion) front.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-out" });
    }

    /** Reduced motion: the wind has just dropped; a tumbleweed has come to lie on the sand. */
    function composed(): void {
      const s = api.scene();
      if (disposed || !overlay || overlay.lost || !s) return;
      if (!overlay.ready) {
        poll = window.setTimeout(composed, 80);
        return;
      }
      if (!s.phone && s.view) roll = { ...setRolling("weed", s.hero.width * 0.93, 0.158 * s.hero.height, 0.2, 0, createRng(3)), h: 0 };
      wind.gust = 0.45;
      wind.blown = 700;
      feedAir(air, 0.5, 3);
      draw(s, 0);
      settled(s);
    }

    function settled(s: Scene): void {
      if (disposed || !sand || sand.lost) return;
      if (sand.ready) drift(s, 1000);
      else poll = window.setTimeout(() => settled(s), 80);
    }

    const hits = (s: Scene, x: number, y: number) => {
      const [dx, dy] = [(x - s.cx - state.x.x) / s.unit, -(y - s.cy - state.y.x) / s.unit];
      const [u, v] = [dx * Math.cos(ROLL) + dy * Math.sin(ROLL), dy * Math.cos(ROLL) - dx * Math.sin(ROLL)];
      return Math.abs(u) < 1.34 && Math.abs(v) < (s.phone ? 0.95 : 0.68) ? { u, v } : null;
    };
    /** Every third time somebody plays: shiny and chrome, with the storm behind it. */
    function witness(s: Scene): void {
      blow(wind, clock, 1, 2.5);
      for (const at of [0.25, 1.7, 3.1]) flash(s, clock + at + between(rng, 0, 0.2), between(rng, 0.9, 1.25));
      pile = 0;
      nextBolt = clock + 8;
    }
    function stroke(s: Scene, k: number): void {
      if (clock - lastStrum < 0.11) return;
      lastStrum = clock;
      ring = clamp(ring + 0.3 + k, 0, 1);
      if (strum(show, clock, k, params.alone || 9, rng)) witness(s);
    }

    return {
      id: "doof-guitar",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const { width, height, phone } = ledge;
        const logo = heroLogoElement(section);
        const ink = logo ? relRect(logo.getBoundingClientRect(), origin) : (ledge.ink ?? { left: width * 0.05, top: height * 0.4, width: width * 0.34, height: 80 });
        const found = viewPicture(section, origin, PICTURE, SIZE);
        photo = found?.img ?? null;
        if (found) load(found.img, phone);
        if (found && !api.reducedMotion && !(overlay && !picture)) back.follow(found.img);
        const view = found?.view ?? null;
        const gun = view && fromPicture(view, GUN.x, GUN.y);
        const seat = seatGuitar({ width, height, ink, phone, size: params.size, gun, shoulder: view ? fromPicture(view, 790, 0).x : 0 });
        if (!seat) return null;
        const { unit, cx, cy } = seat;
        const figure = faceCircles(section, origin, FACES);
        if (!phone && figure.length && !clearOf({ left: cx - HALF.x * unit, top: cy - HALF.y * unit, width: 2 * HALF.x * unit, height: 2 * HALF.y * unit }, figure)) return null;
        const m = rotation(YAW, PITCH, ROLL);
        const local = (p: Point): Point => {
          const q = project(m, p.x, p.y, 0, CAM);
          return { x: q.x * unit, y: -q.y * unit };
        };
        const hooks = [local(GUITAR.hooks[0]), local(GUITAR.hooks[1])] as const;
        const top = -cy - 14;
        const words = [...section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta]")].map((el) => relRect(el.getBoundingClientRect(), origin)).filter((r) => r.width > 4);
        const side = (f: (r: Rect) => number, pick: (...v: number[]) => number, none: number) => (words.length ? pick(...words.map(f)) : none);
        const [l, t] = [side((r) => r.left, Math.min, 0), side((r) => r.top, Math.min, height)];
        const text = { left: l, top: t, width: side((r) => r.left + r.width, Math.max, 0) - l, height: side((r) => r.top + r.height, Math.max, height) - t };
        return {
          view, unit, cx, cy, ink, text, phone, w: VIEW.w * unit, h: VIEW.h * unit, hero: { width, height },
          shape: { hooks, ties: [{ x: hooks[0].x - unit * 0.16, y: top }, { x: hooks[1].x + unit * 0.2, y: top }], mouth: local(GUITAR.muzzle) },
        };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(guitar, s.w, s.h, dpr, 520_000);
        gl ??= createGlProp(guitar, GUITAR_FRAGMENT, {
          uCam: CAM,
          uZoom: 2 / VIEW.h,
          uKeyDir: normalize3([0.74, 0.2, 0.58]), // the burning haze behind the war party, low on the right
          uKey: [1.22, 0.7, 0.33],
          uFill: [0.06, 0.125, 0.145],
          uRim: [0.2, 0.52, 0.58],
          uShadow: 0,
          uFire: 0,
          uFlash: 0,
          uSand: 1,
        });
        ctx = sizeCanvas(strings, s.w, s.h, dpr)?.ctx ?? null;
        const cw = s.phone ? 2.2 : 4;
        cordLen = [0, 1].map((i) => Math.hypot(s.shape.ties[i].x - s.shape.hooks[i].x, s.shape.ties[i].y - s.shape.hooks[i].y)) as [number, number];
        cords.forEach((c, i) => {
          const sized = sizeCanvas(c, CORD_W, cordLen[i] + 8, dpr);
          if (!sized) return;
          paintCord(sized.ctx, CORD_W / 2, cordLen[i] - cw * 2, cw, 76 + i);
          sized.ctx.translate(CORD_W / 2, cordLen[i]);
          paintHook(sized.ctx, cw);
        });
        const ps = s.unit * 0.075;
        const p = sizeCanvas(pilot, ps * 6, ps * 6, dpr);
        if (p) paintPilot(p.ctx, ps * 2.5, ps * 3.6, ps);
        pilot.style.left = `${s.w / 2 + s.shape.mouth.x - ps * 2.5}px`;
        pilot.style.top = `${s.h / 2 + s.shape.mouth.y - ps * 3.6}px`;
        drawn = strung = "";
        if (s.view) back.resize(s.view, SIZE, dpr, 1152 * 648);
        roll = null;
        last = 0;
        dress(s, dpr);
        pose(s, true);
        put(s);
        window.clearTimeout(hanging);
        hang();
      },
      still: (s) => {
        put(s);
        composed();
      },
      frame: (at) => {
        const s = api.scene();
        if (!s) return false;
        window.clearTimeout(napping);
        const gap = last ? (at - last) / 1000 : BUSY_S;
        if (last && gap < (held ? 0.012 : quick ? BUSY_S * 0.9 : WEATHER_MS / 1000)) {
          return drift(s, at) && !quick ? onward() : true;
        }
        last = at;
        live = hung;
        if (hung && gl?.lost) drop();
        const dt = Math.min(gap, 0.06);
        // Another picture in the hero: the storm goes on without it.
        if (!wanted && clock > 3) load(null, s.phone);
        const lively = simulate(s, dt);
        const hot = clock < gasUntil || lamp > 0;
        // Single grains in the wind go at the pace of the weather.
        const busy = lively || hot || roll !== null || bolts.some((b) => b.at < clock + 0.1) || bits.some((b) => b.kind !== "grit" && b.kind !== "sand") || show.chromeAt !== null || ring > 0;
        quick = busy;
        const windy = wind.gust > 0;
        const twist = Math.abs(state.yaw.v) + Math.abs(state.pitch.v) > 0.05 || lamp > 0;
        // The picture of the guitar is redrawn on every other frame while it twists; its swing moves on all of them.
        if (tick++ % 2 === 0 || !busy) pose(s, !twist || ratio < 1.5);
        put(s);
        draw(s, dt);
        showPilot(!hung || lamp > 0.08 ? "0" : "1");
        const running = drift(s, at);
        if (busy) return true;
        if (running) return onward();
        const next = Math.min(params.alone > 0 ? show.nextOwn : Infinity, nextBolt, nextRoll, wind.until, ...bolts.map((b) => b.at)) - clock;
        api.wakeIn(windy || !shown || Math.abs(state.x.v) > 1.5 ? WEATHER_MS : Math.max(WEATHER_MS, next * 1000));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.cx - HALF.x * s.unit + state.x.x, top: s.cy - 0.72 * s.unit + state.y.x, width: 2 * HALF.x * s.unit, height: 1.44 * s.unit };
      },
      cursor: (x, y) => {
        const s = api.scene();
        return s && live && hits(s, x, y) ? "grab" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        const at = s && hits(s, p.x, p.y);
        if (!s || !at || held) return false;
        const speed = Math.hypot(p.vx, p.vy);
        // A hand passing over the strings: they ring, it stirs, no fire.
        if (Math.abs(at.v) < 0.3 && speed > 60 && clock - lastStrum > 0.11) {
          lastStrum = clock;
          ring = clamp(ring + clamp(speed / 1400, 0.18, 0.6), 0, 1);
          state.y.v = clamp(state.y.v + clamp(p.vy * 0.05, -22, 22), -90, 90);
        }
        state.x.v = clamp(state.x.v + clamp(p.vx * 0.02, -9, 9), -70, 70);
        state.yaw.v = clamp(state.yaw.v + clamp(p.vx * 0.0002 + at.u * 0.02, -0.06, 0.06), -0.8, 0.8);
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !live || !hits(s, x, y)) return false;
        held = { x, y, ox: x - state.x.x, oy: y - state.y.x };
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!s || !held) return;
        const speed = Math.hypot(p.vx, p.vy);
        const gone = Math.hypot(p.x - held.x, p.y - held.y);
        // One stroke for every stretch of string under the hand.
        if (speed < 140 || gone < (s.phone ? 12 : 20)) return;
        held.x = p.x;
        held.y = p.y;
        stroke(s, clamp(speed / 1500, 0.15, 1));
      },
      onRelease: () => {
        held = null;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !hits(s, x, y)) return false;
        ring = 1;
        state.y.v += 40;
        if (play(show, clock, params.alone || 9, rng)) witness(s);
        return true;
      },
      onScroll: (dy) => {
        state.y.v += clamp(-dy * 1.1, -90, 90);
        state.a.v += clamp(dy * 0.004, -0.25, 0.25);
      },
      force: {
        roar: () => force(() => play(show, clock, 9, rng)),
        cough: () => force(() => {
          show.last = "stutter";
          show.nextOwn = clock;
        }),
        bolt: () => force((s) => flash(s, clock, 1)),
        weed: () => force((s) => {
          kind = "weed";
          startRoll(s);
        }),
        wheel: () => force((s) => {
          kind = "wheel";
          startRoll(s);
        }),
        gust: () => force(() => blow(wind, clock, 1, 6)),
        curtain: () => force(() => {
          blow(wind, clock, 1, 6);
          curtain = { at: clock + 0.4, long: 5 };
        }),
        calm: () => force(() => {
          Object.assign(wind, { gust: 0, goal: 0, until: clock + 12 });
          nextBolt = nextRoll = show.nextOwn = clock + 12;
        }),
        chrome: () => force((s) => {
          show.plays = 2;
          if (play(show, clock, 9, rng)) witness(s);
        }),
      },
      dispose: () => {
        disposed = true;
        window.clearTimeout(poll);
        window.clearTimeout(hanging);
        window.clearTimeout(napping);
        gl?.dispose();
        sand?.remove();
        picture?.dispose();
        overlay?.dispose();
        back.remove();
      },
    };
    function force(what: (s: Scene) => void): void {
      const s = api.scene();
      if (s) what(s);
      api.wake();
    }
  });
}
