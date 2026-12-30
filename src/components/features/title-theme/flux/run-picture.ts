/**
 * Back to the Future's still, alive: the light the camera caught keeps running. Pulses follow the
 * curves over the bodywork and leave them as sparks, the fire burns and throws embers, the smoke
 * drifts. The box beside the title sends every beat of it (`FluxLink`), and when it fires, a surge
 * runs through all of it. The visitor's pointer draws the sparks; holding gathers the light, letting
 * go releases it. The car stays the photograph.
 *
 * Runs at 30 pictures a second while nothing happens and at the screen's own rate when something does.
 */
import {
  clamp, createPictureCanvas, createRng, devQuery, heroControls, loadReadableCopy, logoInkBox, measureLogo, rectContains, relRect, runProp,
  toPicture, viewPicture, type PictureView, type PointerSample, type Rect,
} from "../kit";
import { whenPainted } from "../kit/link";
import { measureFluxScene } from "./layout";
import type { FluxParams } from "./params";
import { createLetters } from "./picture-letters";
import {
  beat, createLight, GATHER_ARC, isLively, LANE_COUNT, powerOf, release, stepLight, surgeHeads, wonderAt, type Light, type Way,
} from "./picture-light";
import { buildRibbons, LAMP, PICTURE, SIZE } from "./picture-map";
import { add, addEmber, hangAll, MAX_SPARKS, SPARK, stepSparks, throwSparks, writeSparks, type Spark } from "./picture-sparks";
import { createPictureStage, type PictureStage } from "./picture-stage";

/** What the box tells the picture. */
export interface FluxLink {
  /** Its three lights met in the hub: `strength` 0.3 (racing) .. 1.4 (a tap). */
  beat?: (strength: number) => void;
  /** It fired. */
  fire?: () => void;
}

interface PictureScene {
  view: PictureView;
  phone: boolean;
  /** The picture's box, the hero's text and buttons, the box: where a press is (not) the picture's. */
  box: Rect;
  keep: Rect[];
  logo: Rect | null;
}

const REST_STEP = 1 / 30;

