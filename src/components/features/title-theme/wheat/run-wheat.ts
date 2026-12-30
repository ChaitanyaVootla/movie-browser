/** Runs the wheat: one wind through the photograph's field and ours, the visitor's hand in it, and what a click starts. */
import {
  between, clamp, createPictureCanvas, createRng, devQuery, loadReadableCopy, runProp, sizeGlCanvas, toPicture,
  type PointerSample, type Rect,
} from "../kit";
import { whenPainted } from "../kit/link";
import type { Uniform } from "./gpu";
import { flush, stepFlock, writeFlock, type Flock } from "./birds";
import { measureWheat, type WheatScene } from "./layout";
import { earAt, ridge, SIZE } from "./outline";
import type { WheatParams } from "./params";
import { actOf, SUN_S, sunBand, type Sun } from "./play";
import { MAX_BOXES } from "./shaders";
import { shed, stepSpecks, writeSpecks, type Speck } from "./specks";
import { createFieldStage, createPictureStage, DOT, MAX_BIRDS, MAX_SPECKS, type FieldStage, type PictureStage } from "./stages";
import { plant } from "./stand";
import { patches } from "./strip";
import { blow, burst, composeStill, createSheet, isCalm, kick, stepSheet, type Hand, type Sheet } from "./wind";

/** Nothing above this row of the picture belongs to the field. */
const FIELD_TOP = 382;
const FIRST_GUST_MS = 700;

