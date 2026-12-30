/** Runs the torn cables: they hang, crackle and twitch by themselves, follow a hand, and fire when they are clicked. */
import {
  backdropPoint, between, clamp, createRng, devQuery, fadeIn, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, readAlpha, relRect, runProp, sizeGlCanvas, titleColumnBox, unionRect, whenPainted,
  type Point, type Rect,
} from "../kit";
import { CHARGE, chargeAt, DARK, fuseAt, gloomAt, pause, SURGE, WALK } from "./acts";
import { newArc, stepArcs, wantsOf, writeArcs, writeGlows, type Arc } from "./arcs";
import { newStrokes } from "./bolt";
import { drawn, endOf, hangCable, onEnd, aStrand, recoil, stepCable, strandAt, type Cable } from "./cable";
import { book, newDesk, stepDesk } from "./flash";
import { measureVeil } from "./hero-veil";
import { hang, type CableSpec, type Veil } from "./layout";
import { crown, findLetters, haloOf, nearestRim, plainBar, type Letters } from "./letters";
import type { LiveCablesParams } from "./params";
import { catchUp, newNap, sleptFor } from "./nap";
import { kick, nearestOn, NODES, speedOf } from "./rod";
import { spit, stepSparks, writeSparks, type Spark } from "./sparks";
import { CELLS, createStage, LAMPS, SPOTS, type Stage } from "./stage-gl";

interface Scene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The words under the title, one box. */
  words: Rect;
  picture: Rect | null;
  veil: Veil;
  cables: CableSpec[];
}

/** The two helmets as shares of the photograph: middle, half width, half height. */
const FACES = [[0.236, 0.375, 0.072, 0.185], [0.67, 0.264, 0.1, 0.265]] as const;
/** Between two pictures while something only swings (s), and while it only cools or comes to rest (ms). */
const CALM_S = 1 / 31;
const REST_MS = 40;
/** The small hero lies wholly within reach of every arc: its picture gets less of their light. */
const PHONE_LIGHT = 0.5;

