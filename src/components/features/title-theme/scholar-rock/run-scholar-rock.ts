import { clamp, createGlProp, faceCircles, normalize3, rotation, runProp, sizeGlCanvas, springAtRest, standClear, stepSpring, type FaceSpot, type GlProp, type Rect } from "../kit";
import { createRock, flood, SEAT, stepRock, TOP, wash } from "./motion";
import type { ScholarRockParams } from "./params";
import { ROCK_FRAGMENT } from "./rock.glsl";

interface Scene {
  /** px per world unit. */
  unit: number;
  /** Where the middle of the stand's foot falls, layer px. */
  x: number;
  floor: number;
  /** The canvas, layer px. */
  view: Rect;
  /** How far left the water may come, units (the title is there). */
  left: number;
  onLogo: boolean;
}
export interface ScholarRockParts {
  layer: HTMLElement;
  view: HTMLCanvasElement;
  params: ScholarRockParams;
}
const VIEW = { left: 1.75, right: 1.95, top: 2.3, bottom: 0.44 };
/** The still: the boy's face and the rock in his hands, the woman, the man in the chair, the father. */
const FACES: readonly FaceSpot[] = [[0.47, 0.3, 0.035], [0.473, 0.555, 0.035], [0.27, 0.575, 0.03], [0.34, 0.69, 0.03], [0.705, 0.21, 0.055]];
/** Stand and rock on screen, units. */
const TALL = 1.95;
const WIDE = 1.56;
/** The sun in the still, from the upper left. */
const REST = { x: -0.62, y: 0.66 };

export function runScholarRock({ layer, view, params }: ScholarRockParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const rock = createRock();
    const lx = { x: REST.x, v: 0 };
    const ly = { x: REST.y, v: 0 };
    let aim = { ...REST };
    let clock = 0;
    let washed = 0;
    let gl: GlProp | null = null;
    let dpr = 1;

    const draw = (s: Scene, fine: boolean) => {
      gl?.draw({
        uFine: fine ? 1 : 0,
        uUnit: s.unit * dpr,
        uOrigin: [(s.x - s.view.left) * dpr, (s.view.top + s.view.height - s.floor) * dpr],
        uClock: clock,
        uWater: rock.water,
        uTide: rock.tide,
        uMud: rock.mud,
        uFloor: s.onLogo ? 0 : 1,
        uLeft: s.left,
        uAt: [rock.x, SEAT - 0.045 + rock.lift, 0],
        uM: rotation(rock.yaw, 0, rock.roll),
        uKeyDir: normalize3([lx.x, ly.x, 0.62]),
      });
    };
    const box = (s: Scene): Rect => ({ left: s.x - (WIDE / 2) * s.unit, top: s.floor - TALL * s.unit, width: WIDE * s.unit, height: TALL * s.unit });

    return {
      id: "scholar-rock",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const at = standClear(ledge, { aspect: WIDE / TALL, share: 0.3 * params.size, phonePx: 84 * params.size, gap: 0.2 }, faceCircles(section, origin, FACES));
        if (!at) return null;
        const unit = at.rect.height / TALL;
        const x = at.rect.left + (WIDE / 2) * unit;
        const onLogo = at.mode === "on-logo";
        return {
          unit, x, onLogo,
          floor: at.floor,
          left: onLogo ? 1.3 : clamp((x - (ledge.ink ? ledge.ink.left + ledge.ink.width : 0)) / unit + 0.12, 0.9, 1.7),
          view: { left: Math.round(x - VIEW.left * unit), top: Math.round(at.floor - VIEW.top * unit), width: Math.round((VIEW.left + VIEW.right) * unit), height: Math.round((VIEW.top + VIEW.bottom) * unit) },
        };
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(view, s.view.width, s.view.height, ratio);
        view.style.left = `${s.view.left}px`;
        view.style.top = `${s.view.top}px`;
        gl ??= createGlProp(view, ROCK_FRAGMENT);
        draw(s, true);
      },
      still: (s) => draw(s, true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        clock += dt;
        const wet = stepRock(rock, dt, TOP * params.flood);
        stepSpring(lx, aim.x, dt, 1.1, 1);
        stepSpring(ly, aim.y, dt, 1.1, 1);
        const lit = !springAtRest(lx, aim.x, 0.004) || !springAtRest(ly, aim.y, 0.004);
        if (wet || lit) {
          draw(s, false);
          washed = now;
          return true;
        }
        // The mud line goes slowly: a picture now and then is enough.
        const left = wash(rock, washed ? (now - washed) / 1000 : 0);
        washed = now;
        draw(s, true);
        if (left) api.wakeIn(900);
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && box(s);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x, y: s.floor - 0.9 * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const dx = (p.x - s.x) / s.unit;
        const dy = (s.floor - p.y) / s.unit - 0.9;
        const d = Math.hypot(dx, dy);
        const near = clamp((3.2 - d) / 1.4, 0, 1);
        const to = { x: REST.x + (clamp(dx * 0.85, -1.3, 1.3) - REST.x) * near, y: REST.y + (clamp(0.3 + dy * 0.6, -0.12, 1.1) - REST.y) * near };
        if (Math.abs(to.x - aim.x) + Math.abs(to.y - aim.y) < 0.01) return false;
        aim = to;
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = box(s);
        if (x < b.left - 14 || x > b.left + b.width + 14 || y < b.top - 14 || y > b.top + b.height + 14) return false;
        return flood(rock);
      },
      onScroll: (dy) => {
        // Even the scroll moves only its light.
        ly.v += clamp(dy / 60, -1, 1) * 1.6;
        return true;
      },
      force: {
        flood: () => {
          rock.t = -1;
          flood(rock);
          for (let i = 0; i < 120; i++) stepRock(rock, 1 / 60, TOP * params.flood);
          clock += 2;
          const s = api.scene();
          if (s) draw(s, true);
          rock.t = -1;
        },
        tide: () => {
          Object.assign(rock, createRock(), { tide: TOP * params.flood, mud: 1 });
          const s = api.scene();
          if (s) draw(s, true);
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
