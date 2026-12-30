/**
 * Wide pages: his fog and his forest thin out into the night over the bank instead of ending in a dark strip. Twice, as
 * the photograph is there twice: as it is, and without the fire's light over it, as much of it as over the photograph.
 */
import { runWideLand, type WideLandSpec } from "../night-shutters/wide-land";
import { PICTURE_NAME } from "./layout";

/** His hair begins at 0.38 of the still. */
const FOG: WideLandSpec = { picture: PICTURE_NAME, end: ({ logo, height }) => logo.left + logo.width - 110 * (height / 540), piece: [0, 0.34], melt: 0, under: 400, dim: 0.22, soft: 11, softBy: 70 };

export interface FarSnow {
  /** The cold picture has been painted, or the hero has another size. */
  lay: (section: HTMLElement, cold: HTMLCanvasElement | null) => void;
  show: (share: number) => void;
  dispose: () => void;
}

export function createFarSnow(look: string): FarSnow {
  let ends: (() => void)[] = [];
  let over: HTMLCanvasElement | null = null;
  let last = "0";
  const dispose = () => {
    ends.forEach((end) => end());
    [ends, over] = [[], null];
  };
  return {
    lay(section, cold) {
      dispose();
      if (!cold) return;
      const made = (canvas: HTMLCanvasElement) => {
        over = canvas;
        canvas.style.opacity = last;
      };
      // Each puts itself below what is there: the photograph comes to lie under the cold one.
      ends = [runWideLand(section, look, FOG, { picture: cold, made }), runWideLand(section, look, FOG)];
    },
    show(share) {
      const now = share.toFixed(2);
      if (now === last) return;
      last = now;
      if (over) over.style.opacity = now;
    },
    dispose,
  };
}
