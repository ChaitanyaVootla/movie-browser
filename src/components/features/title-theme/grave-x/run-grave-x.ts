import { besideLogo, clamp, createGlProp, createRng, rotation, runProp, sizeCanvas, sizeGlCanvas, type GlProp, type Rect } from "../kit";
import { drawGrass, grassInk, stepBits, strew, type GrassScene } from "./grass";
import { GRAVE_FRAGMENT, PITCH, STONE_COUNT } from "./grave.glsl";
import { brush, createGrave, growGrass, gust, GUST_S, poseOf, stepGrass, stepGrave, STONES, touch } from "./motion";
import type { GraveXParams } from "./params";

interface Scene {
  unit: number;
  /** Where the middle of the heap stands, layer px. */
  x: number;
  floor: number;
  /** All three canvases, layer px. */
  view: Rect;
}
export interface GraveXParts {
  layer: HTMLElement;
  back: HTMLCanvasElement;
  view: HTMLCanvasElement;
  front: HTMLCanvasElement;
  params: GraveXParams;
}
const VIEW = { side: 1.25, top: 2.02, bottom: 0.34 };
const TALL = 1.86;
const WIDE = 1.5;
/** Hero widths below this put the figure of the still next to the title. */
const BEHIND_HIM = 1250;
/** Stones the long branch pushes aside when it comes over: index, how far right, how far down. */
const MOVED = [[4, 0.05, -0.01], [7, 0.05, 0], [9, 0.05, -0.035], [11, 0.035, -0.03], [10, -0.03, -0.02], [8, -0.03, -0.02]] as const;

