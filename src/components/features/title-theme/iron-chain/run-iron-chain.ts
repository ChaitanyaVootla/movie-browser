/** Runs the chain: measures the hero, listens to the hand, and lets title and picture answer. The iron itself is in iron.ts. */
import { clamp, containLeft, createRng, heroLogoElement, randomSeed, relRect, runProp, sizeGlCanvas, titleColumnBox, type Rect } from "../kit";
import { createAnswer } from "./answer";
import { createBits, BIT_ROOM } from "./bits";
import { astir, createBodies, stepBodies, type Body } from "./bodies";
import { batch, ironBatches, writeIron, writeLetters } from "./compose";
import { createIron, type Iron } from "./iron";
import { chainLayout, MUZZLE, restBox, type Hero, type Layout } from "./layout";
import { readLetters, type LogoLetters } from "./letters";
import type { IronChainParams } from "./params";
import { BIT_FLOATS, createRenderer, LETTER_FLOATS } from "./renderer";
import { nearestNode, type Node, type Rope } from "./rope";
import { createStillCanvas, linesEnd, measureStill, type StillBox } from "./still";
import { atDepth, crestZ, groundLine, onScreen, type V } from "./view";

interface Scene {
  hero: Hero;
  crop: [number, number, number, number];
  src: string;
}
interface World {
  l: Layout;
  bodies: Body[];
  iron: Iron;
  cast: Rect;
}
/** After the last touch: how long broken iron lies about, s. */
const LIE = 13;
const HIT_AFTER = 0.045;
/** Most pixels the canvas may have. */
const ROOM = 1_700_000;

