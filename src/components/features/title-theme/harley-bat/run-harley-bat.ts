import { clamp, createGlProp, createRng, normalize3, randomSeed, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Rect } from "../kit";
import { BAT_FRAGMENT, VIEW_H, VIEW_W } from "./bat.glsl";
import { burst, paintFlakes, scatter, stepFlakes, type Flake } from "./flakes";
import { INK_H, paintInk } from "./ink";
import { createBat, leanOn, lightOnBat, stepBat, swing, type Lean } from "./motion";
import type { HarleyBatParams } from "./params";
import { paintSmoke } from "./smoke";
import { uploadTexture } from "./texture";

interface Scene extends Lean {
  /** The bat's length, px. */
  length: number;
  home: number;
  body: Rect;
  /** Flakes and the swing's blur. */
  air: Rect;
  smoke: Rect;
}
export interface HarleyBatParts {
  layer: HTMLElement;
  bat: HTMLCanvasElement;
  air: HTMLCanvasElement;
  crack: HTMLCanvasElement;
  smoke: readonly HTMLCanvasElement[];
  params: HarleyBatParams;
}
/** The studio flash of the still: white, from the front and a little right. */
const KEY = [0.56, 0.5, 0.66] as const;
const PINK = [244, 112, 172] as const;
const GREEN = [92, 214, 128] as const;

/** Cracks running into the letter from where it was hit. */
function paintCrack(canvas: HTMLCanvasElement, size: number, dpr: number, rng: () => number): void {
  const c = sizeCanvas(canvas, size, size, dpr)?.ctx;
  if (!c) return;
  c.lineCap = "round";
  const run = (x: number, y: number, angle: number, left: number, width: number) => {
    while (left > 0) {
      const step = size * (0.05 + rng() * 0.09);
      const [nx, ny] = [x + Math.cos(angle) * step, y + Math.sin(angle) * step];
      c.strokeStyle = "rgba(255,255,255,0.35)"; // the broken lip catches light
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x + width * 0.7, y + width * 0.7);
      c.lineTo(nx + width * 0.7, ny + width * 0.7);
      c.stroke();
      c.strokeStyle = "rgba(24,8,34,0.92)";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(nx, ny);
      c.stroke();
      if (rng() < 0.22 && width > 1.1) run(nx, ny, angle + (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.4), left * 0.4, width * 0.6);
      [x, y] = [nx, ny];
      angle += (rng() - 0.5) * 0.8;
      left -= step;
      width *= 0.88;
    }
  };
  for (const a of [1.78, 2.42, 3.0]) run(size * 0.93, size * 0.14, a, size * (0.55 + rng() * 0.45), 2.1);
}

