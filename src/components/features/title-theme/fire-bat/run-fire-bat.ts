/** Runs the burning bat: the flare in the visitor's hand, the trail of fuel, the picture that catches, and their light on each other. */
import {
  between, clamp, createPictureCanvas, createRng, devQuery, fromPicture, heroLogoElement, loadReadableCopy, relRect, runProp, sizeGlCanvas, smoothstep, toPicture, viewPicture,
  type PictureView, type Point, type Rect,
} from "../kit";
import { contains } from "./field";
import { newFlare, seat, setMode, stepFlare, tipOf, toss, type Flare, type Seat } from "./flare";
import { burning, layLine, lineBusy, nearestNode, refill, runnerAt, runnerDone, setFire, type FuelLine, type Runner } from "./line";
import { BAT, doors, MAN, manLeft, PICTURE, SIZE } from "./outline";
import { createOverlayStage, DOT, MAX_DOTS, MAX_SOURCES, SOURCE, type OverlayStage } from "./overlay-stage";
import type { FireBatParams } from "./params";
import { createPictureStage, type PictureStage } from "./picture-stage";
import { batAt, light, newShow, settle, wantsFlare, type BatNow } from "./sequence";
import { spark, stepSparks, writeSparks, type Spark } from "./sparks";
import { paintTrail } from "./trail";

interface Scene {
  view: PictureView;
  seat: Seat;
  ink: Rect;
  text: Rect[];
  /** Where the tagline is read (picture px): the fire behind it stays low. */
  calm: readonly [number, number, number, number];
  phone: boolean;
  hero: { width: number; height: number };
}

/** Between two drawings at rest (ms), while something burns (s), and how many rests pass between two of the picture. */
const REST_MS = 52;
const BURN_S = 1 / 34;
const PICTURE_EVERY = 4;
const DOORS = doors();
/** The middle of the fire, where its light comes from (picture px). */
const HEART = { x: 690, y: 300 } as const;
const PINK = [1.5, 0.24, 0.27] as const;

