/** The canvas that covers the hero and only adds light. Drawn again only while a lamp changes. */
import type { Rect } from "../kit";
import { openGl } from "./gl";
import { ROOM_FS, ROOM_VS } from "./room.glsl";

/** What the page lays over the photograph, px: left fade, bottom fade, the solid part under it. */
export type Veil = readonly [left: number, bottom: number, solid: number];
export interface RoomPlace {
  width: number;
  height: number;
  picture: Rect | null;
  veil: Veil;
  words: Rect;
  phone: boolean;
  scale: number;
}
export interface RoomLight {
  bulb: readonly [number, number];
  /** Sideways lean of the light cone. */
  lean: number;
  glow: number;
  answer: readonly [number, number, number, number];
  time: number;
}
export interface Room {
  readonly ready: boolean;
  setStill: (image: HTMLImageElement) => void;
  draw: (p: RoomPlace, l: RoomLight) => void;
  dispose: () => void;
}

export function createRoom(canvas: HTMLCanvasElement, onReady: () => void): Room | null {
  const g = openGl(canvas, "mouse-spool room", false, onReady);
  if (!g) return null;
  const { gl } = g;
  const light = g.program(ROOM_VS, ROOM_FS);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const still = gl.createTexture();
  let hasStill = false;
  g.go();

  return {
    get ready() {
      return g.ready && !g.lost;
    },
    setStill(image) {
      if (g.lost) return;
      gl.bindTexture(gl.TEXTURE_2D, still);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      hasStill = true;
    },
    draw(p, l) {
      if (!g.ready || g.lost || canvas.width < 2) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, still);
      const set = light.use();
      const { picture: pic, words } = p;
      set("uSize", [p.width, p.height]);
      set("uRes", [canvas.width, canvas.height]);
      set("uPic", pic && hasStill ? [pic.left, pic.top, pic.width, pic.height] : [0, 0, 0, 0]);
      set("uVeil", [...p.veil, 0]);
      set("uPhone", p.phone ? 1 : 0);
      set("uWords", [words.left, words.top, words.width, words.height]);
      set("uScale", p.scale);
      set("uBulb", [...l.bulb, 0]);
      set("uGlow", l.glow);
      set("uAnswer", l.answer);
      set("uTime", l.time);
      set("uLean", l.lean);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose: g.dispose,
  };
}
