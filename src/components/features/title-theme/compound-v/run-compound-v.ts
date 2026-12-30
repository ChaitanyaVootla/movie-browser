import { backdropPoint, besideLogo, clamp, createGlProp, createRng, measureBackdrop, randomSeed, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Point, type Rect } from "../kit";
import { beamAt, createVial, EYES, knock, RAKE, SHOT, stepVial, stir } from "./motion";
import type { CompoundVParams } from "./params";
import { paintChar, paintEmber, paintHot, paintPool, paintSmoke } from "./scorch";
import { paintSparks, spit, stepSparks, type Spark } from "./sparks";
import { FOOT_PAD, VIAL_FRAGMENT, VIEW_H, VIEW_W } from "./vial.glsl";

interface Scene {
  body: Rect;
  /** px per vial height. */
  unit: number;
  /** Middle of its foot. */
  x: number;
  y: number;
  /** The scorch: starts just past the vial and runs right, slightly uphill. */
  scorch: { x: number; y: number; w: number; h: number };
  /** His eyes. */
  eyes: Point;
}
export interface CompoundVParts {
  layer: HTMLElement;
  vial: HTMLCanvasElement;
  halo: HTMLElement;
  pool: HTMLCanvasElement;
  /** Clips the scorch to what the beams have reached; `slab` holds it still meanwhile. */
  window: HTMLElement;
  slab: HTMLElement;
  hot: HTMLCanvasElement;
  ember: HTMLCanvasElement;
  char: HTMLCanvasElement;
  sparks: HTMLCanvasElement;
  smoke: readonly HTMLCanvasElement[];
  beams: readonly HTMLElement[];
  glare: HTMLElement;
  stare: HTMLElement;
  params: CompoundVParams;
}
const FOOT_R = 0.198;
const SPARK_ROOM = 90;
/** The ground climbs a little as it goes away from us. */
const UPHILL = 0.045;

