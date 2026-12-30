import { backdropPoint, between, clamp, createGlProp, createRng, lerp, measureBackdrop, NAVBAR_PX, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, smoothstep, styleWriter, type GlProp, type Rect } from "../kit";
import { COUNTER, paintCounter, paintNeon } from "./counter";
import { createShake, FAULT_KINDS, FAULT_SECONDS, order, REFILL_AFTER, stepShake, stir, tubeAt } from "./motion";
import type { MilkshakeParams } from "./params";
import { SHAKE_FRAGMENT } from "./shake.glsl";

interface Scene {
  /** From the foot of the glass to the tips of the straws. */
  body: Rect;
  /** What the picture shows behind the right side of the glass. */
  behind: readonly number[];
}
export interface MilkshakeParts {
  layer: HTMLElement;
  counter: HTMLCanvasElement;
  red: HTMLCanvasElement;
  blue: HTMLCanvasElement;
  glass: HTMLCanvasElement;
  params: MilkshakeParams;
}
const ASPECT = 0.42;
/** The shader's square is 2.5 units; the shake is 2.36 of them high, its foot at -1.13. */
const UNITS = 2.36;
const VIEW = 2.5 / UNITS;
const FOOT = 1.13;
const RED = [1, 0.1, 0.2] as const;
const BLUE = [0.1, 0.52, 1] as const;
/** What stands behind the empty glass (linear): the dark, or the picture's red fog. */
const DARK = [0.008, 0.004, 0.012] as const;
const FOG = [0.07, 0.022, 0.028] as const;
/** The cast's faces (picture shares) with their radius, and where the cast begins. */
const FACES = [[0.563, 0.226], [0.66, 0.207], [0.74, 0.185], [0.836, 0.204], [0.911, 0.222]] as const;
const FACE = 0.042;
const CAST = 0.46;

