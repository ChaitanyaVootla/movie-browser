import { besideLogo, clamp, createGlProp, createRng, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, stepSpring, styleWriter, type GlProp, type Rect, type Spring } from "../kit";
import { CABIN_FRAGMENT, VIEW } from "./cabin.glsl";
import { GLASS_FRAGMENT } from "./glass.glsl";
import { ballAtRest, ballMatrix, crackAt, createBall, glassPoint, stepBall, type Track } from "./motion";
import { createSplash, paintGrass, paintShadow, paintSplash, type Splash } from "./paint";
import type { GyrosphereParams } from "./params";

interface Scene {
  /** Radius, the resting middle, the ground, layer px. */
  r: number;
  cx: number;
  cy: number;
  floor: number;
  track: Track;
  ground: Rect;
  dpr: number;
}
export interface GyrosphereParts {
  layer: HTMLElement;
  grass: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  cabin: HTMLCanvasElement;
  glass: HTMLCanvasElement;
  front: HTMLCanvasElement;
  splash: HTMLCanvasElement;
  params: GyrosphereParams;
}
/** The still's light: shafts from the upper right, the bike's lamp from the right, wet dark everywhere else. */
const LIGHT = {
  uKeyDir: normalize3([0.62, 0.66, 0.42]),
  uKey: [0.6, 0.78, 0.86],
  uFill: [0.05, 0.085, 0.1],
  uRim: [0.3, 0.42, 0.48],
};
const YAW = 0.27;
const PITCH = 0.17;

