/** The full-hero canvas: photograph, letters and dust while he sinks. It draws only what it is given; hidden while he is up. */
import type { Rect } from "../kit";
import { DUST, DUST_FS, DUST_VS, HERO_FS, LETTER_FS, LETTER_VS, SLICES } from "./fall.glsl";
import { createGl, FILL, type Uniform } from "./gl";
import { BOXES, COUNT, type Letter } from "./letters";
import { MAN_FS, MAN_VS } from "./man.glsl";
import type { Veil } from "./veil";
import type { WindowNow } from "./window";

export interface FallView {
  window: WindowNow;
  /** 0 = in the room, 1 = at the bottom; how far he has fallen (hero heights, for the dust) and how fast. */
  down: number;
  fell: number;
  rush: number;
  /** How far the picture is drawn round with the tea (rad). */
  twist: number;
  time: number;
  white: number;
  letters: readonly Letter[] | null;
  /** The falling man: middle, half size (px), how much he shows, and how he is turned. */
  man: { x: number; y: number; half: number; shown: number; lean: readonly [number, number, number] };
}
export interface FallStage {
  /** Readable copies; the logo may be missing. */
  pictures: (still: HTMLImageElement, logo: HTMLImageElement | null) => void;
  place: (size: { width: number; height: number; phone: boolean }, dpr: number, picture: Rect, veil: Veil) => void;
  draw: (view: FallView) => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

export function createFallStage(canvas: HTMLCanvasElement, onReady: () => void): FallStage | null {
  const stage = createGl(canvas, false);
  if (!stage) return null;
  const { gl } = stage;
  const hero = stage.pass("hero", FILL, HERO_FS);
  const letter = stage.pass("letter", LETTER_VS, LETTER_FS);
  const dust = stage.pass("dust", DUST_VS, DUST_FS);
  const man = stage.pass("man", MAN_VS, MAN_FS);
  const slices = new Float32Array(COUNT * SLICES * 2);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, slices.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.bindVertexArray(null);
  const boxes = BOXES.flatMap(([a, b, c, d]) => [a / 1600, b / 610, c / 1600, d / 610]);
  let still: WebGLTexture | null = null;
  let logo: WebGLTexture | null = null;
  let linked = false;
  let fixed: Record<string, Uniform> | null = null;
  let size = { width: 1, height: 1, phone: false };
  stage.whenReady(() => {
    // Each program is used once now, or its first use would stall the fall.
    gl.bindVertexArray(vao);
    for (const pass of [hero, letter, dust, man]) {
      pass.use({ uSize: [1, 1] });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }
    gl.bindVertexArray(null);
    linked = true;
    onReady();
  });

  /** Back to front: far letters first, and of each letter the slices on the far side first. */
  const order = (list: readonly Letter[]): number => {
    let n = 0;
    const byDepth = list.map((_, i) => i).filter((i) => list[i].shown > 0.01).sort((a, b) => list[a].at[2] - list[b].at[2]);
    for (const i of byDepth) {
      const [x, y, z, rx, ry] = list[i].at;
      // Does its face look at us? The eye stands 1000 px in front of the middle.
      const face = [Math.sin(ry) * Math.cos(rx), -Math.sin(rx), Math.cos(rx) * Math.cos(ry)];
      const front = face[0] * (size.width / 2 - x) + face[1] * (size.height / 2 - y) + face[2] * (1000 - z) > 0;
      const flat = list[i].away < 0.001 && Math.abs(rx) + Math.abs(ry) < 0.002;
      for (let k = 0; k < SLICES; k++) {
        if (flat && k < SLICES - 1) continue;
        slices[n * 2] = i;
        slices[n * 2 + 1] = (front ? SLICES - 1 - k : k) / (SLICES - 1);
        n++;
      }
    }
    return n;
  };

  return {
    get ready() {
      return linked && still !== null && fixed !== null;
    },
    get lost() {
      return stage.lost;
    },
    pictures: (stillImage, logoImage) => {
      still = stage.texture(stillImage);
      logo = logoImage && stage.texture(logoImage);
    },
    place: (hero_, dpr, picture, veil) => {
      size = hero_;
      const floor = hero_.phone ? picture.top + picture.height : hero_.height;
      fixed = {
        uSize: [hero_.width, hero_.height],
        uDpr: dpr,
        uPhone: hero_.phone ? 1 : 0,
        uPicture: [picture.left, picture.top, picture.width, picture.height],
        uVeil: [veil.left, veil.bottom, veil.solid, veil.top],
        uBase: veil.base,
        uFoot: veil.foot,
        uFloor: [floor, veil.topStrength],
        uFade: [hero_.height - (hero_.phone ? 4 : 0), hero_.height * 0.2, 0, 0],
        sStill: 0,
        sLogo: 1,
      };
    },
    draw: (v) => {
      if (!linked || !fixed || !still || stage.lost || canvas.width < 2) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const w = v.window;
      stage.bind(0, still);
      stage.bind(1, logo);
      gl.disable(gl.BLEND);
      const where = [w.x, w.y, w.scale, w.roll];
      hero.use({ ...fixed, uDown: v.down, uTwist: v.twist, uTime: v.time, uWhite: v.white, uWindow: where, uBend: [w.tipX, w.tipY, w.bulge, w.soft] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (v.down > 0.1) {
        dust.use({ ...fixed, uFell: v.fell, uDown: v.down, uTime: v.time, uRush: v.rush });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DUST);
      }
      if (v.man.shown > 0.01) {
        man.use({ ...fixed, uMan: [v.man.x, v.man.y, v.man.half, v.man.shown], uLean: v.man.lean, uTime: v.time });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!v.letters || !logo) return;
      const n = order(v.letters);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, slices.subarray(0, n * 2));
      letter.use({
        ...fixed,
        uDown: v.down,
        uWhite: v.white,
        uWindow: where,
        uThick: v.letters[0].half[1] * 0.34,
        uBox: boxes,
        uAt: v.letters.flatMap((l) => [l.at[0], l.at[1], l.at[2], l.away]),
        uTurn: v.letters.flatMap((l) => [l.at[3], l.at[4], l.at[5], Math.min(1, l.away * 6)]),
        uHalf: v.letters.flatMap((l) => [l.half[0], l.half[1], l.shown, 0]),
      });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    },
    dispose: () => {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
      stage.dispose();
    },
  };
}
