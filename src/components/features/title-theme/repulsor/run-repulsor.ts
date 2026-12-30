import { besideLogo, clamp, createGlProp, createRng, normalize3, randomSeed, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Point, type Rect, type UniformValue } from "../kit";
import { flash, kick, makeRays, paintFx, splash, stepBits, type Bit, type Shot } from "./fx";
import type { RepulsorParams } from "./params";
import { REPULSOR_FRAGMENT } from "./repulsor.glsl";
import { makeStones, paintRubble } from "./rubble";
import { bounce, CHARGE, createStand, fire, onFace, poseOf, stepStand, type Pose } from "./stand";

export interface RepulsorParts {
  layer: HTMLElement;
  shield: HTMLCanvasElement;
  rubble: HTMLCanvasElement;
  fx: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  params: RepulsorParams;
}
interface Scene {
  body: Rect;
  /** Radius of the shield in px, where its rim stands. */
  unit: number;
  foot: Point;
  field: Rect;
  air: Rect;
  phone: boolean;
}
/** Side of the shield's canvas, reach of a shot, in radii. */
const FIELD = 2.9;
const REACH = 3.2;
const GLOW = 128;
/** Where a shot at the shield itself comes from: the fight in the picture. */
const FIGHT: Point = { x: 0.93, y: -0.37 };

