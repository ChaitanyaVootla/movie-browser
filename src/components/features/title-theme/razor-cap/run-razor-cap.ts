import { createGlProp, createRng, measureBackdrop, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp } from "../kit";
import { createDusk } from "../studio-light/dusk";
import { CAP_FRAGMENT } from "./cap.glsl";
import { HOOK, LAID, VIEW, placeCap, project, type CapScene } from "./layout";
import { createCap, flick, flightAt, glintAt, stepCap } from "./motion";
import type { RazorCapParams } from "./params";
import { knock, paintSoot, stepSoot, type Mote } from "./soot";

export interface RazorCapParts {
  layer: HTMLElement;
  shade: HTMLElement;
  cap: HTMLCanvasElement;
  soot: HTMLCanvasElement;
  /** The flash off the edge. */
  star: HTMLElement;
  params: RazorCapParams;
}
/** The middle of the peak's edge, in cap units. */
const EDGE = [1.06, -0.24, 0.1] as const;

export function runRazorCap({ layer, shade, cap, soot, star, params }: RazorCapParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<CapScene>(layer, (api) => {
    const state = createCap();
    const dusk = createDusk(0.8);
    const motes: Mote[] = [];
    const move = styleWriter(cap, "transform");
    const moveStar = styleWriter(star, "transform");
    const showShade = styleWriter(shade, "opacity");
    const showStar = styleWriter(star, "opacity");
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let away = false;
    let nextGlint = performance.now() + 1800;
    // Under reduced motion the edge simply lies in the light.
    const resting = api.reducedMotion ? 0.35 : -9;

    const pose = (s: CapScene, fine: boolean) => {
      const f = flightAt(state.t);
      const flying = state.t >= 0;
      const level = flying ? f.level : 0;
      const yaw = s.hang.yaw + 0.16 * state.tip.x + (flying ? -Math.PI * 2 * f.spin : 0);
      const pitch = s.hang.pitch + (0.5 - s.hang.pitch) * level + 0.1 * state.tip.x;
      const roll = (s.hang.roll + state.swing.x + 0.3 * state.tip.x) * (1 - level) + 0.2 * level * Math.sin(state.t * 2.2);
      const glint = state.glint >= 0 ? glintAt(state.glint) : resting;
      const flash = flying ? f.flash : 0;
      const key = [yaw, pitch, roll, glint, flash].map((v) => v.toFixed(3)).join() + fine;
      if (key !== drawn && gl) {
        drawn = key;
        gl.draw({ uRot: rotation(yaw, pitch, roll), uGlint: glint, uFlash: flash, uFine: fine ? 1 : 0 });
      }
      // On the letter it turns about the letter; in the air about itself.
      const held = project(HOOK, s.hang.yaw, pitch, roll);
      const free = project(HOOK, s.hang.yaw, s.hang.pitch, s.hang.roll);
      const hx = held.x + (free.x - held.x) * level;
      const hy = held.y + (free.y - held.y) * level;
      const x = s.hook.x - hx * s.unit + (flying ? f.across * s.across : 0);
      const y = s.hook.y - hy * s.unit - (flying ? f.up * s.up : 0);
      move(`translate3d(${(x - s.side / 2).toFixed(1)}px,${(y - s.side / 2).toFixed(1)}px,0)`);
      showShade((flying ? 1 - Math.min(1, f.level * 2) : 1).toFixed(2));
      const e = project(EDGE, yaw, pitch, roll);
      const small = state.glint >= 0 && !flying ? 0.55 * Math.exp(-((glint / 0.42) ** 2)) : 0;
      const shine = Math.max(flash, small);
      showStar(shine < 0.02 ? "0" : shine.toFixed(2));
      if (shine >= 0.02) moveStar(`translate3d(${(x + e.x * s.unit).toFixed(1)}px,${(y + e.y * s.unit).toFixed(1)}px,0) scale(${((s.unit / 100) * (0.35 + 0.95 * shine)).toFixed(3)})`);
      return { x, y };
    };
    const paintMotes = (s: CapScene) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.width, s.height);
      paintSoot(ctx, motes);
    };

    return {
      id: "razor-cap",
      place: (ledge, section, origin) => {
        const words = ledge.ink ? ledge.ink.left + ledge.ink.width : 0;
        dusk.place(ledge.phone ? null : measureBackdrop(section, origin), ledge.width, words);
        return ledge.settled ? placeCap(ledge, params.size) : null;
      },
      paint: (s, dpr) => {
        sizeGlCanvas(cap, s.side, s.side, dpr);
        gl ??= createGlProp(cap, CAP_FRAGMENT, {
          // The still's light: a white sky behind cloud, above and a little behind us.
          uKeyDir: normalize3([-0.24, 0.8, 0.55]),
          uKey: [1.04, 0.95, 0.78],
          uFill: [0.074, 0.066, 0.05],
          uRim: [0.3, 0.27, 0.21],
          uZoom: 1 / VIEW,
        });
        Object.assign(shade.style, { width: `${s.unit * 1.5}px`, height: `${s.unit * 0.9}px`, transform: s.hang === LAID ? `translate(${(s.body.left + s.unit * 0.2).toFixed(1)}px,${(s.body.top + s.body.height - s.unit * 0.3).toFixed(1)}px) scaleY(0.45)` : `translate(${(s.body.left - s.unit * 0.1).toFixed(1)}px,${(s.body.top + s.unit * 0.42).toFixed(1)}px) rotate(38deg)` });
        // Soot needs no more than one pixel a point.
        ctx = sizeCanvas(soot, s.width, s.height, 1)?.ctx ?? null;
        drawn = "";
        pose(s, true);
        paintMotes(s);
      },
      still: (s) => void pose(s, true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (state.t < 0 && state.glint < 0 && now > nextGlint) state.glint = 0;
        const flew = state.t >= 0;
        const moving = stepCap(state, dt);
        const at = pose(s, state.t < 0);
        if (state.t > 0.24 && !away) {
          away = true;
          knock(motes, rng, at.x, at.y, s.unit * 1.7, 46, s.across * 0.8, -60);
        }
        if (flew && state.t < 0) {
          away = false;
          knock(motes, rng, at.x, at.y, s.unit * 1.7, 38, 20, 40);
        }
        if (state.glint >= 0) nextGlint = now + params.glint * (700 + 700 * rng());
        const had = motes.length > 0;
        const sooty = stepSoot(motes, dt);
        if (had) paintMotes(s);
        if (moving || sooty) return true;
        api.wakeIn(Math.max(100, nextGlint - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const b = api.scene()?.body;
        if (!b || state.t >= 0) return false;
        const near = Math.hypot((p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height / 2) / b.height) < 0.62 ? 1 : 0;
        if (near === state.tipTo) return false;
        state.tipTo = near;
        if (near) state.glint = 0;
      },
      onClick: (x, y) => {
        const b = api.scene()?.body;
        if (!b || x < b.left - 10 || x > b.left + b.width + 10 || y < b.top - 10 || y > b.top + b.height + 10) return false;
        return flick(state);
      },
      onScroll: (dy) => {
        if (state.t >= 0) return false;
        state.swing.v += Math.max(-1.6, Math.min(1.6, dy * 0.02));
      },
      force: {
        far: () => {
          state.t = 1.27;
          api.wake();
        },
      },
      dispose: () => {
        dusk.remove();
        gl?.dispose();
      },
    };
  });
}
