/** Runs the pull over the wet flat: whatever the visitor points at comes off the ground, and its weight comes back when they let go. */
import {
  between, clamp, createPictureCanvas, createRng, devQuery, heroLogoElement, loadReadableCopy, randomSeed, relRect, runProp, sizeGlCanvas, viewPicture, type Point,
} from "../kit";
import { actOf, actOver, dryness, nextAlone, nextGap, pullOf, SHEET, type Act } from "./acts";
import { depthAt, groundAt } from "./flat";
import { atRest, enter, letGo, newLetter, NO_PULL, stepLetter, type Cue, type Hand, type Letter, type LetterWorld } from "./letters";
import { fling, layStones, sheetOf, stepDrops, stepStone, THING, writeThings, type Drop, type Stone } from "./matter";
import type { ForceLiftParams } from "./params";
import { PICTURE, SIZE } from "./picture-shape";
import { readLogoShape, type Logo } from "./logo";
import { PAD, type Piece } from "./pieces";
import { liftAt, newRod, rodAtRest, stepRod, type Prop, type Rod } from "./rods";
import { clear, layScene, onFlat, type Scene } from "./scene";
import { writeSlabs } from "./slabs";
import { stoneTarget, type Pullers } from "./stones-pull";
import { createStage, MAX_POKES, MAX_THINGS, SLAB, type Stage } from "./stage";
import { MAX_SLABS } from "./shaders";

interface Globe {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  full: number;
  /** Seconds; a click's globe hangs by itself for a moment, one in the hand tires. */
  since: number;
  mode: "held" | "hang" | "free";
  wander: number;
}

/** The water keeps moving this long after the last thing touched it (s); then everything sleeps. */
const CALM_S = 2.3;
const STEP_S = 1 / 120;
const TIRED_FROM = 3.2;
const TIRED_S = 2.6;

