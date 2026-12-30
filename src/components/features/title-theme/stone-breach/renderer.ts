/** Draws it: what lies behind the wall, the pieces, the letters, crumbs and dust, and the light over all of it. */
import type { Scene } from "./layout";
import { CORNER, type Wall } from "./masonry";
import { AIR_FRAG, BEHIND_FRAG, DUST_FRAG, DUST_VERT, RAYS_FRAG } from "./air.glsl";
import { CRUMB_FRAG, CRUMB_VERT, LETTER_FRAG, LETTER_VERT, MASK_FRAG, PER_ROW, PIECE_FRAG, PIECE_VERT, TEXELS } from "./piece.glsl";
import { FACE_FRAG, FULL_VERT, HEIGHT_FRAG, HEIGHT_VERT, TILE, TILE_FRAG } from "./wall.glsl";

export const PROGRAMS = [
  [HEIGHT_VERT, HEIGHT_FRAG],
  [FULL_VERT, FACE_FRAG],
  [FULL_VERT, TILE_FRAG],
  [PIECE_VERT, PIECE_FRAG],
  [PIECE_VERT, MASK_FRAG],
  [FULL_VERT, BEHIND_FRAG],
  [FULL_VERT, RAYS_FRAG],
  [LETTER_VERT, LETTER_FRAG],
  [CRUMB_VERT, CRUMB_FRAG],
  [DUST_VERT, DUST_FRAG],
  [FULL_VERT, AIR_FRAG],
] as const;
const [HEIGHT, FACE, TILES, PIECE, MASK, BEHIND, RAYS, LETTER, CRUMB, DUST, AIR] = PROGRAMS.map((_, i) => i);

export const MOST_CRUMBS = 420;
export const MOST_DUST = 48;
/** Numbers a piece in the state: middle and size, way from rest and leak of light, turn. */
export const STATE = TEXELS * 4;

export interface Moment {
  time: number;
  /** STATE numbers a piece. */
  state: Float32Array;
  /** 8 numbers each, see the shaders. */
  crumbs: Float32Array;
  crumbCount: number;
  dust: Float32Array;
  dustCount: number;
  /** 0 = the wall stands .. 1 = it is down. */
  open: number;
  /** Rain on this side of the wall. */
  weather: number;
  /** The light behind the wall, 1 = as always. */
  strength: number;
  /** Whether a piece moved: the shafts are worked out again. */
  moved: boolean;
}