export function runWheat(layer: HTMLElement, frontClass: string, params: WheatParams): () => void {
  const seed = Number(devQuery()?.get("wheatSeed") ?? 98);
  const alone = devQuery()?.get("wheatWind") !== "off";
  return runProp<WheatScene>(layer, (api) => {
    const rng = createRng(seed);
    const back = createPictureCanvas();
    const front = document.createElement("canvas");
    front.className = frontClass;
    layer.append(front);
    const specks: Speck[] = [];
    const dots = new Float32Array(MAX_SPECKS * DOT);
    const wings = new Float32Array(MAX_BIRDS * DOT);
    let field: FieldStage | null = null;
    let picture: PictureStage | null = null;
    let wanted = "";
    let laid = "";
    let img: HTMLImageElement | null = null;
    let sheet: Sheet | null = null;
    let flock: Flock | null = null;
    let sun: Sun | null = null;
    let answer: { at: number; amp: number } | null = null;
    let held = false;
    let fixed: Record<string, Uniform> = {};
    let clicks = 0;
    let gusts = 0;
    let nextGust = 0;
    let clock = 0;
    let shaken = 0;
    let live = false;
    let fresh = true;
    let disposed = false;
    let poll = 0;
    let cancel = () => {};

    /** The photograph, readable, on both canvases; again when the page shows another copy of it. */
    function load(from: HTMLImageElement): void {
      const src = from.currentSrc || from.src;
      if (src === wanted) return;
      wanted = src;
      void loadReadableCopy(from, "wheat").then((copy) => {
        if (!copy || disposed || wanted !== src || field) return;
        cancel = whenPainted(() => {
          field = createFieldStage(front, copy);
          picture = field && createPictureStage(back.el, copy);
          wait();
        });
      });
    }

    /** Until the shaders are linked: ask now and then, never wait for them. */
    function wait(): void {
      window.clearTimeout(poll);
      if (disposed || !field || !picture || field.lost || picture.lost) return;
      if (!field.ready || !picture.ready) {
        poll = window.setTimeout(wait, 70);
        return;
      }
      live = true;
      lay();
      if (api.reducedMotion) {
        if (sheet) composeStill(sheet);
        draw();
      } else {
        draw();
        nextGust = performance.now() + FIRST_GUST_MS;
        api.wake();
      }
      back.show(420);
      front.style.opacity = "1";
      front.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
    }

    function lay(): void {
      const s = api.scene();
      if (!s || !field || !live) return;
      const key = [s.x0, s.yBot, s.drop, s.phone].map((v) => Math.round(Number(v))).join();
      if (key === laid) return;
      laid = key;
      const own = createRng(seed ^ 0x5bd1e995);
      sheet = createSheet(s.x0, s.x1, s.yBot, s.drop);
      const strip = [s.x0, 400, s.x1, s.yBot] as const;
      field.lay(strip, patches(s.x0, s.yBot, s.drop, own), plant({ x0: s.x0, x1: s.x1, yBot: s.yBot, drop: s.drop }, params.density, own));
    }

    function draw(): void {
      const s = api.scene();
      if (!s || !sheet || !field || !picture || !live) return;
      const [front0, back0, strong] = sunBand(sun);
      const air = { wind: sheet.out, uniforms: { uSun: [front0, back0, strong, s.logo ? 0.72 : 0], uTime: clock }, fixed };
      const [, v0, , v1] = s.view.crop;
      const top = strong > 0 || fresh ? 0 : clamp((FIELD_TOP / SIZE.height - v0) / (v1 - v0), 0, 0.98);
      picture.draw(air, s.view.crop, top);
      fresh = false;
      field.draw(air, { specks: dots, speckCount: writeSpecks(specks, dots), birds: wings, birdCount: writeFlock(flock, s.view.scale, wings) });
    }

    const at = (x: number, y: number) => {
      const s = api.scene();
      return s && toPicture(s.view, x, y);
    };
    const inField = (x: number, y: number) => {
      const s = api.scene();
      const p = at(x, y);
      return !!s && !!p && live && p.x > s.x0 && p.x < s.x1 && p.y > ridge(p.x, s.drop) - 14 && p.y < s.yBot + 10;
    };

    function hand(): Hand | null {
      const s = api.scene();
      const p = api.pointer();
      if (!s || !p || (s.phone && !held) || !inField(p.x, p.y)) return null;
      const q = toPicture(s.view, p.x, p.y);
      const moving = performance.now() - p.movedAt < 90;
      const deep = clamp((q.y - ridge(q.x, s.drop)) / 240, 0, 1);
      const reach = ((s.phone ? 26 : 30) + 24 * deep) * (held ? 1.45 : 1);
      return { x: q.x, y: q.y, vx: moving ? p.vx / s.view.scale : 0, reach: reach / s.view.scale, deep: held };
    }

    /** What the hand shakes loose on its way. */
    function brush(p: PointerSample | null, dt: number): void {
      const s = api.scene();
      if (!s || !p || performance.now() - p.movedAt > 60 || !inField(p.x, p.y) || (s.phone && !held)) return;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed < 170) return;
      shaken += Math.min(held ? 80 : 42, speed * 0.05) * dt;
      const q = toPicture(s.view, p.x, p.y);
      const ear = earAt(q.y - ridge(q.x, s.drop));
      const n = Math.floor(shaken);
      shaken -= n;
      if (n) shed(specks, rng, q.x, q.y, Math.max(18, ear), (p.vx / s.view.scale) * 0.4, (p.vy / s.view.scale) * 0.2, n);
    }

    function click(x: number, y: number, count: number): void {
      const s = api.scene();
      const p = at(x, y);
      if (!s || !p || !sheet || !live) return;
      const act = actOf(count);
      // On the hills or the sky: the gust comes down where the field is nearest.
      const from = { x: clamp(p.x, s.x0 + 20, s.x1 - 20), y: 0 };
      from.y = clamp(p.y, ridge(from.x, s.drop) + 30, s.yBot - 10);
      const ear = Math.max(16, earAt(from.y - ridge(from.x, s.drop)));
      burst(sheet, from.x, from.y, act.gust, rng() * 6);
      kick(sheet, from.x, from.y, ear * 1.6, 5);
      shed(specks, rng, from.x, from.y, ear * 1.5, 0, -90, act.chaff);
      if (act.answer) answer = { at: clock + act.answer, amp: 0.75 };
      if (act.sun) sun = { age: act.birds ? -1.1 : 0, strength: act.sun };
      if (act.birds) startBirds(s, from.x, from.y, ear, act.birds);
      nextGust = Math.max(nextGust, performance.now() + 9000);
      api.wake();
    }

    function startBirds(s: WheatScene, x: number, y: number, ear: number, n: number): void {
      // Never out of him: they sat in the open field beside him.
      const from = x > 730 && x < 900 ? 700 : x >= 900 && x < 1130 ? 1160 : x;
      const seen = Math.max(0, -s.view.x / s.view.scale);
      const end = Math.max(455, seen + 210);
      const path: [number, number][] = from > 1000
        ? [[from - 20, 330], [from - 90, 170], [900, 96], [(900 + end) / 2, 80], [end, 52]]
        : [[from + (from < end ? 40 : -40), Math.min(y - 90, 350)], [from + (end - from) * 0.3 + 90, 235], [from + (end - from) * 0.75 + 130, 150], [end + 60, 92], [end, 50]];
      flock = flush(from, y, clamp(ear, 30, 66) * (s.phone ? 1.5 : 1), n, path, rng);
    }

    const box = (): Rect | null => {
      const s = api.scene();
      if (!s) return null;
      const top = s.view.y + (ridge(s.x0, s.drop) - 20) * s.view.scale;
      return { left: 0, top, width: s.hero.width, height: s.view.y + s.yBot * s.view.scale - top };
    };

    return {
      id: "wheat",
      place(ledge, section, origin) {
        const found = measureWheat(layer, section, origin, { width: ledge.width, height: ledge.height, phone: ledge.phone, logo: ledge.ink });
        if (!found) {
          back.el.remove();
          return null;
        }
        img = found.img;
        back.follow(found.img);
        return found.scene;
      },
      paint(s, dpr) {
        back.resize(s.view, SIZE, dpr, 1280 * 720);
        sizeGlCanvas(front, s.hero.width, s.hero.height, dpr, 1_500_000);
        fresh = true;
        fixed = {
          uView: [s.view.x, s.view.y, s.view.scale, front.width / s.hero.width],
          uField: [s.x0, s.x1, s.yBot, s.drop],
          uLogo: s.logo ?? [-9999, 0, 0, 0],
          uHero: [s.hero.width, s.hero.height],
          uLight: s.light, uFade: s.fade, uFoot: s.foot, uDim: params.dim, uBoxes: boxes(s),
        };
        if (img) load(img);
        lay();
        if (live) draw();
      },
      frame(now, dt) {
        if (!live || !sheet) return false;
        const s = api.scene();
        if (!s) return false;
        if (dt > 0) {
          clock += dt;
          if (alone && now >= nextGust) {
            // Mostly out of the picture into the night, now and then back.
            const back0 = ++gusts % 3 === 0;
            blow(sheet, back0 ? 1 : -1, between(rng, 0.42, 0.62), rng() * 6);
            nextGust = now + params.every * 1000 * between(rng, 0.7, 1.5);
          }
          if (answer && clock >= answer.at) {
            blow(sheet, 1, answer.amp, rng() * 6);
            answer = null;
          }
          brush(api.pointer(), dt);
          stepSheet(sheet, dt, hand(), params.strength);
          if (specks.length) stepSpecks(specks, dt, sheet);
          if (flock && !stepFlock(flock, dt, rng, (b) => {
            if (!sheet) return;
            kick(sheet, b.x, b.y, 34, 4.2);
            shed(specks, rng, b.x, b.y, 26, b.vx, -80, 2);
          })) flock = null;
          if (sun && (sun.age += dt) > SUN_S) {
            sun = null;
            fresh = true;
          }
        }
        draw();
        if (sun || flock || specks.length || answer || !isCalm(sheet)) return true;
        if (alone) api.wakeIn(Math.max(60, nextGust - now));
        return false;
      },
      still() {
        if (live) draw();
      },
      box,
      cursor: (x, y) => (inField(x, y) ? "grab" : null),
      onPointer: (p) => live && (inField(p.x, p.y) || (sheet !== null && !isCalm(sheet))),
      onPress(x, y) {
        if (!inField(x, y)) return false;
        held = true;
        return true;
      },
      onRelease(p) {
        held = false;
        if (!p || !sheet || !p.vx) return;
        // Let go in full swing: the push runs on.
        const q = at(p.x, p.y);
        const s = api.scene();
        if (q && s && performance.now() - p.movedAt < 120 && Math.abs(p.vx) > 500) blow(sheet, p.vx > 0 ? 1 : -1, clamp(Math.abs(p.vx) / 2600, 0.25, 0.7), rng() * 6);
      },
      onClick(x, y) {
        const s = api.scene();
        if (!live || !s || y < 0 || y > s.hero.height || x < 0 || x > s.hero.width) return false;
        click(x, y, ++clicks);
        return true;
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.phone ? s.hero.width * 0.4 : s.view.x > 40 ? s.view.x + 150 * s.view.scale : s.hero.width * 0.4, y: s.view.y + 610 * s.view.scale };
      },
      force: {
        gust: () => {
          if (sheet) blow(sheet, -1, 0.55, 1);
          api.wake();
        },
        third: () => {
          const s = api.scene();
          if (s) click(s.hero.width * 0.42, s.view.y + 610 * s.view.scale, 3);
        },
      },
      dispose() {
        disposed = true;
        cancel();
        window.clearTimeout(poll);
        field?.dispose();
        picture?.dispose();
        back.remove();
        front.remove();
      },
    };
  });
}

/** The text rows as centre and half size; unused ones far away. */
function boxes(s: WheatScene): Float32Array {
  const boxList = new Float32Array(MAX_BOXES * 4);
  s.boxes.forEach((b, i) => boxList.set([b.left + b.width / 2, b.top + b.height / 2, b.width / 2, b.height / 2], i * 4));
  for (let i = s.boxes.length; i < MAX_BOXES; i++) boxList.set([-9999, -9999, 0, 0], i * 4);
  return boxList;
}
