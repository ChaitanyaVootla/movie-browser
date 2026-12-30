import { besideLogo, clamp, createGlProp, createRng, normalize3, randomSeed, runProp, sizeCanvas, sizeGlCanvas, type GlProp, type Point, type Rect, type UniformValue } from "../kit";
import { arrive, burst, createAssembly, poseOf, rattle, stepAssembly, type Lock } from "./assembly";
import { MARK42_FRAGMENT } from "./mark42.glsl";
import type { Mark42Params } from "./params";
import { FOOT_Y, PARTS, TOP_Y } from "./parts";
import { axisAngle, conj, mul, turn, type Quat, type V3 } from "./quat";
import { paintSnow } from "./snow";
import { addPuff, addSparks, paintSparks, stepSparks, type Spark } from "./sparks";

interface Scene {
  body: Rect;
  /** The square canvas the plates fly in. */
  field: Rect;
  /** Pixels per object unit. */
  unit: number;
  floor: number;
}
export interface Mark42Parts {
  layer: HTMLElement;
  hand: HTMLCanvasElement;
  light: HTMLCanvasElement;
  snow: HTMLCanvasElement;
  params: Mark42Params;
}
const ASPECT = 0.5;
const TALL = TOP_Y - FOOT_Y;
/** Field side / body height. */
const FIELD = 2.05;
const CAM = 5;
const VIEW: Quat = mul(axisAngle([1, 0, 0], 0.06), axisAngle([0, 1, 0], -0.42));
const POS = PARTS.map((_, i) => `uPos[${i}]`);
const TURN = PARTS.map((_, i) => `uTurn[${i}]`);
const LENS = PARTS.findIndex((p) => p.name === "lens");
const RESTLESS = PARTS.map((p, i) => ({ i, k: p.loose })).filter((e) => e.k >= 0.5).map((e) => e.i);

/** A rotation as the column-major matrix the shader multiplies with. */
function matrix(q: Quat): number[] {
  return [...turn(q, [1, 0, 0]), ...turn(q, [0, 1, 0]), ...turn(q, [0, 0, 1])];
}
function shapes(): Record<string, UniformValue> {
  const out: Record<string, UniformValue> = {};
  PARTS.forEach((p, i) => {
    out[`uSize[${i}]`] = [...p.size, p.bound];
    out[`uKind[${i}]`] = [p.kind, p.tone, p.taper, i * 0.731];
  });
  return out;
}

