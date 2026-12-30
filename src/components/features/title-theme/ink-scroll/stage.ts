/** Ink scroll: the paper on a WebGL canvas under the title, the ink on a canvas that is its texture, the smoke on one over the title. */
import { sizeCanvas, sizeGlCanvas } from "../kit";
import { whenLinked } from "../kit/link";
import type { Point } from "../kit/geometry";
import { paintInk, paintWet } from "./ink";
import type { ScrollScene } from "./layout";
import { PAPER_FRAG, PAPER_VERT } from "./paper.glsl";
import type { Scroll } from "./scroll";
import type { Smoke } from "./smoke";

export interface Stage {
  resize: (s: ScrollScene, corner: Point, dpr: number) => void;
  draw: (scroll: Scroll, smoke: Smoke) => void;
  dispose: () => void;
}

export function createStage(paper: HTMLCanvasElement, cloud: HTMLCanvasElement, ready: () => void): Stage {
  let scene: ScrollScene | null = null;
  let [px, top, high, wide, dpr] = [1, 0, 1, 1, 1];
  let smoking = false;
  let paint: ((s: Scroll) => void) | null = null;
  const inkCanvas = document.createElement("canvas");
  const stop = whenLinked(paper, { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" }, [[PAPER_VERT, PAPER_FRAG]], "ink-scroll", (gl, program) => {
    const texture = gl.createTexture();
    const c = inkCanvas.getContext("2d");
    const at = (name: string) => gl.getUniformLocation(program, name);
    const names = ["uSize", "uPx", "uRoll", "uR", "uMid", "uClimb", "uHalf", "uWave", "uPhase", "uInkTop", "uInkHigh", "uInkWide", "uTurn", "uPhone"] as const;
    const where = Object.fromEntries(names.map((n) => [n, at(n)]));
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    paint = (s) => {
      if (!scene || !c) return;
      if (s.wet) {
        s.wet = false;
        paintInk(c, s.marks, s.now, inkCanvas.width / wide, top);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, inkCanvas);
      }
      gl.viewport(0, 0, paper.width, paper.height);
      gl.useProgram(program);
      gl.uniform2f(where.uSize, wide, high);
      const r = scene.r * (1 + 0.45 * Math.max(0, 1 - s.x / scene.open));
      const values: [string, number][] = [["uPx", px], ["uRoll", s.x], ["uR", r], ["uMid", scene.mid - top], ["uClimb", scene.climb], ["uHalf", scene.half], ["uWave", s.wave], ["uPhase", s.phase], ["uInkTop", 0], ["uInkHigh", high], ["uInkWide", wide], ["uTurn", s.x], ["uPhone", scene.phone ? 1 : 0]];
      for (const [n, v] of values) gl.uniform1f(where[n], v);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    ready();
    return () => {
      paint = null;
      gl.deleteTexture(texture);
    };
  });
  const drawOver = (scroll: Scroll, smoke: Smoke) => {
    if (!scene) return;
    if (!smoke.busy && !scroll.over.length) {
      if (smoking) cloud.style.visibility = "hidden";
      smoking = false;
      return;
    }
    const s = sizeCanvas(cloud, Math.min(scene.width, scene.open + scene.r * 3), scene.height, Math.min(dpr, 1.5), 1_400_000);
    if (!s) return;
    paintWet(s.ctx, scroll.over, scroll.now);
    smoke.draw(s.ctx);
    if (!smoking) cloud.style.visibility = "visible";
    smoking = true;
  };
  return {
    resize(s, corner, ratio) {
      scene = s;
      dpr = ratio;
      top = Math.max(0, Math.floor(s.mid - s.half - s.climb * s.open - s.r * 1.4 - 8));
      high = Math.min(s.height, Math.ceil(s.mid + s.half + s.r * 1.4 + 30)) - top;
      wide = Math.min(s.width, Math.ceil(s.open + s.r * 4));
      paper.style.left = `${corner.x}px`;
      paper.style.top = `${corner.y + top}px`;
      px = sizeGlCanvas(paper, wide, high, ratio, 1_300_000);
      const k = Math.min(1.5, Math.max(1, ratio));
      [inkCanvas.width, inkCanvas.height] = [Math.ceil(wide * k), Math.ceil(high * k)];
    },
    draw(s, smoke) {
      paint?.(s);
      drawOver(s, smoke);
    },
    dispose: stop,
  };
}
