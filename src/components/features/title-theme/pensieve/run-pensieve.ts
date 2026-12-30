import { backdropPoint, besideLogo, createGlProp, measureBackdrop, normalize3, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Rect } from "../kit";
import { BASIN_FRAGMENT } from "./basin.glsl";
import { CLOUD, CLOUD_FRAGMENT } from "./cloud.glsl";
import { paintDrop } from "./drop";
import { MEMORY_FRAGMENT } from "./memory.glsl";
import { BLOOM, calm, createStir, FALL, memory, stirAt, type Memory } from "./motion";
import type { PensieveParams } from "./params";
import { BODY, CAM, onPool, POOL_SCREEN_Y, TURN, VIEW } from "./space";

interface Scene {
  body: Rect;
  /** Px per unit. */
  unit: number;
  /** The cloud over the still's light; null while the picture has not loaded. */
  sky: Rect | null;
}
export interface PensieveParts {
  layer: HTMLElement;
  cloud: HTMLCanvasElement;
  /** Everything that floats together. */
  body: HTMLElement;
  glow: HTMLElement;
  basin: HTMLCanvasElement;
  pool: HTMLCanvasElement;
  drop: HTMLCanvasElement;
  params: PensieveParams;
}
/** The cave's one light: high, to the right, behind a haze; a cold green everywhere else. */
const LIGHT = { uKeyDir: normalize3([0.72, 0.5, -0.32]), uKey: [0.86, 0.88, 0.7], uFill: [0.03, 0.044, 0.041], uRim: [0.12, 0.16, 0.14] };
/** How high the drop starts, units above the pool, and its radius. */
const DROP = { from: 0.95, r: 0.034 };
/** Where it lands, pool space. */
const LAND = { x: 0.04, z: 0.06 };

