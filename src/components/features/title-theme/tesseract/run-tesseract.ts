/** Runs the cube and the torn space round it: loads the pictures, steps body, mood and rift, and hears the hand. */
import { between, clamp, createRng, devQuery, endWithHero, heroLogoElement, heroOf, loadReadableCopy, runProp, sizeGlCanvas, whenLinked, type Point } from "../kit";
import { add, createBody, hit, letGo, pull, stepBody, take } from "./body";
import { EYE } from "./four";
import type { Scene } from "./layout";
import { columnOf, measureHero } from "./measure";
import { beginOpening, createMood, ring, stepMood, strike, swellOf, unfolding, wakeMood } from "./mood";
import { noiseWork } from "./noise";
import type { TesseractParams } from "./params";
import { piecemeal } from "./piecemeal";
import { createRift, stepRift, tear, writeRift, type Rift } from "./rift";
import { matrix, unapply, type Vec3 } from "./spin";
import { createStage, PAIRS, type Stage } from "./stage";

const LOOK = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" } as const;
/** A hand that stays on it longer than this charges it, s. */
const HOLD = 0.32;

export function runTesseract(layer: HTMLElement, look: string, params: TesseractParams): () => void {
  const section = heroOf(layer)?.section;
  const column = section && columnOf(section);
  if (!section || !column) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.visibility = "hidden";
  column.append(canvas);
  const random = createRng(Number(devQuery()?.get("tesseractSeed")) || params.seed);
  const ends: (() => void)[] = [];
  const [body, mood] = [createBody(), createMood()];
  let gone = false;
  let stage: Stage | null = null;
  let logo: HTMLImageElement | null = null;
  /** The page's own title, away while the stage draws it. */
  let hidden: HTMLElement | null = null;
  /** The picture on the page. With warm shaders the program is ready before the hero is measured, so `make` waits for it. */
  let found: (img: HTMLImageElement) => void = () => undefined;
  const still = new Promise<HTMLImageElement>((resolve) => (found = resolve));
  let rift: Rift | null = null;
  /** The cells on the graphics card are not these any more. */
  let stale = true;
  const slide = { x: 0, y: 0 };
  let dpr = 1;
  let clock = 0;
  /** When it fell asleep. */
  let asleep = 0;
  /** The hand: where it came down, how long ago, how far it went, and whether it holds the cube or tears. */
  let press: { at: Point; age: number; way: number; cube: boolean } | null = null;
  /** The last press charged it, so the click that ends it is none. */
  let charged = false;
  let last: (Point & { t: number }) | null = null;

  const giveBack = () => {
    if (hidden) hidden.style.opacity = "";
    hidden = null;
  };

  return runProp<Scene>(layer, (api) => {
    const where = (s: Scene) => {
      const u = unfolding(mood);
      const hum = mood.charge * 0.5;
      return { u, x: s.x + (s.open.x - s.x) * u.grow + body.x * (1 - u.grow) + Math.sin(mood.clock * 71) * hum, y: s.y + (s.open.y - s.y) * u.grow + body.y * (1 - u.grow) + Math.cos(mood.clock * 83) * hum, size: 1 + (s.open.grow - 1) * u.grow };
    };
    const draw = (calm: boolean) => {
      const s = api.scene();
      if (!s || !stage || !rift) return;
      const { u, x, y, size } = where(s);
      if (stale || rift.busy || u.wide > 0) {
        stage.setRift(writeRift(rift, x, y, u.wide * Math.hypot(s.width, s.height) * 0.8), rift.cols, rift.rows);
        stale = u.wide > 0 || rift.busy;
      }
      stage.draw({
        ...u, scene: s, x, y, size, turn: matrix(body.q), clock: mood.clock + 40, glow: mood.glow * params.energy, charge: mood.charge, frost: mood.chill,
        bend: 0.035 + 0.02 * mood.tempo + 0.07 * mood.charge + 0.05 * u.open, bolts: mood.bolts, rings: mood.rings, swell: swellOf(mood), slide, calm,
      }, dpr);
    };

    /** The page point in the cube's own space, on the side that looks at the visitor. */
    const inside = (s: Scene, x: number, y: number): Vec3 => {
      const at = where(s);
      const k = 2 / (s.edge * at.size);
      const [px, py] = [clamp((x - at.x) * k, -1.3, 1.3), clamp((at.y - y) * k, -1.3, 1.3)];
      const o = unapply(matrix(body.q), [px * (1 - 1 / EYE), py * (1 - 1 / EYE), Math.sqrt(Math.max(0.1, 2 - px * px - py * py))]);
      const most = Math.max(...o.map(Math.abs), 1e-3);
      return [o[0] / most, o[1] / most, o[2] / most];
    };
    const crack = (at: Vec3, power: number) => {
      // The crack runs through the middle, in a plane that shows its face.
      const see = unapply(matrix(body.q), [between(random, -0.35, 0.35), between(random, -0.35, 0.35), 1]);
      const along = at[0] * see[0] + at[1] * see[1] + at[2] * see[2];
      const n = at.map((a) => a * a).reduce((a, b) => a + b, 0) || 1;
      const p: Vec3 = [see[0] - (at[0] * along * 0.8) / n, see[1] - (at[1] * along * 0.8) / n, see[2] - (at[2] * along * 0.8) / n];
      const l = Math.hypot(...p) || 1;
      strike(mood, at, [p[0] / l, p[1] / l, p[2] / l], power);
    };
    /** Space bursts at a point: a hole with rays, each with a bend in it. */
    const burst = (x: number, y: number, rays: number, long: number, wide: number) => {
      if (!rift) return;
      tear(rift, x, y, x, y, wide);
      const turned = random() * 6.28;
      for (let i = 0; i < rays; i++) {
        const a = turned + ((i + between(random, -0.38, 0.38)) / rays) * 6.283;
        // A few run far, the rest only a little way.
        const l = wide * 0.7 + long * (i % 3 ? between(random, 0.12, 0.4) : between(random, 0.8, 1.2));
        const e = a + between(random, -0.5, 0.5);
        const [mx, my] = [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5];
        tear(rift, x, y, mx, my, wide * 0.7, wide * 0.3);
        tear(rift, mx, my, mx + Math.cos(e) * l * 0.5, my + Math.sin(e) * l * 0.5, wide * 0.3, -12);
      }
    };
    const click = (s: Scene, x: number, y: number) => {
      const at = where(s);
      const [dx, dy] = [x - at.x, y - at.y];
      const far = Math.hypot(dx, dy) || 1;
      const on = far < at.size * s.reach;
      wakeMood(mood, 1.6);
      crack(inside(s, x, y), 0.9);
      if (mood.open !== null) {
        ring(mood, x, y, 0.6);
        return;
      }
      const go = mood.goes++ % 3;
      hit(body, clamp(dx, -s.reach, s.reach), clamp(dy, -s.reach, s.reach), (-dx / far) * 60, (-dy / far) * 60, s.reach);
      ring(mood, x, y, go === 0 ? 0.8 : 1);
      if (go === 2) {
        beginOpening(mood);
        add(body, [0.3, 1.1, 0]);
        return;
      }
      if (on && rift) {
        // Struck itself, it cracks the space round it.
        const a = Math.atan2(dy, dx);
        for (let i = 0; i < 3 + 2 * go; i++) {
          const w = a + ((i - 1 - go) / (3 + 2 * go)) * 6.283 + between(random, -0.25, 0.25);
          const [c, n] = [Math.cos(w), Math.sin(w)];
          tear(rift, at.x + c * s.reach * 0.7, at.y + n * s.reach * 0.7, at.x + c * s.reach * between(random, 1.9, 2.7), at.y + n * s.reach * between(random, 1.6, 2.2), 34 + 12 * go, -6);
        }
      } else burst(x, y, 5 + 3 * go, s.reach * (0.95 + 0.5 * go), 42 + 12 * go);
      if (go === 1) add(body, [between(random, -1, 1), 4.2 * (dx > 0 ? -1 : 1), between(random, -0.6, 0.6)]);
    };
    /** Something it does by itself: a slow heavy turn that swings all its light, and space opens a little wider. */
    const alone = () => {
      const n = mood.moves++;
      const side = n === 0 || random() < 0.5 ? 1 : -1;
      mood.swell = 0;
      add(body, n % 3 === 2 ? [side * 1.7, 0.5, 0] : [0.12, side * 2.1, 0.05]);
      wakeMood(mood, n === 0 ? 2.6 : 1.8);
      mood.next = between(random, 22, 33);
    };

    const setTitle = () => {
      const s = api.scene();
      if (!stage || !s) return;
      stage.setTitle(logo, s.ink, dpr);
      const own = logo && heroLogoElement(section);
      if (own instanceof HTMLElement && own !== hidden) {
        giveBack();
        hidden = own;
        own.style.opacity = "0";
      }
    };

    // Begun while the programs still link, so that it is there early: the noise (in slices) and the still.
    const noise = new Promise<Uint8Array>((done) => ends.push(piecemeal(noiseWork(params.seed), done)));
    const readable = still.then((img) => loadReadableCopy(img, "tesseract"));
    /** What is made once: pictures that may be read, the noise, then the first drawing. */
    async function make(gl: WebGL2RenderingContext, programs: WebGLProgram[]): Promise<void> {
      const shown = heroLogoElement(section as HTMLElement);
      const [title, picture, volume] = await Promise.all([shown instanceof HTMLImageElement ? loadReadableCopy(shown, "tesseract") : null, readable, noise]);
      if (gone || !picture || !title || gl.isContextLost()) return;
      logo = title;
      stage = createStage(gl, programs, picture, volume);
      stale = true;
      setTitle();
      // Its first picture is the finished one, and it is there at once.
      draw(true);
      canvas.style.visibility = "visible";
      if (!api.reducedMotion) api.wake();
    }
    ends.push(
      whenLinked(canvas, LOOK, PAIRS, "tesseract", (gl, ...programs) => {
        void make(gl, programs);
        return () => {
          stage?.dispose();
          stage = null;
        };
      }),
    );
    const lost = () => {
      stage = null;
      canvas.style.visibility = "hidden";
      giveBack();
    };
    canvas.addEventListener("webglcontextlost", lost);
    ends.push(() => canvas.remove(), () => canvas.removeEventListener("webglcontextlost", lost), giveBack);

    const over = (x: number, y: number, more = 0): boolean => {
      const s = api.scene();
      if (!s || !stage) return false;
      const at = where(s);
      return Math.hypot(x - at.x, y - at.y) < s.reach * at.size * 0.98 + more;
    };
    const step = (s: Scene, dt: number): boolean => {
      if (press) {
        press.age += dt;
        if (press.cube && press.way < 10 && press.age > HOLD) mood.charging = charged = true;
        else if (press.way >= 10) mood.charging = false;
      }
      mood.next -= dt;
      if (mood.next <= 0 && !press && mood.open === null) alone();
      let busy = stepBody(body, s, dt);
      slide.x += body.w[1] * dt;
      slide.y += body.w[0] * dt;
      // Carried off, it takes its opening along.
      if (rift && mood.open === null && Math.hypot(body.x, body.y) > 12) tear(rift, s.x + body.x, s.y + body.y, s.x + body.x, s.y + body.y, s.reach * 1.08);
      if (stepMood(mood, dt, () => { const at = where(s); mood.rings = []; ring(mood, at.x, at.y, 1.2); })) busy = true;
      if (rift && stepRift(rift, dt, mood.open === null ? 1 : 14)) busy = stale = true;
      return busy;
    };

    return {
      id: "tesseract",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const hero = ledge.settled ? measureHero(sec, origin, ledge, params.size) : null;
        if (hero) found(hero.still);
        else giveBack();
        return hero?.scene ?? null;
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(canvas, s.width, s.height, ratio, 1_900_000);
        endWithHero(canvas, s.height);
        canvas.style.left = `${s.corner.x}px`;
        canvas.style.top = `${s.corner.y}px`;
        rift = createRift(s);
        stale = true;
        setTitle();
      },
      still: () => draw(true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!stage || !s) return false;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        clock = now;
        if (asleep) mood.next -= Math.max(0, now - asleep) / 1000;
        asleep = 0;
        const steps = Math.max(1, Math.ceil(real / 0.018));
        let busy = false;
        for (let i = 0; i < steps && real > 0; i++) busy = step(s, real / steps);
        draw(!busy && real > 0);
        if (busy || real === 0) return true;
        clock = 0;
        api.wakeIn(Math.max(0.05, mood.next) * 1000);
        asleep = now;
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const at = where(s);
        const r = s.reach * at.size;
        return { left: at.x - r, top: at.y - r, width: 2 * r, height: 2 * r };
      },
      onPointer: (p) => {
        const s = api.scene();
        const was = last;
        last = { x: p.x, y: p.y, t: p.movedAt };
        if (!s || !stage || !rift || press || !was || p.movedAt - was.t > 140) return false;
        const [mx, my] = [p.x - was.x, p.y - was.y];
        const way = Math.hypot(mx, my);
        if (way < 1.5) return false;
        // A hand that only passes scratches it.
        if (way > 5 && mood.open === null) tear(rift, was.x, was.y, p.x, p.y, 3 + 9 * Math.min(1, way / 60));
        const at = where(s);
        // How near the stroke came to the cube, wherever it began.
        const t = clamp(((at.x - was.x) * mx + (at.y - was.y) * my) / (way * way), 0, 1);
        const [cx, cy] = [was.x + mx * t - at.x, was.y + my * t - at.y];
        const near = 1 - clamp((Math.hypot(cx, cy) / (s.reach * at.size) - 0.75) / 0.9, 0, 1);
        if (near > 0) {
          const k = (1.4 * near) / s.reach;
          const [ux, uy] = [clamp(mx, -260, 260), clamp(my, -260, 260)];
          add(body, [uy * k, ux * k, -((cx * uy - cy * ux) / s.reach) * k * 0.6]);
          wakeMood(mood, 0.9);
        }
        mood.next = Math.max(mood.next, 8);
        return true;
      },
      onPress: (x, y) => {
        const s = api.scene();
        charged = false;
        if (!s || !stage || !rift) return false;
        const cube = mood.open === null && over(x, y, s.phone ? 8 : 0);
        press = { at: { x, y }, age: 0, way: 0, cube };
        last = { x, y, t: performance.now() };
        if (cube) {
          take(body, s, x, y);
          wakeMood(mood, 1);
        }
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!press || !s || !rift) return;
        const was = last ?? p;
        const way = Math.hypot(p.x - was.x, p.y - was.y);
        press.way = Math.max(press.way, Math.hypot(p.x - press.at.x, p.y - press.at.y));
        if (press.cube) {
          pull(body, p.x, p.y, p.vx, p.vy);
          wakeMood(mood, 1);
        } else if (press.way >= 6 && way > 0) {
          // The heart of it: the hand tears space open.
          const wide = (s.phone ? 0.62 : 1) * clamp(34 + way * 0.4, 38, 64);
          tear(rift, was.x, was.y, p.x, p.y, wide);
          mood.kick = Math.max(mood.kick, 0.5);
          wakeMood(mood, 0.6);
          // The cube turns with what is done to space.
          add(body, [((p.y - was.y) / s.reach) * 0.22, ((p.x - was.x) / s.reach) * 0.22, 0]);
        }
        last = { x: p.x, y: p.y, t: p.movedAt };
      },
      onRelease: () => {
        const s = api.scene();
        const power = mood.charge;
        const hard = letGo(body);
        press = null;
        mood.charging = false;
        mood.next = Math.max(mood.next, 12);
        if (!s) return;
        const at = where(s);
        if (power > 0.2) {
          ring(mood, at.x, at.y, 0.5 + 0.6 * power);
          burst(at.x, at.y, 7, s.reach * (1.4 + 1.3 * power), s.reach * 0.8);
        } else if (hard > 500) wakeMood(mood, 2);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !stage || charged) return charged;
        click(s, x, y);
        mood.next = Math.max(mood.next, 14);
        return true;
      },
      cursor: (x, y) => (over(x, y, 2) ? "grab" : stage && (rift?.most[Math.floor(y / 8) * rift.cols + Math.floor(x / 8)] ?? -1) > 0 ? "crosshair" : null),
      force: {
        second: () => (mood.goes = 1),
        third: () => (mood.goes = 2),
        open: () => beginOpening(mood),
        calm: () => (mood.next = 900),
        idle: () => {
          mood.next = 0;
          api.wake();
        },
      },
      dispose: () => {
        gone = true;
        ends.reverse().forEach((end) => end());
      },
    };
  });
}
