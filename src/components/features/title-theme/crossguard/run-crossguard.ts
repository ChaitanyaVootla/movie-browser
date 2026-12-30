import { clamp, createGlProp, createRng, faceCircles, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, standClear, stepSpring, styleWriter, type FaceSpot, type GlProp, type Rect, type Spring } from "../kit";
import { BLADE_FRAGMENT } from "./blade.glsl";
import { HILT, HILT_FRAGMENT } from "./hilt.glsl";
import { FLAKE_LIFE, flakeDone, hiss, overload, OVERLOAD, type Flake } from "./motion";
import type { CrossguardParams } from "./params";
import { paintAura, paintSnow, type SnowSpec } from "./snow";

interface Scene {
  /** px of one hilt unit; the foot of the hilt in the snow, layer px. */
  unit: number;
  x: number;
  floor: number;
  /** Blade length and half width, vent length, px. */
  len: number;
  half: number;
  vent: number;
  /** The mouth, above the foot. */
  mouth: number;
  hilt: Rect;
  blade: Rect;
  snow: Rect;
}
export interface CrossguardParts {
  layer: HTMLElement;
  aura: HTMLCanvasElement;
  /** Hilt and blade: they lean as one, about the foot. */
  saber: HTMLElement;
  hilt: HTMLCanvasElement;
  blade: HTMLCanvasElement;
  snow: HTMLCanvasElement;
  red: HTMLCanvasElement;
  params: CrossguardParams;
}
/** The still's light: Finn's blue blade off to the right, the cold forest round it. */
const LIGHT = {
  uKeyDir: normalize3([0.78, 0.28, 0.55]),
  uKey: [0.42, 0.8, 1.7],
  uFill: [0.035, 0.06, 0.11],
  uRim: [0.2, 0.36, 0.7],
};
const LEAN = 0.075;
/** Finn in the still. */
const FACES: readonly FaceSpot[] = [[0.587, 0.37, 0.09]];
/** ms between pictures while nothing happens: it still spits, at a film's pace. */
const REST_TICK = 40;
const NONE = [0, 0, 9, 0] as const;