export function runGyrosphere({ layer, grass, shadow, cabin, glass, front, splash, params }: GyrosphereParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const ball = createBall();
    /** It noses round a little toward the way it goes. */
    const turn: Spring = { x: 0, v: 0 };
    const moves = [cabin, glass, shadow].map((el) => styleWriter(el, "transform"));
    let glCabin: GlProp | null = null;
    let glGlass: GlProp | null = null;
    let hitAt = -1e9;
    let hitPoint: [number, number, number] = [0, 0, 1];
    let drops: Splash[] = [];
    let slideAt = performance.now() + 2600;
    let slideX = 0.3;
    let lamp = 1;
    let drawnCabin = "";
    let drawnGlass = "";
    let odd = false;

    const drawCabin = (fine: number) => {
      const key = `${ball.swing.toFixed(3)}|${turn.x.toFixed(3)}|${lamp.toFixed(1)}|${fine}`;
      if (key === drawnCabin) return;
      drawnCabin = key;
      glCabin?.draw({ uRot: rotation(YAW + turn.x, PITCH), uSwing: ball.swing, uLamp: lamp, uFine: fine });
    };
    const drawGlass = (now: number) => {
      const crack = crackAt((now - hitAt) / 1000);
      const s = (now - slideAt) / 1700;
      // It hangs, lets go, stops halfway and goes on.
      const run = s <= 0 || s >= 1 ? 0 : 0.5 * Math.min(1, s / 0.42) ** 2 + 0.5 * clamp((s - 0.56) / 0.44, 0, 1) ** 1.6;
      const slide = s > 0 && s < 1 ? [slideX * (1 + 0.16 * Math.sin(run * 3)), 0.62 - 1.32 * run, 0.12 + 0.75 * run, Math.min(1, s * 9) * Math.min(1, (1 - s) * 5)] : [0, 0, 0, 0];
      const key = `${ball.x.toFixed(3)}|${crack.r.toFixed(2)}|${crack.a.toFixed(2)}|${slide[1].toFixed(3)}|${slide[3].toFixed(2)}|${lamp.toFixed(1)}`;
      if (key === drawnGlass) return;
      drawnGlass = key;
      glGlass?.draw({ uBall: ballMatrix(ball.x), uCrack: [...hitPoint, crack.r], uCrackA: crack.a, uSlide: slide, uSpin: clamp((Math.abs(ball.v) - 1.2) / 5, 0, 1), uLamp: lamp });
    };
    const put = (s: Scene) => {
      const half = (VIEW * s.r) / 2;
      const x = s.cx + ball.x * s.r;
      const t = `translate3d(${(x - half).toFixed(2)}px,${(s.cy - ball.y * s.r - half).toFixed(2)}px,0)`;
      moves[0](t);
      moves[1](t);
      moves[2](`translate3d(${(x - s.r * 1.15).toFixed(2)}px,${(s.floor - s.r * 0.17).toFixed(2)}px,0)`);
    };
    const hit = (s: Scene, u: number, v: number) => {
      const dir = u > 0.32 ? -1 : 1;
      hitPoint = glassPoint(ball.x, u, v);
      hitAt = performance.now();
      ball.v = dir * (dir < 0 ? 3.4 : 6.4);
      ball.vy = 1.7;
      ball.sv += dir * 2.2;
      drops = createSplash(s.cx + ball.x * s.r + u * s.r - s.ground.left, s.cy - v * s.r - s.ground.top, dir, s.r, rng);
      slideAt = hitAt + 7000;
      api.wake();
    };

    return {
      id: "gyrosphere",
      place: (ledge) => {
        const { rect, floor, mode } = besideLogo(ledge, { aspect: 1, share: 0.3 * params.size, phonePx: 80 * params.size, gap: 0.2 });
        const r = rect.height / 2;
        const cx = rect.left + r;
        const ink = ledge.ink;
        const wall = ink && mode === "beside" ? ink.left + ink.width + 3 : rect.left - r;
        const track = { min: (wall + r - cx) / r, max: Math.min(2.4, (ledge.width - 8 - r - cx) / r) };
        const left = cx + (track.min - 1.5) * r;
        const width = (track.max - track.min + 3) * r;
        return { r, cx, cy: floor - r, floor, track, dpr: 1, ground: { left, top: floor - r * 2.7, width, height: r * 3.1 } };
      },
      paint: (s, dpr) => {
        s.dpr = dpr;
        const g = s.ground;
        for (const el of [grass, front, splash]) {
          el.style.left = `${g.left}px`;
          el.style.top = `${g.top}px`;
        }
        const a = sizeCanvas(grass, g.width, g.height, dpr);
        if (a) paintGrass(a.ctx, g.width, s.floor - g.top, s.r, false);
        const b = sizeCanvas(front, g.width, g.height, dpr);
        if (b) paintGrass(b.ctx, g.width, s.floor - g.top, s.r, true);
        sizeCanvas(splash, g.width, g.height, dpr);
        const c = sizeCanvas(shadow, s.r * 2.3, s.r * 0.34, 1);
        if (c) paintShadow(c.ctx, s.r * 2.3, s.r * 0.34);
        const side = VIEW * s.r;
        sizeGlCanvas(cabin, side, side, dpr, 260_000);
        sizeGlCanvas(glass, side, side, dpr, 260_000);
        glCabin ??= createGlProp(cabin, CABIN_FRAGMENT, { ...LIGHT, uCam: 6, uZoom: 2 / VIEW });
        glGlass ??= createGlProp(glass, GLASS_FRAGMENT);
        drawnCabin = drawnGlass = "";
        drawCabin(1);
        drawGlass(performance.now());
        put(s);
      },
      still: (s) => {
        drawCabin(1);
        drawGlass(0);
        put(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const p = api.pointer();
        let push = 0;
        if (p && !drops.length) {
          const dx = s.cx + ball.x * s.r - p.x;
          const d = Math.hypot(dx, s.cy - p.y) / s.r;
          // A hand on the glass: it gives way, heavily, until the hand no longer reaches it.
          if (d < 1.2) push = (dx < 0 ? -1 : 1) * 13 * (1.2 - d);
        }
        const knock = stepBall(ball, push, s.track, dt);
        if (knock > 1.5) ball.vy = Math.max(ball.vy, 0.5);
        stepSpring(turn, clamp(ball.v * 0.07, -0.22, 0.34), dt, 1.5, 0.8);
        const since = (now - hitAt) / 1000;
        lamp = since < 0.7 ? (Math.sin(since * 61) * Math.sin(since * 23 + 1) > -0.1 ? 1 : 0.1) : 1;
        put(s);
        const sliding = now > slideAt && now < slideAt + 1700;
        if (now >= slideAt + 1700) {
          slideAt = now + params.drop * (600 + 800 * rng());
          slideX = -0.5 + rng();
        }
        const rolling = !ballAtRest(ball) || Math.abs(turn.v) > 0.004 || Math.abs(turn.x) > 0.004;
        odd = !odd;
        if (rolling || !odd) drawGlass(now);
        if (rolling) {
          if (odd) drawCabin(0);
        } else drawCabin(1);
        if (drops.length) {
          const ctx = splash.getContext("2d");
          ctx?.clearRect(0, 0, splash.width, splash.height);
          if (since > 1.1) drops = [];
          else if (ctx) paintSplash(ctx, drops, since, s.r * 13, s.floor - s.ground.top);
        }
        if (rolling || push !== 0 || drops.length || sliding || since < 5.4) return true;
        api.wakeIn(Math.max(16, slideAt - now));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.cx + (ball.x - 1) * s.r, top: s.cy - s.r, width: s.r * 2, height: s.r * 2 };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.cx + ball.x * s.r - s.r * 0.25, y: s.cy - s.r * 0.2 };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        return Math.hypot(p.x - s.cx - ball.x * s.r, p.y - s.cy) < s.r * 1.25 ? undefined : false;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const u = (x - s.cx) / s.r - ball.x;
        const v = (s.cy - y) / s.r;
        if (Math.hypot(u, v) > 1.15) return false;
        hit(s, u, v);
        return true;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 8) return false;
        ball.v += clamp(dy * 0.012, -0.9, 0.9);
        ball.sv += clamp(dy * 0.02, -0.9, 0.9);
      },
      force: {
        hit: () => {
          const s = api.scene();
          if (s) hit(s, -0.25, 0.2);
        },
      },
      dispose: () => {
        glCabin?.dispose();
        glGlass?.dispose();
      },
    };
  });
}
