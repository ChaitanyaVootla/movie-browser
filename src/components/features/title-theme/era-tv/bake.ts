/** Draws a cabinet once, off the page, and keeps bitmaps: the set in the room's light, and what its tube adds. */
import { createGlProp, createRng, normalize3, sizeGlCanvas, type Point } from "../kit";
import { CABINETS } from "./cabinets.glsl";
import { CAMERA, SETS, tubeOutline } from "./sets";

export interface Baked {
  body: HTMLCanvasElement;
  /** The tube's light on the set, in its own colour and in the red of what is underneath. */
  beam: HTMLCanvasElement;
  red: HTMLCanvasElement;
  /** Its shadow on the wall. */
  shadow: HTMLCanvasElement;
  /** Edge of the glass, 0..1 of the picture. */
  glass: Point[];
}
/** The wall's light: olive, low and from the right; next to nothing from the dark side. */
const LIGHT = {
  ...CAMERA,
  uKeyDir: normalize3([0.62, 0.62, 0.66]),
  uKey: [1.12, 1.02, 0.76],
  uFill: [0.1, 0.1, 0.075],
  uRim: [0.12, 0.11, 0.065],
  uExposure: 1.02,
};

const sheet = (w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D | null] => {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return [el, el.getContext("2d")];
};
const copy = (from: HTMLCanvasElement) => {
  const [el, c] = sheet(from.width, from.height);
  c?.drawImage(from, 0, 0);
  return el;
};
function tinted(from: HTMLCanvasElement, rgb: readonly number[]): HTMLCanvasElement {
  const el = copy(from);
  const c = el.getContext("2d");
  if (!c) return el;
  c.globalCompositeOperation = "multiply";
  c.fillStyle = `rgb(${rgb.map((v) => Math.round(v * 255)).join(",")})`;
  c.fillRect(0, 0, el.width, el.height);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(from, 0, 0);
  return el;
}
/** Soft without a filter: squeezed small and let out again. */
function softShadow(from: HTMLCanvasElement): HTMLCanvasElement {
  const [a, ca] = sheet(26);
  ca?.drawImage(from, 2, 2, 22, 22);
  const [el, c] = sheet(104);
  if (!c || !ca) return el;
  c.imageSmoothingQuality = "high";
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [0, 0]]) {
    c.globalAlpha = 0.34;
    c.drawImage(a, dx, dy, 104, 104);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#000";
  c.fillRect(0, 0, 104, 104);
  return el;
}

/** `size` = side of the square picture, CSS px. Calls back with null when the shader cannot be had. */
export function bakeSet(era: number, size: number, dpr: number, done: (b: Baked | null) => void): () => void {
  const canvas = document.createElement("canvas");
  sizeGlCanvas(canvas, size, size, dpr);
  const gl = createGlProp(canvas, CABINETS[era], LIGHT);
  let dropped = false;
  const end = () => {
    gl?.dispose();
    // A canvas of our own that nobody sees again: hand its context back at once.
    canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const look = () => {
    if (!gl || gl.lost) {
      end();
      if (!dropped) done(null);
      return;
    }
    if (!gl.ready) {
      window.setTimeout(look, 60);
      return;
    }
    if (dropped) return end();
    gl.draw({ uBeam: 0 });
    const body = copy(canvas);
    gl.draw({ uBeam: 1, uKey: [0, 0, 0], uFill: [0, 0, 0], uRim: [0, 0, 0], uExposure: 1.5 });
    const beam = copy(canvas);
    end();
    done({ body, beam: tinted(beam, SETS[era].light), red: tinted(beam, [1, 0.12, 0.17]), shadow: softShadow(body), glass: tubeOutline(SETS[era].tube, 0.004) });
  };
  window.setTimeout(look, 0);
  // Not at once: throwing a program away while it compiles holds up the page until it is done.
  return () => {
    dropped = true;
  };
}

/** Television snow to cut from. */
export function makeSnow(): HTMLCanvasElement {
  const rng = createRng(7);
  const [el, c] = sheet(256);
  if (!c) return el;
  const img = c.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 26 + 229 * rng() ** 2;
    img.data[i] = v * 0.93;
    img.data[i + 1] = v;
    img.data[i + 2] = Math.min(255, v * 1.08);
    img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return el;
}