export function runCompoundV(parts: CompoundVParts): () => void {
  const { layer, vial, halo, pool, slab, hot, ember, char, params } = parts;
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const state = createVial();
    const moveVial = styleWriter(vial, "transform");
    const dimHalo = styleWriter(halo, "opacity");
    const dimPool = styleWriter(pool, "opacity");
    const moveWindow = styleWriter(parts.window, "transform");
    const moveSlab = styleWriter(slab, "transform");
    const beams = parts.beams.map((el) => ({ move: styleWriter(el, "transform"), dim: styleWriter(el, "opacity") }));
    const [moveGlare, dimGlare, dimStare] = [styleWriter(parts.glare, "transform"), styleWriter(parts.glare, "opacity"), styleWriter(parts.stare, "opacity")];
    const sparks: Spark[] = [];
    let sparkInk: CanvasRenderingContext2D | null = null;
    let sparkled = false;
    let gl: GlProp | null = null;
    let drawn = "";
    let shot = -1;
    let heat = 0;
    let rattle = 0;
    let nextStir = performance.now() + 6500;
    let cooling: Animation[] = [];

    const draw = (s: Scene) => {
      const pivot = s.x - Math.sign(state.tilt) * FOOT_R * s.unit;
      moveVial(
        `translate3d(${(s.x - (VIEW_W / 2) * s.unit).toFixed(2)}px,${(s.y - (VIEW_H - FOOT_PAD) * s.unit).toFixed(2)}px,0)` +
          (state.tilt ? ` translate(${(pivot - s.x + (VIEW_W / 2) * s.unit).toFixed(2)}px,${((VIEW_H - FOOT_PAD) * s.unit).toFixed(2)}px) rotate(${(-state.tilt).toFixed(4)}rad) translate(${(-(pivot - s.x + (VIEW_W / 2) * s.unit)).toFixed(2)}px,${(-(VIEW_H - FOOT_PAD) * s.unit).toFixed(2)}px)` : "")
      );
      const glow = Math.max(state.glow, heat * 0.6);
      dimHalo((0.5 + 0.5 * glow).toFixed(3));
      dimPool((0.62 + 0.38 * glow).toFixed(3));
      const key = [state.lean.x.toFixed(3), state.nod.x.toFixed(3), state.chop.toFixed(4), state.flow.toFixed(2), glow.toFixed(2), heat.toFixed(2), state.rise.toFixed(2)].join();
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uLean: [state.lean.x, state.nod.x], uChop: state.chop, uFlow: state.flow, uGlow: 0.35 + 0.65 * glow, uHeat: heat, uRise: state.rise });
    };
    const cool = () => {
      const fade = (el: HTMLElement, frames: Keyframe[], duration: number) => cooling.push(el.animate(frames, { duration, easing: "ease-out" }));
      cooling = [];
      hot.style.opacity = ember.style.opacity = char.style.opacity = "0";
      fade(hot, [{ opacity: 1 }, { opacity: 0.35, offset: 0.35 }, { opacity: 0 }], 1300);
      fade(ember, [{ opacity: 1 }, { opacity: 0.85, offset: 0.4 }, { opacity: 0 }], 4600);
      fade(char, [{ opacity: 1 }, { opacity: 0.9, offset: 0.7 }, { opacity: 0 }], 10000);
      const s = api.scene();
      if (!s) return;
      parts.smoke.forEach((el, i) => {
        const [x, y, k] = [s.scorch.x + s.scorch.w * (0.12 + 0.42 * i), s.scorch.y - 116, s.unit / 190];
        const at = (rise: number, wide: number, opacity: number, offset?: number): Keyframe => ({ opacity, offset, transform: `translate3d(${x - 36 + rise * 12 * (i ? 1 : -0.6)}px,${y - rise * 34}px,0) scale(${wide * k},${(0.75 + rise * 0.5) * k})` });
        cooling.push(el.animate([at(0, 0.6, 0), at(0.25, 0.85, 0.75, 0.2), at(1, 1.6, 0)], { duration: 3600 + i * 700, delay: i * 260, easing: "ease-out" }));
      });
    };
    const stepShot = (s: Scene, dt: number) => {
      const before = shot;
      shot += dt;
      const b = beamAt(shot);
      const reach = s.scorch.w * (1 - b.along);
      const [hx, hy] = [s.scorch.x + reach, s.scorch.y - reach * UPHILL];
      moveWindow(`translate3d(${reach.toFixed(1)}px,0,0)`);
      moveSlab(`translate3d(${(-reach).toFixed(1)}px,0,0)`);
      const flicker = 0.82 + 0.18 * rng();
      beams.forEach((beam, i) => {
        const [ex, ey] = [s.eyes.x + i * 1.5, s.eyes.y + (i ? 1.6 : -0.6)];
        const [tx, ty] = [hx + (i ? 5 : -1), hy + (i ? 3 : -3) * (s.unit / 190)];
        beam.move(`translate3d(${ex.toFixed(1)}px,${ey.toFixed(1)}px,0) rotate(${Math.atan2(ty - ey, tx - ex).toFixed(5)}rad) scaleX(${(Math.hypot(tx - ex, ty - ey) / 100).toFixed(4)})`);
        beam.dim((b.on * flicker).toFixed(2));
      });
      moveGlare(`translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0) scale(${((0.8 + 0.35 * rng()) * Math.max(0.5, s.unit / 190)).toFixed(2)})`);
      dimGlare((b.on * flicker).toFixed(2));
      dimStare(b.eyes.toFixed(2));
      heat = b.on * (0.18 + 0.82 * b.along ** 1.6) * flicker;
      if (b.on > 0.3) {
        for (let i = 0; i < 2; i++) if (rng() < dt * 62) spit(sparks, hx, hy, rng, s.unit * 0.9);
        rattle -= dt;
        if (rattle <= 0) {
          rattle = 0.07 + 0.09 * rng();
          knock(state, (rng() < 0.5 ? -1 : 1) * (0.08 + 0.32 * b.along) * (0.6 + 0.4 * rng()));
        }
      }
      const ends = EYES + RAKE;
      if (before < ends && shot >= ends) knock(state, 0.62);
      if (before < SHOT && shot >= SHOT) cool();
      if (shot > SHOT + 0.4) {
        shot = -1;
        heat = 0;
        if (!api.pointer()) state.wake = 0;
      }
    };
    const drawSparks = (s: Scene, dt: number) => {
      const busy = stepSparks(sparks, dt, s.unit, s.scorch.y + 2);
      if (sparkInk && (busy || sparkled)) {
        sparkInk.clearRect(0, 0, s.scorch.w + 60, SPARK_ROOM + 12);
        if (busy) paintSparks(sparkInk, sparks, s.scorch.x - 30, s.scorch.y - SPARK_ROOM);
      }
      sparkled = busy;
      return busy;
    };

    return {
      id: "compound-v",
      place: (ledge, section, origin) => {
        const stand = besideLogo(ledge, { aspect: 0.43, share: 0.345 * params.size, phonePx: 88 * params.size, gap: 0.34 });
        const r = stand.rect;
        const unit = r.height / 0.965;
        const [x, y] = [r.left + r.width / 2, stand.floor - 0.03 * unit];
        const from = x + unit * 0.3;
        const w = clamp(ledge.width - from - 8, 40, clamp(unit * 1.75, 60, 330));
        const picture = measureBackdrop(section, origin);
        const eyes = picture ? backdropPoint(picture, params.eyeX, params.eyeY) : { x: ledge.width * 1.02, y: ledge.height * 0.12 };
        return { body: { left: x - FOOT_R * unit, top: r.top, width: FOOT_R * 2 * unit, height: r.height }, unit, x, y, scorch: { x: from, y: y + unit * 0.035, w, h: Math.max(14, unit * 0.13) }, eyes: { x: eyes.x, y: eyes.y } };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(vial, s.unit * VIEW_W, s.unit * VIEW_H, dpr);
        gl ??= createGlProp(vial, VIAL_FRAGMENT, { uLevel: 0.5, uExposure: 1 });
        const at = (el: HTMLElement, x: number, y: number, w: number, h: number) => Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        const [pw, ph] = [s.unit * 1.9, s.unit * 0.36];
        paintPool(pool, pw, ph, FOOT_R * s.unit);
        at(pool, s.x - pw / 2, s.y - ph * 0.4, pw, ph);
        at(halo, s.x - s.unit * 0.85, s.y - s.unit * 1.05, s.unit * 1.7, s.unit * 1.7);
        const g = s.scorch;
        at(parts.window, g.x, g.y - g.h / 2, g.w, g.h);
        parts.window.style.rotate = `${-UPHILL}rad`;
        at(slab, 0, 0, g.w, g.h);
        const k = Math.min(dpr, 1.5);
        paintHot(hot, g.w * k, g.h * k);
        paintEmber(ember, g.w * k, g.h * k);
        paintChar(char, g.w * k, g.h * k);
        parts.smoke.forEach(paintSmoke);
        sparkInk = sizeCanvas(parts.sparks, g.w + 60, SPARK_ROOM + 12, k)?.ctx ?? null;
        Object.assign(parts.sparks.style, { left: `${g.x - 30}px`, top: `${g.y - SPARK_ROOM}px` });
        Object.assign(parts.stare.style, { left: `${s.eyes.x}px`, top: `${s.eyes.y}px` });
        drawn = "";
        draw(s);
      },
      still: () => undefined,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (shot >= 0) stepShot(s, dt);
        else if (state.wake > 0 && !api.pointer()) state.wake = state.pull = 0;
        if (now > nextStir) {
          stir(state);
          nextStir = now + 10000 + 8000 * rng();
        }
        const moving = stepVial(state, dt);
        draw(s);
        const flying = drawSparks(s, dt);
        if (moving || flying || shot >= 0) return true;
        api.wakeIn(state.wake > 0 ? 600 : Math.max(200, nextStir - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const [dx, dy] = [(p.x - s.x) / s.unit, (p.y - (s.y - s.unit * 0.45)) / s.unit];
        const near = clamp(1.75 - Math.hypot(dx, dy * 0.8) * 1.35, 0, 1);
        const wake = Math.round(near * 20) / 20;
        const pull = Math.round(clamp(dx * 3, -1, 1) * near * 20) / 20;
        if (wake === state.wake && pull === state.pull) return false;
        state.pull = pull;
        if (shot < 0) state.wake = wake;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 14 || x > b.left + b.width + 14 || y < b.top - 8 || y > b.top + b.height + 10) return false;
        if (shot >= 0) return true;
        cooling.forEach((a) => a.cancel());
        cooling = [];
        moveWindow(`translate3d(${s.scorch.w}px,0,0)`);
        moveSlab(`translate3d(${-s.scorch.w}px,0,0)`);
        hot.style.opacity = ember.style.opacity = char.style.opacity = "1";
        shot = 0;
        state.wake = 1;
        return true;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 6) return false;
        knock(state, clamp(dy / 900, -0.16, 0.16));
      },
      force: { stir: () => (stir(state), api.wake()) },
      maxDpr: 2,
      dispose: () => {
        cooling.forEach((a) => a.cancel());
        gl?.dispose();
      },
    };
  });
}