export function runFireBat(layer: HTMLElement, frontClass: string, params: FireBatParams): () => void {
  const quiet = devQuery()?.get("first") === "off";
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(2012);
    const back = createPictureCanvas();
    const front = document.createElement("canvas");
    front.className = frontClass;
    layer.append(front);
    const show = newShow();
    const sparks: Spark[] = [];
    const sources = new Float32Array(MAX_SOURCES * SOURCE);
    const dots = new Float32Array(MAX_DOTS * DOT);
    let picture: PictureStage | null = null;
    let overlay: OverlayStage | null = null;
    let line: FuelLine | null = null;
    let flare: Flare | null = null;
    let runners: Runner[] = [];
    let wanted = "";
    let inkKey = "";
    let failed = false;
    let disposed = false;
    let live = false;
    let clock = 0;
    let last = 0;
    let ticks = 0;
    let count = 0;
    let poll = 0;
    let hand: Point | null = null;
    let pressed: Point | null = null;
    let wander = 0;
    let gateAt = Infinity;
    let nextSpark = 2.4;
    let untouched = true;
    let now: BatNow = batAt(show, 0);
    /** Wind of the visitor's hand, dying away. */
    let stir = 0;

    const add = (x: number, y: number, rx: number, ry: number, heat: number, smoke: number, red: number, vx: number, vy: number, firm: number) => {
      if (count >= MAX_SOURCES) return;
      sources.set([x, y, rx, ry, heat, smoke, red, 0, vx, vy, firm, 0], count++ * SOURCE);
    };

    function load(img: HTMLImageElement, phone: boolean): void {
      const src = img.currentSrc || img.src;
      if (wanted === src) return;
      wanted = src;
      if (api.reducedMotion) {
        // The photograph burns as it was shot; only the flare is drawn, once.
        overlay = createOverlayStage(front);
        return;
      }
      void loadReadableCopy(img, "fire-bat").then((copy) => {
        if (disposed || picture) return;
        picture = copy && createPictureStage(back.el, copy, phone);
        overlay = picture && createOverlayStage(front);
        if (!picture || !overlay) {
          // Not readable or no room for fire on this GPU: the untouched photograph burns by itself.
          failed = true;
          back.remove();
          return;
        }
        const s = api.scene();
        if (s) dress(s, ratio);
        api.wake();
      });
    }

    let ratio = 1;
    let dressed = "";
    /** Everything that depends on the size: the trail, the flare's seat, the title's letters. */
    function dress(s: Scene, dpr: number): void {
      ratio = dpr;
      const { width, height } = s.hero;
      const tip = tipOf(s.seat, s.seat.length);
      line = layLine({ ink: s.ink, text: s.text, doors: DOORS.map(([x, y]) => fromPicture(s.view, x, y)), hero: s.hero, phone: s.phone, dropX: tip.x }, createRng(7));
      gateAt = Infinity;
      const size = `${width}x${height}`;
      if (!flare || flare.mode === "rest") flare = newFlare(s.seat);
      // Another size: what lay or flew somewhere has lost its place. A new one is struck when it is time.
      else if (size !== dressed) setMode(flare, "none");
      dressed = size;
      if (!overlay) return;
      const used = sizeGlCanvas(front, width, height, dpr, 1_150_000);
      overlay.size(width, height, used, s.phone);
      const wet = line && paintTrail(line, s.phone, dpr);
      if (wet) overlay.trail(wet.canvas, wet.box);
      const logo = heroLogoElement(layer.closest("section") ?? document);
      const key = [s.ink.left, s.ink.top, s.ink.width, dpr].map(Math.round).join();
      if (!(logo instanceof HTMLImageElement) || key === inkKey) return;
      inkKey = key;
      void loadReadableCopy(logo, "fire-bat").then((copy) => {
        if (!copy || disposed || inkKey !== key) return;
        const c = document.createElement("canvas");
        c.width = Math.round(s.ink.width * dpr);
        c.height = Math.round(s.ink.height * dpr);
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(copy, 0, 0, c.width, c.height);
        overlay?.ink(c, [s.ink.left, s.ink.top, s.ink.width, s.ink.height]);
      });
    }

    const inPicture = (s: Scene, x: number, y: number) => {
      const p = toPicture(s.view, x, y);
      const [l, t, r, b] = s.view.crop;
      return { p, on: p.x > l * SIZE.width && p.x < r * SIZE.width && p.y > t * SIZE.height && p.y < b * SIZE.height };
    };

    /** The bat catches at a door (layer px). */
    function catchFire(s: Scene, at: Point): void {
      if (show.at !== null) return;
      const p = toPicture(s.view, at.x, at.y);

      picture?.enter(p.x, p.y);
      light(show, clock);
    }

    /** Fire touches the trail at `x, y`. */
    function touchLine(x: number, y: number, within: number): boolean {
      if (!line || show.at !== null || Number.isFinite(gateAt)) return false;
      const near = nearestNode(line, x, y);
      if (near.far > within) return false;
      runners = [];
      gateAt = setFire(line, near.i, clock, rng);
      return true;
    }

    /** The flare rolls off the letters onto the trail under them, near `x`. */
    function dropAt(s: Scene, x: number): void {
      if (!flare || !line) return;
      untouched = false;
      const tip = tipOf(flare, s.seat.length);
      const under = s.ink.top + s.ink.height + 6;
      const i = nearestNode(line, Math.min(x, tip.x + 2), under).i;
      toss(flare, { x: line.at[i * 2], y: line.at[i * 2 + 1] }, s.seat, 0, s.phone ? 7 : 13);
    }

    /** The flare flies: onto the trail, or into the picture where it was asked to go. */
    function throwAt(s: Scene, x: number, y: number): void {
      if (!flare || !line) return;
      untouched = false;
      const { p, on } = inPicture(s, x, y);
      const bat = on && contains(BAT, p.x, p.y) && !contains(MAN, p.x, p.y);
      if (bat || (on && p.x > 420 && !s.text.some((r) => x < r.left + r.width))) {
        let best = { x, y };
        if (!bat) best = DOORS.map(([dx, dy]) => fromPicture(s.view, dx, dy)).reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
        toss(flare, best, s.seat, 1, 46 + 0.16 * Math.abs(best.x - flare.x));
        return;
      }
      dropAt(s, x);
    }

    function landed(s: Scene): void {
      if (!flare) return;
      const tip = tipOf(flare, s.seat.length);
      for (let i = 0; i < 26; i++) sparks.push(spark(rng, "spit", tip.x, tip.y - 2, between(rng, -210, 210), between(rng, -250, -20)));
      if (!touchLine(tip.x, tip.y, 26)) {
        catchFire(s, tip);
        setMode(flare, "none");
        flare.since = 0;
      }
    }

    /** What the burning things pour into the air. */
    function feed(s: Scene, dt: number): void {
      count = 0;
      if (hand && stir > 14) {
        const p = api.pointer();
        if (p) add(p.x, p.y, 34, 34, 0, 0, 0, clamp(p.vx, -700, 700) * 0.7, clamp(p.vy, -700, 700) * 0.7, 0.55);
      }
      stir *= Math.exp(-dt * 7);
      const f = flare;
      if (f && f.power > 0.03 && f.mode !== "none") {
        const k = s.seat.width / 14;
        const tip = tipOf(f, s.seat.length, 0.5);
        const spit = 0.8 + 0.35 * Math.sin(clock * 37) * Math.sin(clock * 11.3) + 0.25 * (rng() - 0.5);
        const [dx, dy] = [Math.cos(f.a), Math.sin(f.a)];
        const jet = 330 * spit;
        for (let i = 0; i < 5; i++) {
          const far = (1 + i * 5.6 * spit) * k;
          const r = (7.6 - i * 0.75) * k;
          const heat = f.power * (1.4 - i * 0.16) * spit;
          add(tip.x + dx * far, tip.y + dy * far + between(rng, -1, 1), r, r, heat, 0.32 * f.power, heat, dx * jet, dy * jet - 34, 0.6);
        }
        if (rng() < (s.phone ? 14 : 24) * dt * f.power) {
          const n = rng() < 0.22 ? 5 : 1;
          for (let i = 0; i < n; i++) {
            const a = f.a + between(rng, -0.75, 0.75);
            const v = between(rng, 60, 300) * k;
            sparks.push(spark(rng, "spit", tip.x + dx * 3, tip.y + dy * 3, Math.cos(a) * v, Math.sin(a) * v - 40));
          }
        }
      }
      const l = line;
      if (!l) return;
      const deep = s.phone ? 0.52 : 1;
      for (let i = 0; i < l.n; i++) {
        let k = burning(l, i, clock);
        for (const r of runners) k = Math.max(k, runnerAt(r, i, clock));
        if (k < 0.04) continue;
        // Uneven: some spots roar, some only lick.
        const gust = 0.5 + 0.5 * Math.sin(clock * 3.7 + i * 0.29) * Math.sin(clock * 2.3 - i * 0.113 + 1);
        const lick = k * (0.22 + 1.05 * gust * gust + 0.42 * Math.sin(clock * 9 + i * 1.7) * Math.sin(clock * 5.3 + i * 0.61) + 0.3 * (rng() - 0.4));
        if (lick < 0.12) continue;
        const [x, y] = [l.at[i * 2], l.at[i * 2 + 1]];
        const r = (4.2 + 4.4 * lick) * deep;
        add(x, y - 1.5, r * 1.1, r * (1 + 0.5 * lick), 0.36 + 1.05 * lick, 0.05, 0, 0, -190 * lick * deep, 0.35);
        if (rng() < 1.5 * dt * k) sparks.push(spark(rng, "ember", x, y - 8, between(rng, -14, 14), between(rng, -150, -60)));
      }
    }

    /** Embers off the burning bat, drops of fuel off its lower edge, snow over it all. */
    function weather(s: Scene, dt: number): void {
      const u = show.at === null ? 0 : clock - show.at;
      const scale = s.view.scale;
      if (show.at !== null && now.burn > 0.02) {
        const many = (s.phone ? 9 : 22) * now.burn * smoothstep(0.2, 1.4, u) * (1 + 5 * now.flash);
        for (let i = many * dt + rng(); i > 1; i--) {
          const [x, y] = DOORS[Math.floor(rng() * DOORS.length)];
          const p = fromPicture(s.view, x, y);
          sparks.push(spark(rng, "ember", p.x, p.y, between(rng, -30, 30) * (1 + 4 * now.flash), between(rng, -120, -20) * (1 + 1.6 * now.flash)));
        }
        if (rng() < 1.1 * dt * now.burn) {
          const [x, y] = DOORS[Math.floor(rng() * DOORS.length)];
          if (y > 440) {
            const p = fromPicture(s.view, x, y);
            sparks.push(spark(rng, "drop", p.x, p.y, 0, 20, { floor: p.y + 110 * scale + 60 * rng() }));
          }
        }
      }
      if (now.snow > 0.02) {
        const most = s.phone ? 70 : 210;
        const have = sparks.reduce((n, p) => n + (p.kind === "flake" ? 1 : 0), 0);
        for (let i = have; i < most * now.snow; i++) sparks.push(spark(rng, "flake", rng() * s.hero.width, have < 8 ? rng() * s.hero.height * 0.8 : -8 - rng() * 60, 0, 0, { floor: s.hero.height + 6 }));
        for (const p of sparks) if (p.kind === "flake" && !p.vy) p.vy = 20 + p.r * 15;
      } else if (sparks.length && sparks[0].kind === "flake") for (const p of sparks) if (p.kind === "flake") p.life = 0;
      const born: Spark[] = [];
      stepSparks(sparks, dt, (p) => {
        if (p.kind !== "drop") return;
        for (let i = 0; i < 4; i++) born.push(spark(rng, "spit", p.x, p.floor - 1, between(rng, -70, 70), between(rng, -110, -20)));
        // A drop of the flare's slag on the trail: a small flame gets a little way towards the bat.
        if (p.seed === -1) startRunner(p.x, p.y);
      });
      sparks.push(...born);
      if (sparks.length > MAX_DOTS) sparks.splice(0, sparks.length - MAX_DOTS);
    }

    function startRunner(x: number, y: number): void {
      if (!line || show.at !== null) return;
      const { i } = nearestNode(line, x, y);
      const dir = line.gate >= i ? 1 : -1;
      const way = Math.abs(line.gate - i);
      runners.push({ from: i, dir, at: clock, reach: Math.min(way * 0.8, between(rng, 12, 26)) });
      if (rng() < 0.6) runners.push({ from: i, dir: dir > 0 ? -1 : 1, at: clock, reach: between(rng, 8, 20) });
    }

    function simulate(s: Scene, dt: number): void {
      clock += dt;
      if (settle(show, clock) && line) {
        refill(line, rng);
        gateAt = Infinity;
        nextSpark = clock + 3;
      }
      now = batAt(show, clock);
      const p = api.pointer();
      const f = flare;
      if (f) {
        if (stepFlare(f, dt, s.seat, p)) landed(s);
        if (f.mode === "down") {
          f.power = 1 - smoothstep(4.5, 6.5, f.since);
          f.alpha = 1 - smoothstep(6.5, 8, f.since);
          if (f.since > 8) setMode(f, "none");
        } else if (f.mode === "none") {
          f.alpha = 0;
          f.power = 0;
          if (wantsFlare(show, clock) && f.since > 1) {
            flare = { ...newFlare(s.seat), alpha: 0, power: 0 };
          }
        } else if (f.power < 1) {
          // A new one is struck: a spit of white, then it burns.
          if (f.power <= 0) for (let i = 0; i < 14; i++) sparks.push(spark(rng, "spit", ...struck(s), between(rng, -60, 240), between(rng, -160, 60)));
          f.power = Math.min(1, f.power + dt * 1.6);
        }
        if (f.mode === "held") {
          const tip = tipOf(f, s.seat.length);
          if (touchLine(tip.x, tip.y, 9)) letGo(s, tip);
          else {
            const { p: q, on } = inPicture(s, tip.x, tip.y);
            if (on && show.at === null && contains(BAT, q.x, q.y) && !contains(MAN, q.x, q.y)) {
              catchFire(s, tip);
              letGo(s, tip);
            }
          }
        }
      }
      if (clock >= gateAt && line) {
        catchFire(s, line.door);
        gateAt = Infinity;
      }
      runners = runners.filter((r) => !runnerDone(r, clock));
      if (!quiet && f?.mode === "rest" && f.power >= 1 && show.at === null && !Number.isFinite(gateAt) && line) {
        if (params.alone > 0 && untouched && clock > params.alone) dropAt(s, Infinity);
        else if (params.sparks > 0 && clock > nextSpark) {
          nextSpark = clock + params.sparks * between(rng, 0.55, 1.7);
          const tip = tipOf(f, s.seat.length);
          const node = nearestNode(line, tip.x, tip.y + 60).i;
          sparks.push(spark(rng, "drop", tip.x, tip.y + 2, 4, 10, { floor: line.at[node * 2 + 1], seed: -1, r: s.phone ? 1.3 : 1.8 }));
        }
      }
      feed(s, dt);
      weather(s, dt);
    }
    const struck = (s: Scene): [number, number] => {
      const t = tipOf(s.seat, s.seat.length);
      return [t.x, t.y];
    };

    /** It caught while he held it: the flare falls out of the hand there. */
    function letGo(s: Scene, tip: Point): void {
      if (!flare) return;
      pressed = null;
      toss(flare, { x: tip.x, y: tip.y + 3 }, s.seat, 0, 2);
      if (show.at !== null) setMode(flare, "none");
    }

    const busy = () => show.at !== null || Number.isFinite(gateAt) || runners.length > 0 || flare?.mode === "held" || flare?.mode === "thrown" || (flare !== null && flare.power < 1) || stir > 30 || (line !== null && lineBusy(line, clock)) || sparks.some((p) => p.kind === "drop");

    function draw(s: Scene, dt: number, whole: boolean): void {
      if (!overlay || !flare) return;
      const f = flare;
      const tip = tipOf(f, s.seat.length, 0.53);
      const lit = f.power * f.alpha * (0.86 + 0.2 * Math.sin(clock * 31) * Math.sin(clock * 12.7));
      const beat = 0.92 + 0.1 * Math.sin(clock * 7.3) + 0.07 * Math.sin(clock * 17.1 + 1);
      const lamp = (clamp(now.fill / 1500, 0, 1) * now.burn * 0.62 + now.flash * 0.9 + 0.05 * (now.ember - 0.35)) * beat;
      const heart = fromPicture(s.view, HEART.x, HEART.y);
      const reach = 560 * s.view.scale;
      if (whole && picture) {
        const q = toPicture(s.view, tip.x, tip.y);
        const shake = now.flash * now.flash * 5;
        picture.draw({
          ...now,
          time: clock % 900,
          dt,
          alive: show.at !== null,
          crop: s.view.crop,
          shake: [shake * Math.sin(clock * 67), shake * Math.sin(clock * 79 + 1)],
          hand: [q.x, q.y, lit * (f.mode === "held" ? 1.5 : 0.85), (s.phone ? 58 : 92) / s.view.scale],
          tint: PINK,
          calm: s.calm,
        });
      }
      overlay.draw({
        time: clock % 900,
        dt,
        alive: true,
        sources,
        sourceCount: count,
        dots,
        dotCount: writeSparks(sparks, dots, (x, y) => Math.min(1.2, (lamp * 1.5) / (1 + ((x - heart.x) ** 2 + (y - heart.y) ** 2) / reach ** 2)), now.snow),
        body: { x: f.x, y: f.y, a: f.a, length: s.seat.length, width: s.seat.width, power: lit, turn: f.turn, alpha: f.alpha, fire: [1.6 * lamp, 0.8 * lamp, 0.3 * lamp] },
        tip: [tip.x, tip.y, lit],
        bat: [heart.x, heart.y, lamp, reach],
        flash: now.flash,
      });
      if (live) return;
      live = true;
      if (picture) back.show(900);
      front.style.opacity = "1";
      if (!api.reducedMotion) front.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
    }

    /** Reduced motion: the still burns as it was shot; the flare lies by the title, drawn once. */
    function composed(): void {
      const s = api.scene();
      if (disposed || !overlay || overlay.lost || !s) return;
      if (!overlay.ready) {
        poll = window.setTimeout(composed, 80);
        return;
      }
      now = { ...batAt(show, 0), fill: 1500, burn: 1 };
      for (let i = 0; i < 40; i++) {
        clock += 0.03;
        feed(s, 0.03);
        sparks.length = 0;
        if (i < 39) overlay.draw({ time: clock, dt: 0.03, alive: true, sources, sourceCount: count, dots, dotCount: 0, body: { x: 0, y: 0, a: 0, length: 1, width: 1, power: 0, turn: 0, alpha: 0, fire: [0, 0, 0] }, tip: [0, 0, 0], bat: [0, 0, 0, 1], flash: 0 });
      }
      draw(s, 0.03, false);
    }

    const onFlare = (s: Scene, x: number, y: number) => {
      if (!flare || (flare.mode !== "rest" && flare.mode !== "held") || flare.power < 0.6) return false;
      const { length, width } = s.seat;
      const [dx, dy] = [x - flare.x, y - flare.y];
      const along = Math.abs(dx * Math.cos(flare.a) + dy * Math.sin(flare.a));
      const off = Math.abs(dy * Math.cos(flare.a) - dx * Math.sin(flare.a));
      return along < length * 0.5 + (s.phone ? 22 : 26) && off < width * 0.5 + (s.phone ? 26 : 16);
    };
    const onLine = (x: number, y: number) => line !== null && nearestNode(line, x, y).far < 11;
    const onBat = (s: Scene, x: number, y: number) => {
      const { p, on } = inPicture(s, x, y);
      return on && !contains(MAN, p.x, p.y) && contains(BAT, p.x, p.y) && !s.text.some((r) => x > r.left && x < r.left + r.width && y > r.top && y < r.top + r.height);
    };
    const canThrow = () => flare?.mode === "rest" && flare.power >= 0.6 && show.at === null && !Number.isFinite(gateAt);

    return {
      id: "fire-bat",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const found = viewPicture(section, origin, PICTURE, SIZE);
        if (!found || !ledge.ink) return null;
        const { img, view } = found;
        load(img, ledge.phone);
        if (!failed && !api.reducedMotion) back.follow(img);
        const { ink, tops, phone } = ledge;
        const edge = ledge.width - 30;
        const limit = (top: number, bottom: number) => phone ? edge : Math.min(edge, fromPicture(view, manLeft(toPicture(view, 0, top).y, toPicture(view, 0, bottom).y), 0).x - 12);
        const text = [...section.querySelectorAll("blockquote, [data-testid='ratings-bar']")].map((el) => relRect(el.getBoundingClientRect(), origin)).filter((r) => r.width > 4);
        const [a, b] = text[0] ? [toPicture(view, text[0].left, text[0].top), toPicture(view, text[0].left + text[0].width, text[0].top + text[0].height)] : [{ x: 0, y: 0 }, { x: -1, y: 0 }];
        return { view, ink, text, calm: [a.x, a.y, b.x, b.y], phone, seat: seat({ ink, tops, limit, phone }), hero: { width: ledge.width, height: ledge.height } };
      },
      paint: (s, dpr) => {
        back.resize(s.view, SIZE, dpr, 1280 * 720);
        last = 0;
        dress(s, dpr);
      },
      frame: (at) => {
        const s = api.scene();
        if (!s || !picture || !overlay || picture.lost || overlay.lost) return false;
        if (!picture.ready || !overlay.ready) {
          api.wakeIn(60);
          return false;
        }
        const gap = last ? (at - last) / 1000 : BURN_S;
        const inHand = flare?.mode === "held" || flare?.mode === "thrown";
        if (last && gap < (inHand ? 0.012 : BURN_S * 0.9)) return true;
        last = at;
        // A long sleep (off screen, hidden tab) does not fast-forward the fire.
        const dt = Math.min(gap, 0.06);
        simulate(s, dt);
        const going = busy();
        draw(s, dt, going || !live || ticks++ % PICTURE_EVERY === 0);
        if (going) return true;
        api.wakeIn(REST_MS);
        return false;
      },
      still: () => composed(),
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const { x, y, length, width } = s.seat;
        return { left: x - length / 2, top: y - width / 2 - 3, width: length, height: width + 6 };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.seat.x, y: s.seat.y };
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s || !live) return null;
        if (onFlare(s, x, y)) return "grab";
        return onLine(x, y) || onBat(s, x, y) ? "pointer" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !live) return false;
        hand = p.x > 0 && p.y > 0 && p.x < s.hero.width && p.y < s.hero.height ? p : null;
        if (!hand) return false;
        const speed = Math.hypot(p.vx, p.vy);
        const near = Math.min(flare ? Math.hypot(p.x - flare.x, p.y - flare.y) : 999, line && lineBusy(line, clock) ? nearestNode(line, p.x, p.y).far : 999);
        if (near < 150) stir = Math.max(stir, Math.min(120, speed));
        return stir > 30;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !live || !flare || flare.mode !== "rest" || !onFlare(s, x, y)) return false;
        pressed = { x, y };
        wander = 0;
        untouched = false;
        return true;
      },
      onDrag: (p) => {
        if (!flare || !pressed) return;
        wander = Math.max(wander, Math.hypot(p.x - pressed.x, p.y - pressed.y));
        if (wander > 6 && flare.mode === "rest") setMode(flare, "held");
      },
      onRelease: () => {
        const s = api.scene();
        if (!flare || !s || flare.mode !== "held") {
          pressed = null;
          return;
        }
        pressed = null;
        // A finger that only began to scroll the page puts it back; anything else drops it, and it finds the fuel.
        if (wander < 26) {
          setMode(flare, "rest");
          return;
        }
        const tip = tipOf(flare, s.seat.length);
        if (line) throwAt(s, tip.x, tip.y);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !live) return false;
        if (canThrow()) {
          if (onFlare(s, x, y)) dropAt(s, Infinity);
          else if (onLine(x, y)) dropAt(s, x);
          else if (onBat(s, x, y)) throwAt(s, x, y);
          else return false;
          return true;
        }
        if (now.burn > 0.2 && onBat(s, x, y)) {
          // Poke the fire: it spits.
          for (let i = 0; i < 34; i++) sparks.push(spark(rng, "ember", x, y, between(rng, -190, 190), between(rng, -260, 30)));
          return true;
        }
        return false;
      },
      force: Object.fromEntries(
        [1, 2, 3].map((go) => [
          `go${go}`,
          () => {
            const s = api.scene();
            if (!s || !line) return;
            show.go = go - 1;
            show.at = null;
            catchFire(s, line.door);
            api.wake();
          },
        ]),
      ),
      dispose: () => {
        disposed = true;
        window.clearTimeout(poll);
        picture?.dispose();
        overlay?.dispose();
        back.remove();
        front.remove();
      },
    };
  });
}