export function runHarleyBat({ layer, bat, air, crack, smoke, params }: HarleyBatParts): () => void {
  const rng = createRng(randomSeed());
  const lean = -(params.lean * Math.PI) / 180;
  return runProp<Scene>(layer, (api) => {
    const state = createBat(lean);
    const turn = styleWriter(bat, "transform");
    let flakes: Flake[] = [];
    let gl: GlProp | null = null;
    let undoInk: (() => void) | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let dirty = true;
    let lod = 2;
    let nextTurn = performance.now() + 7000;

    const pose = (s: Scene, a: number) => {
      const h = s.length * VIEW_H;
      const w = s.length * VIEW_W;
      const sting = state.sting > 0 ? Math.sin(state.sting * 74) * state.sting * 0.014 : 0;
      return `translate3d(${(s.pivot.x - w / 2).toFixed(2)}px,${(s.pivot.y - h + s.length * 0.01).toFixed(2)}px,0) rotate(${(a + sting).toFixed(4)}rad)`;
    };
    const draw = (a: number) => {
      const key = `${Math.round(state.roll.x * 64)}|${Math.round(a * 40)}|${state.hits}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uRoll: -state.roll.x, uHits: state.hits, uLod: lod, uKeyDir: normalize3(lightOnBat(KEY, a)) });
    };
    /** `blur` = the angle it had a frame ago: the wood is smeared from there to here. */
    const paintAir = (s: Scene, blur: number | null) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.air.width, s.air.height);
      ctx.save();
      ctx.translate(-s.air.left, -s.air.top);
      if (blur !== null && gl?.ready) {
        const [w, h] = [s.length * VIEW_W, s.length * VIEW_H];
        for (let i = 0; i < 7; i++) {
          ctx.save();
          ctx.globalAlpha = 0.05 + 0.03 * i;
          ctx.translate(s.pivot.x, s.pivot.y);
          ctx.rotate(blur + ((state.a - blur) * i) / 7);
          ctx.drawImage(bat, -w / 2, -h + s.length * 0.01, w, h);
          ctx.restore();
        }
      }
      paintFlakes(ctx, flakes);
      ctx.restore();
    };

    return {
      id: "harley-bat",
      place: (ledge) => {
        const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.4, width: ledge.width * 0.3, height: ledge.height * 0.2 };
        const floor = ink.top + ink.height * (1 - params.floor);
        const room = floor - (ledge.phone ? 8 : 74); // the end stays under the bar at the top
        const length = Math.min((ledge.phone ? 104 : clamp(ledge.height * 0.5, 150, 290)) * params.size, room);
        const at = leanOn(ink, ledge.tops, floor, length, -lean);
        const end = at.pivot.x + Math.sin(lean) * length;
        if (at.pivot.x + length * 0.1 > ledge.width) return null;
        const reach = length * 1.02;
        return {
          ...at,
          length,
          home: lean,
          body: { left: end - length * 0.055, top: floor - length * Math.cos(lean), width: at.pivot.x - end + length * 0.085, height: length * Math.cos(lean) },
          air: { left: Math.round(at.pivot.x - reach * 0.85), top: Math.round(floor - reach * 1.06), width: Math.round(Math.min(reach * 1.75, ledge.width - at.pivot.x + reach * 0.85)), height: Math.round(reach * 1.06 + length * 0.09) },
          smoke: { left: at.pivot.x - length * 0.9, top: floor - length * 0.78, width: ledge.phone ? ledge.width * 0.8 : ledge.width * 0.46, height: length * 1.45 },
        };
      },
      paint: (s, dpr) => {
        lod = Math.max(0, Math.log2(INK_H / (s.length * dpr)) - 0.6);
        sizeGlCanvas(bat, s.length * VIEW_W, s.length * VIEW_H, dpr);
        bat.style.transformOrigin = `50% ${((1 - 0.01 / VIEW_H) * 100).toFixed(2)}%`;
        if (!gl) {
          gl = createGlProp(bat, BAT_FRAGMENT, { uExposure: 1, uKey: [1.4, 1.26, 1.08], uFill: [0.075, 0.062, 0.075], uRim: [0.34, 0.96, 0.5], uBounce: [0.44, 0.07, 0.28] });
          undoInk = uploadTexture(bat, paintInk);
          smoke.forEach((c, i) => paintSmoke(c, 11 + i * 7, i % 2 ? GREEN : PINK));
        }
        ctx = sizeCanvas(air, s.air.width, s.air.height, Math.min(dpr, 1.5))?.ctx ?? null;
        air.style.transform = `translate3d(${s.air.left}px,${s.air.top}px,0)`;
        const size = Math.round(s.length * 0.24);
        paintCrack(crack, size, dpr, createRng(5));
        crack.style.transform = `translate3d(${(s.touch.x - size - 1).toFixed(1)}px,${(s.touch.y - size * 0.02).toFixed(1)}px,0)`;
        smoke.forEach((c, i) => {
          const wide = s.smoke.width * [0.95, 0.8, 0.7][i % 3];
          c.style.width = `${wide}px`;
          c.style.height = `${s.smoke.height * [0.8, 0.7, 0.62][i % 3]}px`;
          c.style.left = `${s.smoke.left + s.smoke.width * [0, 0.3, 0.12][i % 3]}px`;
          c.style.top = `${s.smoke.top + s.smoke.height * [0.12, 0.3, 0.4][i % 3]}px`;
          c.style.opacity = `${[0.42, 0.44, 0.32][i % 3] * params.smoke}`;
        });
        flakes = scatter(rng, s.pivot.x, s.pivot.y, s.length, 13);
        drawn = "";
        turn(pose(s, state.a));
        draw(state.a);
        paintAir(s, null);
      },
      still: () => undefined,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const from = state.a;
        const { moving, hit } = stepBat(state, dt);
        if (hit) {
          flakes.push(...burst(rng, s.touch.x, s.touch.y, s.pivot.y, s.length, s.length < 130 ? 26 : 44));
          crack.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 4200, easing: "linear" });
        }
        const paint = stepFlakes(flakes, dt, s.length);
        const fast = Math.abs(state.a - from) > 0.05;
        turn(pose(s, state.a));
        draw(state.a);
        if (paint.paint || fast || dirty) paintAir(s, fast ? from : null);
        dirty = paint.paint || fast;
        if (moving || paint.busy || dirty) return true;
        // Left alone it rolls a little on its knob now and then, and settles.
        if (now > nextTurn) {
          state.roll.v = (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.3);
          nextTurn = now + 11_000 + rng() * 9000;
          return true;
        }
        api.wakeIn(nextTurn - now);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s || state.phase !== "leaning") return false;
        // Its distance to the bat's own line, not to a box: a hand passing the letters does not turn it.
        const [dx, dy] = [p.x - s.pivot.x, s.pivot.y - p.y];
        const along = clamp((dx * Math.sin(lean) + dy * Math.cos(lean)) / s.length, 0, 1);
        const off = Math.hypot(dx - Math.sin(lean) * along * s.length, dy - Math.cos(lean) * along * s.length) / s.length;
        const near = clamp(1.5 - off * 5, 0, 1);
        if (near <= 0) return false;
        state.roll.v = clamp(state.roll.v + (p.vx / s.length) * 0.32 * near, -7, 7);
        nextTurn = performance.now() + 11_000;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 10 || x > b.left + b.width + 16 || y < b.top - 10 || y > b.top + b.height + 12) return false;
        return swing(state);
      },
      onScroll: (dy) => {
        if (state.phase !== "leaning" || state.a > state.home) return false;
        state.v = clamp(Math.abs(dy) / 180, 0.12, 0.5);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.pivot.x + Math.sin(lean) * s.length * 0.45, y: s.pivot.y - Math.cos(lean) * s.length * 0.45 };
      },
      dispose: () => {
        undoInk?.();
        gl?.dispose();
      },
    };
  });
}
