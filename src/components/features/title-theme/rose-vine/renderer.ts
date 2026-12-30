/** Draws the plant: first how it looks from the lights (one picture of depths), then from here. Everything is drawn in a few calls. */
import { DEPTH_ONLY, SKIES } from "./light.glsl";
import { LEAF_FRAGMENT, LEAF_VERTEX, TEETH } from "./leaf.glsl";
import { LETTER_FRAGMENT, LETTER_VERTEX, SPECK_FRAGMENT, SPECK_VERTEX } from "./extras.glsl";
import { GRAIN } from "./grain";
import { KEY_COLOUR, KEY_DIR, pageView, shadowView, SKY, toClip, type Bounds, type Mat4 } from "./light";
import type { Scene } from "./layout";
import { PETAL_FRAGMENT, PETAL_VERTEX } from "./petal.glsl";
import type { Vec3 } from "./turn";
import { NODES, WOOD_FRAGMENT, WOOD_VERTEX } from "./wood.glsl";

export const PROGRAMS: readonly (readonly [string, string])[] = [
  [PETAL_VERTEX, PETAL_FRAGMENT],
  [WOOD_VERTEX, WOOD_FRAGMENT],
  [LEAF_VERTEX, LEAF_FRAGMENT],
  [PETAL_VERTEX, DEPTH_ONLY],
  [WOOD_VERTEX, DEPTH_ONLY],
  [LEAF_VERTEX, DEPTH_ONLY],
  [LETTER_VERTEX, LETTER_FRAGMENT],
  [SPECK_VERTEX, SPECK_FRAGMENT],
];
/** Numbers per petal, stem, leaf, speck and flower row. */
export const PETAL = 20;
export const STEM = 8;
export const LEAF = 16;
export const SPECK = 8;
export const ROW = 12;
const SHADE = 2048;

export interface Frame {
  petals: Float32Array;
  petalCount: number;
  /** The petals have changed since the last frame. */
  petalsNew: boolean;
  rows: Float32Array;
  rowCount: number;
  stems: Float32Array;
  stemRows: number;
  leaves: Float32Array;
  leafCount: number;
  specks: Float32Array;
  speckCount: number;
  gold: readonly [number, number, number, number];
  goldOff: number;
  glow: number;
  /** The last picture before it rests: every light is looked from again. */
  settle: boolean;
}
/** The stems and thorns to draw: they do not change. */
export interface Woods {
  long: Float32Array;
  short: Float32Array;
  thorns: Float32Array;
}
export interface Renderer {
  resize: (s: Scene, eye: Vec3, bounds: Bounds, woods: Woods) => void;
  pictures: (logo: TexImageSource | null, hall: TexImageSource | null) => void;
  draw: (f: Frame) => void;
  dispose: () => void;
}

