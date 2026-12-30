/** The pane's runner: time, the hand, the breaths, and when to draw. Everything it decides with is in the pure files next to it. */
import {
  between, createRng, devQuery, heroLogoElement, listenPassive, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, smoothstep, unionRect, viewPicture,
  relRect, type LogoLedge, type Point, type PropApi, type PropDef, type Rect,
} from "../kit";
import { mistOf, lifeOf, type Breath } from "./breath";
import { createFinger, type Finger } from "./finger";
import { bakeKeep, composeGlass, onPane, onText, PICTURE, quietAt, type GlassScene, type Keep } from "./layout";
import { lettersFrom, NO_LETTERS, paintSign, type Letters } from "./letters";
import type { BreathGlassParams } from "./params";
import { createStage, type Area, type Stage, type Wipe } from "./stage";
import { clickBreaths, firstBreath, OPENING, RAIN, rainAt, softBreath, strokeAt, strokePoints } from "./story";
import { createWater, type Track, type World } from "./water";

/** A slow change (mist drawing back) is drawn this often, a fading picture a little oftener. */
const SLOW_MS = 210;
const FADE_MS = 66;
const KEEP_CELL = 6;
/** A wiped streak has closed after about this long. */
const CLOSING_S = 34;

interface Unseen {
  path: Point[];
  from: number;
  takes: number;
  finger: Finger;
}

export function runBreathGlass(pane: HTMLElement, signBox: HTMLElement, canvasClass: string, params: BreathGlassParams): () => void {
  const canvas = document.createElement("canvas");
  canvas.className = canvasClass;
  pane.append(canvas);
  const sign = document.createElement("canvas");
  sign.className = canvasClass;
  signBox.append(sign);
  const stop = runProp<GlassScene>(pane, (api) => createPane(api, { pane, canvas, sign }, params));
  return () => {
    stop();
    canvas.remove();
    sign.remove();
  };
}

interface Elements {
  pane: HTMLElement;
  canvas: HTMLCanvasElement;
  sign: HTMLCanvasElement;
}

