import { createGlProp, createRng, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp } from "../kit";
import { DOORS_FRAGMENT, HINGE } from "./doors.glsl";
import { hatch, paintAir, shake, stepDust, stepFlies, takeOff, type Dust, type Fly, type Perch } from "./flies";
import { doorUniforms } from "./geometry";
import { paintGrass } from "./grass";
import { SPAN, VIEW, placeDoors, type DoorsScene } from "./layout";
import { createDoors, handAt, lurkAt, notice, shove, stepDoors } from "./motion";
import type { ChainedDoorsParams } from "./params";

export interface ChainedDoorsParts {
  layer: HTMLElement;
  /** What stands and jolts: the doors and their shade on the ground. */
  stand: HTMLElement;
  shade: HTMLElement;
  doors: HTMLCanvasElement;
  /** Dry grass over the foot of the frame. */
  grass: HTMLCanvasElement;
  air: HTMLCanvasElement;
  params: ChainedDoorsParams;
}
/** The still picture: the gap a little wider, a hand already through it. */
const STILL = { left: 0.27, right: 0.25, hand: [1, 0.96, 0.9, 0.72] } as const;

export function runChainedDoors({ layer, stand, shade, doors, grass, air, params }: ChainedDoorsParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<DoorsScene>(layer, (api) => {
    const state = createDoors();
    const dust: Dust[] = [];
    let flies: Fly[] = [];
    const jolt = styleWriter(stand, "transform");
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let snapped = false;
    let nextNudge = performance.now() + 3500;
    let nextFly = performance.now() + 1500;

    /** Flies sit on the leaves and on the frame, more of them round the gap. */
    const perch: Perch = (r) => {
      const s = api.scene();
      if (!s) return { x: 0, y: 0 };
      const u = r() < 0.5 ? (r() - 0.5) * 0.7 : (r() - 0.5) * 1.6;
      return { x: s.left + s.side / 2 + u * s.unit - s.air.left, y: s.top + s.side / 2 - (r() * 1.55 - 0.7) * s.unit - s.air.top };
    };
    const pose = (fine: boolean) => {
      const held = api.reducedMotion;
      const left = held ? STILL.left : state.left.x;
      const right = held ? STILL.right : state.right.x;
      const ring = state.snap * Math.sin(state.t * 95);
      const u = doorUniforms(left, right);
      const [a, b, c] = u.uSag;
      const lurk = lurkAt(state.lurk);
      const hands = [held ? STILL.hand : handAt(state.t, 0), handAt(state.t, 1)];
      const key = [left, right, ring, state.lock.x, ...lurk, ...hands[0], ...hands[1]].map((v) => v.toFixed(3)).join() + fine;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ ...u, uSag: [a + 0.012 * ring, b - 0.02 * ring, c + 0.014 * ring], uRot: rotation(VIEW.yaw, VIEW.pitch, 0), uLock: state.lock.x, uLurk: lurk, uHandA: hands[0], uHandB: hands[1], uFine: fine ? 1 : 0 });
    };
    const paintFlies = (s: DoorsScene) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.air.width, s.air.height);
      paintAir(ctx, flies, dust, s.phone ? 1 : 1.55);
    };

    return {
      id: "chained-doors",
      place: (ledge) => (ledge.settled ? placeDoors(ledge, params.size) : null),
      paint: (s, dpr) => {
        sizeGlCanvas(doors, s.side, s.side, dpr);
        gl ??= createGlProp(doors, DOORS_FRAGMENT, {
          // The still's light: a white hole in the cloud, high on the right, through dust.
          uKeyDir: normalize3([0.42, 0.72, 0.72]),
          uKey: [0.92, 0.92, 0.74],
          uFill: [0.046, 0.05, 0.036],
          uRim: [0.12, 0.12, 0.085],
          uZoom: 1 / SPAN,
        });
        Object.assign(doors.style, { left: `${s.left}px`, top: `${s.top}px` });
        Object.assign(shade.style, { left: `${s.body.left - s.unit * 0.3}px`, top: `${s.body.top + s.body.height - s.unit * 0.13}px`, width: `${s.body.width + s.unit * 0.6}px`, height: `${s.unit * 0.28}px` });
        Object.assign(air.style, { left: `${s.air.left}px`, top: `${s.air.top}px` });
        // On the title's letters there is no field.
        const lead = s.unit * 0.35;
        const tall = s.unit * 0.36;
        Object.assign(grass.style, { left: `${s.body.left - lead}px`, top: `${s.body.top + s.body.height - s.unit * 0.24}px` });
        const g = sizeCanvas(grass, s.body.width + lead * 2, tall, dpr)?.ctx;
        if (g && !s.perched) paintGrass(g, lead, s.body.width, s.unit * 0.24, s.unit);
        ctx = sizeCanvas(air, s.air.width, s.air.height, dpr)?.ctx ?? null;
        flies = hatch(Math.round(s.phone ? Math.min(3, params.flies) : params.flies), rng, perch);
        drawn = "";
        pose(true);
        paintFlies(s);
      },
      still: (s) => {
        pose(true);
        paintFlies(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (state.t < 0 && state.lurk < 0 && now > nextNudge) {
          // Somebody walks into them, on the inside.
          (rng() < 0.5 ? state.left : state.right).v += 0.55 + 0.35 * rng();
          nextNudge = now + params.nudge * (650 + 700 * rng());
        }
        const moving = stepDoors(state, dt);
        pose(!moving);
        if (state.snap > 0.2 && !snapped) {
          snapped = true;
          shake(dust, rng, s.left + s.side / 2 - HINGE * s.unit - s.air.left, s.body.top + s.unit * 0.1 - s.air.top, HINGE * 2 * s.unit, 34);
          for (const f of flies) takeOff(f, rng, perch, s.unit, 1.25);
        } else if (state.snap < 0.05) snapped = false;
        jolt(state.snap ? `translate3d(0,${(state.snap * 2.4 * Math.cos(state.t * 70)).toFixed(1)}px,0)` : "none");
        if (now > nextFly && flies.length) {
          takeOff(flies[Math.floor(rng() * flies.length)], rng, perch, s.unit);
          nextFly = now + 4200 + 5200 * rng();
        }
        const were = dust.length > 0 || flies.some((f) => f.t >= 0);
        const buzz = stepFlies(flies, dt, s.air.width, s.air.height);
        const falling = stepDust(dust, dt);
        if (were) paintFlies(s);
        if (moving || buzz || falling) return true;
        api.wakeIn(Math.max(100, Math.min(nextNudge, nextFly) - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const b = api.scene()?.body;
        if (!b) return false;
        const near = Math.hypot((p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height / 2) / b.height) < 0.68;
        if (!notice(state, near)) return false;
      },
      onClick: (x, y) => {
        const b = api.scene()?.body;
        if (!b || x < b.left - 8 || x > b.left + b.width + 8 || y < b.top - 8 || y > b.top + b.height + 8) return false;
        return shove(state);
      },
      onScroll: (dy) => {
        if (state.t >= 0) return false;
        const k = Math.max(-0.7, Math.min(0.7, dy * 0.012));
        state.left.v += k;
        state.right.v += k * 0.7;
      },
      force: {
        hands: () => {
          Object.assign(state, { t: 1.9 });
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