export function runLiveCables(layer: HTMLElement, canvas: HTMLCanvasElement, params: LiveCablesParams): () => void {
  const quiet = devQuery()?.get("first") === "off";
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(quiet ? 5 : randomSeed());
    const arcs: Arc[] = [];
    const sparks: Spark[] = [];
    const strokes = newStrokes();
    const lamps = new Float32Array(LAMPS * 4);
    const glare = new Float32Array(LAMPS * 4);
    const spots = new Float32Array(SPOTS * 4);
    const cells = new Float32Array(CELLS * 4);
    const bars = new Float32Array(32);
    const desk = newDesk();
    let stage: Stage | null = null;
    let letters: Letters | null = null;
    let tops: Float32Array | null = null;
    let cables: Cable[] = [];
    let steps: { at: number; run: () => void }[] = [];
    const nap = newNap();
    let owed = 0;
    let resting = false;
    let gone = 0;
    let busyUntil = 0;
    let turns = 0;
    /** When the title began to take its charge, and when the fuse went. */
    let chargedAt: number | null = null;
    let fuse = -Infinity;
    let nextAlone = params.gap > 0 && !quiet ? 1.6 : Infinity;
    let hand: { cable: Cable; dx: number; dy: number; spark: number } | null = null;
    let disposed = false;
    let inkKey = "";
    let picKey = "";

    const later = (s: number, run: () => void) => {
      steps.push({ at: nap.t + s, run });
    };

    // ---- what an arc does where it lands -------------------------------------------------------
    function heat(x: number, y: number, amount: number): void {
      let slot = 0;
      let coldest = Infinity;
      for (let i = 0; i < SPOTS; i++) {
        const t = spots[i * 4 + 3];
        if (t > 0.05 && Math.hypot(spots[i * 4] - x, spots[i * 4 + 1] - y) < 13) {
          spots[i * 4 + 3] = Math.min(1.35, t + amount * 0.5);
          return;
        }
        if (t < coldest) [coldest, slot] = [t, i];
      }
      spots.set([x, y, 7, Math.min(1.3, amount)], slot * 4);
    }
    const ground = (s: Scene) => (x: number, y: number): number => {
      const i = Math.floor(x - s.ink.left);
      const top = tops && i >= 0 && i < tops.length ? s.ink.top + tops[i] : Infinity;
      return y <= top + 3 ? Math.min(top, s.height - 5) : s.height - 5;
    };

    interface Shot {
      life: number;
      power: number;
      body?: number;
      fork?: number;
      blow?: number;
      flare?: number;
      light?: boolean;
    }
    /** An arc from a cable's bare copper to a point. */
    function fire(c: Cable, to: Point, kind: "letter" | "ground" | "copper", { life, power, body = 1, fork = 2.2, blow = 1, flare = 0.5 * power, light = true }: Shot): void {
      let k = 0;
      let strand = aStrand(c, rng, to);
      const from = strandAt(c, strand);
      // It keeps to one strand for a moment, then jumps to the next.
      const aim = () => {
        if (++k % 4 === 0 || hand) strand = aStrand(c, rng, to);
        return to;
      };
      arcs.push(newArc(() => strandAt(c, strand), aim, nap.t, life, power, rng, { body, fork, flare, light }));
      recoil(c, to, power * blow, rng);
      c.hot = Math.min(1.25, c.hot + 0.55 * power);
      const many = Math.round((kind === "copper" ? 3 : 9) * power * (api.scene()?.phone ? 0.6 : 1));
      const way = Math.hypot(from.x - to.x, from.y - to.y) || 1;
      spit(sparks, rng, to.x, to.y, ((from.x - to.x) / way) * 90, -70, 210 * (0.5 + 0.5 * power), many);
      spit(sparks, rng, from.x, from.y, 0, 20, 90, Math.ceil(many / 3));
      if (kind === "letter") heat(to.x, to.y, 0.75 + 0.4 * power);
    }

    /** The metal of the title nearest to a cable's end (another place each time). */
    function letterNear(c: Cable, reach: number, loose = 26): Point | null {
      if (!letters) return null;
      const e = onEnd(c, 0.5, 0, 0);
      const hit = nearestRim(letters, e.x, e.y, loose, rng);
      return hit && hit.far < reach ? hit : null;
    }
    /** Wet ground under a cable, when no words lie in the way. */
    function groundUnder(s: Scene, c: Cable): Point | null {
      const e = onEnd(c, 0.6, 0, 0);
      if (e.x < s.words.left + s.words.width + 24 && e.y < s.words.top + s.words.height) return null;
      return { x: clamp(e.x + between(rng, -70, 70), s.words.left + s.words.width + 30, s.width - 8), y: s.height - between(rng, 6, 20) };
    }

    // ---- by themselves -------------------------------------------------------------------------
    function crackle(c: Cable, many: number): void {
      for (let i = 0; i < many; i++) {
        later(i * between(rng, 0.05, 0.12), () => {
          const [a, b] = [aStrand(c, rng), aStrand(c, rng)];
          arcs.push(newArc(() => strandAt(c, a), () => strandAt(c, b), nap.t, between(rng, 0.04, 0.09), 0.2, rng, { body: 0.62, fork: 0.6 }));
          c.shiver = Math.max(c.shiver, 0.8);
          c.hot = Math.max(c.hot, 0.22);
        });
      }
    }
    function alone(s: Scene): void {
      const c = cables[rng() < 0.45 ? 0 : Math.floor(rng() * cables.length)];
      if (!c) return;
      crackle(c, 3 + Math.floor(rng() * 4));
      later(0.42, () => {
        const reach = c.spec.d * 4.2;
        const to = letterNear(c, reach) ?? (rng() < 0.7 ? groundUnder(s, c) : null);
        if (!to) return;
        const on = to.y > s.height - 30 ? "ground" : "letter";
        fire(c, to, on, { life: between(rng, 0.1, 0.24), power: between(rng, 0.42, 0.62), fork: 1.6, blow: 0.75 });
        if (rng() < 0.4) later(between(rng, 0.2, 0.34), () => fire(c, letterNear(c, reach) ?? to, on, { life: 0.09, power: 0.36, fork: 1.2, blow: 0.5 }));
      });
    }

    // ---- the three goes ------------------------------------------------------------------------
    function surge(s: Scene): void {
      book(desk, nap.t + SURGE.fire);
      cables.forEach((c, i) => {
        later(i * 0.05, () => {
          c.surge = 1;
          c.surgeAt = -(SURGE.fire - i * 0.05) * 30;
          c.shiver = 1.6;
          kick(c.rod, between(rng, -50, 50), -60, 0, between(rng, -1.5, 1.5));
        });
        later(SURGE.fire + i * 0.03, () => {
          const shots = i === 2 ? 1 : 2;
          for (let k = 0; k < shots; k++) {
            const to = letterNear(c, 400, 90) ?? groundUnder(s, c);
            const low = groundUnder(s, c);
            const down = i === 2 && low ? low : null;
            const at = down ?? to;
            if (at) fire(c, at, down ? "ground" : "letter", { life: SURGE.burn * between(rng, 0.75, 1), power: k ? 0.7 : 1, body: down ? 1.35 : 1.1, fork: down ? 4 : 2.6, blow: k ? 0.3 : 1.25 });
          }
          c.hot = 1.2;
        });
        // A last one, late.
        later(SURGE.fire + SURGE.burn + between(rng, 0.12, 0.3), () => {
          const to = letterNear(c, c.spec.d * 4.5);
          if (to) fire(c, to, "letter", { life: 0.1, power: 0.45, blow: 0.5 });
        });
      });
      busyUntil = nap.t + SURGE.end;
    }

    /** The arc climbs over the title, letter by letter, until it closes the ring with the other cable. */
    function walk(s: Scene): void {
      const [a, b] = [cables[0], cables[1] ?? cables[0]];
      if (!letters || letters.spans.length < 3) return surge(s);
      const n = letters.spans.length;
      const l = letters;
      const step = (k: number, share: number) => crown(l, k, share);
      const closes = WALK.start + n * WALK.step;
      book(desk, nap.t + WALK.start);
      book(desk, nap.t + closes);
      crackle(b, 5);
      later(WALK.start, () => fire(b, step(0, 0.5), "letter", { life: n * WALK.step + WALK.burn, power: 0.72, body: 0.95, blow: 1 }));
      for (let k = 0; k < n - 1; k++) {
        later(WALK.start + (k + 1) * WALK.step, () => {
          const [p, q] = [step(k, 0.72), step(k + 1, 0.28)];
          const left = (n - 1 - k) * WALK.step + WALK.burn;
          const arc = newArc(() => ({ x: p.x + between(rng, -6, 6), y: p.y }), () => ({ x: q.x + between(rng, -6, 6), y: q.y }), nap.t, left, 0.6, rng, { body: 0.95, fork: 1, light: false });
          // It bows upwards, higher and higher, as hot air does.
          arc.channel.bow = -1.3;
          arcs.push(arc);
          heat(q.x, q.y + 3, 1);
          spit(sparks, rng, q.x, q.y, 60, -120, 130, 5);
        });
      }
      later(closes, () => {
        fire(a, step(n - 1, 0.8), "letter", { life: WALK.burn, power: 1, body: 1.2, fork: 3.4, blow: 1.3 });
        a.surge = 1;
        a.surgeAt = 2;
      });
      later(closes + WALK.burn, () => {
        cables.forEach((c) => kick(c.rod, between(rng, -90, 90), -90, 100, between(rng, -4, 4)));
        spit(sparks, rng, s.ink.left + s.ink.width, s.ink.top, 0, -80, 220, 16);
      });
      busyUntil = nap.t + WALK.end;
    }

    /** The title takes the charge, letter after letter; then the fuse goes. */
    function charge(s: Scene): void {
      const n = letters?.spans.length ?? 1;
      chargedAt = nap.t;
      const bang = fuseAt(n);
      const [a, b] = [cables[0], cables[1] ?? cables[0]];
      for (const u of [CHARGE.start, bang, bang + DARK.black]) book(desk, nap.t + u);
      for (let k = 0; k < n; k++) {
        later(CHARGE.start + k * CHARGE.step, () => {
          if (!letters) return;
          const c = k > n * 0.6 ? a : b;
          fire(c, crown(letters, Math.min(k, letters.spans.length - 1), between(rng, 0.3, 0.7)), "letter", { life: CHARGE.step * 1.5, power: 0.55, blow: 0.35, fork: 1.6, light: k === 0 });
        });
      }
      later(bang - CHARGE.hold, () => cables.forEach((c) => {
        c.surge = 0.9;
        c.surgeAt = -CHARGE.hold * 30;
        c.shiver = 2.6;
      }));
      later(bang, () => {
        fuse = nap.t;
        cables.forEach((c, i) => {
          const low = i === 2 ? groundUnder(s, c) : null;
          const to = low ?? letterNear(c, 500, 60) ?? groundUnder(s, c);
          if (to) fire(c, to, low ? "ground" : "letter", { life: 0.21, power: 1, body: 1.5, fork: 4, blow: 1.7 });
          c.hot = 1.3;
        });
        for (let k = 0; k < 5; k++) spit(sparks, rng, s.ink.left + s.ink.width * rng(), s.ink.top + 6, 0, -170, 240, 9);
      });
      later(bang + DARK.end, () => {
        chargedAt = null;
      });
      // The light comes back with a crackle.
      later(bang + DARK.black, () => crackle(a, 5));
      busyUntil = nap.t + bang + DARK.end;
    }

    function click(x: number, y: number): boolean {
      const s = api.scene();
      if (!s || !cables.length || !stage?.ready) return false;
      const r = s.ink;
      const onTitle = x > r.left - 12 && x < r.left + r.width + 12 && y > r.top - 12 && y < r.top + r.height + 10;
      const c = cableAt(x, y);
      if (!c && !onTitle) return false;
      catchUp(nap, performance.now());
      nextAlone = Math.max(nextAlone, nap.t + 5);
      if (nap.t < busyUntil) {
        // Too soon for another: a blow and a spit, but it always answers.
        const near = c ?? cables[0];
        kick(near.rod, between(rng, -160, 160), -120, 60, between(rng, -3, 3));
        if (nap.t - fuse > DARK.black) crackle(near, 3);
        return true;
      }
      const go = [surge, walk, charge][turns++ % 3];
      go(s);
      return true;
    }

    // ---- the visitor's hand --------------------------------------------------------------------
    function cableAt(x: number, y: number): Cable | null {
      const s = api.scene();
      let best: Cable | null = null;
      let least = Infinity;
      for (const c of cables) {
        const e = onEnd(c, 0.2, 0, 0);
        const near = Math.min(nearestOn(c.rod, x, y).far, Math.hypot(e.x - x, e.y - y) - c.spec.d * 0.9);
        const within = s?.phone ? Math.max(30, c.spec.d * 1.3) : c.spec.d * 0.85;
        if (near < within && near < least) [least, best] = [near, c];
      }
      return best;
    }
    /** What an end in the hand jumps to: the nearest metal, copper or wet ground. */
    function attract(s: Scene, c: Cable): { at: Point; far: number; kind: "letter" | "ground" | "copper" } | null {
      const e = onEnd(c, 0.6, 0, 0);
      let best: { at: Point; far: number; kind: "letter" | "ground" | "copper" } | null = null;
      const hit = letters && nearestRim(letters, e.x, e.y, 14, rng);
      if (hit) best = { at: hit, far: hit.far, kind: "letter" };
      for (const o of cables) {
        if (o === c) continue;
        const at = strandAt(o, aStrand(o, rng, e));
        const far = Math.hypot(at.x - e.x, at.y - e.y);
        if (!best || far < best.far) best = { at, far, kind: "copper" };
      }
      const down = s.height - 10 - e.y;
      if (e.x > s.words.left + s.words.width + 10 && (!best || down < best.far)) best = { at: { x: e.x + between(rng, -26, 26), y: s.height - between(rng, 6, 16) }, far: down, kind: "ground" };
      return best;
    }
    function held(s: Scene): void {
      if (!hand || nap.t < hand.spark) return;
      const c = hand.cable;
      const reach = Math.max(96, c.spec.d * 3.9);
      const to = attract(s, c);
      if (!to || to.far > reach) {
        crackle(c, 1);
        hand.spark = nap.t + between(rng, 0.25, 0.7);
        return;
      }
      const near = 1 - to.far / reach;
      const life = between(rng, 0.09, 0.17) + 0.12 * near;
      fire(c, to.at, to.kind, { life, power: 0.3 + 0.7 * near, body: 0.8 + 0.7 * near, fork: 1.4 + 2 * near, blow: 0.16 + 0.24 * near, flare: 0.2 + 1.9 * near * near });
      if (near > 0.45 && letters && to.kind === "letter") {
        // Close by it is a welder's arc: it also jumps over to the letters round it.
        const a = rng() * Math.PI * 2;
        const over = nearestRim(letters, to.at.x + Math.cos(a) * 90 * near, to.at.y + Math.sin(a) * 60 * near, 20, rng);
        if (over) arcs.push(newArc(() => to.at, () => over, nap.t, life * 0.8, 0.4 * near, rng, { body: 0.8, fork: 2 }));
        spit(sparks, rng, to.at.x, to.at.y, (endOf(c).x - to.at.x) * -1.5, -120, 330 * near, Math.round(9 * near));
        heat(to.at.x, to.at.y, 1.2);
      }
      hand.spark = nap.t + life * between(rng, 0.7, 1.05) + (1 - near) * between(rng, 0, 0.3);
    }

    // ---- frames --------------------------------------------------------------------------------
    function show(s: Scene): void {
      if (!stage?.ready) return;
      strokes.count = 0;
      writeSparks(strokes, sparks, s.phone ? 0.8 : 1);
      writeArcs(strokes, arcs, nap.t);
      writeGlows(strokes, desk.pools);
      cells.fill(0);
      if (chargedAt !== null && letters) {
        const u0 = nap.t - chargedAt;
        const n = letters.spans.length;
        letters.spans.slice(0, CELLS).forEach(([a, b], k) => cells.set([a, b, chargeAt(u0, k, n) * desk.charge, 0], k * 4));
      }
      bars.fill(0);
      // Shadows of the two that hang by the title: the lower part of each.
      cables.slice(0, 2).forEach((c, i) => {
        for (let k = 0; k < 4; k++) {
          const at = NODES - 1 - (3 - k) * 2;
          const p = c.rod.p;
          bars.set([p[at * 2 - 4], p[at * 2 - 3], p[at * 2], p[at * 2 + 1]], (i * 4 + k) * 4);
        }
      });
      stage.draw({
        width: s.width,
        height: s.height,
        time: nap.t % 100,
        gloom: desk.gloom,
        lamps,
        glare,
        spots,
        cells,
        bars,
        barHalf: [(cables[0]?.spec.d ?? 0) / 2, (cables[1]?.spec.d ?? 0) / 2],
        shadow: 0.5 * (1 - desk.gloom),
        ink: letters ? s.ink : null,
        words: [s.words.left, s.words.left + s.words.width, s.ink.top + s.ink.height + 14, s.phone ? 0 : 1],
        cables: cables.map((c) => drawn(c, s.height)),
        strokes,
      });
    }

    function simulate(s: Scene, dt: number): boolean {
      nap.t += dt;
      const due = steps.filter((q) => q.at <= nap.t);
      if (due.length) {
        steps = steps.filter((q) => q.at > nap.t);
        due.forEach((q) => q.run());
      }
      if (nap.t >= nextAlone && !hand) {
        nextAlone = nap.t + 1 + pause(params.gap, rng(), rng());
        if (nap.t > busyUntil) alone(s);
      }
      held(s);
      let moving = false;
      for (const c of cables) moving = stepCable(c, dt) || moving;
      stepArcs(arcs, nap.t, rng);
      // Over the words they are gone at once.
      for (const p of sparks) if (p.y > s.words.top + s.ink.height && p.x < s.words.left + s.words.width) p.age += dt * 2.5;
      stepSparks(sparks, dt, ground(s), rng);
      let warm = false;
      for (let i = 0; i < SPOTS; i++) {
        const t = spots[i * 4 + 3];
        if (t <= 0) continue;
        spots[i * 4 + 3] = t < 0.05 ? 0 : t * Math.exp(-dt * (0.75 + 0.9 * t));
        spots[i * 4 + 2] = Math.min(17, spots[i * 4 + 2] + dt * 5);
        warm = true;
      }
      const charging = chargedAt !== null && letters !== null && nap.t - chargedAt > CHARGE.start && nap.t < fuseAt(letters.spans.length) + chargedAt + 0.22;
      stepDesk(desk, wantsOf(arcs, nap.t), charging, gloomAt(nap.t - fuse), nap.t, dt);
      const lift = s.phone ? PHONE_LIGHT : 1;
      desk.pools.forEach((p, i) => {
        lamps.set([p.x, s.height - p.y, 0, p.w * p.share * lift], i * 4);
        glare.set([p.x, s.height - p.y, 34, p.w], i * 4);
      });
      glowOfTitle(s);
      const busy = arcs.length > 0 || sparks.length > 0 || desk.pools.some((p) => p.w > 0.01) || desk.gloom > 0 || nap.t < busyUntil;
      gone = busy || hand ? 0 : gone + dt;
      return busy || moving || warm || steps.length > 0 || hand !== null;
    }

    /** A charged title lights the copper beside it. */
    function glowOfTitle(s: Scene): void {
      if (chargedAt === null || !letters || letters.spans.length < 2) return;
      const n = letters.spans.length;
      const near = [n - 1, Math.floor(n / 2)];
      for (let i = 0; i < LAMPS && near.length; i++) {
        // Only where no arc's light is left, and coming on as that one goes.
        const own = desk.pools[i].w;
        if (own > 0.05) continue;
        const k = near.shift() ?? 0;
        const glow = own + 0.5 * chargeAt(nap.t - chargedAt, k, n) * desk.charge * (1 - own / 0.05);
        const [l, r] = letters.spans[k];
        glare.set([(l + r) / 2, s.height - s.ink.top - s.ink.height * 0.3, 40, glow], i * 4);
      }
    }

    function dress(s: Scene): void {
      const old = cables;
      cables = s.cables.map(hangCable);
      if (hand && !cables.some((_, i) => old[i] === hand?.cable)) hand = null;
      if (stage) cables.forEach((c) => (c.tips = stage?.bodies[c.spec.body]?.tips ?? null));
      if (!quiet && !old.length && !api.reducedMotion) cables.forEach((c, i) => kick(c.rod, (i % 2 ? -1 : 1) * 70, 20, 60, 1.5));
      arcs.length = 0;
      sparks.length = 0;
      const section = layer.closest("section");
      const logo = section && heroLogoElement(section);
      const key = [s.ink.left, s.ink.top, s.ink.width].map(Math.round).join();
      if (key !== inkKey && logo) {
        inkKey = key;
        letters = plainBar(s.ink);
        if (logo instanceof HTMLImageElement)
          void loadReadableCopy(logo, "live-cables").then((copy) => {
            if (!copy || disposed || inkKey !== key) return;
            const [w, h] = [Math.round(s.ink.width), Math.round(s.ink.height)];
            const alpha = readAlpha(copy, w, h);
            if (alpha) letters = findLetters(alpha, w, h, s.ink);
            stage?.title(copy, alpha && haloOf(alpha, w, h));
            api.wake();
          });
      }
      const backdrop = section && measureBackdrop(section, layer.getBoundingClientRect());
      if (!s.picture || !backdrop || !stage || api.reducedMotion) return;
      stage.picture(null, s.picture, s.veil);
      const src = backdrop.img.currentSrc || backdrop.img.src;
      if (picKey === src) return;
      picKey = src;
      void loadReadableCopy(backdrop.img, "live-cables")
        .then((copy) => copy && createImageBitmap(copy, { resizeWidth: Math.min(1024, copy.naturalWidth), resizeQuality: "medium" }))
        .then((bitmap) => {
          const now = api.scene();
          if (bitmap && !disposed && now?.picture) stage?.picture(bitmap, now.picture, now.veil);
          bitmap?.close();
        })
        .catch(() => undefined);
    }

    const cancel = whenPainted(() => {
      if (disposed) return;
      stage = createStage(canvas, () => {
        const s = api.scene();
        if (disposed || !s) return;
        inkKey = "";
        dress(s);
        show(s);
        canvas.style.opacity = "1";
        fadeIn(canvas);
        api.wake();
      });
    });

    return {
      id: "live-cables",
      place: (ledge, section, origin) => {
        if (!ledge.ink) return null;
        const { width, height, phone, ink } = ledge;
        const b = measureBackdrop(section, origin);
        let picture: Rect | null = null;
        let faces: Rect[] = [];
        let veil: Veil = { left: 1, bottom: 1, lift: 0 };
        if (b) {
          const [p, q] = [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)];
          picture = { left: p.x, top: p.y, width: q.x - p.x, height: q.y - p.y };
          const pic = picture;
          faces = FACES.map(([u, v, rx, ry]) => ({ left: pic.left + (u - rx) * pic.width, top: pic.top + (v - ry) * pic.height, width: 2 * rx * pic.width, height: 2 * ry * pic.height }));
          veil = measureVeil(section, picture, b.rect, phone);
        }
        const column = titleColumnBox(section, layer, origin, width, phone ? 1 : 0.45);
        const under = Array.from(section.querySelectorAll("p, a, button")).filter((el) => !layer.contains(el) && !el.closest("[aria-hidden='true']")).map((el) => relRect(el.getBoundingClientRect(), origin)).filter((r) => r.width > 8 && r.top > ink.top + ink.height * 0.7 && r.left < width * 0.5);
        const words = unionRect([column, ...under]) ?? ink;
        tops = ledge.tops;
        return { width, height, phone, ink, words, picture, veil, cables: hang({ width, height, phone, ink, faces, size: params.size }) };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(canvas, s.width, s.height, dpr, 1_500_000);
        dress(s);
        if (stage?.ready) show(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !stage?.ready || stage.lost) return false;
        const slept = sleptFor(nap, now);
        const step = resting ? clamp(slept, dt, 0.08) : dt;
        nap.t += Math.max(0, slept - step);
        nap.since = null;
        const active = simulate(s, step);
        owed += step;
        // Only swinging or cooling: every other frame is enough.
        if (gone < 0.12 || owed >= CALM_S || !active) {
          owed = 0;
          show(s);
        }
        resting = active && gone > 0.5 && dt > 0 && cables.every((c) => speedOf(c.rod) < 45);
        if (resting) {
          nap.since = now;
          api.wakeIn(REST_MS);
          return false;
        }
        if (!active) {
          nap.since = now;
          if (Number.isFinite(nextAlone)) api.wakeIn(Math.max(60, (nextAlone - nap.t) * 1000));
        }
        return active;
      },
      still: (s) => show(s),
      box: () => {
        const s = api.scene();
        if (!s) return null;
        // The one beside the title: together their box would hold the whole title too.
        const c = cables[0];
        if (!c) return null;
        const seen = Array.from({ length: NODES }, (_, i) => c.rod.p[i * 2]).filter((_, i) => c.rod.p[i * 2 + 1] > 0);
        const l = Math.max(0, Math.min(...seen) - c.spec.d / 2);
        return { left: l, top: 0, width: Math.min(s.width, Math.max(...seen) + c.spec.d / 2) - l, height: endOf(c).y + c.spec.d };
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s) return null;
        if (cableAt(x, y)) return "grab";
        const r = s.ink;
        return x > r.left && x < r.left + r.width && y > r.top && y < r.top + r.height ? "pointer" : null;
      },
      onPress: (x, y) => {
        catchUp(nap, performance.now());
        const c = stage?.ready ? cableAt(x, y) : null;
        if (!c) return false;
        const near = nearestOn(c.rod, x, y);
        const e = endOf(c);
        const node = Math.hypot(e.x - x, e.y - y) < c.spec.d * 1.6 ? NODES - 1 : Math.max(5, near.node);
        c.rod.held = { node, x: c.rod.p[node * 2], y: c.rod.p[node * 2 + 1] };
        hand = { cable: c, dx: c.rod.held.x - x, dy: c.rod.held.y - y, spark: nap.t + 0.12 };
        nextAlone = Math.max(nextAlone, nap.t + 4);
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        const h = hand?.cable.rod.held;
        if (!hand || !h || !s) return;
        h.x = clamp(p.x + hand.dx, -20, s.width + 20);
        h.y = clamp(p.y + hand.dy, -30, s.height - hand.cable.spec.d * 0.6);
      },
      onRelease: () => {
        if (!hand) return;
        const c = hand.cable;
        c.rod.held = null;
        hand = null;
        catchUp(nap, performance.now());
        if (nearestOn(c.rod, c.spec.curve[3].x, c.spec.curve[3].y).far > 14) recoil(c, { x: endOf(c).x, y: endOf(c).y + 40 }, 0.8, rng);
        nextAlone = Math.max(nextAlone, nap.t + 2.5);
      },
      onClick: click,
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.ink.left + s.ink.width * 0.62, y: s.ink.top + s.ink.height * 0.5 };
      },
      force: {
        surge: () => void ((turns = 0), (busyUntil = 0)),
        walk: () => void ((turns = 1), (busyUntil = 0)),
        charge: () => void ((turns = 2), (busyUntil = 0)),
      },
      dispose: () => {
        disposed = true;
        cancel();
        stage?.dispose();
      },
    };
  });
}
