import { clearOf, createGlProp, createRng, createRope, faceCircles, randomSeed, relRect, rotation, runProp, sizeCanvas, sizeGlCanvas, stepRope, styleWriter, type FaceSpot, type GlProp, type Point, type Rect, type RopeNode } from "../kit";
import { beadSprites, drawChain, hangingLoop, paintHook } from "./chain";
import { GEM_FRAGMENT } from "./gem.glsl";
import { PENDANT, placeHeart, type HeartScene } from "./layout";
import { BAIL, brush, createNecklace, lookOf, slip, stepNecklace, type HeartRoom } from "./motion";
import type { OceanHeartParams } from "./params";
import { createSplash, paintSea, paintSurface, paintTrail, startSplash, stepSplash } from "./water";

/** The box of an element's words themselves (its own box is as wide as the column). */
function wordsOf(el: Element | null, origin: DOMRect): Rect | null {
  if (!el) return null;
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  return r.width > 1 ? relRect(r, origin) : null;
}

export interface OceanHeartParts {
  layer: HTMLElement;
  /** The hook and the still water: painted once. */
  still: HTMLCanvasElement;
  /** Chain, and the light under water: behind the stone. */
  back: HTMLCanvasElement;
  gem: HTMLCanvasElement;
  /** Rings, drops, bubbles: over the stone. */
  front: HTMLCanvasElement;
  params: OceanHeartParams;
}
/** The GL canvas's side in stone units (the stone turns inside it). */
const SIDE = 3.05;
const PITCH = 0.07;
/** It hangs from the title's own line, so it cannot step aside: smaller and nearer to the letters until the hook and the stone are off their faces. */
const SIZES = [1, 0.88, 0.76, 0.66];
/** Jack and Rose in the still. */
const FACES: readonly FaceSpot[] = [
  [0.478, 0.22, 0.054],
  [0.595, 0.22, 0.056],
];