export function runMark42({ layer, hand, light, snow, params }: Mark42Parts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const suit = createAssembly();
    const sparks: Spark[] = [];
    const locks: Lock[] = [];
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let near = 0;
    let arrived = api.reducedMotion;
    let nextTick = 0;
    let fineDrawn = false;
    let litUp = false;
    let beat = 0;

    /** What depends on the size only. */
    const uniforms: Record<string, UniformValue> = {};
    /** At 1x every frame is supersampled (jagged otherwise); at 2x only the resting one. */
    let sharp = false;
    /** Where each plate was in the last picture: the program keeps its uniforms, only moved plates are sent. */
    const sent = new Float32Array(PARTS.length * 7);
    let told = false;
    const draw = (fine: boolean) => {
      if (!gl) return;
      const u: Record<string, UniformValue> = told ? { ...uniforms } : { ...uniforms, ...shapes() };
      PARTS.forEach((_, i) => {
        const p = poseOf(suit, i);
        const n = i * 7;
        const now = [...p.at, p.scale, p.inverse[0], p.inverse[1], p.inverse[2]];
        if (told && now.every((v, k) => Math.abs(v - sent[n + k]) < 0.0002)) return;
        sent.set(now, n);
        u[POS[i]] = [p.at[0], p.at[1], p.at[2], p.scale];
        u[TURN[i]] = p.inverse;
      });
      u.uGlow = suit.glow;
      u.uFine = fine || !sharp ? 1 : 0;
      told = gl.ready;
      gl.draw(u);
      fineDrawn = fine;
    };
    /** Object point to field pixels. */
    const project = (s: Scene, o: V3): Point & { k: number } => {
      const w = turn(VIEW, o);
      const k = CAM / (CAM - w[2]);
      return { x: s.field.width / 2 + w[0] * k * s.unit, y: s.field.height / 2 - (w[1] * k + SHIFT_Y) * s.unit, k };
    };
    const paintLight = (s: Scene) => {
      if (!ctx) return;
      const lens = project(s, poseOf(suit, LENS).at);
      const k = suit.pieces[LENS].phase === "home" ? suit.glow : 0;
      const on = sparks.length > 0 || k > 0.02;
      if (!on && !litUp) return;
      ctx.clearRect(0, 0, s.field.width, s.field.height);
      paintSparks(ctx, sparks, { x: lens.x, y: lens.y, r: s.unit * (0.42 + 0.3 * k), k: k * 0.8 });
      litUp = on;
    };

    return {
      id: "mark42",
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: ASPECT, share: 0.38 * params.size, phonePx: 88 * params.size, gap: 0.3 });
        const side = Math.round(at.rect.height * FIELD);
        const unit = at.rect.height / TALL;
        const cx = at.rect.left + at.rect.width / 2;
        return { body: at.rect, unit, floor: at.floor, field: { left: Math.round(cx - side / 2), top: Math.round(at.floor + (FOOT_Y + SHIFT_Y) * unit - side / 2), width: side, height: side } };
      },
      paint: (s, dpr) => {
        for (const c of [hand, light]) {
          c.style.left = `${s.field.left}px`;
          c.style.top = `${s.field.top}px`;
        }
        sharp = sizeGlCanvas(hand, s.field.width, s.field.height, dpr, 640_000) > 1.3;
        gl ??= createGlProp(hand, MARK42_FRAGMENT, {
          uRot: matrix(conj(VIEW)),
          uKeyDir: normalize3([-0.72, 0.52, 0.42]), // the cold window on the left of the still
          uKey: [0.9, 1.0, 1.1],
          uFill: [0.045, 0.07, 0.095],
          uRim: [0.7, 0.48, 0.27],
          uExposure: 0.92,
        });
        ctx = sizeCanvas(light, s.field.width, s.field.height, Math.min(dpr, 1.5))?.ctx ?? null;
        const w = Math.round(s.body.width * 1.75);
        const h = Math.round(s.body.height * 0.17);
        const drift = sizeCanvas(snow, w, h, 1);
        snow.style.left = `${Math.round(s.body.left + s.body.width / 2 - w * 0.5)}px`;
        snow.style.top = `${Math.round(s.floor - h * 0.58)}px`;
        if (drift) paintSnow(drift.ctx, w, h);
        uniforms.uZoom = (2 * s.unit) / s.field.width;
        uniforms.uShift = [0, SHIFT_Y];
        told = false;
        if (!arrived) {
          arrived = true;
          arrive(suit, rng);
        }
        draw(true);
        litUp = true;
        paintLight(s);
      },
      still: (s) => {
        draw(true);
        litUp = true;
        paintLight(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (gl && !gl.ready && !gl.lost) {
          // The plates do not set out before they can be seen.
          api.wakeIn(80);
          return false;
        }
        locks.length = 0;
        const moving = stepAssembly(suit, dt, near, locks);
        for (const l of locks) {
          const p = project(s, poseOf(suit, l.part).at);
          addSparks(sparks, rng, p.x, p.y, l.last ? 30 : 4, s.unit * (l.last ? 0.036 : 0.022));
        }
        // Every plate leaves a puff on every third frame, in turns.
        beat = (beat + 1) % 3;
        for (let i = beat; i < PARTS.length; i += 3) {
          if (suit.pieces[i].phase !== "in") continue;
          const p = project(s, poseOf(suit, i).at);
          addPuff(sparks, p.x, p.y, s.unit * 0.17 * suit.pieces[i].scale);
        }
        stepSparks(sparks, dt);
        if (!moving && !suit.busy && now > nextTick) {
          if (nextTick) rattle(suit, RESTLESS[Math.floor(rng() * RESTLESS.length)]);
          nextTick = now + params.tick * (650 + 700 * rng());
          draw(false);
          return true;
        }
        if (moving || !fineDrawn) draw(!moving);
        paintLight(s);
        if (moving || sparks.length) return true;
        api.wakeIn(nextTick - now);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const dx = (p.x - s.body.left - s.body.width / 2) / s.unit;
        const dy = -(p.y - s.body.top - s.body.height / 2) / s.unit;
        const d = Math.hypot(dx, dy);
        const was = near;
        near = clamp(1.5 - d * 0.75, 0, 1);
        const l = Math.max(d, 0.4);
        suit.toward = [dx / l, dy / l, 0.4];
        return near > 0 || was > 0;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 16 || x > b.left + b.width + 16 || y < b.top - 12 || y > b.top + b.height + 14) return false;
        if (!burst(suit, rng)) return true;
        addSparks(sparks, rng, s.field.width / 2, s.field.height / 2, 26, s.unit * 0.034);
        near = 0;
        return true;
      },
      onScroll: (dy) => {
        for (const i of RESTLESS) rattle(suit, i, Math.min(0.9, Math.abs(dy) * 0.012) * (0.4 + rng()));
      },
      force: { burst: () => void (burst(suit, rng) && api.wake()) },
      dispose: () => gl?.dispose(),
    };
  });
}
/** The middle of the field sits a little above the middle of the object. */
const SHIFT_Y = 0.02;
