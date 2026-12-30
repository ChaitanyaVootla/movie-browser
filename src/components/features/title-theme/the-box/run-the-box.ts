import { ledgeLevel, createGlProp, createRng, faceCircles, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, standClear, styleWriter, type FaceSpot, type GlProp, type Rect } from "../kit";
import { BOX, BOX_FRAGMENT, spotAt } from "./box.glsl";
import { addCrown, paintFlecks, paintFloor, stepFlecks, type Fleck } from "./drops";
import { createBox, open, project, settle, stepBox } from "./motion";
import type { BoxParams } from "./params";

interface Scene {
  body: Rect;
  /** The square GL canvas, layer px. */
  side: number;
  left: number;
  top: number;
  /** Phones: it stands on the letters, so no wet floor. */
  onLogo: boolean;
}
export interface BoxParts {
  layer: HTMLElement;
  box: HTMLCanvasElement;
  floor: HTMLCanvasElement;
  splash: HTMLCanvasElement;
  drop: HTMLElement;
  params: BoxParams;
}
const ASPECT = 1.16;
/** Mills and Somerset in the still: eyes, mouth and chin of each. */
const FACES: readonly FaceSpot[] = [
  [0.605, 0.36, 0.115],
  [0.61, 0.64, 0.095],
  [0.85, 0.2, 0.1],
  [0.85, 0.46, 0.085],
];
const YAW = 0.56;
const PITCH = 0.42;
const CAM = 8;
const ZOOM = 0.7;
/** The box's height as a share of the canvas, and where its middle sits in it. */
const TALL = 0.62;
const MIDDLE = 0.5;
/** Drops already soaked in when the visitor arrives. */
const WET_AT_START = 6.9;

