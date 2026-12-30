import { clamp, createRng, devQuery, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, readAlpha, runProp, sizeGlCanvas } from "../kit";
import { drawArc, newArc, reachFor, type Arc, type ArcWorld, type Slot } from "./arcs";
import { paintBody } from "./body";
import { traceLoops, type Loop } from "./contour";
import { LETTERS, newDash, stepDash, TRAIL, type Dash } from "./dash";
import { dragHold, drawHold, drawnLine, startHold, type Hold } from "./hold";
import type { SpeedForceParams } from "./params";
import { buildPath, type RunPath } from "./path";
import { createRenderer, type Body, type Frame, type Renderer } from "./renderer";
import { inPlay, LOGO_BOLT, measureScene, type Scene } from "./scene";
import { createSegments, cutSegments, pasteSegments } from "./segments";
import { addSparks, layTrail, stepSparks, type Spark } from "./trails";

export interface SpeedForceParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  params: SpeedForceParams;
}
const SLOTS: readonly Slot[] = ["suit", "arm", "trail", "left", "right", "ear"];

export function runSpeedForce({ layer, canvas, params }: SpeedForceParts): () => void {
  const query = devQuery();
  const rng = createRng(Number(query?.get("speedSeed")) || randomSeed());
  return runProp<Scene>(layer, (api) => {
    const live = createSegments(7000);
    const arcs = new Map<Slot, Arc>();
    const sparks: Spark[] = [];
    let gl: Renderer | null = null;
    let path: RunPath | null = null;
    let world: ArcWorld | null = null;
    let loops: Loop[] = [];
    let loopsFor = "";
    let sent = "";
    let clock = 0;
    let drawnAt = 0;
    let nextBurst = 0;
    let dash: Dash | null = null;
    let runs = 0;
    let hold: Hold | null = null;
    let charge = 0;
    let salt = 1;
    let saltAt = 0;
    let auto = 0;
    const reach = { key: "", near: 0, kept: new Float32Array(0) };
    let touched = false;
    let cancelled = false;

    const go = (p: RunPath, breath?: number) => {
      if (dash && dash.home < 0) return;
      window.clearTimeout(auto);
      touched = true;
      runs++;
      // Every other time somebody is after him.
      dash = newDash(p, runs > 2 && runs % 2 === 1, breath);
      api.wake();
    };
    const runNow = () => {
      if (path) go(path);
    };
    // The browser takes a finger that scrolls: that is not a throw. Heard before the kit's own listener.
    const onCancel = () => {
      cancelled = true;
    };
    window.addEventListener("pointercancel", onCancel, { passive: true });

    const redraw = () => {
      const s = api.scene();
      if (!s) return;
      if (api.reducedMotion) still(s);
      else api.wake();
    };
    const pictures = (s: Scene, section: HTMLElement) => {
      if (!gl) return;
      const logo = heroLogoElement(section);
      const photo = measureBackdrop(section, layer.getBoundingClientRect())?.img;
      const key = `${logo instanceof HTMLImageElement ? logo.currentSrc : ""}|${photo?.currentSrc ?? ""}|${Math.round(s.ink.width)}`;
      if (key === sent) return;
      sent = key;
      const load = (img: HTMLImageElement, use: (copy: HTMLImageElement) => void) =>
        void loadReadableCopy(img, "speed").then((copy) => {
          if (!copy || !gl || key !== sent) return;
          use(copy);
          redraw();
        });
      if (logo instanceof HTMLImageElement) {
        load(logo, (copy) => {
          gl?.setImage("logo", copy);
          if (loopsFor === key) return;
          loopsFor = key;
          const [w, h] = [Math.round(s.ink.width), Math.round(s.ink.height)];
          const alpha = readAlpha(copy, w, h);
          loops = alpha ? traceLoops(alpha, w, h, 30 * s.k + 6) : [];
          if (world) world.loops = loops;
          seedArcs();
        });
      }
      if (photo) load(photo, (copy) => gl?.setImage("still", copy));
    };

    const strikeSlot = (slot: Slot, wait: number, power = 1, more: Partial<Arc> = {}) => {
      const a = world && newArc(slot, world, rng, power);
      if (a) arcs.set(slot, { ...a, ...more, t: -wait, before: wait > 0 ? arcs.get(slot) : undefined });
    };
    /** He and the title are charged from the first picture on: every slot holds an old arc. */
    const seedArcs = () => {
      for (const slot of SLOTS) if (slot !== "ear") strikeSlot(slot, slot === "suit" ? 0 : -2);
    };
    /** One discharge: his emblem, over the suit, then down the trail and into the letters. */
    const burst = () => {
      strikeSlot("ear", 0);
      strikeSlot(rng() < 0.6 ? "suit" : "arm", 0.03);
      if (rng() < 0.7) {
        strikeSlot("trail", 0.2);
        const first: Slot = rng() < 0.5 ? "left" : "right";
        strikeSlot(first, 0.5);
        if (rng() < 0.5) strikeSlot(first === "left" ? "right" : "left", 0.62);
      } else if (rng() < 0.5) strikeSlot("arm", 0.26);
    };
    const alive = (slot: Slot) => {
      const a = arcs.get(slot);
      return !a || a.t < 0 ? 0 : Math.exp(-Math.max(0, a.t - a.life) / 0.12) * Math.min(1, a.t / 0.08) * a.flicker;
    };

    const show = (s: Scene, dt: number, bodies: readonly Body[], more: Partial<Frame> = {}) => {
      gl?.draw({
        live, bodies, trail: { gain: TRAIL, head: 1e6, pulseAt: -999, pulse: 0 }, time: clock, dt, glow: params.glow, letters: LETTERS, dim: 0, haze: 0, wind: [0, 0, 0, 0],
        ear: { ...s.ear, flash: 0.1 }, picture: 1, smear: 0, words: [s.floor, s.words], face: s.face, ...more,
      });
    };
    const still = (s: Scene) => {
      live.n = 0;
      for (const a of arcs.values()) drawArc({ ...a, t: 0.4, speed: 1e5, life: 1, nextStrike: 9 }, live, 0, s.k);
      show(s, 0, [], { ear: { ...s.ear, flash: 0.3 } });
    };

    const stepRun = (s: Scene, d: Dash, home: RunPath, dt: number) => {
      const v = stepDash(d, s, home, live, sparks, rng, dt, clock);
      if (v.arrived) for (const slot of SLOTS) strikeSlot(slot, 0, 1.6, {});
      for (const a of v.hush > 0.02 ? arcs.values() : []) {
        const gain = a.gain;
        a.gain *= v.hush;
        drawArc(a, live, dt, s.k);
        a.gain = gain;
      }
      stepSparks(sparks, live, dt, s.floor - 6 * s.k, s.k);
      show(s, dt, v.bodies, v.frame);
      if (v.over) {
        dash = null;
        nextBurst = 0;
      }
    };
    const stepRest = (s: Scene, now: number, dt: number): boolean => {
      if (!world) return false;
      if (!hold && now >= nextBurst) {
        burst();
        nextBurst = now + 1200 + params.rest * 1000 * (0.4 + 1.1 * rng());
      }
      let busy = false;
      for (const a of arcs.values()) busy = drawArc(a, live, dt, s.k) || busy;
      if (clock > saltAt) {
        saltAt = clock + 0.05;
        salt = Math.floor(rng() * 1e6);
      }
      if (hold) {
        drawnLine(live, hold, clock, s.k);
        charge = drawHold(live, hold, world, dt, clock);
        if (now >= nextBurst) {
          strikeSlot(rng() < 0.5 ? "suit" : "arm", 0, 1.2);
          nextBurst = now + 260 + 240 * rng();
        }
        if (rng() < 0.3) addSparks(sparks, rng, 1, hold.x, hold.y, 0, 0, 170 * s.k);
      } else {
        const p = api.pointer();
        const touch = p ? clamp(1.25 - ((now - p.movedAt) / 1000) * 0.9, 0, 1) : 0;
        if (p && touch > 0) {
          const key = `${salt}|${p.x}|${p.y}`;
          if (key !== reach.key) {
            const from = live.n;
            reach.near = reachFor(live, world, p.x, p.y, salt, clock, 190 * Math.max(0.7, s.k));
            Object.assign(reach, { key, kept: cutSegments(live, from) });
            live.n = from;
          }
          pasteSegments(live, reach.kept, touch * (0.75 + 0.35 * createRng(salt)()), 0);
          busy = busy || reach.near > 0;
        }
        charge = Math.max(0, charge - dt * 4);
      }
      const had = sparks.length > 0;
      stepSparks(sparks, live, dt, s.floor - 6 * s.k, s.k);
      const held = hold ? 0.35 + 0.65 * charge : charge * 0.4;
      const suit = Math.max(alive("suit"), alive("arm"));
      show(s, dt, [], {
        trail: { gain: TRAIL * (1 + 0.35 * alive("trail")) * (1 - 0.45 * held), head: 1e6, pulseAt: -999, pulse: 0 },
        ear: { ...s.ear, flash: 0.1 + 0.3 * alive("ear") + 0.16 * suit + 0.4 * held * (0.7 + 0.4 * createRng(salt)()) },
        picture: 1 + 0.5 * suit + 0.8 * held, letters: LETTERS - 0.14 * held, dim: 0.3 * held,
      });
      return busy || had || hold !== null || charge > 0;
    };

    return {
      id: "speed-force",
      place: measureScene,
      paint: (s, dpr) => {
        gl ??= createRenderer(canvas, redraw);
        if (!gl) return;
        const phone = s.width < 768;
        gl.resize(s.width, s.height, sizeGlCanvas(canvas, s.width, s.height, dpr, phone ? 900_000 : 1_500_000));
        gl.setBoxes(s.ink, s.still);
        path = buildPath(s);
        const trail = createSegments(4000);
        layTrail(trail, path, s.k);
        gl.setTrail(trail);
        world = {
          loops, path, origin: { x: s.ink.left, y: s.ink.top }, bolt: { x: s.ink.left + s.ink.width * LOGO_BOLT.x, y: s.ink.top + s.ink.height * LOGO_BOLT.y },
          ear: s.ear, suit: s.suit, face: s.face, k: s.k,
        };
        gl.setImage("body", paintBody());
        hold = null;
        dash = null;
        seedArcs();
        const section = layer.closest("section");
        if (section) pictures(s, section);
        if (!auto && params.auto > 0 && !api.reducedMotion && query?.get("auto") !== "off") {
          auto = window.setTimeout(() => {
            if (!touched && window.scrollY < 40) runNow();
          }, params.auto * 1000);
        }
      },
      still,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !path || !gl?.ready) return false;
        // At rest and while the air settles half the frames are enough: lightning steps, it does not glide.
        if (!hold && (!dash || dash.home > 0.45) && dt > 0 && now - drawnAt < 30) return true;
        const step = hold || (dash && dash.home <= 0.45) ? dt : clamp((now - drawnAt) / 1000, 0, 0.05);
        drawnAt = now;
        clock += step;
        live.n = 0;
        if (dash) {
          stepRun(s, dash, path, step);
          return true;
        }
        if (stepRest(s, now, step)) return true;
        api.wakeIn(Math.max(60, nextBurst - now));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const top = s.ear.y - s.ear.r;
        const left = Math.max(0, s.ink.left - 20 * s.k);
        return { left, top, width: s.ear.x + s.ear.r - left, height: s.ink.top + s.ink.height - top };
      },
      clickAt: () => world && { ...world.bolt },
      cursor: (x, y) => {
        const s = api.scene();
        return s && inPlay(s, x, y) ? "grab" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        return s !== null && inPlay(s, p.x, p.y);
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !world || !inPlay(s, x, y) || (dash && dash.home < 0)) return false;
        window.clearTimeout(auto);
        touched = true;
        cancelled = false;
        dash = null;
        hold = startHold(world, x, y);
        return true;
      },
      onDrag: (p) => {
        if (hold && world) dragHold(hold, world, p.x, p.y);
      },
      onRelease: () => {
        const s = api.scene();
        const h = hold;
        hold = null;
        if (!h || !s || cancelled) return;
        addSparks(sparks, rng, 10, h.x, h.y, h.vx * 0.2, 0, 240 * s.k);
        if (h.length > 70 * s.k) go(buildPath({ ...s, drawn: h.points }), 0.06);
        else runNow();
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !inPlay(s, x, y)) return false;
        runNow();
        return true;
      },
      onScroll: (dy) => {
        touched = true;
        const s = api.scene();
        if (!s || sparks.length > 24) return false;
        addSparks(sparks, rng, Math.min(5, 1 + Math.abs(dy) / 24), s.ink.left + s.ink.width * rng(), s.ink.top + s.ink.height * 0.9, 0, 0, 70 * s.k);
      },
      force: { run: runNow, burst: () => { nextBurst = 0; api.wake(); } },
      dispose: () => {
        window.clearTimeout(auto);
        window.removeEventListener("pointercancel", onCancel);
        gl?.dispose();
        gl = null;
      },
    };
  });
}
