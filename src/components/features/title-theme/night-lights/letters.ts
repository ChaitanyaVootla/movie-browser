/** The lamps' light on the title, on its own small canvas over it: drawn again only when that light has changed. */
import { FULL_VERT } from "./common.glsl";
import { writeLights } from "./ink";
import type { Lake } from "./lake";
import { LETTERS_FRAG, MOST_LIGHTS } from "./letters.glsl";
import type { Play } from "./play";

export const LETTERS_PROGRAM = [[FULL_VERT, LETTERS_FRAG]] as const;

export interface Letters {
  logo: (image: HTMLImageElement) => void;
  draw: (play: Play, lake: Lake, dpr: number) => void;
  /** Draw next time whatever happens (another size). */
  stale: () => void;
  dispose: () => void;
}

export function createLetters(gl: WebGL2RenderingContext, program: WebGLProgram): Letters {
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [box, lights, shade] = [at("uBox"), at("uLights[0]"), at("uShade")];
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const bare = gl.createVertexArray();
  gl.bindVertexArray(bare);
  let has = false;
  let seen = -1;
  const next = new Float32Array(MOST_LIGHTS * 4);
  const last = new Float32Array(MOST_LIGHTS * 4).fill(1e6);
  return {
    logo(image) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      has = true;
      last.fill(1e6);
    },
    draw(p, l, dpr) {
      if (!has || !l.ink || (p.time > seen && p.time < seen + 0.05)) return;
      seen = p.time;
      writeLights(p, l, next);
      let change = 0;
      for (let i = 0; i < next.length; i += 4) change = Math.max(change, Math.abs(next[i] - last[i]) / 90, Math.abs(next[i + 1] - last[i + 1]) / 90, Math.abs(next[i + 3] - last[i + 3]) * 0.9);
      if (change < 0.02) return;
      last.set(next);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(box, l.ink.width, l.ink.height, dpr, l.ink.height / 180);
      gl.uniform4fv(lights, next);
      gl.uniform1f(shade, 0.8);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    stale() {
      last.fill(1e6);
      seen = -1;
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteVertexArray(bare);
    },
  };
}