export function runPensieve({ layer, cloud, body, glow, basin, pool, drop, params }: PensieveParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const stir = createStir();
    const move = styleWriter(body, "transform");
    const moveDrop = styleWriter(drop, "transform");
    const showDrop = styleWriter(drop, "opacity");
    const dimGlow = styleWriter(glow, "opacity");
    let stone: GlProp | null = null;
    let liquid: GlProp | null = null;
    let ink: GlProp | null = null;
    let inkAt = -1;
    let stoneLight = -1;
    let flow = 5;
    let bob = 0;
    let dip = 0;
    let dipV = 0;
    let t = -1;

    /** The middle of the lip in layer px. */
    const middle = (s: Scene) => ({ x: s.body.left + s.body.width / 2, y: s.body.top + BODY.top * s.unit });
    const draw = (m: Memory, now: number) => {
      if (now - inkAt > 110 || inkAt < 0) {
        inkAt = now; // slow as weather: nine pictures a second
        ink?.draw({ uFlow: flow, uDeep: m.veil });
      }
      liquid?.draw({ uFlow: flow, uStir: [stir.x, stir.z, stir.k], uPush: [stir.px, stir.pz], uInk: m.ink, uVeil: m.veil, uScene: m.scene, uGlow: m.glow, uRing: [LAND.x, LAND.z, m.ink] });
      const light = Math.round(m.glow * 14) / 14;
      if (light !== stoneLight) {
        stoneLight = light;
        stone?.draw({ uGlow: light });
      }
      dimGlow(Math.min(1, 0.6 * m.glow).toFixed(2));
    };
    const put = (s: Scene, m: Memory) => {
      const y = Math.sin(bob * 0.9) * 0.016 * s.unit + dip * s.unit;
      move(`translate3d(0,${y.toFixed(2)}px,0) rotate(${(Math.sin(bob * 0.63 + 1) * 0.35).toFixed(3)}deg)`);
      showDrop(m.drop === null ? "0" : Math.min(1, (1 - m.drop) * 7).toFixed(2));
      if (m.drop === null) return;
      const speed = Math.sqrt(1 - m.drop);
      const at = middle(s);
      moveDrop(`translate3d(${(at.x + LAND.x * s.unit * 0.8 - DROP.r * s.unit).toFixed(2)}px,${(at.y - (POOL_SCREEN_Y + m.drop * DROP.from) * s.unit).toFixed(2)}px,0) translateY(-100%) scaleY(${(0.62 + 0.55 * speed).toFixed(3)})`);
    };

    return {
      id: "pensieve",
      place: (ledge, section, origin) => {
        const at = besideLogo(ledge, { aspect: BODY.w / (BODY.top - BODY.bottom), share: 0.27 * params.size, phonePx: 56 * params.size, gap: ledge.phone ? 0.05 : 0.36, lift: 0.1 });
        if (at.mode === "on-logo") at.rect.top -= 9; // it hangs, it does not stand on the letters
        const still = measureBackdrop(section, origin);
        const [a, b] = still ? [backdropPoint(still, CLOUD.u, 0), backdropPoint(still, CLOUD.u + CLOUD.w, CLOUD.h)] : [null, null];
        return { body: at.rect, unit: at.rect.height / (BODY.top - BODY.bottom), sky: a && b && { left: a.x, top: Math.max(0, a.y), width: b.x - a.x, height: b.y - Math.max(0, a.y) } };
      },
      paint: (s, dpr) => {
        cloud.style.display = s.sky ? "block" : "none";
        if (s.sky) {
          cloud.style.left = `${s.sky.left}px`;
          cloud.style.top = `${s.sky.top}px`;
          sizeGlCanvas(cloud, s.sky.width, s.sky.height, 0.8);
          ink ??= createGlProp(cloud, CLOUD_FRAGMENT, { uDeep: 0 });
          inkAt = -1;
        }
        const at = middle(s);
        const [w, h] = [VIEW.w * s.unit, VIEW.h * s.unit];
        for (const c of [basin, pool]) {
          c.style.left = `${at.x - w / 2}px`;
          c.style.top = `${at.y - (VIEW.y + VIEW.h / 2) * s.unit}px`;
          sizeGlCanvas(c, w, h, dpr);
        }
        body.style.transformOrigin = `${at.x}px ${at.y - 2.2 * s.unit}px`;
        glow.style.width = `${s.unit * 3.6}px`;
        glow.style.height = `${s.unit * 2.6}px`;
        glow.style.left = `${at.x - s.unit * 1.8}px`;
        glow.style.top = `${at.y - s.unit * 1.7}px`;
        const r = DROP.r * s.unit;
        const made = sizeCanvas(drop, r * 2, r * 5, Math.max(2, dpr));
        if (made) paintDrop(made.ctx, r);
        stone ??= createGlProp(basin, BASIN_FRAGMENT, { ...LIGHT, uCam: CAM, uRot: TURN, uGlow: 1 });
        liquid ??= createGlProp(pool, MEMORY_FRAGMENT, {});
        stoneLight = -1;
        const m = memory(t);
        draw(m, 0);
        put(s, m);
      },
      still: (s) => {
        const m = memory(-1);
        inkAt = -1;
        put(s, m);
        draw(m, 0);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const before = t;
        if (t >= 0) t = t + dt >= FALL + BLOOM ? -1 : t + dt;
        if (before >= 0 && before < FALL && t >= FALL) dipV += 0.5;
        dipV += (-dip * 60 - dipV * 5) * dt;
        dip += dipV * dt;
        const m = memory(t);
        const p = api.pointer();
        if (p) {
          const at = middle(s);
          const q = onPool((p.x - at.x) / s.unit, (at.y - p.y) / s.unit);
          const still = now - p.movedAt > 120;
          stirAt(stir, q.x, q.z, still ? 0 : (p.vx / s.unit) * 1.2, still ? 0 : (p.vy / s.unit) * 2.4);
        }
        const stirred = calm(stir, dt);
        flow += dt * params.drift * (0.42 + 1.1 * Math.abs(stir.k) + (m.ink >= 0 ? 0.25 * m.veil : 0));
        bob += dt;
        draw(m, now);
        put(s, m);
        if (t >= 0 || stirred || Math.abs(dipV) > 0.004) return true;
        api.wakeIn(50); // at rest it only turns over: twenty pictures a second are plenty
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && s.body;
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: middle(s).x, y: middle(s).y - POOL_SCREEN_Y * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const at = middle(s);
        const q = onPool((p.x - at.x) / s.unit, (at.y - p.y) / s.unit);
        return Math.hypot(q.x, q.z) < 1.5;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        const inside = x > b.left - 12 && x < b.left + b.width + 12 && y > b.top - 24 && y < b.top + b.height + 12;
        if (inside && t < 0) t = 0;
        return inside;
      },
      onScroll: (dy) => {
        dipV = Math.max(-0.5, Math.min(0.5, dipV + dy * 0.0016));
      },
      force: { bloom: () => { t = FALL + 0.9; }, scene: () => { t = FALL + 2.6; }, thin: () => { t = FALL + 4.4; } },
      dispose: () => {
        stone?.dispose();
        liquid?.dispose();
        ink?.dispose();
      },
    };
  });
}