export function runMilkshake({ layer, counter, red, blue, glass, params }: MilkshakeParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const shake = createShake();
    const lit = [styleWriter(red, "opacity"), styleWriter(blue, "opacity")];
    let gl: GlProp | null = null;
    let drawn = "";
    let fault: { tube: 0 | 1; kind: number; start: number } | null = null;
    let nextFault = performance.now() + 2600;
    let refill = 0;

    const pose = (now: number, moving: boolean) => {
      const on: [number, number] = [1, 1];
      if (fault) on[fault.tube] = tubeAt(fault.kind, (now - fault.start) / 1000);
      lit[0](String(on[0]));
      lit[1](String(on[1]));
      const key = `${shake.drop.toFixed(3)}|${shake.straw.x.toFixed(3)}|${shake.fizz.toFixed(2)}|${on}|${moving}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({
        uDrop: shake.drop,
        uStraw: shake.straw.x,
        uFizz: shake.fizz,
        uPhase: shake.rise,
        uKey: RED.map((v) => v * 1.15 * on[0]),
        uRed: RED.map((v) => v * on[0]),
        uBlue: BLUE.map((v) => v * on[1]),
        uNightL: DARK,
        uNightR: api.scene()?.behind ?? DARK,
        uFine: moving ? 0 : 1,
      });
    };

    return {
      id: "milkshake",
      place: (ledge, section, origin) => {
        const ink = ledge.ink;
        if (!ink) return null;
        if (ledge.phone) {
          // Over the title's left end, under the tree: the cast stands on the right.
          const h = 90 * params.size;
          const w = h * ASPECT;
          return { body: { left: Math.max(14, ink.left + ink.width * 0.04), top: ink.top - h * 1.17, width: w, height: h }, behind: FOG };
        }
        const floor = ink.top + ink.height + ledge.height * 0.095;
        const picture = measureBackdrop(section, origin);
        const zero = picture ? backdropPoint(picture, 0, 0).x : 0;
        const wide = picture ? backdropPoint(picture, 1, 0).x - zero : 1;
        const faces = picture ? FACES.map(([u, v]) => backdropPoint(picture, u, v)) : [];
        let h = Math.min(ledge.height * 0.48 * params.size, floor - NAVBAR_PX - 12);
        const stand = (): Rect => ({ left: ink.left + ink.width + h * ASPECT * 0.62, top: floor - h, width: h * ASPECT, height: h });
        const reach = (b: Rect) => (b.left + b.width - zero) / wide;
        const hides = (b: Rect) => faces.some((f) => Math.hypot(f.x - clamp(f.x, b.left, b.left + b.width), f.y - clamp(f.y, b.top, b.top + b.height)) < FACE * wide);
        // On narrow windows the cast stands behind the title: a smaller glass, below every face.
        if (picture && reach(stand()) > CAST) h = Math.min(h, ledge.height * 0.36);
        while (h > 70 && hides(stand())) h *= 0.95;
        const fog = smoothstep(0, 0.22, reach(stand())) * (1 - smoothstep(CAST, CAST + 0.1, reach(stand())));
        return { body: stand(), behind: DARK.map((v, i) => lerp(v, FOG[i], fog)) };
      },
      paint: (s, dpr) => {
        const h = s.body.height;
        const [x, y] = [s.body.left + s.body.width / 2, s.body.top + h];
        const sheets = [counter, red, blue].map((canvas) => {
          const c = sizeCanvas(canvas, 2 * COUNTER.half * h, (COUNTER.up + COUNTER.down) * h, dpr);
          Object.assign(canvas.style, { left: `${x - COUNTER.half * h}px`, top: `${y - COUNTER.up * h}px` });
          c?.ctx.translate(COUNTER.half * h, COUNTER.up * h);
          return c?.ctx;
        });
        if (sheets[0]) paintCounter(sheets[0], h);
        if (sheets[1]) paintNeon(sheets[1], h, -1, "255,64,92");
        if (sheets[2]) paintNeon(sheets[2], h, 1, "70,170,255");
        const side = h * VIEW;
        sizeGlCanvas(glass, side, side, dpr);
        Object.assign(glass.style, { left: `${x - side / 2}px`, top: `${y - side / 2 - (FOOT * h) / UNITS}px` });
        gl ??= createGlProp(glass, SHAKE_FRAGMENT, {
          uRot: rotation(0, 0.13),
          uKeyDir: normalize3([-0.78, 0.42, 0.46]),
          uFill: [0.2, 0.15, 0.2],
          uRim: [0.16, 0.3, 0.55],
          uZoom: 0.8,
          uShadow: 0,
          uExposure: 0.94,
        });
        drawn = "";
        pose(performance.now(), false);
      },
      still: () => pose(performance.now(), false),
      frame: (now, dt) => {
        if (!api.scene()) return false;
        if (shake.phase === "empty" && now > refill) order(shake);
        const was = shake.phase;
        const moving = stepShake(shake, dt);
        if (was === "drinking" && shake.phase === "empty") refill = now + REFILL_AFTER * 1000;
        if (!fault && now > nextFault) fault = { tube: rng() < 0.5 ? 0 : 1, kind: (rng() * FAULT_KINDS) | 0, start: now };
        if (fault && now - fault.start > FAULT_SECONDS * 1000) {
          fault = null;
          nextFault = now + params.neon * 1000 * between(rng, 0.6, 1.5);
        }
        pose(now, moving);
        if (moving || fault) return true;
        api.wakeIn(Math.max(16, (shake.phase === "empty" ? Math.min(refill, nextFault) : nextFault) - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        const [dx, dy] = [(p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height * 0.4) / b.height];
        const near = clamp((1 - Math.hypot(dx / 1.9, dy / 0.85)) * 2, 0, 1);
        const aim = clamp(dx * 1.6, -1, 1) * near;
        if (Math.abs(aim - shake.aim) < 0.02) return false;
        stir(shake, aim, clamp(p.vx / b.height, -3, 3) * 0.3 * near);
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 8 || y > b.top + b.height + 10) return false;
        return order(shake);
      },
      onScroll: (dy) => {
        stir(shake, shake.aim, clamp(dy * 0.03, -2.4, 2.4));
        return true;
      },
      dispose: () => gl?.dispose(),
    };
  });
}
