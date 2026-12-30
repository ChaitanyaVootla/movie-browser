/** Draws threads as one relief, then the wall with the title and that relief on it, then the shelves and what flies. */
import type { SurfaceScene } from "../kit/surface";
import { STRIDE } from "./growth";
import { KINDS, paintSprites, TILE } from "./sprites";

/** Numbers of a sprite: x, y, angle, half size, kind, seed, strength, how dry. */
export const SPRITE = 8;

export interface Look {
  time: number;
  /** 0..1 light of the great bloom. */
  bloom: number;
  /** Thread lists, one after the other. */
  threads: readonly Float32Array[];
  sprites: Float32Array;
  count: number;
}

export interface Renderer {
  pictures(still: ImageBitmap, logo: ImageBitmap): void;
  scene(s: SurfaceScene, k: number): void;
  draw(look: Look, ratio: number): void;
  dispose(): void;
}

/** Null when the card cannot draw into numbers with fractions. */
export function createRenderer(gl: WebGL2RenderingContext, thread: WebGLProgram, wall: WebGLProgram, sprite: WebGLProgram): Renderer | null {
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  const textures = Array.from({ length: 4 }, () => gl.createTexture());
  const [still, logo, grown, kinds] = [0, 1, 2, 3];
  const pick = (unit: number, min: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  pick(kinds, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE * KINDS, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, paintSprites());
  gl.generateMipmap(gl.TEXTURE_2D);

  const at = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const where = (p: WebGLProgram, name: string) => {
    const known = at.get(p) ?? new Map<string, WebGLUniformLocation | null>();
    at.set(p, known);
    if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
    return known.get(name) ?? null;
  };
  for (const [p, names] of [[wall, { uStill: still, uLogo: logo, uGrown: grown }], [sprite, { uSprites: kinds }]] as const) {
    gl.useProgram(p);
    for (const [name, unit] of Object.entries(names)) gl.uniform1i(where(p, name), unit);
  }

  const target = gl.createFramebuffer();
  const plain = gl.createVertexArray();
  const list = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(list);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.enable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  let grownAt = "";

  const many = (data: Float32Array, count: number) => {
    if (!count) return;
    gl.bindVertexArray(list);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW, 0, count * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  return {
    pictures(stillMap, logoMap) {
      for (const [unit, map] of [[still, stillMap], [logo, logoMap]] as const) {
        pick(unit, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, map);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    },
    scene(s, k) {
      for (const p of [thread, wall, sprite]) {
        gl.useProgram(p);
        gl.uniform2f(where(p, "uSize"), s.width, s.height);
        gl.uniform1f(where(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(where(p, "uK"), k);
        gl.uniform4f(where(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(where(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
      }
    },
    draw(look, ratio) {
      const { width, height } = gl.canvas;
      gl.viewport(0, 0, width, height);
      if (grownAt !== `${width} ${height}`) {
        grownAt = `${width} ${height}`;
        pick(grown, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[grown], 0);
      }
      for (const p of [thread, wall, sprite]) {
        gl.useProgram(p);
        gl.uniform1f(where(p, "uDot"), 1 / ratio);
        gl.uniform1f(where(p, "uTime"), look.time);
        gl.uniform1f(where(p, "uBloom"), look.bloom);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendEquation(gl.MAX);
      gl.useProgram(thread);
      for (const t of look.threads) many(t, t.length / STRIDE);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(wall);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(sprite);
      // First the shade of all, then they themselves.
      for (const shade of [1, 0]) {
        gl.uniform1f(where(sprite, "uShade"), shade);
        many(look.sprites, look.count);
      }
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteFramebuffer(target);
      gl.deleteVertexArray(plain);
      gl.deleteVertexArray(list);
    },
  };
}