export function runGraveX({ layer, back, view, front, params }: GraveXParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const grave = createGrave();
    const rng = createRng(2029);
    const far = growGrass(rng, true);
    const near = growGrass(rng, false);
    const bits = strew(rng);
    const g = { back: back.getContext("2d"), front: front.getContext("2d") };
    let ink = { back: [] as CanvasGradient[], front: [] as CanvasGradient[] };
    let grass: GrassScene | null = null;
    let gl: GlProp | null = null;
    let dpr = 1;
    let gustAt = -1;
    let drawn = "";
    const stir = { x: 0, push: 0 };
    let until = 0;
    /** Grass time not stepped yet, s. */
    let owed = 0;

    const draw = (s: Scene, fine: boolean) => {
      const pose = poseOf(grave);
      const key = `${pose.x},${pose.y},${pose.roll},${fine}`;
      if (key === drawn || !gl) return;
      const stones = STONES.slice();
      for (const [i, dx, dy] of MOVED) {
        stones[i * 4] += dx * pose.over;
        stones[i * 4 + 1] += dy * pose.over;
      }
      const at: Record<string, number[]> = {};
      for (let i = 0; i < STONE_COUNT; i++) at[`uS[${i}]`] = stones.slice(i * 4, i * 4 + 4);
      gl.draw({
        ...at,
        uFine: fine ? 1 : 0,
        uUnit: s.unit * dpr,
        uOrigin: [(s.x - s.view.left) * dpr, (s.view.top + s.view.height - s.floor) * dpr],
        uJoint: [pose.x, pose.y, 0],
        uM: rotation(0, 0, pose.roll + 0.035),
      });
      if (gl.ready) drawn = key;
    };
    const drawGround = () => {
      if (!grass) return;
      if (g.back) drawGrass(g.back, grass, far, ink.back);
      if (g.front) drawGrass(g.front, grass, near, ink.front, bits);
    };
    const box = (s: Scene): Rect => ({ left: s.x - (WIDE / 2) * s.unit, top: s.floor - TALL * s.unit, width: WIDE * s.unit, height: TALL * s.unit });
    const stirAt = (x: number, push: number) => {
      if (Math.abs(push) < Math.abs(stir.push) * 0.6) return;
      stir.x = x;
      stir.push = push;
    };

    return {
      id: "grave-x",
      maxDpr: 2,
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: WIDE / TALL, share: 0.33 * params.size, phonePx: 88 * params.size, gap: 0.2 });
        // On a narrow window he stands right behind the title: the grave goes to his other side.
        if (!ledge.phone && at.mode === "beside" && ledge.width < BEHIND_HIM) at.rect.left = Math.max(at.rect.left, 648 + 0.92 * (ledge.width - 1024));
        const unit = at.rect.height / TALL;
        const x = at.rect.left + (WIDE / 2) * unit;
        return { unit, x, floor: at.floor, view: { left: Math.round(x - VIEW.side * unit), top: Math.round(at.floor - VIEW.top * unit), width: Math.round(2 * VIEW.side * unit), height: Math.round((VIEW.top + VIEW.bottom) * unit) } };
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(view, s.view.width, s.view.height, ratio);
        for (const c of [back, front]) sizeCanvas(c, s.view.width, s.view.height, ratio);
        for (const c of [back, view, front]) {
          c.style.left = `${s.view.left}px`;
          c.style.top = `${s.view.top}px`;
        }
        grass = { unit: s.unit, x: s.x - s.view.left, y: s.floor - s.view.top, cp: Math.cos(PITCH), sp: Math.sin(PITCH), dpr: ratio };
        ink = { back: g.back ? grassInk(g.back, grass, true) : [], front: g.front ? grassInk(g.front, grass, false) : [] };
        gl ??= createGlProp(view, GRAVE_FRAGMENT);
        drawn = "";
        draw(s, true);
        drawGround();
      },
      still: (s) => {
        draw(s, true);
        drawGround();
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const hands = stepGrave(grave, dt);
        if (hands.landed) stirAt(0, 0.9);
        if (grave.mode === "x" && !hands.moving) {
          if (!until) until = now + params.stay * 1000;
          else if (now >= until) touch(grave);
        }
        if (grave.mode !== "x") until = 0;
        draw(s, !hands.moving && grave.mode !== "tip" && grave.mode !== "right");

        gustAt = gustAt < 0 ? now + 6500 : gustAt;
        const blow = (now - gustAt) / 1000;
        if (blow > GUST_S + 0.6) gustAt = now + 9000 + rng() * 7000;
        // Wind alone is slow: every second frame is plenty.
        owed += dt;
        if (blow > 0 && blow < GUST_S + 0.6 && !stir.push && !hands.moving && owed < 0.03) return true;
        const step = owed;
        owed = 0;
        stir.push *= Math.exp(-3.2 * step);
        if (Math.abs(stir.push) < 0.01) stir.push = 0;
        const wind = (x: number) => (blow > 0 ? gust(x, blow) : 0) + stir.push * Math.exp(-((x - stir.x) ** 2) / 0.16);
        const leaning = [stepGrass(far, step, (b) => wind(b.x)), stepGrass(near, step, (b) => wind(b.x))].some(Boolean);
        const loose = stepBits(bits, step, (x) => 0.8 * wind(x));
        const alive = leaning || loose || stir.push !== 0 || (blow > 0 && blow < GUST_S + 0.6);
        if (alive) drawGround();
        if (alive || hands.moving) return true;
        api.wakeIn(Math.max(60, Math.min(gustAt - now, until ? until - now : Infinity)));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && box(s);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x, y: s.floor - 0.7 * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const x = (p.x - s.x) / s.unit;
        const y = (s.floor - p.y) / s.unit;
        const near01 = clamp((1.7 - Math.abs(x)) / 0.6, 0, 1) * clamp((1.9 - Math.abs(y - 0.3)) / 1.4, 0, 1);
        const push = clamp(p.vx / 700, -1, 1) * near01;
        if (Math.abs(push) < 0.08) return false;
        stirAt(clamp(x, -1.1, 1.1), push);
        brush(far, x, push);
        brush(near, x, push);
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = box(s);
        if (x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 12 || y > b.top + b.height + 16) return false;
        return touch(grave);
      },
      onScroll: (dy) => {
        stirAt(0, clamp(dy / 90, -0.7, 0.7));
        return true;
      },
      force: {
        x: () => {
          grave.mode = "x";
          const s = api.scene();
          if (s) draw(s, true);
        },
        gust: () => {
          gustAt = performance.now();
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