export interface Renderer {
  place: (scene: Scene, wall: Wall, mesh: Float32Array, size: number, scale: number) => void;
  letters: (logo: HTMLImageElement) => void;
  draw: (m: Moment) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer {
  const found = programs.map(() => new Map<string, WebGLUniformLocation | null>());
  const at = (i: number, name: string) => {
    const known = found[i].get(name);
    if (known !== undefined) return known;
    const place = gl.getUniformLocation(programs[i], name);
    found[i].set(name, place);
    return place;
  };
  const set = (i: number, name: string, a: number, b = 0, c = 0, d = 0) => {
    const u = at(i, name);
    if (u) gl.uniform4f(u, a, b, c, d);
  };
  const texture = (wrap: number, min: number, mag: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  };
  const E = gl.CLAMP_TO_EDGE;
  const high = texture(E, gl.NEAREST, gl.NEAREST);
  const face = texture(E, gl.LINEAR, gl.LINEAR);
  const tile = texture(gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  const now = texture(E, gl.NEAREST, gl.NEAREST);
  const logo = texture(E, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  const lit = [texture(E, gl.LINEAR, gl.LINEAR), texture(E, gl.LINEAR, gl.LINEAR), texture(E, gl.LINEAR, gl.LINEAR)];
  const frame = gl.createFramebuffer();
  const into = (t: WebGLTexture | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? frame : null);
    if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h);
  };
  const empty = (t: WebGLTexture | null, w: number, h: number) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  };
  const wear = (i: number, ...textures: [string, WebGLTexture | null][]) => {
    gl.useProgram(programs[i]);
    textures.forEach(([name, t], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(at(i, name), unit);
    });
  };
  const instanced = (vectors: number, bytes: number, divisor = 1) => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (bytes) gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
    for (let i = 0; i < vectors; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vectors * 16, i * 16);
      gl.vertexAttribDivisor(i, divisor);
    }
    return { array, buffer };
  };
  const none = gl.createVertexArray();
  const boxes = instanced(2, 0);
  const crumbs = instanced(2, MOST_CRUMBS * 32);
  const dust = instanced(2, MOST_DUST * 32);
  const mesh = { array: gl.createVertexArray(), buffer: gl.createBuffer() };
  gl.bindVertexArray(mesh.array);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  [3, 3, 2].forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, CORNER * 4, i * 12);
  });
  gl.bindVertexArray(none);
  const full = () => {
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Broken stone, once and for all.
  empty(tile, TILE, TILE);
  into(tile, TILE, TILE);
  wear(TILES);
  full();
  into(null, 1, 1);
  gl.bindTexture(gl.TEXTURE_2D, tile);
  gl.generateMipmap(gl.TEXTURE_2D);

  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);

  let scene: Scene | null = null;
  let size = 1;
  let scale = 1;
  let corners = 0;
  let rows = 0;
  let small = [1, 1];
  let named = 0;
  /** Clear edge round the logo's pixels, in shares of the logo. */
  let pad = [0, 0];
  let first = true;

  /** What most of the shaders want to know. */
  const common = (i: number, m: Moment) => {
    const s = scene;
    if (!s) return;
    const b = s.breach;
    set(i, "uView", s.width, s.height, s.s, scale);
    set(i, "uCam", s.cam.x, s.cam.y, s.cam.far, m.time % 900);
    set(i, "uGlow", s.glow.x, s.glow.y, 620 * s.s, 0.4);
    set(i, "uSun", s.glow.x, s.glow.y - 60 * s.s, -300 * s.s, 2.3 * m.strength);
    set(i, "uHole", b.x, b.y, b.left, b.down);
    set(i, "uHole2", b.right, b.up, m.open, m.weather);
    const [px, py] = [pad[0] * s.logo.width, pad[1] * s.logo.height];
    set(i, "uTitle", s.logo.left - px, s.logo.top - py, s.logo.width + 2 * px, s.logo.height + 2 * py);
    set(i, "uLook", s.thick, m.open, named, s.photo.left);
  };
  const boxed = (i: number, words: boolean) => {
    const s = scene;
    if (!s) return;
    const w = s.words;
    if (words) set(i, "uWords", w.left, w.top, w.left + w.width, w.top + w.height);
    set(i, "uTitle", s.logo.left, s.logo.top, s.logo.left + s.logo.width, s.logo.top + s.logo.height);
  };

  /** Where stone stands, and the light that streams past it. */
  const shine = (m: Moment) => {
    const s = scene;
    if (!s) return;
    const [w, h] = small;
    into(lit[0], w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    wear(BEHIND);
    common(BEHIND, m);
    boxed(BEHIND, true);
    set(BEHIND, "uView", s.width, s.height, s.s, w / s.width);
    gl.uniform1f(at(BEHIND, "uMask"), 1);
    full();
    wear(MASK, ["uNow", now]);
    common(MASK, m);
    gl.bindVertexArray(mesh.array);
    gl.drawArrays(gl.TRIANGLES, 0, corners);
    for (let pass = 0; pass < 2; pass++) {
      into(lit[pass + 1], w, h);
      wear(RAYS, ["uFrom", lit[pass]]);
      set(RAYS, "uView", s.width, s.height, s.s, w / s.width);
      set(RAYS, "uRay", s.sun.x / s.width, 1 - s.sun.y / s.height, 470 * s.s, pass);
      full();
    }
  };

  return {
    place(s, wall, vertices, k, ratio) {
      scene = s;
      size = k;
      scale = ratio;
      corners = vertices.length / CORNER;
      rows = Math.max(1, Math.ceil(wall.pieces.length / PER_ROW));
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, now);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PER_ROW * TEXELS, rows, 0, gl.RGBA, gl.FLOAT, null);
      const most = Math.sqrt(Math.min(1, 240_000 / (s.width * s.height * 0.36))) * 0.6;
      small = [Math.max(8, Math.round(s.width * most)), Math.max(8, Math.round(s.height * most))];
      lit.forEach((t) => empty(t, small[0], small[1]));

      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      empty(high, w, h);
      empty(face, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const box = new Float32Array(wall.blocks.length * 8);
      wall.blocks.forEach((b, i) => box.set([b.x0, b.y0, b.x1, b.y1, b.seed, (b.seed * 7.13) % 1, (b.seed * 13.7) % 1, 0], i * 8));
      gl.bindBuffer(gl.ARRAY_BUFFER, boxes.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, box, gl.STATIC_DRAW);
      into(high, w, h);
      wear(HEIGHT);
      set(HEIGHT, "uView", s.width, s.height, s.s * size, ratio);
      gl.bindVertexArray(boxes.array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, wall.blocks.length);
      into(face, w, h);
      wear(FACE, ["uHeight", high]);
      set(FACE, "uView", s.width, s.height, s.s * size, ratio);
      set(FACE, "uGlow", s.glow.x, s.glow.y, 620 * s.s, 0.4);
      boxed(FACE, true);
      gl.uniform1f(at(FACE, "uQuiet"), s.phone ? 0.8 : s.under ? 0.62 : 0.42);
      full();
      into(null, w, h);
      empty(high, 1, 1);
      first = true;
    },
    letters(image) {
      const c = document.createElement("canvas");
      const k = Math.min(1, 1500 / image.naturalWidth);
      const [w, h] = [Math.round(image.naturalWidth * k), Math.round(image.naturalHeight * k)];
      const edge = Math.round(w * 0.07);
      [c.width, c.height] = [w + 2 * edge, h + 2 * edge];
      pad = [edge / w, edge / h];
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      g.imageSmoothingQuality = "high";
      g.drawImage(image, edge, edge, w, h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, logo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      named = 1;
    },
    draw(m) {
      if (!scene) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, now);
      if (m.moved || first) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PER_ROW * TEXELS, rows, gl.RGBA, gl.FLOAT, m.state);
      if (m.moved || first) shine(m);
      first = false;
      into(null, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const rays: [string, WebGLTexture | null] = ["uRays", lit[2]];
      wear(BEHIND);
      common(BEHIND, m);
      boxed(BEHIND, true);
      gl.uniform1f(at(BEHIND, "uMask"), 0);
      full();

      gl.enable(gl.DEPTH_TEST);
      wear(PIECE, ["uNow", now], ["uFace", face], ["uTile", tile], ["uLogo", logo], rays);
      common(PIECE, m);
      gl.bindVertexArray(mesh.array);
      gl.drawArrays(gl.TRIANGLES, 0, corners);
      if (m.crumbCount) {
        wear(CRUMB, ["uTile", tile], rays);
        common(CRUMB, m);
        gl.bindVertexArray(crumbs.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, crumbs.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.crumbs, 0, m.crumbCount * 8);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, m.crumbCount);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      if (m.dustCount) {
        wear(DUST, rays);
        common(DUST, m);
        boxed(DUST, true);
        gl.bindVertexArray(dust.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, dust.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.dust, 0, m.dustCount * 8);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.dustCount);
      }
      if (named) {
        wear(LETTER, ["uLogo", logo], rays);
        common(LETTER, m);
        gl.bindVertexArray(none);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      wear(AIR, rays);
      common(AIR, m);
      boxed(AIR, true);
      full();
    },
    dispose() {
      [high, face, tile, now, logo, ...lit].forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(frame);
      [none, boxes.array, crumbs.array, dust.array, mesh.array].forEach((a) => gl.deleteVertexArray(a));
      [boxes.buffer, crumbs.buffer, dust.buffer, mesh.buffer].forEach((b) => gl.deleteBuffer(b));
    },
  };
}