export function runIronChain({ layer, canvas, params }: { layer: HTMLElement; canvas: HTMLCanvasElement; params: IronChainParams }): () => void {
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(api.reducedMotion ? 7 : randomSeed());
    // Sized before the context is there: resizing one that is just being made blocks the page.
    const at = layer.getBoundingClientRect();
    sizeGlCanvas(canvas, at.width, at.height, Math.min(2, window.devicePixelRatio || 1), ROOM);
    const renderer = createRenderer(canvas);
    const picture = createStillCanvas(!api.reducedMotion);
    const bits = createBits(rng);
    const answer = createAnswer();
    const iron3 = ironBatches();
    const letters3 = batch(LETTER_FLOATS, 64);
    const bits3 = batch(BIT_FLOATS, BIT_ROOM);
    let world: World | null = null;
    let logo: { src: string; img: HTMLImageElement; letters: LogoLetters | null | undefined } | null = null;
    let still: StillBox | null = null;
    let hidden = false;
    let gone = false;
    let shown = false;
    let clock = 0;
    let last = 0;
    let touched = -1;
    let broken = -1;
    let next = 3;
    let turn = 0;
    let breath = -1;
    let tug = -1;
    let stale = true;
    /** The iron or the letters are not where they were last drawn. */
    let fresh = true;
    let odd = false;
    let owed = 0;
    let glare: [number, number, number, number] = [0, 0, 0, 0];
    let shot: { t: number; rope: Rope; index: number; at: V } | null = null;

    const hideLogo = (on: boolean) => {
      if (on === hidden || !logo) return;
      hidden = on;
      logo.img.style.opacity = on ? "0" : "";
    };
    const muzzle = (l: Layout): V => atDepth(l.view, l.view.still[0] + MUZZLE[0] * l.view.still[2], l.view.still[1] + MUZZLE[1] * l.view.still[3], crestZ(l.view));

    const build = (scene: Scene) => {
      const l = chainLayout(scene.hero, params, logo?.letters ?? null);
      hideLogo(false);
      world = null;
      fresh = true;
      letters3.count = 0;
      if (!l) return;
      const s = l.link / 47;
      const bodies = createBodies(l);
      const iron = createIron(l, bodies, rng, params.strength, {
        shed: (at, v, hard, snow) => {
          bits.burst("rust", Math.ceil(2 + 5 * hard), at, v, 70 * s, 1.1 * s, 0.7);
          if (hard > 0.5) bits.burst("dust", 2, at, v, 30 * s, 5 * s, 0.9);
          if (snow > 0.25) bits.burst("snow", Math.ceil(snow * 5), at, v, 60 * s, 1.7 * s, 1.1);
        },
        knock: (at, speed) => {
          const k = clamp(speed / (900 * s), 0.2, 1);
          bits.burst("grass", Math.ceil(5 * k), at, { x: 0, y: -260 * k * s, z: 0 }, 150 * k * s, 1.5 * s, 0.7);
          bits.burst("snow", Math.ceil(6 * k), at, { x: 0, y: -190 * k * s, z: 0 }, 130 * k * s, 1.8 * s, 1.2);
        },
        snapped: (at, dir) => {
          broken = clock;
          answer.break(at, l);
          bits.burst("spark", 34, at, { x: dir.x * 260 * s, y: -190 * s, z: 200 * s }, 760 * s, 1.5 * s, 0.75);
          bits.burst("dust", 7, at, { x: 0, y: -40 * s, z: 60 * s }, 150 * s, 9 * s, 1.5);
          bits.burst("rust", 26, at, { x: 0, y: -140 * s, z: 120 * s }, 420 * s, 1.5 * s, 1);
          for (const n of l.stops) {
            const p = l.path.points[Math.min(l.path.points.length - 1, Math.floor((n / l.path.length) * l.path.points.length))];
            bits.burst("snow", 3, p, { x: 0, y: -170 * s, z: 90 * s }, 190 * s, 2 * s, 1.7);
          }
          for (const b of bodies) {
            b.due = 0.02 + Math.hypot(b.cx - at.x, b.cy - at.y) / (2600 * s);
            b.jump = 1;
          }
        },
        tight: () => {
          broken = -1;
          next = clock + 6;
          answer.jolt(l);
          for (const b of bodies) {
            b.due = b.rest.order < 0 ? 0.03 : 0;
            b.jump = 0.24;
          }
          bits.burst("dust", 5, l.ring, { x: 0, y: 0, z: 0 }, 80 * s, 6 * s, 1);
          for (let i = 0; i < 9; i++) bits.burst("rust", 2, pick(iron), { x: 0, y: 30, z: 0 }, 80 * s, 1.2 * s, 0.8);
        },
      });
      const box = restBox(l);
      const pad = l.link * 1.1;
      world = { l, bodies, iron, cast: { left: box.left - pad, top: box.top - pad, width: box.width + 2 * pad, height: box.height + 2 * pad } };
      broken = -1;
    };
    const pick = (iron: Iron): V => {
      const r = iron.chain;
      return r ? r.nodes[Math.floor(rng() * r.nodes.length)] : { x: 0, y: 0, z: 0 };
    };

    const near = (x: number, y: number, touch: number): { rope: Rope; index: number; distance: number } | null => {
      if (!world || !shown || world.iron.feeding) return null;
      const { iron, l } = world;
      const ropes = iron.chain ? [iron.chain, ...iron.loose] : iron.loose;
      return nearestNode(ropes, (n: Node) => onScreen(l.view, n), x, y, touch);
    };
    const reach = () => Math.max(world ? world.l.link * 0.52 : 24, api.scene()?.hero.phone ? 34 : 24);

    /** Whether iron hangs or flies before the title, so that its shadow may lie on it. */
    const covered = ({ iron, l }: World): boolean =>
      iron.chain !== null || iron.loose.some((r) => !r.lens && r.nodes.some((n) => n.y > l.band[0] - l.link && n.y < l.band[0] + l.band[1] * 1.4 && n.x < l.wall));

    /** `forge` false: the iron has not changed, only the photograph still answers. */
    const draw = (now: number, forge = true) => {
      const scene = api.scene();
      if (!renderer || !world || !scene) return;
      const { l, bodies, iron } = world;
      const mood = answer.mood(iron.chain ? iron.pull.strain : 0, world.iron.wind / (300 * (l.link / 47)));
      if (forge) {
        const loose = bodies.some(astir);
        if (fresh) {
          writeIron(iron3, l, iron, 0.62);
          // Upright and with no iron over them the letters are the page's own.
          if (!logo?.letters || !(loose || hidden || covered(world))) letters3.count = 0;
          else if (loose || hidden || letters3.count === 0) writeLetters(letters3, bodies, logo.letters, l.link / 47);
        }
        bits.write(bits3);
        renderer.draw({ view: l.view, iron: iron3, letters: letters3, fresh, loose, bits: bits3, cast: world.cast, flash: glare, gust: mood.gust, time: now / 1000, tuft: l.link * 0.13 });
        hideLogo(loose && logo?.letters != null);
        fresh = false;
      }
      if (mood.strain > 0.01 || mood.flare > 0.004 || mood.muzzle[2] > 0.01 || mood.gust[0] > 0.004) picture.draw(l.view, scene.crop, mood, now / 1000);
      else picture.hide();
    };

    /** The wind and the chain's own small tug: how a visitor learns that it can be pulled. */
    const stir = (w: World) => {
      const s = w.l.link / 47;
      let wind = 0;
      if (breath >= 0) {
        const t = clock - breath;
        if (t < 2.4) wind = 300 * s * Math.sin((Math.PI * t) / 2.4) ** 2 * (0.75 + 0.25 * Math.sin(t * 5));
        else breath = -1;
      }
      w.iron.wind = wind * w.l.side;
      let pull = 0;
      if (tug >= 0) {
        const t = clock - tug;
        // Two jerks, the second harder.
        const jerk = (at: number, k: number) => (t > at ? k * Math.min(1, (t - at) / 0.07) * Math.exp(-Math.max(0, t - at - 0.07) * 9) : 0);
        pull = jerk(0, 0.3) + jerk(0.42, 0.5);
        if (t > 1.3) tug = -1;
      }
      w.iron.tug = pull;
      if (clock < next || w.iron.held || !w.iron.chain || w.iron.feeding) return;
      turn++;
      if (turn % 3 === 1 && clock - touched > 4) tug = clock;
      else breath = clock;
      next = clock + 6.5 + 4 * rng();
    };

    return {
      id: "iron-chain",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        still = measureStill(section, origin);
        const el = heroLogoElement(section);
        if (!still || !renderer || renderer.lost || !(el instanceof HTMLImageElement) || el.naturalWidth === 0) return null;
        const src = el.currentSrc || el.src;
        const rect = containLeft(el.naturalWidth, el.naturalHeight, relRect(el.getBoundingClientRect(), origin));
        if (!logo || logo.src !== src || logo.img !== el) {
          hideLogo(false);
          const mine = { src, img: el, letters: logo && logo.src === src ? logo.letters : undefined };
          logo = mine;
          if (mine.letters === undefined)
            void readLetters(el).then((letters) => {
              if (gone || logo !== mine) return;
              mine.letters = letters;
              if (letters) renderer.setLogo(letters);
              const scene = api.scene();
              if (scene) build(scene);
              if (api.reducedMotion) compose();
              else api.wake();
            });
        }
        const words = titleColumnBox(section, layer, origin, ledge.width);
        const right = Math.max(words ? words.left + words.width : rect.left + rect.width, linesEnd(section, origin, rect.top + rect.height, ledge.width));
        return { hero: { width: ledge.width, height: ledge.height, phone: ledge.phone, logo: rect, still: still.box, words: [right, rect.top + rect.height] }, crop: still.crop, src };
      },
      paint: (scene, dpr) => {
        if (!renderer) return;
        stale = true;
        renderer.px = sizeGlCanvas(canvas, scene.hero.width, scene.hero.height, dpr, ROOM);
        if (still) picture.follow(still, dpr, (image) => {
          renderer.setPhoto(image);
          stale = true;
          if (api.reducedMotion) compose();
          else api.wake();
        });
        // Both contexts first: making one waits for whatever is compiling.
        renderer.start();
        if (logo?.letters !== undefined) build(scene);
      },
      frame: (now, passed) => {
        if (!renderer || renderer.lost) return false;
        if (!world || !renderer.ready) return true;
        if (!shown) {
          shown = true;
          canvas.style.opacity = "1";
          last = now;
        }
        // Only the wind: a slow sway needs half the frames.
        if (breath >= 0 && tug < 0 && !shot && bits.count === 0 && world.iron.chain && !world.iron.held && owed === 0) {
          owed = passed;
          return true;
        }
        const dt = passed + owed;
        owed = 0;
        const slept = clamp((now - last) / 1000, 0, 60);
        last = now;
        clock += Math.max(dt, slept > 0.2 ? slept : dt);
        const { iron, bodies, l } = world;
        stir(world);
        if (shot) {
          shot.t += dt;
          if (shot.t >= HIT_AFTER) {
            const { rope, index, at } = shot;
            shot = null;
            if (rope === iron.chain) iron.snap(index, { x: -0.8, y: -0.2 });
            else strike(world, rope, index, at);
          }
        }
        if (broken >= 0 && !iron.held && clock - Math.max(touched, broken) > LIE) iron.renew();
        if (iron.held) touched = clock;
        let moving = iron.step(dt, now);
        const s = l.link / 47;
        const strain = iron.pull.strain;
        if (iron.chain && iron.held && strain > 0.12 && rng() < dt * 34 * strain) {
          const at = pick(iron);
          bits.burst("rust", 2, at, { x: 0, y: 20, z: 30 }, 70 * s, 1.2 * s, 0.7);
          if (rng() < 0.4) bits.burst("snow", 2, at, { x: 0, y: 10, z: 20 }, 50 * s, 1.8 * s, 1.1);
        }
        if (stepBodies(bodies, iron.pull, l.band[1], iron.chain !== null, dt, (i) => Math.sin(now * 0.09 + i * 1.9))) moving = true;
        bits.step(dt, l.view, l.view.still[3] * 4.8);
        glare = answer.flash(l, muzzle(l));
        const lit = glare[3] > 0;
        fresh ||= moving;
        const forge = moving || lit || stale || bits.count > 0;
        stale = moving || lit || bits.count > 0;
        if (answer.step(dt)) moving = true;
        const front = answer.front();
        if (front) {
          // Snow leaps where the gust runs through the grass.
          for (const way of [-1, 1]) {
            const x = l.view.still[0] + (front.from + (way * front.way) / 1.78) * l.view.still[2];
            if (x < l.wall || x > l.view.width || rng() > dt * 55 * front.strong) continue;
            const z = crestZ(l.view) + rng() * 0.45 * l.view.still[3];
            const at = atDepth(l.view, x, groundLine(l.view, z), z);
            bits.burst("snow", 4, at, { x: way * 190 * s, y: -300 * s, z: 0 }, 150 * s, 2.1 * s, 1.6);
          }
        }
        const crop = api.scene()?.crop;
        const settled = !moving && bits.count === 0 && breath < 0 && tug < 0 && !shot && (!crop || picture.warm(l.view, crop));
        if (slept > 0) for (const r of iron.chain ? [iron.chain] : []) r.pieces.forEach((p) => (p.snow += (0.62 + 0.3 * p.seed - p.snow) * (1 - Math.exp(-slept / 40))));
        // The last breath of the gust goes at half the pace.
        odd = !odd;
        if (forge || odd || settled) draw(now, forge);
        if (!settled) return true;
        stale = fresh = true;
        const until = iron.chain ? next - clock : LIE - (clock - Math.max(touched, broken));
        api.wakeIn(Math.max(120, until * 1000 + 30));
        return false;
      },
      still: () => compose(),
      box: () => world && restBox(world.l),
      clickAt: () => {
        if (!world) return null;
        const r = world.iron.chain ?? world.iron.loose[0];
        if (!r) return null;
        let i = world.iron.chain ? world.l.stops.length - 1 + Math.floor(world.l.free * 0.45) : 0;
        while (i > 1 && onScreen(world.l.view, r.nodes[i + 1]).y < world.l.link) i--;
        const [a, b] = [onScreen(world.l.view, r.nodes[i]), onScreen(world.l.view, r.nodes[i + 1])];
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      },
      cursor: (x, y) => (near(x, y, reach()) ? "grab" : null),
      onPress: (x, y) => {
        const n = near(x, y, reach());
        if (!n || !world) return false;
        world.iron.grab(n.rope, n.index, x, y);
        touched = clock;
        tug = breath = -1;
        return true;
      },
      onDrag: (p) => world?.iron.drag(p.x, p.y, p.vx, p.vy),
      onRelease: () => world?.iron.release(),
      onClick: (x, y) => {
        const n = near(x, y, reach() * 1.25);
        if (!n || !world || shot) return false;
        const { l } = world;
        touched = clock;
        tug = breath = -1;
        const node = n.rope.nodes[n.index];
        const at = atDepth(l.view, x, y, node.z);
        const from = muzzle(l);
        const way = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z };
        bits.add("tracer", { x: from.x + way.x * 0.55, y: from.y + way.y * 0.55, z: from.z + way.z * 0.55 }, { x: way.x * 0.8, y: way.y * 0.8, z: 0 }, 1.3, 0.085);
        answer.shoot();
        const index = clamp(n.index, 0, n.rope.pieces.length - 1);
        shot = { t: 0, rope: n.rope, index, at };
        return true;
      },
      force: {
        snap: () => {
          world?.iron.snap(Math.floor((world.l.stops.length + world.l.free) * 0.6), { x: 1, y: 0 });
          api.wake();
        },
        renew: () => {
          world?.iron.renew();
          api.wake();
        },
        wind: () => {
          breath = clock;
          api.wake();
        },
        tug: () => {
          tug = clock;
          api.wake();
        },
      },
      dispose: () => {
        gone = true;
        hideLogo(false);
        picture.dispose();
        renderer?.dispose();
      },
    };

    /** A shot at a piece that lies about: it jumps, away from the man who fired. */
    function strike(w: World, rope: Rope, index: number, at: V): void {
      const s = w.l.link / 47;
      if (!w.iron.loose.includes(rope)) return;
      w.iron.kick(rope, index, (rng() - 0.75) * 700 * s, -(760 + 300 * rng()) * s);
      bits.burst("spark", 16, at, { x: -160 * s, y: -200 * s, z: 120 * s }, 480 * s, 1.3 * s, 0.5);
      bits.burst("grass", 8, at, { x: 0, y: -280 * s, z: 0 }, 160 * s, 1.6 * s, 0.7);
      bits.burst("snow", 8, at, { x: 0, y: -240 * s, z: 0 }, 160 * s, 1.9 * s, 1.1);
      answer.hit(at);
    }

    /** Reduced motion: one picture, as soon as the shaders are there. */
    function compose(): void {
      if (gone || !renderer || renderer.lost) return;
      if (!renderer.ready || !world) {
        window.setTimeout(compose, 80);
        return;
      }
      world.iron.step(0, 0);
      draw(0);
      canvas.style.opacity = "1";
      shown = true;
    }
  });
}