export function runRepulsor({ layer, shield, rubble, fx, glow, params }: RepulsorParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const stand = createStand();
    const bits: Bit[] = [];
    const setGlow = styleWriter(glow, "opacity");
    const moveGlow = styleWriter(glow, "transform");
    let gl: GlProp | null = null;
    let air: CanvasRenderingContext2D | null = null;
    let near = 0;
    let hand: Point = { x: 0, y: 0 };
    let shot: Shot | null = null;
    /** The struck spot, object space. */
    let spot: [number, number, number] = [0, 0, 0.2];
    let drawn = "";
    let fineDrawn = false;
    let dirty = false;
    let nextTick = 0;

    const toFace = (s: Scene, p: Pose, at: Point) => ({ x: (at.x - s.foot.x) / s.unit - p.x, y: (s.foot.y - at.y) / s.unit - p.y });
    const toScreen = (s: Scene, p: Pose, o: readonly number[]): Point => ({
      x: s.foot.x + (p.x + p.m[0] * o[0] + p.m[1] * o[1] + p.m[2] * o[2]) * s.unit,
      y: s.foot.y - (p.y + p.m[3] * o[0] + p.m[4] * o[1] + p.m[5] * o[2]) * s.unit,
    });
    /** World offset (z toward the viewer) into the shield's own space. */
    const inward = (m: readonly number[], x: number, y: number, z: number): [number, number, number] => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];

    const draw = (s: Scene, fine: boolean) => {
      const p = poseOf(stand);
      const at = toFace(s, p, stand.t >= 0 && shot && stand.t < CHARGE ? shot.from : hand);
      const c = inward(p.m, at.x, at.y, 0.55);
      const u: Record<string, UniformValue> = {
        uZoom: (2 * s.unit) / s.field.width,
        uShift: [p.x, p.y - 1],
        uRot: p.m,
        uCharge: stand.charge > 0 ? [...c, stand.charge * 0.55] : [0, 0, 1, 0],
        uHit: [spot[0], spot[1], spot[2] + 0.1, stand.beam],
        uBurn: [...spot, Math.round(stand.heat * 60) / 60],
        uFlicker: stand.flicker,
        uFine: 1,
      };
      const key = JSON.stringify(u, (_, v: unknown) => (typeof v === "number" ? Math.round(v * 500) : v));
      if (key === drawn && fine === fineDrawn && gl?.ready) return;
      drawn = key;
      fineDrawn = fine;
      gl?.draw(u);
    };
    const paintAir = (s: Scene) => {
      const on = bits.length > 0 || stand.beam > 0;
      if (!air || (!on && !dirty)) return;
      air.clearRect(0, 0, s.air.width, s.air.height);
      if (on) {
        air.save();
        air.translate(-s.air.left, -s.air.top);
        if (shot) {
          const p = poseOf(stand);
          Object.assign(shot, { k: stand.beam, at: toScreen(s, p, spot), reach: clamp((stand.t - CHARGE) / 0.05 + 0.3, 0, 1), clock: stand.t });
        }
        paintFx(air, bits, shot, s.unit);
        air.restore();
      }
      dirty = on;
    };
    const paintGlow = (s: Scene, now: number) => {
      const at = shot && stand.t >= 0 && stand.beam + (stand.t < CHARGE ? 1 : 0) > 0 ? shot.from : hand;
      const shake = 0.9 + 0.1 * Math.sin(now * 0.05) * Math.sin(now * 0.013);
      const size = (s.phone ? 0.75 : 0.5) * s.unit * (0.45 + 0.75 * stand.charge) * shake;
      setGlow(Math.min(1, stand.charge * 1.1 * shake).toFixed(3));
      if (stand.charge > 0) moveGlow(`translate(${(at.x - GLOW / 2).toFixed(1)}px, ${(at.y - GLOW / 2).toFixed(1)}px) scale(${((size * 2) / GLOW).toFixed(3)})`);
    };
    const shoot = (s: Scene, x: number, y: number): boolean => {
      const p = poseOf(stand);
      const w = toFace(s, p, { x, y });
      let hit = onFace(p.m, w.x, w.y);
      let from: Point = { x, y };
      if (hit) from = { x: x + FIGHT.x * s.unit * 2.2, y: y + FIGHT.y * s.unit * 2.2 };
      else {
        const l = Math.hypot(w.x, w.y) || 1;
        hit = onFace(p.m, (w.x / l) * 0.3 + (rng() - 0.5) * 0.3, (w.y / l) * 0.3 + (rng() - 0.5) * 0.3) ?? [0, 0, 0.2];
      }
      const at = toScreen(s, p, hit);
      const l = Math.hypot(at.x - from.x, at.y - from.y) || 1;
      const dir = { x: (at.x - from.x) / l, y: (at.y - from.y) / l };
      if (!fire(stand, dir, { x: (at.x - s.foot.x) / s.unit, y: (at.y - (s.foot.y - s.unit)) / s.unit })) return false;
      spot = hit;
      shot = { from, at, out: bounce(p.m, hit, dir), rays: makeRays(rng), k: 0, reach: 0, clock: 0, floor: s.foot.y };
      return true;
    };

    return {
      id: "repulsor",
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: 0.94, share: 0.285 * params.size, phonePx: 80 * params.size, gap: 0.05 });
        const b = at.rect;
        const unit = b.height / 2;
        const foot = { x: b.left + b.width / 2, y: at.floor };
        const side = Math.round(unit * FIELD);
        const r = Math.round(unit * REACH);
        const field = { left: Math.round(foot.x - side / 2), top: Math.round(foot.y - unit - side / 2), width: side, height: side };
        const left = Math.max(0, Math.round(foot.x - r));
        const top = Math.max(0, Math.round(foot.y - unit - r));
        return { body: b, unit, foot, field, phone: ledge.phone, air: { left, top, width: Math.min(Math.round(ledge.width), Math.round(foot.x + r)) - left, height: Math.min(Math.round(ledge.height), Math.round(foot.y - unit + r)) - top } };
      },
      paint: (s, dpr) => {
        shield.style.left = `${s.field.left}px`;
        shield.style.top = `${s.field.top}px`;
        sizeGlCanvas(shield, s.field.width, s.field.height, dpr, 420_000);
        gl ??= createGlProp(shield, REPULSOR_FRAGMENT, {
          uKeyDir: normalize3([0.86, 0.3, 0.5]), // the burst of light on the right of the still
          uKey: [1.2, 0.84, 0.56],
          uFill: [0.035, 0.038, 0.04],
          uRim: [0.2, 0.22, 0.24],
          uExposure: 1,
        });
        fx.style.left = `${s.air.left}px`;
        fx.style.top = `${s.air.top}px`;
        air = sizeCanvas(fx, s.air.width, s.air.height, Math.min(dpr, 1.25))?.ctx ?? null;
        const w = Math.round(s.unit * 2.3);
        const h = Math.round(s.unit * 0.42);
        const ground = sizeCanvas(rubble, w, h, dpr);
        rubble.style.left = `${Math.round(s.foot.x - w * 0.5)}px`;
        rubble.style.top = `${Math.round(s.foot.y - h * 0.56)}px`;
        if (ground) {
          ground.ctx.clearRect(0, 0, w, h);
          const r = createRng(271110);
          paintRubble(ground.ctx, w, h, makeStones(r), r);
        }
        const halo = sizeCanvas(glow, GLOW, GLOW, 1);
        if (halo) {
          halo.ctx.clearRect(0, 0, GLOW, GLOW);
          halo.ctx.drawImage(flash(), 0, 0);
        }
        drawn = "";
        dirty = true;
        draw(s, true);
        paintAir(s);
      },
      still: (s) => draw(s, true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const { moving, hit } = stepStand(stand, dt, near);
        if (hit && shot) {
          const at = toScreen(s, poseOf(stand), spot);
          splash(bits, rng, at, shot.out, 110, s.unit);
          kick(bits, rng, s.foot.x, s.foot.y, s.unit * 0.8, 9, s.unit, stand.dir.x);
        } else if (stand.beam > 0.5 && shot && rng() < dt * 50) splash(bits, rng, toScreen(s, poseOf(stand), spot), shot.out, 3, s.unit);
        const flying = stepBits(bits, dt, s.unit, s.foot.y);
        if (now > nextTick && stand.t < 0) {
          if (nextTick) stand.flicker = 0.5 + 0.5 * rng();
          // Two or three flashes close together, then a long pause.
          nextTick = now + (nextTick && rng() < 0.55 ? 90 + rng() * 160 : params.tick * (650 + 700 * rng()));
        }
        draw(s, !moving);
        paintAir(s);
        paintGlow(s, now);
        if (moving || flying || stand.t >= 0) return true;
        // While the pointer holds the charge, only the glow trembles.
        api.wakeIn(near > 0 ? 70 : nextTick - now);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const was = near;
        const d = Math.hypot(p.x - s.foot.x, p.y - s.foot.y + s.unit) / s.unit;
        near = clamp((REACH - 0.2 - d) / 1.1, 0, 1);
        if (near > 0) hand = { x: p.x, y: p.y };
        return near > 0 || was > 0;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || Math.hypot(x - s.foot.x, y - s.foot.y + s.unit) > s.unit * (REACH - 0.3)) return false;
        shoot(s, x, y);
        return true;
      },
      onScroll: (dy) => {
        stand.roll.v += clamp(dy * 0.012, -0.5, 0.5);
        stand.pitch.v -= Math.min(0.5, Math.abs(dy) * 0.01);
      },
      force: {
        beam: () => {
          const s = api.scene();
          if (s && shoot(s, s.foot.x + s.unit * 2.4, s.foot.y - s.unit * 1.7)) api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