export function runTheBox({ layer, box, floor, splash, drop, params }: BoxParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const state = createBox();
    const flecks: Fleck[] = [];
    const moveBox = styleWriter(box, "transform");
    const moveDrop = styleWriter(drop, "transform");
    const showDrop = styleWriter(drop, "opacity");
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let rain = WET_AT_START;
    let fall: { y: number; x: number; to: number } | null = null;
    let nextDrop = performance.now() + 1200;
    let nextStir = performance.now() + 9000 + rng() * 9000;
    let inside = false;
    let lastKnock = 0;

    const pose = (fine: boolean) => {
      const key = `${state.lift.x.toFixed(3)}|${state.cut.toFixed(3)}|${rain.toFixed(1)}|${state.lean.x.toFixed(3)}|${fine}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uRot: rotation(YAW + state.lean.x * 0.35, PITCH, -state.lean.x), uLift: state.lift.x, uCut: state.cut, uRain: rain, uFine: fine ? 1 : 0 });
    };
    const put = (s: Scene) => moveBox(`translate3d(${(s.left + state.slide.x * s.body.width).toFixed(2)}px,${s.top.toFixed(1)}px,0)`);
    const paintSplash = (s: Scene) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.side, s.side);
      paintFlecks(ctx, flecks);
    };

    return {
      id: "the-box",
      place: (ledge, section, origin) => {
        const at = standClear(ledge, { aspect: ASPECT, share: 0.31 * params.size, phonePx: 78 * params.size, gap: 0.16, lift: -0.07 }, faceCircles(section, origin, FACES));
        if (!at) return null;
        const body = { ...at.rect };
        if (at.mode === "on-logo" && ledge.ink) {
          let floor = at.floor;
          if (ledge.phone) {
            // Phones: the faces fill the right half, so it stands on the first letters, in the black.
            body.left = Math.max(10, ledge.ink.left + body.width * 0.08);
            floor = ledgeLevel(ledge.tops, ledge.ink, body.left + body.width * 0.2, body.left + body.width * 0.8) ?? ledge.ink.top + ledge.ink.height * 0.08;
          }
          body.top = floor + body.height * 0.03 - body.height;
        }
        const side = Math.round(body.height / TALL);
        return { body, side, left: body.left + body.width / 2 - side / 2, top: body.top + body.height / 2 - side * MIDDLE, onLogo: at.mode === "on-logo" };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(box, s.side, s.side, dpr);
        gl ??= createGlProp(box, BOX_FRAGMENT, {
          uCam: CAM,
          uZoom: ZOOM,
          uKeyDir: normalize3([-0.3, 0.55, 0.78]), // the amber light on Mills' cheek
          uKey: [0.92, 0.68, 0.42],
          uFill: [0.03, 0.05, 0.05],
          uRim: [0.5, 0.13, 0.05],
          uGround: -0.93,
          uShadow: 0.9,
        });
        const ground = sizeCanvas(floor, s.body.width * 2.1, s.body.height * 0.5, dpr);
        floor.style.left = `${s.body.left - s.body.width * 0.55}px`;
        floor.style.top = `${s.body.top + s.body.height * 0.72}px`;
        if (ground && !s.onLogo) paintFloor(ground.ctx, s.body.width * 1.05, s.body.height * 0.22, s.body.width);
        ctx = sizeCanvas(splash, s.side, s.side, dpr)?.ctx ?? null;
        splash.style.left = `${s.left}px`;
        splash.style.top = `${s.top}px`;
        drawn = "";
        pose(true);
        put(s);
      },
      still: (s) => put(s),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (now > nextStir && state.phase === "shut") {
          settle(state, rng() < 0.5 ? -1 : 1, 0.7);
          nextStir = now + 12000 + rng() * 14000;
        }
        const moving = stepBox(state, dt);
        // Rain finds the lid (not while it is up: nothing falls into the box).
        if (!fall && now > nextDrop && state.phase === "shut") {
          const i = Math.floor(rain) + 1;
          const { x, z } = spotAt(i);
          const p = project([x, BOX.h + BOX.t, z], rotation(YAW, PITCH, 0), CAM, ZOOM);
          fall = { y: -40, x: s.left + p.x * s.side, to: s.top + p.y * s.side };
        }
        if (fall) {
          fall.y += 1500 * dt;
          if (fall.y >= fall.to) {
            addCrown(flecks, rng, fall.x - s.left, fall.to - s.top, s.body.height / 170);
            rain = Math.floor(rain) + 1.02;
            fall = null;
            nextDrop = now + params.drops * (1100 + 1700 * rng());
          }
        }
        showDrop(fall ? "1" : "0");
        if (fall) moveDrop(`translate3d(${(fall.x - (fall.to - fall.y) * 0.176).toFixed(1)}px,${(fall.y - 30).toFixed(1)}px,0) rotate(-10deg)`);
        const soaking = rain - Math.floor(rain) < 0.9;
        if (soaking) rain = Math.min(Math.floor(rain) + 0.9, rain + dt * 0.6);
        const had = flecks.length > 0;
        stepFlecks(flecks, dt);
        if (had) paintSplash(s);
        pose(!moving && !soaking);
        put(s);
        if (moving || fall || flecks.length || soaking) return true;
        api.wakeIn(Math.max(16, Math.min(nextDrop, nextStir) - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        const near = Math.hypot((p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height / 2) / b.height) < 0.72;
        const came = near && !inside;
        inside = near;
        // One knock per visit of the pointer: it is not a toy, something in it moved.
        if (!came || state.phase !== "shut" || performance.now() - lastKnock < 1400) return false;
        lastKnock = performance.now();
        settle(state, p.x < b.left + b.width / 2 ? 1 : -1);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 12 || y > b.top + b.height + 12) return false;
        return open(state);
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 30 || state.phase !== "shut" || Math.abs(state.lean.v) > 0.05) return false;
        settle(state, dy > 0 ? 1 : -1, 0.6);
      },
      force: {
        lifted: () => {
          Object.assign(state, { phase: "wait", t: -60, cut: 1, lift: { x: 1.12, v: 0 }, ajar: 0.045 });
          api.wake();
        },
        cutting: () => {
          Object.assign(state, { phase: "cut", t: 0.6 });
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
