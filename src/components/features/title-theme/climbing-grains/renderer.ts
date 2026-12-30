/** Draws the sky, the crowd far off and behind the title, the title and those before it, on one canvas. */
import type { SurfaceScene } from "../kit/surface";
import { bonesOf, COLS, ROWS, TILE } from "./figures";
import { STRIDE } from "./swarm";

/** The sky is soft: one dot of it is this many css px. */
const SOFT = 4;

export interface Look {
  time: number;
  /** The figures: first those of the heap, `behind` of them behind the letters, then those far off. */
  crowd: Float32Array;
  heap: number;
  count: number;
  behind: number;
  /** Two heights at 256 places from left to right: the crowd, the ground far off. */
  ridge: Float32Array;
  /** Where the title stands in the heap, css px. */
  foot: number;
}

export interface Renderer {
  pictures(still: ImageBitmap, logo: ImageBitmap): void;
  /** `end` = the colour under the hero (0..1) and over how many css px everything fades into it. */
  scene(s: SurfaceScene, k: number, reach: readonly [number, number, number, number], tall: number, end: readonly [number, number, number, number]): void;
  draw(look: Look, ratio: number): void;
  dispose(): void;
}

export function createRenderer(gl: WebGL2RenderingContext, bake: WebGLProgram, sky: WebGLProgram, cover: WebGLProgram, figure: WebGLProgram): Renderer {
  const textures = Array.from({ length: 5 }, () => gl.createTexture());
  const [still, logo, figures, soft, ridge] = [0, 1, 2, 3, 4];
  const pick = (unit: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
  };
  const filter = (min: number, wrap: number) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const at = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const where = (p: WebGLProgram, name: string) => {
    const known = at.get(p) ?? new Map<string, WebGLUniformLocation | null>();
    at.set(p, known);
    if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
    return known.get(name) ?? null;
  };
  for (const [p, names] of [[sky, { uStill: still }], [cover, { uLogo: logo, uSoft: soft, uStill: still, uRidge: ridge }], [figure, { uFigures: figures, uSoft: soft }]] as const) {
    gl.useProgram(p);
    for (const [name, unit] of Object.entries(names)) gl.uniform1i(where(p, name), unit);
  }

  const target = gl.createFramebuffer();
  const plain = gl.createVertexArray();
  // Every pose once into its tile.
  pick(figures);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE * COLS, TILE * ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  filter(gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[figures], 0);
  gl.disable(gl.BLEND);
  gl.useProgram(bake);
  gl.bindVertexArray(plain);
  for (let i = 0; i < COLS * ROWS; i++) {
    const { a, b } = bonesOf(i);
    const [x, y] = [(i % COLS) * TILE, Math.floor(i / COLS) * TILE];
    gl.viewport(x, y, TILE, TILE);
    gl.uniform3f(where(bake, "uTile"), x, y, TILE);
    gl.uniform4fv(where(bake, "uA"), a);
    gl.uniform4fv(where(bake, "uB"), b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.generateMipmap(gl.TEXTURE_2D);
  filter(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
  pick(ridge);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const swarm = gl.createVertexArray();
  const buffer = gl.createBuffer();
  let bytes = 0;
  gl.bindVertexArray(swarm);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let small = { w: 1, h: 1 };

  const crowd = (from: number, to: number) => {
    if (to <= from) return;
    gl.useProgram(figure);
    gl.bindVertexArray(swarm);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, from * STRIDE * 4 + i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
  };
  const screen = () => {
    gl.bindVertexArray(plain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    pictures(stillMap, logoMap) {
      for (const [unit, map] of [[still, stillMap], [logo, logoMap]] as const) {
        pick(unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, unit === still ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, map);
        gl.generateMipmap(gl.TEXTURE_2D);
        filter(gl.LINEAR_MIPMAP_LINEAR, unit === still ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
      }
    },
    scene(s, k, reach, tall, end) {
      small = { w: Math.ceil(s.width / SOFT), h: Math.ceil(s.height / SOFT) };
      pick(soft);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, small.w, small.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      filter(gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[soft], 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const p of [sky, cover, figure]) {
        gl.useProgram(p);
        gl.uniform2f(where(p, "uSize"), s.width, s.height);
        gl.uniform1f(where(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(where(p, "uK"), k);
        gl.uniform4f(where(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(where(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform4f(where(p, "uReach"), ...reach);
        gl.uniform4f(where(p, "uEnd"), ...end);
        gl.uniform1f(where(p, "uTall"), tall);
      }
    },
    draw(look, ratio) {
      pick(ridge);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, look.ridge.length / 2, 1, 0, gl.RG, gl.FLOAT, look.ridge);
      gl.useProgram(sky);
      gl.uniform1f(where(sky, "uTime"), look.time);
      gl.uniform1f(where(sky, "uDot"), SOFT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, small.w, small.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      screen();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(cover);
      gl.uniform1f(where(cover, "uDot"), 1 / ratio);
      gl.uniform1f(where(cover, "uLetters"), 0);
      gl.uniform1f(where(cover, "uFoot"), look.foot);
      screen();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (bytes !== look.crowd.byteLength) gl.bufferData(gl.ARRAY_BUFFER, (bytes = look.crowd.byteLength), gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, look.crowd);
      crowd(look.heap, look.count);
      crowd(0, look.behind);
      gl.useProgram(cover);
      gl.uniform1f(where(cover, "uLetters"), 1);
      screen();
      crowd(look.behind, look.heap);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteFramebuffer(target);
      gl.deleteVertexArray(plain);
      gl.deleteVertexArray(swarm);
    },
  };
}