export function runPicture(host: HTMLElement, layer: HTMLElement, link: FluxLink, params: FluxParams): () => void {
  const seed = Number(devQuery()?.get("fluxSeed") ?? 88);
  return runProp<PictureScene>(host, (api) => {
    const rng = createRng(seed);
    const ribbons = buildRibbons();
    const laneEnds = ribbons.ends.map((e) => e.arc);
    const picture = createPictureCanvas();
    const letters = createLetters(host);
    const light: Light = createLight();
    const sparks: Spark[] = [];
    const sparkData = new Float32Array(MAX_SPARKS * SPARK);
    const laneData = new Float32Array(LANE_COUNT * 4);
    const glow = new Float32Array(8);
    let stage: PictureStage | null = null;
    let img: HTMLImageElement | null = null;
    let wanted = "";
    let live = false;
    let disposed = false;
    let poll = 0;
    let cancel = () => {};
    /** Real seconds, and the seconds the fire has lived (it can stand still). */
    let clock = 0;
    let burning = 0;
    let waiting = 0;
    let flowDue = 0;
    let shed = 0;
    let embers = 0;
    let goes = 0;
    let scrolled = false;
    let logoImage: HTMLImageElement | null = null;
    let logoAsked: HTMLImageElement | null = null;
    /** The visitor's stroke as wind, picture pixels a second; dies down on its own. */
    const wind = { x: 0, y: 0, vx: 0, vy: 0 };

    function load(from: HTMLImageElement): void {
      const src = from.currentSrc || from.src;
      if (src === wanted) return;
      wanted = src;
      void loadReadableCopy(from, "flux").then(async (copy) => {
        if (!copy) return;
        const bitmap = await createImageBitmap(copy).catch(() => null);
        if (disposed || stage || wanted !== src) return;
        cancel = whenPainted(() => {
          stage = createPictureStage(picture.el, bitmap ?? copy, ribbons);
          wait();
        });
      });
    }

    /** Until the shaders are linked and everything is on the GPU: ask now and then, never wait for it. */
    function wait(): void {
      window.clearTimeout(poll);
      if (disposed || !stage || stage.lost) return;
      if (!stage.ready) {
        poll = window.setTimeout(wait, 70);
        return;
      }
      live = true;
      if (api.reducedMotion) compose();
      draw();
      picture.show(700);
      api.wake();
    }

    /** Reduced motion: one held picture, light half way along two of the curves. */
    function compose(): void {
      light.pulses = [
        { lane: 4, arc: 760, speed: 0, power: 0.8, wait: 0 },
        { lane: 0, arc: 560, speed: 0, power: 0.7, wait: 0 },
      ];
    }

    function run(dt: number): void {
      if (!stage) return;
      const s = api.scene();
      clock += dt;
      const wonder = wonderAt(light.wonder);
      const lift = Math.max(0.6, Math.min(1.7, light.fire));

      const gone = stepLight(light, dt, laneEnds);
      for (const p of gone.lanes) throwSparks(sparks, rng, ribbons.ends[p.lane], 2 + Math.floor(rng() * 3 * p.power + p.power), 330 + 210 * p.power, 0.1, 0.45);
      if (gone.surge) arrive(gone.surge.way, gone.surge.power);

      // Embers: a few at rest, a cloud after a surge.
      embers += dt * wonder.time * (light.held ? 0.6 : 2.4 + 46 * light.kick);
      while (embers >= 1) {
        embers -= 1;
        addEmber(sparks, rng, lift);
      }

      const p = api.pointer();
      const hand = s && p && !scrolled ? toPicture(s.view, p.x, p.y) : null;
      const inside = !!s && !!p && !!hand && inPicture(s, p.x, p.y);
      const idle = p ? (performance.now() - p.movedAt) / 1000 : 9;
      const pull = light.held ? 1 : inside ? 1 - clamp((idle - 0.25) / 0.7, 0, 1) : 0;
      const scale = s ? s.view.scale : 1;
      const [vx, vy] = p && idle < 0.09 ? [p.vx / scale, p.vy / scale] : [0, 0];
      if (hand && inside) draws(hand, vx, vy, dt);
      const ease = 1 - Math.exp(-dt / (idle < 0.09 && inside ? 0.05 : 0.42));
      if (hand && inside) [wind.x, wind.y] = [hand.x, hand.y];
      wind.vx += ((inside ? clamp(vx * 0.32, -520, 520) : 0) - wind.vx) * ease;
      wind.vy += ((inside ? clamp(vy * 0.26, -380, 380) : 0) - wind.vy) * ease;

      stepSparks(sparks, dt, {
        hand: hand && pull > 0 ? { x: hand.x, y: hand.y, vx, vy, pull: light.held ? 0.55 + 0.6 * light.charge : pull } : null,
        time: wonder.time, clock, hang: light.wonder >= 0 && light.wonder < 5.4,
      });
      if (light.wonder >= 0.62 && light.wonder - dt < 0.62) hangAll(sparks, rng, { x0: 420, x1: 1890, y0: 30, y1: 330 });

      const flowing = dt * wonder.time;
      burning += flowing;
      flowDue += flowing;
      // The fire's own step is fixed, so it burns the same at every frame rate.
      for (let i = 0; i < 2 && flowDue >= REST_STEP - 0.002; i++) {
        flowDue -= REST_STEP;
        const force = light.roll.force;
        // Held: the fire is drawn back towards the car.
        const drawn = light.charge;
        stage.flow({
          dt: REST_STEP, time: burning, fire: light.fire, kick: light.kick,
          wind: drawn > 0 ? [1560, 660, -150 * drawn, 60 * drawn] : [wind.x, wind.y, wind.vx, wind.vy],
          roll: [light.roll.x, 640, 95, 620 * force],
        });
      }
      flowDue = Math.min(flowDue, REST_STEP);
    }

    /** Sparks the moving hand strikes out of the picture. */
    function draws(hand: { x: number; y: number }, vx: number, vy: number, dt: number): void {
      const speed = Math.hypot(vx, vy);
      if (speed < 160) return;
      shed += Math.min(light.held ? 150 : 170, speed * 0.11) * dt;
      while (shed >= 1) {
        shed -= 1;
        const back = rng() * dt * 1.6;
        add(sparks, {
          x: hand.x - vx * back + (rng() - 0.5) * 18, y: hand.y - vy * back + (rng() - 0.5) * 18,
          vx: vx * (0.1 + 0.42 * rng()) + (rng() - 0.5) * 210, vy: vy * (0.1 + 0.42 * rng()) + (rng() - 0.65) * 210,
          heat: warmth(hand.x, hand.y), life: 0.55 + rng() * rng() * 1.3, size: 1.5 + rng() * 1.5,
        }, rng);
      }
    }

    /** What the light set loose at the ends of the curves. */
    function arrive(way: Way, power: number): void {
      if (way !== 1) {
        ribbons.ends.forEach((e, i) => throwSparks(sparks, rng, e, Math.round((i > 9 ? 3 : 5) + 6 * power), 520 + 560 * power, 0.12, 0.6));
        throwSparks(sparks, rng, { x: 1370, y: 650, dx: 0.75, dy: -0.66 }, Math.round(12 + 30 * power), 640 + 420 * power, 1, 0.8);
      }
      if (way !== 0) {
        const n = Math.round(20 + 34 * power);
        throwSparks(sparks, rng, { x: LAMP.x + 6, y: LAMP.y - 6, dx: -0.75, dy: -0.66 }, n, 460 + 420 * power, 0, 1.9);
      }
      if (light.sinceFlash === 0) letters.light(power * (way === 1 ? 0.8 : 1));
    }

    function draw(): void {
      const s = api.scene();
      if (!s || !stage || !live) return;
      laneData.fill(0);
      let [gx, gy, sum] = [0, 0, 0];
      for (const p of light.pulses) {
        if (p.wait > 0) continue;
        laneData[p.lane * 4] = p.arc;
        laneData[p.lane * 4 + 1] = p.power;
        if (p.arc < 0 || p.arc > laneEnds[p.lane]) continue;
        const at = ribbons.at(p.lane, p.arc);
        gx += at.x * p.power;
        gy += at.y * p.power;
        sum += p.power;
      }
      glow.fill(0);
      let tail = 210;
      const surge = light.surge;
      if (surge) {
        const heads = surgeHeads(surge);
        const power = 0.85 + 1.0 * surge.power;
        tail = 260 + 330 * surge.power;
        for (let i = 0; i < LANE_COUNT; i++) {
          // Each lane a little ahead of or behind its neighbours.
          const lag = ((i * 0.618) % 1) * 90 - 45;
          if (heads.right !== null) laneData.set([heads.right + lag, power], i * 4 + 2);
          if (heads.left !== null) laneData.set([heads.left + lag, -power], heads.right === null ? i * 4 + 2 : i * 4);
        }
        [heads.right, heads.left].forEach((arc, k) => {
          if (arc === null) return;
          const at = ribbons.at(4, arc);
          const past = Math.max(0, k ? -arc : arc - 1100) / 260;
          glow.set([at.x, at.y, surge.power * 1.1 * Math.max(0, 1 - past), 0], k * 4);
        });
      } else if (sum > 0) glow.set([gx / sum, gy / sum, Math.min(0.42, sum * 0.2), 0]);
      if (light.charge > 0) {
        const at = ribbons.at(4, GATHER_ARC);
        glow.set([at.x, at.y, light.charge * 0.75, 0], 4);
      }
      const w = wonderAt(light.wonder);
      stage.draw({
        crop: s.view.crop,
        now: [burning, clock, light.fire, light.flash],
        sky: [w.open, w.wet, light.charge, 0],
        glow, lanes: laneData, gather: [light.charge, clock, 170, tail],
        ribbons: surge !== null || light.pulses.length > 0 || light.charge > 0,
        sparks: sparkData, sparkCount: writeSparks(sparks, clock, sparkData),
      });
    }

    const inPicture = (s: PictureScene, x: number, y: number) => live && rectContains(s.box, x, y) && !s.keep.some((r) => rectContains(r, x, y));

    /** True when a surge of its own started. */
    function letGo(way: Way, power: number): boolean {
      if (!live) return false;
      if (light.wonder < 0) return release(light, way, power);
      // The third go is still on: more light runs, the sky stays as it is.
      beat(light, 1.4, rng);
      return false;
    }

    link.beat = (strength) => {
      if (!live || light.held || light.surge || !api.running()) return;
      beat(light, strength, rng);
      api.wake();
    };
    link.fire = () => {
      if (!api.running()) return;
      letGo(0, 1);
      api.wake();
    };

    const cancelled = () => {
      scrolled = true;
    };
    const keepHold = (e: Event) => {
      if (light.held) e.preventDefault();
    };
    window.addEventListener("pointercancel", cancelled, { capture: true, passive: true });
    window.addEventListener("contextmenu", keepHold);

    return {
      id: "flux-picture",
      place(ledge, section, origin) {
        const found = viewPicture(section, origin, PICTURE, SIZE);
        if (!found) {
          picture.el.remove();
          return null;
        }
        img = found.img;
        picture.follow(found.img);
        const { view } = found;
        const [u0, v0, u1, v1] = view.crop;
        const box = {
          left: view.x + u0 * SIZE.width * view.scale, top: view.y + v0 * SIZE.height * view.scale,
          width: (u1 - u0) * SIZE.width * view.scale, height: (v1 - v0) * SIZE.height * view.scale,
        };
        const at = measureFluxScene(layer, section, params);
        const pad = 14;
        const keep: Rect[] = [{ left: at.boxLeft - pad, top: at.boxTop - pad, width: at.W + 2 * pad, height: at.S + 2 * pad }];
        for (const el of section.querySelectorAll("blockquote, [data-testid='ratings-bar']")) keep.push(relRect(el.getBoundingClientRect(), origin));
        for (const c of heroControls(section, layer, origin)) keep.push({ left: c.left, top: c.top, width: c.width, height: c.height });
        const logo = measureLogo(section, origin);
        if (logo) keep.push(logo);
        const shown = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
        if (shown && shown.naturalWidth > 0 && logo) {
          const ink = logoInkBox(shown, logo);
          if (logoImage) letters.place(ink, logoImage, Math.min(2, window.devicePixelRatio || 1), ledge.phone ? "above" : "right");
          else if (logoAsked !== shown && !api.reducedMotion) {
            logoAsked = shown;
            void loadReadableCopy(shown, "flux").then((copy) => {
              if (!copy || disposed) return;
              logoImage = copy;
              letters.place(ink, copy, Math.min(2, window.devicePixelRatio || 1), ledge.phone ? "above" : "right");
            });
          }
        }
        return { view, phone: ledge.phone, box, keep, logo };
      },
      paint(s, dpr) {
        picture.resize(s.view, SIZE, dpr, 1280 * 720);
        if (img) load(img);
        if (live) draw();
      },
      frame(_now, dt) {
        if (!live) return false;
        if (dt <= 0) {
          draw();
          return true;
        }
        waiting += dt;
        const p = api.pointer();
        const played = p !== null && performance.now() - p.movedAt < 900;
        // Nothing going on: every other frame of the screen is enough.
        if (!isLively(light) && !played && waiting < REST_STEP - 0.004) return true;
        const step = Math.min(0.05, waiting);
        waiting = 0;
        run(step);
        draw();
        return true;
      },
      still() {
        if (live) draw();
      },
      box: () => api.scene()?.box ?? null,
      cursor: (x, y) => {
        const s = api.scene();
        return s && inPicture(s, x, y) ? "pointer" : null;
      },
      onPointer: (p: PointerSample) => {
        scrolled = false;
        const s = api.scene();
        return !!s && inPicture(s, p.x, p.y);
      },
      onPress(x, y) {
        const s = api.scene();
        if (!s || !inPicture(s, x, y) || light.wonder >= 0) return false;
        scrolled = false;
        light.held = true;
        return true;
      },
      onRelease() {
        if (!light.held) return;
        light.held = false;
        // The finger went on to scroll the page: the light just sinks back.
        if (scrolled) return;
        // A tap swallowed by the last surge does not count as a go.
        if (letGo((goes % 3) as Way, powerOf(light.charge))) goes++;
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.view.x + 1090 * s.view.scale, y: s.view.y + 330 * s.view.scale };
      },
      force: {
        fire: () => void letGo(0, 1),
        second: () => void letGo(1, 1),
        third: () => void letGo(2, 1),
        hold: () => {
          light.held = true;
        },
        free: () => {
          if (light.held) letGo(0, powerOf(light.charge));
        },
      },
      dispose() {
        disposed = true;
        cancel();
        window.clearTimeout(poll);
        window.removeEventListener("pointercancel", cancelled, { capture: true });
        window.removeEventListener("contextmenu", keepHold);
        link.beat = undefined;
        link.fire = undefined;
        stage?.dispose();
        letters.dispose();
        picture.remove();
      },
    };

    /** What the light is like where the hand is: the lamp's side cold, the fire's side hot. */
    function warmth(x: number, y: number): number {
      return clamp((x - 1180) / 260, 0, 1) * clamp((y - 330) / 180, 0.15, 1);
    }
  });
}