export function runOceanHeart({ layer, still, back, gem, front, params }: OceanHeartParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<HeartScene>(layer, (api) => {
    const n = createNecklace();
    const splash = createSplash();
    const moveGem = styleWriter(gem, "transform");
    const fadeGem = styleWriter(gem, "opacity");
    let gl: GlProp | null = null;
    let backCtx: CanvasRenderingContext2D | null = null;
    let frontCtx: CanvasRenderingContext2D | null = null;
    let beads: HTMLCanvasElement[] = [];
    let rope: RopeNode[] = [];
    let drawn = "";
    let frontDirty = false;
    let tick = 0;
    let nextDraft = performance.now() + params.draft * 500;

    const room = (s: HeartScene): HeartRoom => ({ drop: s.drop, unit: s.unit, toWater: s.water - (s.cup.y + s.drop + BAIL * s.unit) });
    const view = (s: HeartScene): Rect => {
      const left = Math.min(s.rail.x - s.rail.run - 6, s.cup.x - s.unit * 3.4);
      const top = s.cup.y - s.unit * 1.1;
      return { left, top, width: Math.min(s.width, s.cup.x + s.unit * 3.4) - left, height: s.height - top };
    };
    const free = () => n.phase === "fall" || n.phase === "sink" || n.phase === "gone";
    /** The bail and the stone's middle, layer px, and its lean. */
    const pose = (s: HeartScene): { bail: Point; mid: Point; roll: number } => {
      const arm = BAIL * s.unit;
      if (free()) {
        const mid = { x: s.cup.x + n.x, y: s.cup.y + s.drop + arm + n.y };
        return { mid, roll: n.roll, bail: { x: mid.x - Math.sin(n.roll) * arm, y: mid.y - Math.cos(n.roll) * arm } };
      }
      const roll = n.swing.x + n.lean.x;
      const bail = { x: s.cup.x + n.x + Math.sin(n.swing.x) * s.drop, y: s.cup.y + n.y + Math.cos(n.swing.x) * s.drop };
      return { bail, roll, mid: { x: bail.x + Math.sin(roll) * arm, y: bail.y + Math.cos(roll) * arm } };
    };
    const loopWidth = (s: HeartScene) => s.unit * 0.085;
    const drawGem = (s: HeartScene, fine: boolean) => {
      const at = pose(s);
      const look = lookOf(n);
      const half = (SIDE * s.unit) / 2;
      moveGem(`translate3d(${(at.mid.x - half).toFixed(2)}px,${(at.mid.y - half).toFixed(2)}px,0) scale(${look.scale.toFixed(3)})`);
      fadeGem(look.opacity.toFixed(3));
      const yaw = Math.round(n.yaw.x * 260) / 260;
      const roll = Math.round(at.roll * 260) / 260;
      const key = `${yaw}|${roll}|${fine}|${look.deep > 0 ? n.t.toFixed(2) : 0}`;
      if (key === drawn || !gl || look.opacity <= 0) return;
      drawn = key;
      gl.draw({ uRot: rotation(yaw, PITCH, roll), uFine: fine ? 1 : 0, uDeep: look.deep, uWake: n.t });
    };
    const drawBack = (s: HeartScene) => {
      if (!backCtx) return;
      const v = view(s);
      const at = pose(s);
      const look = lookOf(n);
      const c = backCtx;
      if (n.phase === "hang" && splash.t < 0) c.clearRect(s.cup.x - v.left - s.unit * 1.2, 0, s.unit * 2.4, s.drop + s.unit * 1.8);
      else c.clearRect(0, 0, v.width, v.height);
      c.save();
      c.translate(-v.left, -v.top);
      paintTrail(c, splash, s.unit, look.opacity);
      c.globalAlpha = look.opacity;
      if (free()) {
        c.translate(at.mid.x, at.mid.y);
        c.scale(look.scale, look.scale);
        c.translate(-at.mid.x, -at.mid.y);
        if (look.opacity > 0) drawChain(c, rope, beads, s.unit * 0.05, n.roll * 3);
      } else {
        const cup = { x: s.cup.x + n.x, y: s.cup.y + n.y - s.rail.h * 0.5 };
        drawChain(c, hangingLoop(cup, at.bail, loopWidth(s), -n.swing.v * s.unit * 0.05), beads, s.unit * 0.05, n.swing.x * 9 + n.yaw.x * 2);
      }
      c.restore();
    };
    const drawFront = (s: HeartScene) => {
      if (!frontCtx || (splash.t < 0 && !frontDirty)) return;
      const v = view(s);
      frontCtx.clearRect(0, 0, v.width, v.height);
      frontDirty = splash.t >= 0;
      frontCtx.save();
      frontCtx.translate(-v.left, -v.top);
      paintSurface(frontCtx, splash, s.water, s.unit, s.sea ? s.unit * 3.2 : s.unit * 1.7);
      frontCtx.restore();
    };
    /** Lets go: the loop keeps its shape for a moment and trails after the stone. */
    const freeRope = (s: HeartScene) => {
      const at = pose(s);
      const pts = hangingLoop({ x: s.cup.x + n.x, y: s.cup.y + n.y }, at.bail, loopWidth(s), 0);
      rope = createRope(0, 0, 0, 0, pts.length - 1);
      rope.forEach((r, i) => Object.assign(r, { x: pts[i].x, y: pts[i].y, px: pts[i].x, py: pts[i].y - 0.5 }));
    };
    const stepChain = (s: HeartScene, dt: number) => {
      const { bail } = pose(s);
      for (const end of [rope[0], rope[rope.length - 1]]) Object.assign(end, { x: bail.x, y: bail.y, pin: true });
      const wet = n.phase !== "fall";
      stepRope(rope, dt, { segment: (s.drop * 2 + loopWidth(s) * 3) / (rope.length - 1), gravity: wet ? 26 : 1500, drag: wet ? 5 : 1.4, iterations: 14, bend: 0.12 });
    };

    return {
      id: "ocean-heart",
      place: (ledge, section, origin) => {
        const words = wordsOf(section.querySelector("blockquote"), origin);
        const faces = faceCircles(section, origin, FACES);
        for (const k of SIZES) {
          const s = placeHeart(ledge, params.size * k, words);
          const half = PENDANT.halfWidth * s.unit;
          const top = s.cup.y + s.drop;
          const hook = { left: s.cup.x - s.unit * 0.5, top: s.cup.y - s.unit * 0.24, width: s.unit * 0.75, height: s.drop };
          if (clearOf(hook, faces) && clearOf({ left: s.cup.x - half, top, width: half * 2, height: (PENDANT.top - PENDANT.bottom) * s.unit }, faces)) return s;
        }
        return null;
      },
      paint: (s, dpr) => {
        const v = view(s);
        for (const el of [still, back, front]) {
          el.style.left = `${v.left}px`;
          el.style.top = `${v.top}px`;
        }
        const base = sizeCanvas(still, v.width, v.height, dpr);
        if (base) {
          const { ctx } = base;
          if (s.sea) {
            ctx.save();
            ctx.translate(0, s.water - v.top);
            paintSea(ctx, v.width, v.top + v.height - s.water, s.cup.x - v.left, s.unit);
            ctx.restore();
          }
          ctx.save();
          ctx.translate(-v.left, -v.top);
          paintHook(ctx, s);
          ctx.restore();
        }
        backCtx = sizeCanvas(back, v.width, v.height, dpr)?.ctx ?? null;
        frontCtx = sizeCanvas(front, v.width, v.height, dpr)?.ctx ?? null;
        beads = beadSprites(s.unit * 0.05, Math.max(2, dpr));
        const side = SIDE * s.unit;
        sizeGlCanvas(gem, side, side, dpr);
        gl ??= createGlProp(gem, GEM_FRAGMENT, { uZoom: 2 / SIDE });
        drawn = "";
        drawGem(s, true);
        drawBack(s);
      },
      still: (s) => {
        drawGem(s, true);
        drawBack(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (now > nextDraft && n.phase === "hang") {
          nextDraft = now + params.draft * (800 + 500 * rng());
          n.yaw.v += (rng() < 0.5 ? -1 : 1) * (0.2 + rng() * 0.14);
          n.swing.v += (rng() - 0.5) * 0.16;
        }
        const was = n.phase;
        const { moving, splash: hit } = stepNecklace(n, dt, room(s));
        if (was === "slip" && n.phase === "fall") freeRope(s);
        if (hit) startSplash(splash, rng, s.cup.x + n.x, s.water, s.unit);
        if (free() && rope.length) stepChain(s, dt);
        const at = pose(s).mid;
        const wet = stepSplash(splash, rng, dt, s.water, s.unit, n.phase === "sink" ? { ...at, scale: lookOf(n).scale } : null);
        const busy = moving || wet;
        // A slow sway needs half the frames.
        if (busy && n.phase === "hang" && splash.t < 0 && !frontDirty && Math.abs(n.swing.v) < 0.3 && Math.abs(n.yaw.v) < 0.35 && ++tick % 2) return true;
        drawGem(s, !busy);
        drawBack(s);
        drawFront(s);
        if (busy) return true;
        api.wakeIn(Math.max(300, nextDraft - now));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const w = PENDANT.halfWidth * s.unit;
        return { left: s.cup.x - w, top: s.cup.y - 2, width: w * 2, height: s.drop + (PENDANT.top - PENDANT.bottom) * s.unit };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.cup.x, y: s.cup.y + s.drop + BAIL * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || n.phase !== "hang") return false;
        const { mid } = pose(s);
        const near = 1 - Math.hypot(p.x - mid.x, p.y - mid.y) / (s.unit * 2.1);
        if (near <= 0) return false;
        brush(n, near, p.vx, p.x - mid.x);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const { mid } = pose(s);
        if (Math.abs(x - mid.x) > s.unit * 1.45 || y < s.cup.y - 8 || y > mid.y + s.unit * 1.5) return false;
        return slip(n);
      },
      onScroll: (dy) => {
        if (n.phase !== "hang") return false;
        n.swing.v += Math.max(-0.5, Math.min(0.5, dy * 0.004));
        n.yaw.v += Math.max(-0.5, Math.min(0.5, dy * 0.005));
      },
      dispose: () => gl?.dispose(),
    };
  });
}
