/** Holds the ten hands and the grain on the graphics card and draws the one quad. */
import type { Board } from "./board";
import { INK_W, PAD_X, PAD_Y } from "./board";
import { HANDS } from "./hands";
import { RIBS } from "./layout";
import { TILE, type Grain } from "./noise";
import { CHANGE, type Play } from "./play";

export interface Renderer {
  /** Puts one hand (1..) or the plain title (0) into its layer; the last one makes it whole. */
  put: (layer: number, pixels: Uint8ClampedArray) => void;
  /** Sharpens the small copies of all layers. */
  seal: () => void;
  draw: (play: Play, ours: boolean) => void;
  dispose: () => void;
}

/** The grain as one picture: fine, mid, soft, hair. */
export function* packGrain(g: Grain): Generator<void, Uint8Array, void> {
  const out = new Uint8Array(TILE * TILE * 4);
  for (let i = 0; i < TILE * TILE; i++) {
    out[i * 4] = g.fine[i] * 255;
    out[i * 4 + 1] = g.mid[i] * 255;
    out[i * 4 + 2] = g.soft[i] * 255;
    out[i * 4 + 3] = g.hair[i] * 255;
    if (i % 65536 === 65535) yield;
  }
  return out;
}

export function createRenderer(gl: WebGL2RenderingContext, program: WebGLProgram, board: Board, grain: Uint8Array): Renderer {
  const vao = gl.createVertexArray();
  const [hands, tile] = [gl.createTexture(), gl.createTexture()];
  const levels = 5;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, hands);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, board.w, board.h, HANDS.length + 1);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  // Above and below the board its ground goes on, turned over.
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, tile);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { view: at("uView"), ink: at("uInk"), board: at("uBoard"), pane: at("uPane"), rail: at("uRail"), wheel: at("uWheel"), state: at("uState"), swept: at("uSwept"), ribs: at("uRibs"), letters: at("uLetters") };
  gl.uniform1i(at("uHands"), 0);
  gl.uniform1i(at("uGrain"), 1);
  gl.uniform4f(u.board, board.w, board.h, PAD_X, PAD_Y);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  const [ribs, letters] = [new Float32Array(RIBS * 3), new Float32Array(10)];
  const ends = board.letters.slice(0, 5).map(([, e], i) => (i + 1 < board.letters.length ? (e + board.letters[i + 1][0]) / 2 : INK_W + 60));
  while (ends.length < 5) ends.push(INK_W + 60);

  return {
    put(layer, pixels) {
      gl.activeTexture(gl.TEXTURE0);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, board.w, board.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    },
    seal() {
      gl.activeTexture(gl.TEXTURE0);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
    draw(s, ours) {
      const { l } = s;
      const { ink, pane, rail, wheel, view } = l;
      const k = INK_W / ink.width;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform4f(u.view, view.left, view.top, view.height, gl.drawingBufferWidth / view.width);
      gl.uniform4f(u.ink, ink.left, ink.top, k, ink.top + ink.height);
      gl.uniform4f(u.pane, s.x, pane.half, pane.top, pane.bottom);
      gl.uniform4f(u.rail, rail.top, rail.bottom, l.min - wheel.off - wheel.r - 1, l.max + wheel.off + wheel.r + 1);
      gl.uniform4f(u.wheel, wheel.y, wheel.r, s.roll, wheel.off);
      gl.uniform4f(u.state, s.swing.x, s.ring.x, s.lamp, l.s);
      gl.uniform4f(u.swept, s.swept?.[0] ?? 0, s.swept?.[1] ?? 0, ours ? 1 : 0, rail.right);
      s.ribs.forEach((r, i) => ribs.set([r.now, r.next, Math.min(1, Math.max(0, (s.time - r.at) / CHANGE))], i * 3));
      gl.uniform3fv(u.ribs, ribs);
      ends.forEach((e, i) => letters.set([ink.left + e / k, s.letters[i] ?? 0], i * 2));
      gl.uniform2fv(u.letters, letters);
      gl.bindVertexArray(vao);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(hands);
      gl.deleteTexture(tile);
      gl.deleteVertexArray(vao);
    },
  };
}
