import type { Scene } from "./scene";

/**
 * Draws one frame into a cleared canvas. `t` is seconds since start, `dt` the
 * frame step (0 for a still frame under reduced motion).
 */
export type Renderer = (g: CanvasRenderingContext2D, s: Scene, t: number, dt: number) => void;

export interface KindDef {
  /** Canvas px per css px. Soft lights render small and are upscaled (free blur). */
  scale: number;
  /** How the canvas blends over the hero. */
  blend: "screen" | "normal";
  /** Frame cap. */
  fps: number;
  /** 0..1: how much of the light is taken back over the title block. */
  guard: number;
  create: () => Renderer;
  /** The moment (seconds) drawn as the reduced-motion still frame. */
  stillAt?: number;
  /** The point `scale` grows the light from (canvas px); default the picture centre. */
  anchor?: (s: Scene) => [number, number];
}
