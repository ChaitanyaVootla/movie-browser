/** Runs the dark: the torch in the hand, what slips out of its light, the valves, and the third go. */
import {
  between, clamp, createRng, devQuery, fadeIn, loadReadableCopy, runProp, sizeGlCanvas, whenLinked,
  type Point, type PointerSample,
} from "../kit";
import { createCable, hookOn, letGo, lowest, nearest, pull, shove, stepCable, writeCables, type Cable } from "./cables";
import { beamOf, createTorch, opening, OPENING_S, stepTorch, type Torch } from "./hand";
import type { Scene } from "./layout";
import { measureScene } from "./measure";
import type { DarkDuctParams } from "./params";
import { BIT_FLOATS, createRenderer, MAX_BITS, MAX_TUBE, PROGRAMS, TUBE_FLOATS, type Jet, type Renderer } from "./renderer";
import { createSign } from "./sign";
import { DARK_S, darkness, failing, LAMP_S, puff } from "./story";
import { fling, gather, stepDrops, type Drop } from "./water";

/** The air goes on moving this long after the last push. */
const AIR_S = 4;
/** How long the torch stays where the visitor left it. */
const STAY_MS = 2600;

interface Vent {
  age: number;
  lasts: number;
  strength: number;
}

export function runDarkDuct(layer: HTMLElement, signLayer: HTMLElement, canvasClass: string, params: DarkDuctParams): () => void {
  const seed = Number(devQuery()?.get("dark-ductSeed") ?? 79);
  const alone = devQuery()?.get("dark-ductAlone") !== "off";
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(seed);
    const canvas = document.createElement("canvas");
    canvas.className = canvasClass;
    const over = document.createElement("canvas");
    over.className = canvasClass;
    over.style.opacity = "1";
    layer.append(canvas);
    signLayer.append(over);
    const tubes = new Float32Array(MAX_TUBE * TUBE_FLOATS);
    const bits = new Float32Array(MAX_BITS * BIT_FLOATS);
    const drops: Drop[] = [];
    const sources = new Map<Cable, () => Point>();
    let cables: Cable[] = [];
    let shape = "";
    let renderer: Renderer | null = null;
    let sign: ReturnType<typeof createSign> | null = null;
    let signImg: HTMLImageElement | null = null;
    let wanted = "";
    let live = false;
    let disposed = false;
    let unlink = () => {};
    let dpr = 1;
    let torch: Torch | null = null;
    /** The story's seconds go on while the frames sleep; the air's do not, so the mist never jumps. */
    let clock = 0;
    let flow = 0;
    let sleptAt = 0;
    let begun = 0;
    let held = 0;
    let grip = false;
    /** Where a finger left the light. */
    let left: { at: Point; when: number } | null = null;
    let fled = true;
    let caught: Cable | null = null;
    let lastDrag: Point | null = null;
    let vents: Vent[] = [];
    let turn = 0.35;
    let turnTo = 0.35;
    let lampAt = -99;
    let darkAt = -99;
    let clicks = 0;
    let clickedAt = -9;
    let airUntil = 0;
    let shy = { at: { x: -999, y: 0 }, when: 0 };
    let startle: { at: Point; v: Point; age: number } | null = null;
    let next = { drip: 0, valve: 0, lamp: 0 };

    function load(img: HTMLImageElement): void {
      const src = img.currentSrc || img.src;
      if (src === wanted) return;
      wanted = src;
      void Promise.all([loadReadableCopy(img, "duct"), signImg ? loadReadableCopy(signImg, "duct") : null]).then(([still, letters]) => {
        if (!still || disposed || wanted !== src || renderer) return;
        if (letters) sign = createSign(over, letters);
        unlink();
        unlink = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" }, PROGRAMS, "dark-duct", (gl, ...programs) => {
          renderer = createRenderer(gl, programs, still, letters);
          lay();
          return () => {
            renderer?.dispose();
            renderer = null;
          };
        });
      });
    }

    function lay(): void {
      const s = api.scene();
      if (!s || !renderer) return;
      renderer.place(s, canvas.width, canvas.height, canvas.width / s.hero.width, () => {
        if (disposed) return;
        if (s.logo && sign) sign.place(s.logo, dpr);
        if (!live) {
          live = true;
          begun = clock;
          torch = createTorch(api.reducedMotion ? s.rest : opening(0, s).at);
          next = { drip: 2.2, valve: OPENING_S + 1.6, lamp: params.every * 1.3 };
          canvas.style.opacity = "1";
          fadeIn(canvas);
          fadeIn(over);
        }
        if (api.reducedMotion) draw(0, true);
        else {
          draw(0, false);
          api.wake();
        }
      });
    }

    const age = () => clock - begun;
    const dark = () => clock - darkAt;
    const stir = (seconds = AIR_S) => (airUntil = Math.max(airUntil, clock + seconds));

    /** Where the light should be: the visitor's hand, the first look round, or its resting place. */
    function wish(s: Scene, now: number): Point {
      const p = api.pointer();
      const inside = p && p.y > -10 && p.y < s.hero.height + 30 && p.x > -10 && p.x < s.hero.width + 10;
      if (p && inside && (held || !s.hero.phone || now - p.movedAt < STAY_MS)) return { x: p.x, y: Math.min(p.y, s.hero.height - 30) };
      if (left && now - left.when < STAY_MS) return left.at;
      if (age() < OPENING_S) return opening(age(), s).at;
      return p && now - p.movedAt < STAY_MS && torch ? torch.at : s.rest;
    }

    function vent(i: number, lasts: number, strength: number): void {
      vents[i] = vents[i] && vents[i].age < vents[i].lasts ? { ...vents[i], lasts: Math.min(vents[i].age + lasts, 4), strength: Math.max(vents[i].strength, strength) } : { age: 0, lasts, strength };
      if (i === 0) turnTo += 1.1;
      stir(lasts + AIR_S);
    }

    /** Something was there a moment ago: what hangs at the edge of the light swings away, the mist closes behind it. */
    function tooLate(s: Scene): void {
      if (!torch || clock - shy.when < 3.4 || dark() < DARK_S || age() < 1.4) return;
      const far = Math.hypot(torch.at.x - shy.at.x, torch.at.y - shy.at.y);
      const speed = Math.hypot(torch.v.x, torch.v.y);
      if (far < Math.min(210, s.hero.width * 0.3) || speed > 260) return;
      const right = torch.at.x < s.photo.left + s.photo.width * 0.6 ? 1 : -1;
      const at = { x: torch.at.x + right * s.spot * 1.05, y: torch.at.y - s.spot * 0.15 };
      shy = { at: { ...torch.at }, when: clock + between(rng, 0, 2.4) };
      startle = { at, v: { x: right * between(rng, 420, 620), y: between(rng, -120, 60) }, age: 0 };
      for (const c of cables) {
        const near = nearest(c, at, at);
        if (near.far > s.spot * 2.6) continue;
        const n = c.nodes[near.node];
        shove(c, n.x, n.y, right * between(rng, 240, 400), -40, 110);
        gather(drops, rng, source(c), s.hero.height * 0.96, 2.4, true);
      }
      stir();
    }

    /** Before the light comes back: whatever breathed there goes, and all that hangs is left swinging. */
    function leave(s: Scene): void {
      fled = true;
      for (const c of cables) {
        const middle = c.nodes[Math.floor(c.nodes.length * 0.6)];
        const side = middle.x > s.breath.x ? 1 : -1;
        shove(c, middle.x, middle.y, side * between(rng, 420, 640), -60, 170);
        gather(drops, rng, source(c), s.hero.height * 0.96, 2.6, true);
      }
      startle = { at: { x: s.breath.x, y: s.breath.y }, v: { x: 760, y: -40 }, age: 0 };
      stir();
    }

    const source = (c: Cable) => {
      const known = sources.get(c) ?? (() => lowest(c));
      sources.set(c, known);
      return known;
    };

    function drip(s: Scene): void {
      const c = cables[Math.floor(rng() * cables.length)];
      if (c && !(s.logo && s.hero.phone && lowest(c).y > s.logo.top)) gather(drops, rng, source(c), s.hero.height * between(rng, 0.86, 0.97), between(rng, 2, 2.9) * (s.hero.phone ? 0.75 : 1));
    }

    function byItself(s: Scene): void {
      const t = age();
      if (dark() < DARK_S + 2) return;
      if (t > next.drip) {
        drip(s);
        next.drip = t + between(rng, 8, 17);
      }
      if (t > next.valve) {
        vent(0, between(rng, 0.7, 1.3), between(rng, 0.45, 0.7));
        next.valve = t + params.every * between(rng, 1.3, 2.6);
      }
      if (t > next.lamp) {
        lampAt = clock;
        next.lamp = t + params.every * between(rng, 2.6, 4.4);
      }
    }

    function jets(s: Scene, dt: number): Jet[] {
      const out: Jet[] = [];
      s.vents.forEach((v, i) => {
        const go = vents[i];
        if (!go) return;
        go.age += dt;
        const k = puff(go.age, go.lasts) * go.strength;
        if (k <= 0.01) return;
        const reach = (i ? 130 : 210) * v.size * (0.7 + 0.5 * go.strength);
        out.push({ x: v.at.x, y: v.at.y, dx: v.dir.x, dy: v.dir.y, strength: k, width: (i ? 6 : 8) * v.size, reach, speed: (i ? 420 : 720) * v.size });
        if (dt > 0) for (const c of cables) shove(c, v.at.x + v.dir.x * reach * 0.6, v.at.y + v.dir.y * reach * 0.6, v.dir.x * 26 * k, v.dir.y * 26 * k, 70 * v.size);
      });
      return out;
    }

    const gone = [0, 0, 0, 0] as const;
    function draw(dt: number, still: boolean): void {
      const s = api.scene();
      if (!s || !renderer?.ready || !torch) return;
      const beam = beamOf(torch, s, dt);
      const d = darkness(dark());
      const first = still ? 1 : opening(age(), s).power;
      const lamp = failing(clock - lampAt) * d.lamp;
      const p = api.pointer();
      const speed = p && performance.now() - p.movedAt < 90 ? Math.hypot(p.vx, p.vy) : 0;
      const push = startle
        ? { hand: [startle.at.x, startle.at.y, 0.7 * (1 - startle.age / 0.5), s.spot * 0.45] as const, go: [startle.v.x, startle.v.y, 0.5] as const }
        : p && speed > 60
          ? { hand: [p.x, p.y, held ? 0.75 : 0.3, held ? s.spot * 0.42 : s.spot * 0.3] as const, go: [clamp(p.vx, -1100, 1100) * 0.6, clamp(p.vy, -1100, 1100) * 0.6, held ? 0.6 : 0.2] as const }
          : { hand: gone, go: [0, 0, 0] as const };
      const running = jets(s, dt);
      let n = 0;
      const bit = (x: number, y: number, w: number, h: number, kind: number, a: number, b: number) => {
        if (n < MAX_BITS) bits.set([x, y, w, h, kind, a, b, 0], n++ * BIT_FLOATS);
      };
      if (s.wheel) bit(s.wheel.at.x, s.wheel.at.y, s.wheel.r, s.wheel.r, 0, turn, 1);
      for (const q of drops) {
        const fast = clamp(Math.abs(q.vy) / 900, 0, 1);
        bit(q.x, q.y, q.r * (1 - 0.18 * fast), q.r * (1.12 + 0.9 * fast), 1, q.goal ? 0.8 : fast, q.crumb ? 0.8 : 1);
      }
      renderer.draw({
        time: flow, dt,
        from: beam.from, aim: beam.aim,
        beam: [1.05 * params.torch * first * d.torch * (1 + 0.45 * torch.tight), beam.width, 0.145, d.cold],
        lamp, jets: running, hand: push.hand, handGo: push.go, breath: d.breath,
        tubes, tubeCount: writeCables(cables, tubes), bits, bitCount: n,
        airy: dt > 0 && clock < airUntil,
      });
      sign?.draw(torch.at, s.spot * 1.35, 0.26 + 0.3 * d.sunk, first * d.torch);
    }

    function letCableGo(kick: boolean): void {
      const s = api.scene();
      if (!caught || !s) return;
      const n = caught.nodes[Math.max(1, caught.hook)];
      if (kick) fling(drops, rng, n.x, n.y, (n.x - n.px) * 40, -60, s.hero.phone ? 5 : 9, 2.3, s.hero.height * 0.96);
      letGo(caught);
      caught = null;
    }

    function click(count: number): void {
      const s = api.scene();
      if (!s || !live || dark() < DARK_S) return;
      if (count === 1) vent(0, 1.7, 1);
      else if (count === 2) {
        vent(1, 1.9, 1);
        lampAt = clock;
      } else {
        darkAt = clock;
        fled = false;
        clicks = 0;
        vents = [];
        letCableGo(false);
        stir(2);
      }
      next.valve = Math.max(next.valve, age() + 9);
      next.lamp = Math.max(next.lamp, age() + 14);
      api.wake();
    }

    return {
      id: "dark-duct",
      place(ledge, section, origin) {
        const found = measureScene(section, origin, ledge);
        if (!found) return null;
        signImg = found.sign;
        load(found.img);
        return found.scene;
      },
      paint(s, ratio) {
        dpr = ratio;
        sizeGlCanvas(canvas, s.hero.width, s.hero.height, ratio, 2_000_000);
        const now = JSON.stringify(s.cables);
        if (now !== shape) {
          shape = now;
          caught = null;
          drops.length = 0;
          sources.clear();
          cables = s.cables.map(createCable);
        }
        lay();
      },
      frame(now, dt) {
        const s = api.scene();
        if (!s || !live || !torch || !renderer?.ready) return false;
        clock += sleptAt && dt > 0 ? clamp((now - sleptAt) / 1000, dt, 30) : dt;
        if (dt > 0) sleptAt = 0;
        flow += dt;
        if (dt > 0 && alone) byItself(s);
        const free = age() < OPENING_S && !api.pointer();
        const moving = stepTorch(torch, wish(s, now), held && now - held > 150 ? 1 : 0, dt, free ? 60 : api.pointer() ? 210 : 26);
        if (moving && dt > 0) {
          tooLate(s);
          if (Math.hypot(torch.v.x, torch.v.y) > 120) stir(2.5);
        }
        if (!fled && dark() > 7.3) leave(s);
        if (startle && (startle.age += dt) > 0.5) startle = null;
        turn += (turnTo - turn) * (1 - Math.exp(-dt / 0.22));
        if (caught && lastDrag && !pull(caught, lastDrag, dt)) letCableGo(true);
        let busy = moving || age() < OPENING_S || !!held || !!startle || Math.abs(turnTo - turn) > 0.004;
        for (const c of cables) busy = stepCable(c, dt) || busy;
        busy = stepDrops(drops, dt, rng, s.hero.height) || busy;
        busy ||= clock < airUntil || clock - lampAt < LAMP_S || dark() < DARK_S;
        draw(dt, false);
        if (busy) return true;
        sleptAt = now;
        if (alone) {
          const wait = Math.min(next.drip, next.valve, next.lamp) - age();
          const p = api.pointer();
          const stay = Math.max(p ? p.movedAt : 0, left ? left.when : 0) + STAY_MS + 40 - now;
          api.wakeIn(Math.max(60, stay > 0 ? Math.min(stay, wait * 1000) : wait * 1000));
        }
        return false;
      },
      still: () => draw(0, true),
      box: () => {
        const s = api.scene();
        return s && { left: 0, top: 0, width: s.hero.width, height: s.hero.height };
      },
      cursor: (x, y) => {
        const s = api.scene();
        return s && live && y > 0 && y < s.fade[0] ? "crosshair" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !live || p.y < -60 || p.y > s.hero.height + 60) return false;
        if (!held) for (const c of cables) if (Math.hypot(p.vx, p.vy) > 500 && nearest(c, p, p).far < 26) shove(c, p.x, p.y, clamp(p.vx, -900, 900) * 0.1, clamp(p.vy, -900, 900) * 0.05, 46);
        return true;
      },
      onPress(x, y) {
        const s = api.scene();
        if (!s || !live || y < 0 || y > s.fade[0]) return false;
        held = performance.now();
        grip = true;
        lastDrag = { x, y };
        left = { at: { x, y: Math.min(y, s.hero.height - 30) }, when: held };
        return true;
      },
      onDrag(p: PointerSample) {
        const s = api.scene();
        if (!s || !lastDrag || dark() < DARK_S) return;
        const to = { x: p.x, y: p.y };
        if (!caught && grip) {
          for (const c of cables) {
            const hit = nearest(c, lastDrag, to);
            if (hit.node < 1 || hit.far > c.plan.radius + (s.hero.phone ? 16 : 12)) continue;
            hookOn(c, hit.node);
            caught = c;
            grip = false;
            break;
          }
        }
        // What is not caught feels the wind of the hand.
        for (const c of cables) if (c !== caught) shove(c, p.x, p.y, clamp(p.vx, -1400, 1400) * 0.16, clamp(p.vy, -1400, 1400) * 0.08, 70);
        lastDrag = to;
        left = { at: { x: p.x, y: clamp(p.y, 0, s.hero.height - 30) }, when: performance.now() };
        stir(3.5);
      },
      onRelease() {
        held = 0;
        letCableGo(true);
        lastDrag = null;
      },
      onClick(x, y) {
        const s = api.scene();
        if (!s || !live || x < 0 || y < 0 || x > s.hero.width || y > s.hero.height) return false;
        if (clock - clickedAt < 0.65) return true;
        clickedAt = clock;
        click(++clicks);
        return true;
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.photo.left + s.photo.width * 0.3, y: s.photo.top + s.photo.height * 0.4 };
      },
      force: {
        steam: () => click(1),
        second: () => click(2),
        third: () => click(3),
      },
      dispose() {
        disposed = true;
        unlink();
        canvas.remove();
        over.remove();
      },
    };
  });
}
