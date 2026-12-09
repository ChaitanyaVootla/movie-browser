/**
 * The guide's sandworm (`sand-worm.ts`, used as it is) on its own canvas: made
 * for the patch it breaches in, drawn with room either side so the body is not
 * cut where it meets the sand, faded out under the sand line, and read back as
 * the circles the sand collides with.
 */

import {
  WORM_SEGMENTS,
  createWorm,
  type Worm,
} from "@/components/features/universe/guide/sand-worm";
import { SAND_LINE } from "./drift";
import type { WormBody } from "./grains";

export interface WormPatch {
  /** The patch size it was made for (its sprites are painted for it). */
  key: string;
  radius: number;
  /** The place (at or under 0) where the head is `lead` px before the patch, under the sand. */
  placeBefore(lead: number): number;
  /**
   * Put the worm at `t` and write its segments into `body`, in canvas space
   * (`left`, `top`: the patch's corner). `moving`: the body was placed last
   * frame too, so its speed is known.
   */
  place(t: number, direction: 1 | -1, left: number, top: number, body: WormBody, moving: boolean): void;
  /** Draw it onto `ctx`, the patch's corner at (`left`, `top`). */
  draw(ctx: CanvasRenderingContext2D, left: number, top: number): void;
}

export function emptyBody(): WormBody {
  return {
    count: WORM_SEGMENTS,
    x: new Float32Array(WORM_SEGMENTS),
    y: new Float32Array(WORM_SEGMENTS),
    r: new Float32Array(WORM_SEGMENTS),
    velX: new Float32Array(WORM_SEGMENTS),
    velY: new Float32Array(WORM_SEGMENTS),
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  };
}

/**
 * The worm's `draw` sets the canvas transform itself. This hands it a context
 * whose transforms are all moved `dx` to the right, so it can draw into a
 * canvas with a margin.
 */
function shifted(ctx: CanvasRenderingContext2D, dx: number): CanvasRenderingContext2D {
  return new Proxy(ctx, {
    get(target, key) {
      if (key === "setTransform") {
        return (a: number, b: number, c: number, d: number, e: number, f: number) =>
          target.setTransform(a, b, c, d, e + dx, f);
      }
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
    set(target, key, value) {
      return Reflect.set(target, key, value, target);
    },
  });
}

export function createWormPatch(width: number, height: number): WormPatch | null {
  const worm: Worm | null = createWorm(width, height, 1);
  if (!worm) return null;
  const margin = Math.ceil(worm.radius * 1.4);
  const canvas = document.createElement("canvas");
  canvas.width = width + margin * 2;
  canvas.height = height;
  const own = canvas.getContext("2d");
  if (!own) return null;
  const inner = shifted(own, margin);
  // Into the sand: the body fades out under the sand line.
  const under = own.createLinearGradient(0, height * (SAND_LINE - 0.06), 0, height * (SAND_LINE + 0.03));
  under.addColorStop(0, "rgba(0, 0, 0, 0)");
  under.addColorStop(1, "rgba(0, 0, 0, 1)");

  // The head's run in before the patch is a straight line: measure its pace once.
  worm.place(0, 1);
  const headAtZero = worm.x[0];
  worm.place(-0.02, 1);
  const pace = (headAtZero - worm.x[0]) / 0.02;

  return {
    key: `${width}x${height}`,
    radius: worm.radius,
    placeBefore(lead) {
      const extra = lead + headAtZero;
      return pace > 0 && extra > 0 ? -extra / pace : 0;
    },
    place(t, direction, left, top, body, moving) {
      worm.place(t, direction);
      const reach = worm.radius * 1.2;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let j = 0; j < WORM_SEGMENTS; j += 1) {
        const sx = worm.x[j] + left;
        const sy = worm.y[j] + top;
        body.velX[j] = moving ? Math.min(40, Math.max(-40, sx - body.x[j])) : 0;
        body.velY[j] = moving ? Math.min(40, Math.max(-40, sy - body.y[j])) : 0;
        body.x[j] = sx;
        body.y[j] = sy;
        body.r[j] = worm.r[j];
        if (sx - reach < minX) minX = sx - reach;
        if (sx + reach > maxX) maxX = sx + reach;
        if (sy - reach < minY) minY = sy - reach;
        if (sy + reach > maxY) maxY = sy + reach;
      }
      body.left = minX;
      body.top = minY;
      body.right = maxX;
      body.bottom = maxY;
    },
    draw(ctx, left, top) {
      own.setTransform(1, 0, 0, 1, 0, 0);
      own.globalCompositeOperation = "source-over";
      own.clearRect(0, 0, canvas.width, canvas.height);
      worm.draw(inner);
      own.setTransform(1, 0, 0, 1, 0, 0);
      own.globalCompositeOperation = "destination-out";
      own.fillStyle = under;
      own.fillRect(0, 0, canvas.width, canvas.height);
      own.globalCompositeOperation = "source-over";
      ctx.drawImage(canvas, left - margin, top);
    },
  };
}