export function runForceLift(layer: HTMLElement, airClass: string, params: ForceLiftParams): () => void {
  const query = devQuery();
  const quiet = query?.get("alone") === "off" || params.every <= 0;
  const section = layer.closest("section");
  const logo = section && heroLogoElement(section);
  if (!(logo instanceof HTMLImageElement)) return () => undefined;
  const logoOpacity = logo.style.opacity;

  return runProp<Scene>(layer, (api) => {
    const rng = createRng(Number(query?.get("seed")) || randomSeed());
    const strip = createPictureCanvas();
    const stripContext = strip.el.getContext("2d");
    const air = document.createElement("canvas");
    air.className = airClass;
    layer.append(air);
    let stage: Stage | null = null;
    let wanted = "";
    let shape: Logo | null = null;
    let shapeFor = "";
    let atlasSent: Logo | null = null;
    let disposed = false;
    let failed = false;

    let letters: Letter[] = [];
    let rods: Rod[] = [];
    let stones: Stone[] = [];
    let drops: Drop[] = [];
    let act: Act | null = null;
    let go = 0;
    let globe: Globe | null = null;
    /** Which letter is held, and where it was taken. */
    let held = -1;
    let grip: Point = { x: 0, y: 0 };
    let since = 0;
    let wander = 0;
    let pressed: Point | null = null;
    /** The letter under the resting pointer. */
    let over = -1;
    let dabble: Point | null = null;

    let clock = 0;
    let carry = 0;
    let touched = -9;
    let hidden = false;
    let live = false;
    let aloneAt = 0;
    let ignored = 0;
    const recent: number[] = [];
    let builtFor = "";
    let ratio = 1;
    let poll = 0;

    const slabs = new Float32Array(MAX_SLABS * SLAB);
    const things = new Float32Array(MAX_THINGS * THING);
    const pokes = new Float32Array(MAX_POKES * 4);
    let queue: number[] = [];

    const showLogo = (show: boolean) => {
      if (hidden === !show) return;
      hidden = !show;
      logo.style.opacity = show ? logoOpacity : "0";
    };

    /** Pushes the water at a point (layer px); `size` in px. */
    function pokeAt(s: Scene, x: number, y: number, size: number, push: number): void {
      if (queue.length > 4 * 700) return;
      touched = clock;
      const cell = s.hero.width / (s.phone ? 360 : 640);
      queue.push(x / s.hero.width, depthAt(s.flat, x, y), Math.max(1.3, size / cell), push);
    }

    /** Something heavy meets the water: a wide ring, and drops thrown up along its width. */
    function splash(s: Scene, x: number, ground: number, half: number, speed: number, more = 1): void {
      const u = s.unit;
      const hard = clamp(speed / (560 * Math.sqrt(u)), 0, 1.4);
      const n = Math.max(1, Math.round(half / (11 * u)));
      for (let i = -n; i <= n; i++) pokeAt(s, x + (half * i) / n, ground + 1, 8 * u, -1.15 * hard / Math.sqrt(n));
      const many = Math.round((s.phone ? 9 : 17) * hard * more * Math.min(1.6, half / (18 * u)));
      for (let i = 0; i < many; i++) {
        const side = rng() * 2 - 1;
        const edge = Math.abs(side) > 0.6 ? 1.5 : 0.8;
        drops.push(fling(x + side * half, ground - 1, side * between(rng, 40, 190) * u * edge, -between(rng, 70, 330) * hard * Math.sqrt(u) * edge, between(rng, 0.8, 2.9) * Math.sqrt(u), ground + between(rng, 0, 5) * u, rng));
      }
    }

    function onCue(s: Scene, l: Letter, c: Cue): void {
      const x = l.hx + l.x;
      const g = groundAt(s.flat, x);
      if (c.kind === "free") {
        // It tears off the water: the surface snaps back and what clung to the letter runs down.
        pokeAt(s, x, g + 1, l.hw * 0.7, 0.5);
        for (let i = 0; i < (s.phone ? 5 : 10); i++) drops.push(fling(x + (rng() * 2 - 1) * l.hw * 0.92, g - 2, 0, -c.speed * between(rng, 0.4, 1.3), between(rng, 0.9, 2.3) * Math.sqrt(s.unit), g + rng() * 3, rng));
        return;
      }
      splash(s, x, g, l.hw, c.speed, c.kind === "land" ? 0.8 : 1.2);
    }

    function load(img: HTMLImageElement, phone: boolean): void {
      const src = img.currentSrc || img.src;
      if (wanted === src) return;
      wanted = src;
      void loadReadableCopy(img, "force-lift").then((copy) => {
        if (disposed || stage) return;
        stage = copy && createStage(air, copy, phone, api.reducedMotion);
        // Not readable, or no such GPU: the page keeps its logo and its photograph.
        failed = !stage;
        const s = api.scene();
        if (s && stage) dress(s, ratio);
        api.wake();
      });
    }

    function readLogo(): void {
      const src = (logo as HTMLImageElement).currentSrc || (logo as HTMLImageElement).src;
      if (!src || shapeFor === src) return;
      shapeFor = src;
      void loadReadableCopy(logo as HTMLImageElement, "force-lift").then((copy) => {
        if (disposed || !copy || shapeFor !== src) return;
        shape = readLogoShape(copy);
        if (!shape) return;
        const s = api.scene();
        if (s) dress(s, ratio);
        api.wake();
      });
    }

    /** Everything that depends on the size. */
    function dress(s: Scene, dpr: number): void {
      ratio = dpr;
      if (!shape || !stage) return;
      const key = JSON.stringify([s.ink, s.hero, s.view.scale]);
      if (key !== builtFor) {
        builtFor = key;
        const k = s.ink.width / shape.w;
        const box = (p: Piece) => ({ x: s.ink.left + ((p.left + p.right) / 2) * k, y: s.ink.top + ((p.top + p.bottom) / 2) * k, w: ((p.right - p.left) / 2) * k, h: ((p.bottom - p.top) / 2) * k });
        const steady = createRng(82856);
        letters = shape.pieces.slice(0, shape.letters).map((p) => {
          const b = box(p);
          return newLetter(b.x, b.y, b.w, b.h, steady());
        });
        rods = shape.pieces.slice(shape.letters).map((p) => newRod(s.ink.left + p.left * k, s.ink.left + p.right * k));
        stones = layStones(s.flat, s.ink, s.room, s.unit, s.phone, steady);
        drops = [];
        queue = [];
        act = null;
        globe = null;
        held = -1;
        over = -1;
      }
      const used = sizeGlCanvas(air, s.hero.width, s.hero.height, dpr, 1_500_000);
      stage.size({ width: s.hero.width, height: s.hero.height, ratio: used, flat: s.flat, view: s.view, unit: s.unit, room: s.room, text: s.text, phone: s.phone, hide: s.hide });
      if (atlasSent !== shape) {
        atlasSent = shape;
        stage.atlas(shape.atlas);
      }
      if (!s.phone) {
        // The picture's part lies on the still itself: its box in shares of the <img>.
        const [l, t, r, b] = s.view.crop;
        const [pw, ph] = [SIZE.width * s.view.scale, SIZE.height * s.view.scale];
        const img = { left: s.view.x + l * pw, top: s.view.y + t * ph, width: (r - l) * pw, height: (b - t) * ph };
        const top = Math.max(0, s.flat.horizon - 8 * s.view.scale);
        strip.el.style.cssText += `;inset:auto;left:${((s.flat.from - img.left) / img.width) * 100}%;top:${((top - img.top) / img.height) * 100}%;width:${((s.hero.width - s.flat.from) / img.width) * 100}%;height:${((s.hero.height - top) / img.height) * 100}%`;
        strip.el.width = Math.round((s.hero.width - s.flat.from) * used);
        strip.el.height = Math.round((s.hero.height - top) * used);
      }
    }

    const nearestLetter = (x: number, y: number, slack: number) => {
      let best = -1;
      let far = Infinity;
      letters.forEach((l, i) => {
        const [dx, dy] = [Math.abs(x - l.hx - l.x) - l.hw, Math.abs(y - l.hy - l.y) - l.hh];
        const d = Math.max(dx, dy);
        if (d < slack && d + Math.abs(x - l.hx - l.x) * 0.01 < far) {
          far = d;
          best = i;
        }
      });
      return best;
    };

    function click(s: Scene, i: number): void {
      go++;
      ignored = 0;
      act = { kind: actOf(go), at: clock, i, x: letters[i].hx };
      if (act.kind === "sheet") {
        const room = MAX_THINGS - stones.length - 60;
        drops = [...drops.slice(0, 60), ...sheetOf(s.flat, s.ink, letters[i].hx, s.unit, s.phone, rng).slice(0, room)];
      }
      pokeAt(s, letters[i].hx, s.flat.base + 1, 12 * s.unit, 0.9);
    }

    /** The globe of water meets the flat: a crown, and rings to the horizon. */
    function burst(s: Scene, g: Globe, ground: number): void {
      splash(s, g.x, ground, g.r * 0.75, 520 * Math.sqrt(s.unit) + Math.abs(g.vy) * 0.3, 2.6);
      const many = s.phone ? 22 : 46;
      for (let i = 0; i < many; i++) {
        const a = rng() * Math.PI * 2;
        const q = Math.sqrt(rng()) * g.r;
        drops.push(fling(g.x + Math.cos(a) * q, Math.min(ground - 1, g.y + Math.sin(a) * q * 0.7), Math.cos(a) * between(rng, 40, 260) + g.vx * 0.35, -between(rng, 30, 380), between(rng, 1, 4.6) * Math.sqrt(s.unit), ground + between(rng, -2, 9), rng));
      }
      globe = null;
    }

    function stepGlobe(s: Scene, dt: number): void {
      const g = globe;
      if (!g) return;
      const u = s.unit;
      const p = api.pointer();
      g.since += dt;
      const ground = groundAt(s.flat, g.x);
      const spill = () => drops.push({ ...fling(g.x + (rng() * 2 - 1) * g.r * 0.5, g.y + g.r * 0.8, g.vx * 0.3, 20, between(rng, 1, 2.4) * Math.sqrt(u), ground, rng) });
      if (g.mode === "free") {
        g.vy += 1500 * u * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        const hit = nearestLetter(g.x, g.y, g.r * 0.45);
        if (hit >= 0 && atRest(letters[hit])) {
          // Thrown at the title: it bursts there and the letter is knocked off its feet.
          const l = letters[hit];
          l.vy = -240 * u;
          l.y = -1;
          l.roll = 0.05 * Math.sign(g.vx);
          l.vroll = Math.sign(g.vx) * 2.4;
          enter(l, "fall");
          burst(s, g, s.flat.base);
          return;
        }
        if (g.y + g.r * 0.5 > ground && g.vy > 0) burst(s, g, ground);
        else if (g.x < -g.r || g.x > s.hero.width + g.r) globe = null;
        return;
      }
      const grown = 1 - Math.exp(-g.since * 5);
      g.r = g.full * grown;
      const tired = clamp((g.since - TIRED_FROM) / TIRED_S, 0, 1);
      const to = g.mode === "held" && p ? { x: p.x, y: Math.min(p.y - g.r * 0.5, ground - g.r * 1.1) } : { x: g.x, y: ground - 118 * u };
      const w = 8 * (1 - 0.5 * tired);
      g.vx += ((to.x - g.x) * w * w - 1.5 * w * g.vx) * dt;
      g.vy += ((to.y + tired * 60 * u - g.y) * w * w - 1.5 * w * g.vy) * dt;
      g.x += g.vx * dt;
      g.y = Math.min(g.y + g.vy * dt, ground - g.r * 0.3);
      if (g.since < 0.5) pokeAt(s, g.x, ground, 9 * u, 0.10 * Math.sin(clock * 44));
      if (rng() < dt * (4 + 26 * tired)) spill();
      if (tired >= 1 || (g.mode === "hang" && g.since > 1.35)) {
        g.mode = "free";
        pressed = null;
      }
    }

    /** What is drawn up under a thing that hangs: water that falls the wrong way. */
    function drawUp(s: Scene, dt: number, l: Letter, i: number, much: number): void {
      const x = l.hx + l.x;
      const g = groundAt(s.flat, x);
      const low = l.hy + l.y + l.hh;
      if (g - low < 7 * s.unit) return;
      if (rng() < dt * much * (s.phone ? 7 : 15)) {
        const d = fling(x + (rng() * 2 - 1) * l.hw * 0.85, g - 1, 0, -between(rng, 8, 40) * s.unit, between(rng, 1, 3.1) * Math.sqrt(s.unit), g, rng);
        d.g = -between(rng, 50, 170) * s.unit;
        d.of = i;
        drops.push(d);
        pokeAt(s, d.x, g + 1, 3 * s.unit, 0.12);
      }
    }

    function simulate(s: Scene, dt: number): boolean {
      clock += dt;
      const u = s.unit;
      if (act && actOver(act, clock)) act = null;
      const t = act ? clock - act.at : 0;
      const p = api.pointer();
      const world: LetterWorld = { unit: u, ground: (x) => groundAt(s.flat, x), minX: 6, maxX: s.hero.width - 6, minY: s.phone ? 8 : 70 };
      since += dt;
      const tired = held >= 0 ? clamp((since - TIRED_FROM) / TIRED_S, 0, 1) : 0;
      let moving = act !== null || globe !== null || drops.length > 0 || queue.length > 0;

      letters.forEach((l, i) => {
        let pull = act ? pullOf(act, clock, i, letters.length, u * params.height) : NO_PULL;
        // The one that was clicked stays up until the go takes hold of it.
        const waits = act !== null && i === act.i && t < 0.8 && pull.lift <= 0;
        if (i === over && (!act || waits) && held < 0) pull = { ...NO_PULL, lift: 15 * u, yaw: p ? clamp((p.x - l.hx) / (l.hw * 2.4), -0.4, 0.4) : 0, pitch: 0.06 };
        const hand: Hand | null = i === held && p ? { x: p.x - grip.x, y: p.y - grip.y, tired } : null;
        stepLetter(l, dt, pull, hand, world, (c) => onCue(s, l, c));
        if (!atRest(l)) moving = true;
        if (l.mode === "stuck") {
          // The water trembles first: small standing rings under this one letter.
          for (const k of [-0.6, 0, 0.6]) pokeAt(s, l.hx + k * l.hw, s.flat.base + 2, 5 * u, 0.13 * Math.sin(clock * 52 + k * 4));
        } else if (l.mode === "up" || l.mode === "held") {
          pokeAt(s, l.hx + l.x, groundAt(s.flat, l.hx + l.x) + 2, 7 * u, 0.028 * Math.sin(clock * 38 + i));
          drawUp(s, dt, l, i, l.mode === "held" ? 1.7 : 1);
        } else if (l.mode === "home" || l.mode === "skim") {
          if (rng() < dt * 30) drops.push(fling(l.hx + l.x + (rng() * 2 - 1) * l.hw, l.hy + l.y + l.hh, l.vx * 0.4, 30, between(rng, 0.9, 2.2) * Math.sqrt(u), groundAt(s.flat, l.hx + l.x), rng));
        }
      });
      if (held >= 0 && tired >= 1) release(s, true);

      // Planks: the rules lie on the letters, the small words on the rules.
      const lifts: Prop[] = [];
      const k = shape ? s.ink.width / shape.w : 1;
      const top = shape ? Math.min(...shape.pieces.slice(0, shape.letters).map((q) => q.top)) : 0;
      letters.forEach((l, i) => {
        if (i === held || Math.abs(l.x) > l.hw || l.y > -0.5) return;
        const tip = Math.abs(Math.sin(l.roll)) * l.hw + Math.abs(Math.sin(l.pitch)) * 6 * u;
        lifts.push({ x: l.hx - l.hw * 0.7, need: -l.y + tip }, { x: l.hx + l.hw * 0.7, need: -l.y + tip });
      });
      rods.forEach((r, j) => {
        const piece = shape?.pieces[shape.letters + j];
        if (!piece) return;
        const props = lifts.map((q) => ({ x: q.x, need: q.need - (top - piece.bottom) * k + 5 * u })).filter((q) => q.x > r.left - 4 && q.x < r.right + 4);
        // Only what lies clearly lower carries it (the rules and THE share a line).
        rods.slice(0, j).forEach((o, m) => {
          const lower = shape?.pieces[shape.letters + m];
          if (!lower || lower.top < piece.bottom - 2) return;
          for (const x of [Math.max(o.left, r.left), Math.min(o.right, r.right)]) if (x >= o.left && x <= o.right && x >= r.left && x <= r.right) props.push({ x, need: liftAt(o, x) - (lower.top - piece.bottom) * k + 4 * u });
        });
        const hit = stepRod(r, props, u, dt);
        if (!rodAtRest(r)) moving = true;
        if (hit) for (const x of [r.left, r.right]) if (rng() < 0.6) drops.push(fling(x, s.flat.base - 40 * u, between(rng, -40, 40), -40, 1.2, s.flat.base, rng));
      });

      stepStones(s, dt, t);
      if (stones.some((q) => q.mode !== "rest")) moving = true;
      stepGlobe(s, dt);
      for (const d of drops) {
        if (d.of < 0) continue;
        const l = letters[d.of];
        const held = l && (l.mode === "up" || l.mode === "held");
        if (!held) {
          // The pull is gone: it remembers which way is down.
          d.of = -1;
          d.g = 1750 * Math.max(0.6, u);
        } else if (d.y < l.hy + l.y + l.hh - 3) d.alpha = 0;
      }
      stepDrops(drops, dt, s.flat, act?.kind === "sheet" ? t : 9, u, (d) => {
        if (d.sheet) {
          pokeAt(s, d.x, d.y, 2.2 + d.r * 0.7, -0.10 - 0.045 * d.r);
          if (rng() < 0.3 && drops.length < MAX_THINGS - 40) drops.push(fling(d.x, d.y - 1, between(rng, -30, 30), -between(rng, 40, 130), d.r * 0.35 + 0.4, d.y, rng));
        } else if (d.r > 1.1) pokeAt(s, d.x, d.floor, 2 + d.r * 0.6, -0.05 * d.r);
      });
      if (act?.kind === "sheet" && t < SHEET.rise + 0.5) {
        // The whole flat trembles before it lets go of the ground.
        for (let i = 0; i < 5; i++) {
          const x = s.phone ? s.ink.left + rng() * s.ink.width : between(rng, s.ink.left, s.hero.width);
          pokeAt(s, x, groundAt(s.flat, x) + between(rng, -6, 30) * u, 5 * u, 0.22 * Math.sin(clock * 47 + i));
        }
      }
      if (dabble && !act && held < 0 && !globe) {
        // The pointer rests on the mirror: a little of it leaves the ground there.
        pokeAt(s, dabble.x, dabble.y, 7 * u, 0.045 * Math.sin(clock * 41));
        if (rng() < dt * 13) {
          const d = fling(dabble.x + between(rng, -26, 26) * u, dabble.y, 0, -between(rng, 40, 120) * u, between(rng, 1.2, 3.6) * u, dabble.y, rng);
          d.g = 95 * u;
          drops.push(d);
        }
        moving = true;
      }
      if (drops.length > MAX_THINGS - stones.length - 2) drops.splice(0, drops.length - (MAX_THINGS - stones.length - 2));
      return moving || clock - touched < CALM_S;
    }

    function stepStones(s: Scene, dt: number, t: number): void {
      const u = s.unit;
      const hand = held >= 0 && letters[held].mode === "held" ? letters[held] : null;
      const pullers: Pullers = { s, clock, act, t, letters, hand, globe: globe && globe.mode !== "free" ? globe : null, dabble: globe ? null : dabble };
      stones.forEach((q, i) => {
        const to = stoneTarget(q, i, Math.max(1, stones.length), pullers);
        const was = q.mode;
        stepStone(q, dt, to, u, (st, speed) => splash(s, st.hx, st.ground, st.r * 0.6, Math.min(420, speed) * (0.35 + st.r / (22 * u)), 0.45));
        if (was === "rest" && q.mode === "pull") pokeAt(s, q.hx, q.ground, q.r, 0.25);
      });
    }

    function draw(s: Scene, dt: number): void {
      if (!stage) return;
      const n = shape ? writeSlabs(slabs, shape, s, letters, rods, held, held >= 0 ? clamp((since - TIRED_FROM) / TIRED_S, 0, 1) : 0, clock) : 0;
      const all: Drop[] = globe ? [...drops, { ...fling(globe.x, globe.y, 0, 0, globe.r, groundAt(s.flat, globe.x), () => 0.37) }] : drops;
      const { all: count, behind } = writeThings(stones, all, things, s.unit);
      const take = Math.min(MAX_POKES * 4, queue.length);
      for (let i = 0; i < take; i++) pokes[i] = queue[i];
      queue = queue.length > take ? queue.slice(take) : [];
      carry = Math.min(carry + dt, STEP_S * 5);
      const steps = Math.floor(carry / STEP_S);
      carry -= steps * STEP_S;
      const flying = letters.some((l) => !atRest(l)) || rods.some((r) => !rodAtRest(r));
      stage.draw(
        { time: clock % 600, steps, pokes, pokeCount: take / 4, slabs, slabCount: n, pad: shape ? (PAD * s.ink.width) / shape.w : 0, held, things, thingCount: count, behind, alive: clamp((CALM_S - (clock - touched)) / 0.8, 0, 1), dry: dryness(act, clock), dryFrom: act?.x ?? 0, letters: flying },
        s.phone ? null : stripContext,
      );
      showLogo(!flying);
      if (live) return;
      live = true;
      if (!s.phone) strip.show(0);
      air.style.opacity = "1";
      if (!api.reducedMotion) air.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
    }

    function release(s: Scene, worn = false): void {
      const l = letters[held];
      held = -1;
      pressed = null;
      // The pointer is elsewhere by now: once home it must stay down.
      over = -1;
      if (!l) return;
      if (worn) {
        l.vx *= 0.2;
        l.vy = 0;
      }
      if (l.mode === "held") letGo(l, { unit: s.unit, ground: (x) => groundAt(s.flat, x), minX: 6, maxX: s.hero.width - 6, minY: 0 });
    }

    /** Reduced motion: the title stands in calm water, stones at its feet. */
    function composed(): void {
      const s = api.scene();
      if (disposed || failed || !s) return;
      if (!ready()) {
        window.clearTimeout(poll);
        poll = window.setTimeout(composed, 120);
        return;
      }
      draw(s, 0);
    }

    const ready = () => stage !== null && shape !== null && stage.ready && !stage.lost && letters.length > 0;

    return {
      id: "force-lift",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = viewPicture(sec, origin, PICTURE, SIZE);
        if (!found || !ledge.ink || ledge.ink.width < 60) return null;
        load(found.img, ledge.phone);
        readLogo();
        if (!ledge.phone && !failed) strip.follow(found.img);
        const busy = [...sec.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], button")].map((el) => relRect(el.getBoundingClientRect(), origin)).filter((r) => r.width > 4 && r.height > 4);
        return layScene({ view: found.view, ink: ledge.ink, tall: 0.58, busy, phone: ledge.phone, width: ledge.width, height: ledge.height });
      },
      paint: (s, dpr) => dress(s, dpr),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || failed || stage?.lost) {
          showLogo(true);
          return false;
        }
        if (!ready()) {
          api.wakeIn(80);
          return false;
        }
        if (!live) aloneAt = now + 1500;
        if (!quiet && now > aloneAt && !act && held < 0 && !globe && letters.every(atRest)) {
          const i = nextAlone(rng, letters.length, recent);
          recent.push(i);
          if (recent.length > 3) recent.shift();
          act = { kind: "alone", at: clock, i, x: letters[i].hx };
          ignored++;
          aloneAt = now + 1000 * (2.6 + nextGap(rng, params.every, ignored));
        }
        const going = simulate(s, dt);
        draw(s, dt);
        if (going) return true;
        if (!quiet) api.wakeIn(Math.max(60, aloneAt - now));
        return false;
      },
      still: () => composed(),
      box: () => {
        const s = api.scene();
        return s && { ...s.ink };
      },
      clickAt: () => {
        const l = letters[Math.min(5, letters.length - 1)];
        return l ? { x: l.hx - l.hw * 0.5, y: l.hy + l.hh * 0.4 } : null;
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s || !live) return null;
        return (nearestLetter(x, y, 3) >= 0 && clear(s, x, y)) || onFlat(s, x, y) ? "grab" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !live || held >= 0) return false;
        const i = clear(s, p.x, p.y) ? nearestLetter(p.x, p.y, 4) : -1;
        const wet = !globe && onFlat(s, p.x, p.y);
        const changed = i !== over || wet || dabble !== null;
        over = i;
        dabble = wet ? { x: p.x, y: p.y } : null;
        if (i >= 0) ignored = 0;
        return changed;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !live || !clear(s, x, y)) return false;
        const i = nearestLetter(x, y, s.phone ? 7 : 3);
        if (i >= 0 && ["rest", "stuck", "up", "settle", "fall"].includes(letters[i].mode)) {
          pressed = { x, y };
          wander = 0;
          grip = { x: x - letters[i].hx - letters[i].x, y: y - letters[i].hy - letters[i].y };
          over = i;
          return true;
        }
        if (!onFlat(s, x, y) || globe) return false;
        pressed = { x, y };
        wander = 0;
        dabble = null;
        globe = { x, y: y - 4, vx: 0, vy: -60, r: 2, full: 31 * s.unit, since: 0, mode: "held", wander: 0 };
        pokeAt(s, x, y, 16 * s.unit, 1.1);
        return true;
      },
      onDrag: (p) => {
        if (!pressed) return;
        wander = Math.max(wander, Math.hypot(p.x - pressed.x, p.y - pressed.y));
        if (globe || held >= 0 || over < 0 || wander < 6) return;
        // It comes off the ground under the hand.
        const s = api.scene();
        const l = letters[over];
        if (!s || !l) return;
        held = over;
        since = 0;
        act = null;
        if (l.y > -4) onCue(s, l, { kind: "free", speed: 140 * s.unit });
        l.wet = 1;
        enter(l, "held");
      },
      onRelease: (p) => {
        const s = api.scene();
        if (!s) return;
        if (globe && globe.mode === "held") {
          if (wander < 6) globe.mode = "hang";
          else {
            globe.mode = "free";
            globe.vx = clamp((p?.vx ?? 0) * 0.9, -1300, 1300);
            globe.vy = clamp((p?.vy ?? 0) * 0.8, -700, 700);
          }
          pressed = null;
          return;
        }
        if (held >= 0) {
          // A finger that only began to scroll the page puts it straight back.
          if (wander < 22 && s.phone) letters[held].vx = 0;
          release(s);
        }
        pressed = null;
        if (s.phone) over = -1;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !live || !clear(s, x, y)) return false;
        const i = nearestLetter(x, y, s.phone ? 8 : 4);
        if (i < 0) return globe !== null;
        if (s.phone) over = -1;
        if (act && act.kind !== "alone") {
          // Again while they hang: this one is shaken loose.
          const l = letters[i];
          if (l.mode === "up") l.vy -= 170 * s.unit;
          l.vroll += (rng() - 0.5) * 5;
          return true;
        }
        click(s, i);
        return true;
      },
      force: Object.fromEntries(
        [1, 2, 3].map((k) => [
          `go${k}`,
          () => {
            const s = api.scene();
            if (!s || !letters.length) return;
            go = k - 1;
            click(s, Math.min(5, letters.length - 1));
            api.wake();
          },
        ]),
      ),
      dispose: () => {
        disposed = true;
        window.clearTimeout(poll);
        showLogo(true);
        stage?.dispose();
        strip.remove();
        air.remove();
      },
    };
  });
}