interface Mesh {
  first: number;
  count: number;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], grain: Uint8Array): Renderer {
  const [petal, wood, leaf, petalFar, woodFar, leafFar, letter, speck] = programs;
  const known = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  let now: WebGLProgram = petal;
  const take = (p: WebGLProgram) => {
    now = p;
    gl.useProgram(p);
  };
  const at = (name: string) => {
    let of = known.get(now);
    if (!of) known.set(now, (of = new Map()));
    if (!of.has(name)) of.set(name, gl.getUniformLocation(now, name));
    return of.get(name) ?? null;
  };
  const textures: (WebGLTexture | null)[] = [];
  const buffers: (WebGLBuffer | null)[] = [];
  const arrays: (WebGLVertexArrayObject | null)[] = [];
  const texture = (unit: number, min: number, mag: number, wrap: number) => {
    const t = gl.createTexture();
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const dark = new Uint8Array([0, 0, 0, 255]);
  texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, dark);
  texture(1, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 90, 40, 255]));
  texture(2, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GRAIN, GRAIN, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain);
  gl.generateMipmap(gl.TEXTURE_2D);
  const shade = texture(3, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  texture(4, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  texture(5, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const from = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, from);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // One buffer of corners for every sheet and tube, fine and coarse.
  const corners: number[] = [];
  const order: number[] = [];
  const sheet = (cols: readonly number[], rows: readonly number[]): Mesh => {
    const base = corners.length / 2;
    const first = order.length;
    for (const v of rows) for (const u of cols) corners.push(u, v);
    const n = cols.length;
    for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < n - 1; c++) {
      const a = base + r * n + c;
      order.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
    return { first, count: order.length - first };
  };
  const even = (n: number, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const saw: number[] = [0];
  for (let k = 0; k < TEETH; k++) saw.push((k + 0.02) / TEETH, (k + 0.5) / TEETH, (k + 0.96) / TEETH);
  saw.push(1);
  const mesh = {
    petal: sheet([-1, -0.94, -0.82, -0.66, -0.48, -0.3, -0.12, 0.06, 0.24, 0.42, 0.6, 0.78, 0.92, 1], even(20)),
    petalFar: sheet(even(6, -1, 1), even(9)),
    long: sheet(even(14), even(190)),
    longFar: sheet(even(8), even(70)),
    short: sheet(even(9), even(26)),
    shortFar: sheet(even(6), even(12)),
    thorn: sheet(even(9), even(7)),
    leaf: sheet([-1, -0.66, -0.33, -0.06, 0.06, 0.33, 0.66, 1], saw),
    leafFar: sheet([-1, 0, 1], even(8)),
  };
  const cornerBuffer = gl.createBuffer();
  const orderBuffer = gl.createBuffer();
  buffers.push(cornerBuffer, orderBuffer);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);

  const instances = (stride: number) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    arrays.push(vao);
    buffers.push(buffer);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, orderBuffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < stride / 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    let room = 0;
    let count = 0;
    return {
      put(data: Float32Array, n: number, use: number = gl.DYNAMIC_DRAW) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        if (n * stride > room) {
          room = data.length;
          gl.bufferData(gl.ARRAY_BUFFER, data, use);
        } else if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
        count = n;
      },
      draw(m: Mesh) {
        if (!count) return;
        gl.bindVertexArray(vao);
        gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, m.first * 2, count);
      },
    };
  };
  const bufferPetals = instances(PETAL);
  const longs = instances(STEM);
  const shorts = instances(STEM);
  const thorns = instances(STEM);
  const leaves = instances(LEAF);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, orderBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  // Specks and the letters make their corners themselves.
  const speckArray = gl.createVertexArray();
  const speckBuffer = gl.createBuffer();
  arrays.push(speckArray);
  buffers.push(speckBuffer);
  gl.bindVertexArray(speckArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, speckBuffer);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPECK * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const bare = gl.createVertexArray();
  arrays.push(bare);
  gl.bindVertexArray(null);

  let page: Mat4 = new Float32Array(16);
  const views: { m: Mat4; x: number; y: number; w: number; h: number }[] = [];
  let stemHeight = 0;
  let rowHeight = 0;
  let fresh = true;
  let round = 0;

  const everything = (petals: Mesh, long: Mesh, short: Mesh, blades: Mesh, use: readonly [WebGLProgram, WebGLProgram, WebGLProgram], view: Mat4) => {
    take(use[0]);
    gl.uniformMatrix4fv(at("uView"), false, view);
    bufferPetals.draw(petals);
    take(use[1]);
    gl.uniformMatrix4fv(at("uView"), false, view);
    longs.draw(long);
    shorts.draw(short);
    thorns.draw(mesh.thorn);
    take(use[2]);
    gl.uniformMatrix4fv(at("uView"), false, view);
    leaves.draw(blades);
  };

  for (const p of programs) {
    take(p);
    (["uLogo", "uHall", "uGrain", "uShade", "uRows", "uStems"] as const).forEach((name, i) => gl.uniform1i(at(name), i));
  }

  return {
    resize(s, eye, bounds, woods) {
      page = pageView(s.width, s.height, eye);
      views.length = 0;
      const key = shadowView(KEY_DIR, bounds);
      const skies = SKY.map(([d]) => shadowView(d, bounds));
      views.push({ m: toClip(key), x: 0, y: 0, w: SHADE, h: SHADE / 2 });
      skies.forEach((m, i) => views.push({ m: toClip(m), x: (i % 4) * (SHADE / 4), y: SHADE / 2 + Math.floor(i / 4) * (SHADE / 4), w: SHADE / 4, h: SHADE / 4 }));
      const all = new Float32Array(16 * SKIES);
      skies.forEach((m, i) => all.set(m, i * 16));
      const px = s.width / gl.drawingBufferWidth;
      for (const p of [petal, wood, leaf, letter]) {
        take(p);
        gl.uniformMatrix4fv(at("uKeyM"), false, key);
        gl.uniformMatrix4fv(at("uSkyM"), false, all);
        gl.uniform3fv(at("uSkyDir"), SKY.flatMap(([d]) => d));
        gl.uniform3fv(at("uSkyCol"), SKY.flatMap(([, c]) => c));
        gl.uniform3fv(at("uKeyDir"), KEY_DIR);
        gl.uniform3fv(at("uKeyCol"), KEY_COLOUR);
        gl.uniform3fv(at("uEye"), eye);
        gl.uniform4f(at("uFall"), s.fall.from, s.fall.to, -s.sink.from, -s.sink.to);
      }
      const { ink } = s;
      for (const p of [petal, wood, leaf, letter, speck]) {
        take(p);
        gl.uniform4f(at("uInk"), ink.left, ink.top, ink.width, ink.height);
        gl.uniform3f(at("uPage"), gl.drawingBufferHeight, px, 0);
      }
      take(letter);
      gl.uniform4f(at("uBox"), ink.left, -ink.top, ink.left + ink.width, -(ink.top + ink.height));
      gl.uniformMatrix4fv(at("uView"), false, page);
      take(speck);
      gl.uniformMatrix4fv(at("uView"), false, page);
      gl.uniform2f(at("uScale"), 1 / px, 1 / px);
      longs.put(woods.long, woods.long.length / STEM);
      shorts.put(woods.short, woods.short.length / STEM);
      thorns.put(woods.thorns, woods.thorns.length / STEM);
      stemHeight = 0;
      rowHeight = 0;
      fresh = true;
    },
    pictures(logo, hall) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (logo) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[0]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, logo);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      if (hall) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textures[1]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, hall);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    },
    draw(f) {
      gl.activeTexture(gl.TEXTURE4);
      if (rowHeight !== f.rowCount) {
        rowHeight = f.rowCount;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, ROW / 4, f.rowCount, 0, gl.RGBA, gl.FLOAT, f.rows);
      } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW / 4, f.rowCount, gl.RGBA, gl.FLOAT, f.rows);
      gl.activeTexture(gl.TEXTURE5);
      if (stemHeight !== f.stemRows) {
        stemHeight = f.stemRows;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NODES, f.stemRows, 0, gl.RGBA, gl.FLOAT, f.stems);
      } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, f.stemRows, gl.RGBA, gl.FLOAT, f.stems);
      if (f.petalsNew) bufferPetals.put(f.petals, f.petalCount);
      leaves.put(f.leaves, f.leafCount);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, from);
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.2, 1.5);
      // The key light's shadows are always true; of the eight soft ones two are renewed in each frame, all of them at rest.
      const all = f.settle || fresh;
      fresh = false;
      round = (round + 1) % (SKIES / 2);
      views.forEach((v, i) => {
        if (i && !all && (i - 1) % (SKIES / 2) !== round) return;
        gl.viewport(v.x, v.y, v.w, v.h);
        gl.scissor(v.x, v.y, v.w, v.h);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        everything(i ? mesh.petalFar : mesh.petal, mesh.longFar, mesh.shortFar, i ? mesh.leafFar : mesh.leaf, [petalFar, woodFar, leafFar], v.m);
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.SCISSOR_TEST);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const p of [petal, wood, leaf, letter]) {
        take(p);
        gl.uniform4f(at("uGold"), f.gold[0], f.gold[1], f.gold[2], f.gold[3]);
        gl.uniform2f(at("uGoldOff"), f.goldOff, f.glow);
      }
      // Depth first: what lies hidden in a flower is never lit.
      gl.colorMask(false, false, false, false);
      gl.polygonOffset(1, 2);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      everything(mesh.petal, mesh.long, mesh.short, mesh.leaf, [petalFar, woodFar, leafFar], page);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.colorMask(true, true, true, true);
      everything(mesh.petal, mesh.long, mesh.short, mesh.leaf, [petal, wood, leaf], page);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      take(letter);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (f.speckCount) {
        take(speck);
        gl.bindBuffer(gl.ARRAY_BUFFER, speckBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, f.specks, gl.DYNAMIC_DRAW, 0, f.speckCount * SPECK);
        gl.bindVertexArray(speckArray);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.speckCount);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      gl.deleteFramebuffer(from);
    },
  };
}