function createPane(api: PropApi<GlassScene>, { pane, canvas, sign }: Elements, params: BreathGlassParams): PropDef<GlassScene> {
  const seed = Number(devQuery()?.get("glassSeed")) || randomSeed();
  const rng = createRng(seed);
  const section = pane.closest("section");
  let disposed = false;
  let scene: GlassScene | null = null;
  let letters: Letters = NO_LETTERS;
  let keep: Keep | null = null;
  let stage: Stage | null = null;
  let takeDown: (() => void) | null = null;
  let photoFor = "";
  let logo: HTMLImageElement | null = null;
  let logoFor = "";
  let base: number[] = [0.016, 0.031, 0.043];

  const water = createWater(rng);
  let press: Finger | null = null;
  let pressAt: Point | null = null;
  let hover: Finger | null = null;
  let hoverAt = 0;
  let unseen: Unseen | null = null;
  let breaths: Breath[] = [];
  let rain: { from: number; wept: boolean; fallen: boolean } | null = null;
  let go = 0;
  let touched = false;
  /** A finger that scrolls must not wipe: only a held stroke draws on a touch screen. */
  let touchAt = -1e6;
  const felt = () => void (touchAt = performance.now());
  const unlisten = listenPassive({ touchstart: felt, touchmove: felt });

  /** Seconds on the pane's own clock; it stands still while the pane is off screen. */
  let clock = 0;
  let last = 0;
  let owed = 0;
  let settled = 0;
  let nextBreath = Infinity;
  let nextRun = Infinity;
  let nextDry = 0;
  let opening = -1;
  let strokes = 0;
  let quietBreaths = 0;
  let whole = true;
  /** The size the water on the pane belongs to. */
  let size = "";
  let creeping = false;
  let area: Area | null = null;
  const ways: Wipe[] = [];
  const tracks: Track[] = [];

  const resting = (x: number, y: number): number => {
    if (!keep || !scene) return 0;
    const i = Math.min(keep.w - 1, Math.max(0, Math.floor((x / scene.w) * keep.w)));
    const j = Math.min(keep.h - 1, Math.max(0, Math.floor((y / scene.h) * keep.h)));
    return keep.data[(j * keep.w + i) * 4 + 2] / 255;
  };
  const world: World = {
    get width() {
      return scene?.w ?? 0;
    },
    get bottom() {
      return scene ? scene.end[1] + 12 : 0;
    },
    ink: (x, y) => letters.at(x, y),
    quiet: (x, y) => (scene ? quietAt(scene, x, y) : 0),
    mist: (x, y) => {
      let m = resting(x, y) * (rain ? rainNow().live : 1);
      for (const b of breaths) m = Math.max(m, mistOf(b, x, y));
      return m * (scene ? 1 - quietAt(scene, x, y) : 1);
    },
  };
  const rainNow = () => rainAt(rain ? clock - rain.from : -1, scene?.h ?? 0);

  const touchArea = (x0: number, y0: number, x1: number, y1: number, by: number) => {
    const a = { x0: Math.min(x0, x1) - by, y0: Math.min(y0, y1) - by, x1: Math.max(x0, x1) + by, y1: Math.max(y0, y1) + by };
    area = area ? { x0: Math.min(area.x0, a.x0), y0: Math.min(area.y0, a.y0), x1: Math.max(area.x1, a.x1), y1: Math.max(area.y1, a.y1) } : a;
  };
  const wiped = (list: Track[], ramp: number, trace: number) => {
    for (const t of list) {
      const open = smoothstep(0.05, 0.26, world.mist(t.x1, t.y1));
      ways.push({ ...t, ramp, trace, open });
      touchArea(t.x0, t.y0, t.x1, t.y1, t.r + ramp + 14);
    }
    if (list.length) settled = Math.max(settled, clock + CLOSING_S);
    list.length = 0;
  };
  const breathe = (list: Breath[]) => {
    breaths.push(...list);
    for (const b of list) settled = Math.max(settled, clock + lifeOf(b) + 1 - Math.min(0, b.age));
  };

  /** Beads that have always been there, most where the mist lives. */
  const strew = (s: GlassScene) => {
    water.drops.length = 0;
    const tries = Math.round((s.w * s.h) / (s.phone ? 260 : 900));
    for (let i = 0; i < tries; i++) {
      const [x, y] = [rng() * s.w, rng() * s.end[0]];
      const m = resting(x, y);
      if (rng() < m ** 1.6 * 0.6) water.bead(x, y, 0.9 + (s.phone ? 2.4 : 3.3) * rng() ** 3.2);
    }
  };

  const composed = (s: GlassScene) => {
    if (!stage) return;
    // Nobody moves: the first breath with the one stroke in it.
    const calm = rainAt(-1, s.h);
    const b = firstBreath(s, 3);
    stage.reset();
    strew(s);
    stage.mist(60, [], calm, 0, 0);
    for (let i = 0; i < 40; i++) {
      b.age += 0.08;
      stage.mist(0.08, [b], calm, 0, 0);
    }
    breaths = [b];
    const f = createFinger(rng, s.finger, 1);
    const path = strokePoints(s);
    const list: Track[] = [];
    f.down(path[0].x, path[0].y);
    for (let i = 1; i <= 40; i++) {
      const p = strokeAt(path, i / 40);
      f.move(p.x, p.y, world, water, list);
    }
    wiped(list, 5.5, 1);
    stage.wipe(ways);
    ways.length = 0;
    for (const d of water.drops) if (d.mode === "swell") Object.assign(d, { r: d.goal * 0.9, stretch: 0.3 });
    stage.draw(water.drops, calm, 0, null);
  };

  const fit = (s: GlassScene) => {
    if (!stage || !keep) return;
    stage.fit(s, keep, canvas.width, canvas.height, base);
    whole = true;
  };

  const begin = (made: Stage) => {
    if (disposed || !scene) return;
    stage = made;
    fit(scene);
    size = `${scene.w}x${scene.h}`;
    if (api.reducedMotion) composed(scene);
    else {
      settle(scene);
      made.draw(water.drops, rainAt(-1, scene.h), 0, null);
      opening = clock;
      nextBreath = params.breaths > 0 ? clock + 22 : Infinity;
      nextRun = clock + 9;
      api.wake();
    }
    for (const c of [canvas, sign]) {
      c.style.opacity = "1";
      if (!api.reducedMotion) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-out" });
    }
  };

  const load = (img: HTMLImageElement) => {
    const src = img.currentSrc || img.src;
    if (src === photoFor) return;
    photoFor = src;
    void loadReadableCopy(img, "glass").then(async (copy) => {
      if (disposed || photoFor !== src || !copy) return;
      await copy.decode().catch(() => undefined);
      if (disposed || photoFor !== src) return;
      takeDown?.();
      stage = null;
      takeDown = createStage(canvas, copy, begin);
    });
  };

  const readLogo = (s: GlassScene) => {
    const el = section && heroLogoElement(section);
    if (!(el instanceof HTMLImageElement) || !s.ink) return;
    const src = el.currentSrc || el.src;
    if (src === logoFor) return;
    logoFor = src;
    void loadReadableCopy(el, "glass").then((copy) => {
      if (disposed || logoFor !== src || !copy || !scene) return;
      logo = copy;
      lay(scene, canvas.width / scene.w);
    });
  };

  /** The glass as one finds it: its own mist and beads, nothing drawn yet. */
  const settle = (s: GlassScene) => {
    if (!stage) return;
    const calm = rainAt(-1, s.h);
    stage.reset();
    strew(s);
    stage.mist(60, [], calm, 0, 0);
    stage.mist(1, [], calm, 0, 0);
  };

  /** Everything that depends on the layout. */
  const lay = (s: GlassScene, ratio: number) => {
    letters = NO_LETTERS;
    if (logo && s.ink) {
      const [w, h] = [Math.max(8, Math.round(s.ink.width)), Math.max(8, Math.round(s.ink.height))];
      const alpha = readAlpha(logo, w, h);
      if (alpha) letters = lettersFrom(alpha, w, h, s.ink);
      paintSign(sign, logo, s.ink, Math.max(1, ratio));
    }
    keep = bakeKeep(s, KEEP_CELL, letters.near);
    fit(s);
    if (api.reducedMotion) composed(s);
    else {
      // Another size is another pane.
      if (stage && size !== `${s.w}x${s.h}`) {
        size = `${s.w}x${s.h}`;
        breaths = [];
        rain = unseen = press = hover = null;
        past.marks.length = 0;
        settle(s);
      }
      api.wake();
    }
  };

  const playable = (x: number, y: number) => scene !== null && y > (scene.phone ? 0 : 64) && y < scene.end[0] && !onText(scene, x, y);

  const startUnseen = (s: GlassScene) => {
    unseen = { path: strokePoints(s, strokes > 0), from: clock, takes: OPENING.lift - OPENING.stroke, finger: createFinger(rng, s.finger * 0.86, 1) };
    strokes++;
    unseen.finger.down(unseen.path[0].x, unseen.path[0].y);
  };

  const startRain = (s: GlassScene, x: number, y: number) => {
    rain = { from: clock, wept: false, fallen: false };
    const far = Math.max(Math.hypot(x, y), Math.hypot(s.w - x, y), Math.hypot(x, s.h - y), Math.hypot(s.w - x, s.h - y));
    breathe([{ x, y, r: far * 1.45, force: 2.2, rise: RAIN.rise, age: 0, seed: rng() * 90 }]);
    settled = Math.max(settled, clock + RAIN.end + 16);
    nextBreath = params.breaths > 0 ? clock + RAIN.end + params.breaths : Infinity;
    nextRun = clock + RAIN.end + 12;
  };

  /** Water comes out of every trace, from its low places. */
  const weep = (s: GlassScene) => {
    const marks = [press, hover, unseen?.finger, past].flatMap((f) => f?.marks ?? []);
    const lanes = new Map<number, { x: number; y: number }[]>();
    for (const m of marks) lanes.set(Math.floor(m.x / 24), [...(lanes.get(Math.floor(m.x / 24)) ?? []), m]);
    for (const lane of lanes.values()) {
      const low = lane.reduce((a, b) => (b.y > a.y ? b : a));
      water.gather(low.x + between(rng, -5, 5), low.y, between(rng, 4.2, 7.4), between(rng, 1.8, 3));
    }
    for (let i = 0; i < (s.phone ? 9 : 24); i++) {
      const [x, y] = [rng() * s.w, rng() ** 1.4 * s.h * 0.7];
      if (quietAt(s, x, y) < 0.2) water.gather(x, y, between(rng, 3.8, 7), between(rng, 1.5, 2.8));
    }
  };
  /** Traces of hands that have left. */
  const past: Finger = createFinger(rng, 1, 0);

  const stepRain = (s: GlassScene) => {
    if (!rain) return;
    const t = clock - rain.from;
    if (!rain.wept && t > RAIN.weep) {
      rain.wept = true;
      weep(s);
    }
    if (t > RAIN.fall) {
      const { front, tongue } = rainNow();
      if (!rain.fallen) for (const d of water.drops) if (d.y < front - tongue * 0.3) d.r = 0;
      if (!rain.fallen && t > RAIN.fallen) {
        rain.fallen = true;
        water.drops.length = 0;
        breaths = [];
        for (const f of [press, hover, past]) f?.forget();
      }
    }
    if (t > RAIN.end) {
      rain = null;
      strew(s);
    }
  };

  const frame = (now: number): boolean => {
    const s = scene;
    if (!s || !stage) return false;
    const dt = last ? Math.min(0.3, (now - last) / 1000) : 1 / 60;
    // Water that only creeps needs no more than every other frame.
    if (last && dt < 0.026 && creeping && !press && !unseen && clock - hoverAt > 0.25) return true;
    last = now;
    clock += dt;
    owed += dt;

    if (opening >= 0) {
      const t = clock - opening;
      if (t > OPENING.breath && breaths.length === 0 && strokes === 0 && !unseen && quietBreaths === 0) {
        quietBreaths = 1;
        breathe([firstBreath(s, rng() * 90)]);
      }
      if (t > OPENING.stroke) {
        opening = -1;
        if (!touched) startUnseen(s);
      }
    }
    if (clock > nextBreath && !rain) {
      quietBreaths++;
      const again = !touched && quietBreaths % 3 === 0 && strokes < 2;
      breathe([again ? firstBreath(s, rng() * 90) : softBreath(s, rng)]);
      if (again) opening = clock - OPENING.breath;
      nextBreath = clock + 11 + params.breaths * between(rng, 0.7, 1.5);
    }
    if (clock > nextRun && !rain) {
      nextRun = clock + between(rng, 12, 26);
      const ripe = water.drops.filter((d) => d.mode === "still" && d.r > 1.6 && d.y < s.h * 0.6 && world.quiet(d.x, d.y + 60) < 0.1);
      const d = ripe[Math.floor(rng() * ripe.length)];
      if (d) water.gather(d.x, d.y, between(rng, 4.4, 6.4), d.r);
    }

    if (unseen) {
      const t = (clock - unseen.from) / unseen.takes;
      const p = strokeAt(unseen.path, t);
      unseen.finger.move(p.x, p.y, world, water, tracks);
      wiped(tracks, 5.5, 1);
      if (t >= 1) {
        unseen.finger.up(world, water);
        past.marks.push(...unseen.finger.marks);
        unseen = null;
      }
    }
    for (const b of breaths) b.age += dt;
    if (breaths.length > 6 || breaths.some((b) => b.age > lifeOf(b))) breaths = breaths.filter((b) => b.age < lifeOf(b)).slice(-6);
    stepRain(s);
    const flows = water.alive || water.drops.some((d) => d.stretch > 0.02);
    if (flows) {
      for (const d of water.drops) if (d.mode !== "still") touchArea(d.x, d.y, d.x, d.y, d.r * 4.5 + 6);
      // Never a long step: a drop would jump over a letter.
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.034) water.step(Math.min(left, 0.034), world, tracks);
      for (const d of water.drops) if (d.mode !== "still") touchArea(d.x, d.y, d.x, d.y, d.r * 4.5 + 6);
      wiped(tracks, 3, 0);
    }
    creeping = flows && !water.drops.some((d) => d.vy > 26);
    if (clock > nextDry) {
      nextDry = clock + 2;
      water.dry(2, world);
    }

    const wet = rainNow();
    const t = rain ? clock - rain.from : -1;
    const pours = rain !== null && t < RAIN.fallen + 2;
    const rises = breaths.some((b) => b.age < b.rise + 0.7);
    const fades = rain !== null && t > RAIN.clean - 1;
    const hand = press !== null || clock - hoverAt < 0.25;
    const quick = pours || rises;
    if (owed > (quick ? 0.03 : fades ? FADE_MS / 1050 : SLOW_MS / 1050) && (quick || fades || clock < settled)) {
      stage.mist(Math.min(owed, 0.4), breaths, wet, clock, Math.min(owed, 0.4) * (0.69 / params.memory));
      owed = 0;
      whole = true;
    } else if (!quick && !fades && clock >= settled) owed = 0;
    if (ways.length) {
      stage.wipe(ways);
      ways.length = 0;
    }
    if (whole || area) stage.draw(water.drops, wet, clock, whole ? null : area);
    whole = false;
    area = null;

    if (hand || quick || water.alive || unseen || flows) return true;
    let wait = Math.min(nextBreath, nextRun) - clock;
    if (opening >= 0) wait = Math.min(wait, 0.1);
    if (fades) wait = Math.min(wait, FADE_MS / 1000);
    else if (rain) wait = Math.min(wait, RAIN.clean - 1 - t);
    else if (clock < settled) wait = Math.min(wait, SLOW_MS / 1000);
    if (Number.isFinite(wait)) api.wakeIn(Math.max(50, wait * 1000));
    return false;
  };

  const measure = (l: LogoLedge, section: HTMLElement, origin: DOMRect): GlassScene | null => {
    const shown = viewPicture(section, origin, PICTURE.name, PICTURE);
    if (!shown) return null;
    load(shown.img);
    const under = l.ink ? l.ink.top + l.ink.height : 0;
    const texts: Rect[] = [];
    for (const el of section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], button")) {
      if (el.closest("[aria-hidden='true']")) continue;
      const r = relRect(el.getBoundingClientRect(), origin);
      if (r.width > 8 && r.height > 8 && r.top >= under - 4 && r.top < l.height) texts.push(r);
    }
    const { view } = shown;
    return composeGlass({
      w: l.width, h: l.height, phone: l.phone, ink: l.ink, quiet: unionRect(texts),
      picture: { x: view.x, y: view.y, w: view.scale * PICTURE.width, h: view.scale * PICTURE.height },
    });
  };

  const spot = (s: GlassScene): Point => (s.over ? onPane(s, 0.6, 0.42) : onPane(s, 0.3, 0.36));

  if (process.env.NODE_ENV !== "production") canvas.dataset.glassSeed = String(seed);

  return {
    id: "breath-glass",
    maxDpr: 2,
    place: measure,
    paint: (s, dpr) => {
      scene = s;
      const ratio = sizeGlCanvas(canvas, s.w, s.h, dpr, 1_500_000);
      const rgb = section && getComputedStyle(pane).getPropertyValue("--hero-base-rgb").trim().split(/[\s,]+/).map(Number);
      if (rgb && rgb.length >= 3 && rgb.every(Number.isFinite)) base = rgb.slice(0, 3).map((v) => v / 255);
      readLogo(s);
      lay(s, ratio);
    },
    frame,
    still: () => undefined,
    box: () => {
      if (!scene) return null;
      const p = spot(scene);
      const r = scene.phone ? 60 : 130;
      return { left: p.x - r, top: p.y - r, width: r * 2, height: r * 2 };
    },
    clickAt: () => scene && spot(scene),
    cursor: (x, y) => (playable(x, y) ? "pointer" : null),
    onPointer: (p) => {
      // Without a button pressed the hand only brushes the glass: a thin line, hardly any trace.
      if (!scene || press || !stage || performance.now() - touchAt < 900) return false;
      touched ||= hover !== null;
      hover ??= createFinger(rng, scene.finger * 0.56, 0.25);
      if (!playable(p.x, p.y) || (rain && clock - rain.from > RAIN.weep)) {
        if (hover.touching) hover.up(world, water);
        return false;
      }
      if (!hover.touching || clock - hoverAt > 1.5) hover.down(p.x, p.y);
      if (world.mist(p.x, p.y) < 0.05) {
        hover.down(p.x, p.y);
        return false;
      }
      hoverAt = clock;
      hover.move(p.x, p.y, world, water, tracks);
      wiped(tracks, 4.5, 0.5);
      return true;
    },
    onPress: (x, y) => {
      if (!scene || !stage || !playable(x, y)) return false;
      touched = true;
      if (hover?.touching) hover.up(world, water);
      if (press) past.marks.push(...press.marks);
      press = createFinger(rng, scene.finger, 1);
      press.down(x, y);
      pressAt = { x, y };
      return true;
    },
    onDrag: (p) => {
      if (!press || !pressAt || !scene) return;
      if (press.marks.length === 0 && Math.hypot(p.x - pressAt.x, p.y - pressAt.y) < 6) return;
      if (!playable(p.x, p.y)) return;
      if (section && section.style.cursor === "grabbing") section.style.cursor = "pointer";
      press.move(p.x, p.y, world, water, tracks);
      wiped(tracks, 5.5, 1);
    },
    onRelease: () => {
      if (!press) return;
      if (press.marks.length) press.up(world, water);
      past.marks.push(...press.marks);
      if (past.marks.length > 500) past.marks.splice(0, past.marks.length - 500);
      press = null;
    },
    onClick: (x, y) => {
      if (!scene || !stage || !playable(x, y)) return false;
      touched = true;
      if (rain && clock - rain.from < RAIN.clean) return true;
      rain = null;
      go++;
      if (go % 3 === 0) startRain(scene, x, y);
      else {
        breathe(clickBreaths(scene, x, y, go, rng));
        nextBreath = Math.max(nextBreath, clock + 16);
        if (go % 3 === 2) for (let i = 0; i < 6; i++) water.gather(x + between(rng, -1, 1) * scene.breath * 0.9, y + between(rng, -0.1, 0.7) * scene.breath, between(rng, 4, 6.8), 0.6);
      }
      return true;
    },
    force: {
      breath: () => scene && breathe([softBreath(scene, rng)]) === undefined && api.wake(),
      stroke: () => {
        if (scene) startUnseen(scene);
        api.wake();
      },
      rain: () => {
        if (scene) startRain(scene, spot(scene).x, spot(scene).y);
        api.wake();
      },
    },
    dispose: () => {
      disposed = true;
      unlisten();
      takeDown?.();
    },
  };
}