export function runCrossguard({ layer, aura, saber, hilt, blade, snow, red, params }: CrossguardParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const lean: Spring = { x: LEAN, v: 0 };
    const rage: Spring = { x: 0, v: 0 };
    const moveSaber = styleWriter(saber, "transform");
    const auraLight = styleWriter(aura, "opacity");
    const redLight = styleWriter(red, "opacity");
    const t0 = performance.now() - 5000;
    let glHilt: GlProp | null = null;
    let glBlade: GlProp | null = null;
    let clickAt = -1e9;
    let flakes: Flake[] = [];
    let nextFlake = 1;
    let light = 1;
    let drawnHilt = "";
    let last = 0;

    const drawHilt = (glow: number, ember: number) => {
      // Relit only when the change shows.
      const g = Math.round(glow * 5) / 5;
      const e = Math.round(ember * 5) / 5;
      const key = `${g}|${e}`;
      if (key === drawnHilt) return;
      drawnHilt = key;
      glHilt?.draw({ uRot: rotation(-0.42, 0.1), uGlow: g, uEmber: e });
    };
    const draw = (s: Scene, now: number) => {
      const t = (now - t0) / 1000;
      const f = overload((now - clickAt) / 1000);
      const angry = f.rage + rage.x;
      const power = f.power * (1 + (0.055 + 0.05 * angry) * hiss(t));
      const puffs = flakes.map((k) => [k.at * s.len, k.side, t - k.hit, k.seed]);
      glBlade?.draw({
        uSize: [s.blade.width, s.blade.height],
        uAt: [s.x - s.blade.left, s.floor - s.mouth - s.blade.top],
        uBlade: [s.len * f.len, s.half * (1 + 0.1 * angry), power, angry],
        uVent: [HILT.ventX * s.unit, (HILT.mouth - HILT.ventY) * s.unit, s.vent * f.left * (1 + 0.16 * hiss(t * 0.7 + 4)), s.vent * f.right * (1 + 0.16 * hiss(t * 0.8 + 11))],
        uPuffA: puffs[0] ?? NONE,
        uPuffB: puffs[1] ?? NONE,
        uPuffC: puffs[2] ?? NONE,
        uTime: t % 600,
        uSmoke: f.smoke,
      });
      light = power * clamp(0.25 + 0.75 * f.len, 0, 1.1) * (f.power > 0 ? 1 : 0);
      drawHilt(Math.min(1.8, light), f.ember);
      const shown = clamp(light, 0, 1.5);
      auraLight((0.66 * shown).toFixed(2));
      redLight(clamp(0.68 * shown + 0.07 * f.ember, 0, 1).toFixed(2));
      const jolt = f.shake * 0.013 * Math.sin(t * 91) * Math.sin(t * 37 + 1);
      moveSaber(`rotate(${(lean.x + jolt).toFixed(4)}rad)`);
    };

    return {
      id: "crossguard",
      place: (ledge, section, origin) => {
        const at = standClear(ledge, { aspect: 0.42, share: 0.46 * params.size, phonePx: 90 * params.size, gap: ledge.phone ? 0.34 : 1.0, room: { right: 0.35 } }, faceCircles(section, origin, FACES));
        if (!at) return null;
        const { rect, floor } = at;
        const h = rect.height;
        const unit = h * 0.138;
        const x = rect.left + rect.width * 0.4;
        const mouth = (HILT.mouth - HILT.snow) * unit;
        const len = h - mouth;
        const { view } = HILT;
        const side = unit * 2.2 + 38;
        const wide = ledge.phone ? 58 : 165;
        const below = ledge.phone ? 10 : 24;
        return {
          unit,
          x,
          floor,
          len,
          half: Math.max(1.5, unit * 0.098),
          vent: unit * 0.8,
          mouth,
          hilt: { left: x - (view.w * unit) / 2, top: floor + HILT.snow * unit - (view.h * unit) / 2, width: view.w * unit, height: view.h * unit },
          blade: { left: x - side, top: floor - h - 40, width: side * 2, height: h + 40 },
          snow: { left: x - wide, top: floor - unit, width: wide * 2, height: unit + below },
        };
      },
      paint: (s, dpr) => {
        const put = (el: HTMLElement, r: Rect) => {
          el.style.left = `${r.left}px`;
          el.style.top = `${r.top}px`;
        };
        saber.style.transformOrigin = `${s.x}px ${s.floor}px`;
        put(hilt, s.hilt);
        put(blade, s.blade);
        put(snow, s.snow);
        put(red, s.snow);
        sizeGlCanvas(hilt, s.hilt.width, s.hilt.height, dpr, 200_000);
        sizeGlCanvas(blade, s.blade.width, s.blade.height, dpr, 130_000);
        glHilt ??= createGlProp(hilt, HILT_FRAGMENT, { ...LIGHT, uCam: 8, uZoom: 2 / HILT.view.w });
        glBlade ??= createGlProp(blade, BLADE_FRAGMENT);
        const k = Math.min(dpr, 1.5);
        const a = sizeCanvas(snow, s.snow.width, s.snow.height, k);
        const b = sizeCanvas(red, s.snow.width, s.snow.height, k);
        const spec: SnowSpec = { width: s.snow.width, height: s.snow.height, footX: s.x - s.snow.left, footY: s.floor - s.snow.top, unit: s.unit * 1.75 };
        if (a && b) paintSnow(a.ctx, b.ctx, snow.width, snow.height, spec);
        const [aw, ah] = [s.len * 1.9, s.len * 2.1];
        const c = sizeCanvas(aura, aw, ah, 0.5);
        if (c) paintAura(c.ctx, aw, ah);
        aura.style.left = `${s.x - aw / 2 + LEAN * s.len * 0.5}px`;
        aura.style.top = `${s.floor - s.mouth - s.len * 0.45 - ah / 2}px`;
        drawnHilt = "";
        draw(s, performance.now());
      },
      still: (s) => {
        draw(s, t0 + 5400);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const t = (now - t0) / 1000;
        const p = api.pointer();
        const since = (now - clickAt) / 1000;
        let to = LEAN;
        let heat = 0;
        if (p) {
          const dx = p.x - s.x;
          const d = Math.hypot(dx, p.y - (s.floor - s.mouth - s.len / 2)) / s.len;
          const near = clamp(1.35 - d, 0, 1);
          // It leans at you, and it does not like you there.
          to += clamp(dx / s.len, -1, 1) * 0.16 * near;
          heat = near * 0.9;
        }
        stepSpring(lean, to, dt, 1.7, 0.42);
        stepSpring(rage, heat, dt, 2.4, 0.9);
        flakes = flakes.filter((k) => !flakeDone(k, t));
        if (t > nextFlake) {
          if (flakes.length < 3 && (since < 0 || since > OVERLOAD.end - 1)) flakes.push({ at: 0.1 + 0.82 * rng(), side: rng() < 0.7 ? 1 : -1, hit: t + FLAKE_LIFE.before, seed: rng() * 40 });
          nextFlake = t + params.flake * (0.35 + 1.3 * rng());
        }
        const live = since < OVERLOAD.end || heat > 0.02 || rage.x > 0.03 || Math.abs(lean.v) > 0.004 || Math.abs(lean.x - to) > 0.004;
        // Alive: every other frame is enough for plasma. At rest: a film's pace.
        if (now - last >= (since < OVERLOAD.end ? 15 : 24)) {
          last = now;
          draw(s, now);
        }
        if (live) return true;
        api.wakeIn(REST_TICK);
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const half = (HILT.ventX * s.unit + s.vent) * 1.02;
        const top = s.floor - s.mouth - s.len;
        return { left: s.x - half, top, width: half * 2 + s.len * LEAN * 0.6, height: s.floor - top };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x + s.len * 0.04, y: s.floor - s.mouth - s.len * 0.35 };
      },
      onPointer: (p) => {
        const s = api.scene();
        return s && Math.hypot(p.x - s.x, p.y - (s.floor - s.mouth - s.len / 2)) < s.len * 1.4 ? undefined : false;
      },
      onClick: (x, y) => {
        const s = api.scene();
        const now = performance.now();
        if (!s || now - clickAt < OVERLOAD.end * 1000 - 900) return false;
        const reach = Math.max(26, s.unit * 1.7);
        if (Math.abs(x - s.x - (s.floor - y) * lean.x) > reach || y < s.floor - s.mouth - s.len - 14 || y > s.floor + 14) return false;
        clickAt = now;
        flakes = [];
        return true;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 8) return false;
        lean.v += clamp(dy * 0.004, -0.35, 0.35);
        rage.v += Math.min(2, Math.abs(dy) * 0.03);
      },
      force: {
        overload: () => {
          clickAt = performance.now();
          api.wake();
        },
      },
      dispose: () => {
        glHilt?.dispose();
        glBlade?.dispose();
      },
    };
  });
}
