/** Paints the two materials once, then draws the maze from the back to the front. */
import { BAKE_VERT, LEAF_FRAG as BAKE_LEAF, WALL_FRAG as BAKE_WALL } from "./bake.glsl";
import { LEAF, PARTS, STEM, type Ivy, type Part } from "./ivy";
import { GRAIN_FRAG, GRAIN_VERT, LEAF_FRAG, LEAF_VERT, LETTER_FRAG, LETTER_VERT, STEM_FRAG, STEM_VERT } from "./ivy.glsl";
import { NEAR, type Scene } from "./layout";
import { AT, FRAME_SIZE, HITS, WALL_FACE_FRAG, WALL_FACE_VERT } from "./scene.glsl";

export const PROGRAMS = [
  [BAKE_VERT, BAKE_LEAF],
  [BAKE_VERT, BAKE_WALL],
  [WALL_FACE_VERT, WALL_FACE_FRAG],
  [LEAF_VERT, LEAF_FRAG],
  [STEM_VERT, STEM_FRAG],
  [LETTER_VERT, LETTER_FRAG],
  [GRAIN_VERT, GRAIN_FRAG],
] as const;

export const MOST_GRAINS = 2400;
/** Numbers per grain. */
export const GRAIN = 8;
/** Leaves are bent along their middle and a little over their length. */
const MESH: [number, number] = [2, 3];
const SHEET = 1024;

export interface Hit {
  block: number;
  x: number;
  y: number;
  at: number;
  much: number;
}
export interface Moment {
  time: number;
  /** Four numbers a block: moved by, sway, trembling, 0. */
  move: Float32Array;
  touches: Float32Array;
  season: readonly [number, number, number, number];
  gust: readonly [number, number, number, number];
  /** How much day comes through the passage. */
  open: number;
  hits: readonly Hit[];
  /** The passage beside the title: world x of its two sides, how much day stands in it. */
  slit: readonly [number, number, number];
  lush: boolean;
}

export interface Renderer {
  /** Paints the materials a piece at a time. */
  bake: () => Generator<void, void, void>;
  place: (l: Scene, ivy: Ivy, life: Float32Array) => void;
  /** The numbers of one leaf have changed. */
  relive: (life: Float32Array, from: number, count: number) => void;
  strew: (grains: Float32Array, from: number, count: number) => void;
  draw: (m: Moment) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], logo: TexImageSource, wallSize: number): Renderer {
  const [bakeLeaf, bakeWall, wall, leaf, stem, letters, grain] = programs;
  const found = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>(programs.map((p) => [p, new Map()]));
  const loc = (p: WebGLProgram, name: string) => {
    const m = found.get(p);
    if (!m) return null;
    if (!m.has(name)) m.set(name, gl.getUniformLocation(p, name));
    return m.get(name) ?? null;
  };
  const set = (p: WebGLProgram, name: string, a: number, b: number, c: number, d: number) => gl.uniform4f(loc(p, name), a, b, c, d);
  const texture = (unit: number, wrap: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const materials = [
    { unit: 0, size: SHEET, format: gl.SRGB8_ALPHA8, program: bakeLeaf, pass: 0, wrap: gl.CLAMP_TO_EDGE, slices: 1 },
    { unit: 1, size: SHEET, format: gl.RGBA8, program: bakeLeaf, pass: 1, wrap: gl.CLAMP_TO_EDGE, slices: 1 },
    { unit: 2, size: wallSize, format: gl.SRGB8_ALPHA8, program: bakeWall, pass: 0, wrap: gl.MIRRORED_REPEAT, slices: 4 },
    { unit: 3, size: wallSize, format: gl.RGBA8, program: bakeWall, pass: 1, wrap: gl.MIRRORED_REPEAT, slices: 8 },
  ].map((m) => ({ ...m, texture: texture(m.unit, m.wrap) }));
  const title = texture(4, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
  for (const p of [wall, leaf, stem, letters, grain]) {
    gl.useProgram(p);
    for (const [name, unit] of [["uSheet", 0], ["uBody", 1], ["uStone", 2], ["uSlope", 3], ["uLogo", 4]] as const) {
      const at = loc(p, name);
      if (at) gl.uniform1i(at, unit);
    }
  }

  const frame = new Float32Array(FRAME_SIZE);
  const frameBuffer = gl.createBuffer();
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameBuffer);
  gl.bufferData(gl.UNIFORM_BUFFER, frame.byteLength, gl.DYNAMIC_DRAW);
  for (const p of [wall, leaf, stem, letters, grain]) gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, "Frame"), 0);

  const buffers: (WebGLBuffer | null)[] = [frameBuffer];
  const buffer = (target: number, data: ArrayBufferView | number, usage: number) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    return b;
  };
  /** Corners of a small sheet: -1..1 across, 0..1 along (or -1..1). */
  const sheet = (nx: number, ny: number, low: number) => {
    const at: number[] = [];
    const order: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) at.push((i / nx) * 2 - 1, low + (j / ny) * (1 - low));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        order.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
    return { at: new Float32Array(at), order: new Uint16Array(order) };
  };
  const arrays: (WebGLVertexArrayObject | null)[] = [];
  const mesh = (nx: number, ny: number, low: number) => {
    const m = sheet(nx, ny, low);
    gl.bindVertexArray(null);
    const at = buffer(gl.ARRAY_BUFFER, m.at, gl.STATIC_DRAW);
    const order = buffer(gl.ELEMENT_ARRAY_BUFFER, m.order, gl.STATIC_DRAW);
    /** An array of its own for this sheet, bound now. */
    const array = () => {
      const a = gl.createVertexArray();
      gl.bindVertexArray(a);
      gl.bindBuffer(gl.ARRAY_BUFFER, at);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
      return a;
    };
    return { array, count: m.order.length };
  };
  const leafMesh = mesh(...MESH, 0);
  const leafPlaces = buffer(gl.ARRAY_BUFFER, 4, gl.STATIC_DRAW);
  const leafLife = buffer(gl.ARRAY_BUFFER, 4, gl.DYNAMIC_DRAW);
  const stemMesh = mesh(1, 1, 0);
  const stemPlaces = buffer(gl.ARRAY_BUFFER, 4, gl.STATIC_DRAW);
  const grainMesh = mesh(1, 1, -1);
  const grains = buffer(gl.ARRAY_BUFFER, MOST_GRAINS * GRAIN * 4, gl.DYNAMIC_DRAW);
  /** Instanced vectors from `first` on; again for every part, for WebGL2 cannot start in the middle. */
  const point = (b: WebGLBuffer | null, slots: number[], stride: number, first: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    slots.forEach((slot, i) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, stride * 4, (first * stride + i * 4) * 4);
      gl.vertexAttribDivisor(slot, 1);
    });
  };
  const grainArray = grainMesh.array();
  point(grains, [0, 1], GRAIN, 0);
  /** Per part: its stems and its leaves. */
  const ready = new Map<Part, { stems: WebGLVertexArrayObject | null; leaves: WebGLVertexArrayObject | null }>();
  const forget = () => {
    arrays.forEach((a) => gl.deleteVertexArray(a));
    arrays.length = 0;
    ready.clear();
  };
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let l: Scene | null = null;
  let ivy: Ivy | null = null;
  let strewn = false;

  /** Numbers a face: a corner of it and its block; its two sides, and its kind; which piece of concrete it is; its lit corner. */
  const FACE = 20;
  const faces = new Map<string, WebGLVertexArrayObject | null>();
  const facePlaces = buffer(gl.ARRAY_BUFFER, 4, gl.STATIC_DRAW);
  let struck: readonly Hit[] | null = null;
  const standFaces = (scene: Scene) => {
    const { s, cam, gap: g } = scene;
    const rows: [string, number[]][] = [];
    const face = (name: string, block: number, kind: 0 | 1 | 2 | 3, from: number[], across: number[], down: number[], lay: number[], edge: number[]) =>
      rows.push([name, [...from, block, ...across, kind, ...down, 0, ...lay, ...edge]]);
    // The far walls, on both sides of the gap.
    const [y0, tall, wide] = [scene.photo.top - cam.y, scene.height + 20, 1.3 * scene.width];
    face("farLeft", 0, 2, [g.left - wide, y0, 0], [wide, 0, 0], [g.leanL * tall, tall, 0], [-wide / s + 380, 300, wide / s, tall / s], [g.left, 1, wide, 0]);
    face("farRight", 0, 2, [g.right + wide, y0, 0], [-wide, 0, 0], [g.leanR * tall, tall, 0], [wide / s + 60, 310, -wide / s, tall / s], [g.right, -1, wide, 0]);
    if (scene.phone) {
      const y = scene.photo.top + 0.94 * scene.photo.height - cam.y;
      const [x0, x1] = [Math.min(g.left, g.left + g.leanL * tall) - 6, Math.max(g.right, g.right + g.leanR * tall) + 6];
      face("ground", 0, 3, [x0, y, 0], [x1 - x0, 0, 0], [0, tall, 0], [0, 0, 1, 1], [y, 0, 0, 0]);
    }
    const [t, b] = [scene.top - 6, scene.bottom + 6];
    const thick = scene.front - scene.back;
    const high = (b - t) / s;
    const end = (name: string, block: number, x: number, side: number, u: number, v: number) =>
      face(name, block, 1, [x, t, scene.back], [0, 0, thick], [0, b - t, 0], [u, v, (0.34 * thick) / s, high], [x, side, thick, scene.front]);
    const front = (name: string, block: number, from: number, to: number, u: number, v: number, side: number) =>
      face(name, block, 0, [from, t, scene.front], [to - from, 0, 0], [0, b - t, 0], [u + from / s, v, (to - from) / s, high], [side > 0 ? to : from, side, to - from, 0]);
    end("wallEnd", 1, scene.joint, 1, 30, 20);
    front("wall", 1, -cam.x / NEAR - 80 * s, scene.joint, 640, 12, 1);
    end("doorEnd", 2, scene.door, 1, 90, 210);
    front("door", 2, scene.joint, scene.door, 860, 230, 1);
    end("otherEnd", 3, scene.other, -1, 330, 60);
    front("other", 3, scene.other, (scene.width - cam.x) / NEAR + 80 * s, 120, 260, -1);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, facePlaces);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows.flatMap((r) => r[1])), gl.STATIC_DRAW);
    rows.forEach(([name], i) => {
      const a = gl.createVertexArray();
      gl.bindVertexArray(a);
      point(facePlaces, [0, 1, 2, 3, 5], FACE, i);
      arrays.push(a);
      faces.set(name, a);
    });
    gl.useProgram(wall);
    const { logo: box } = scene;
    if (scene.phone) set(wall, "uTitle", 0, 0, 0, 0);
    else set(wall, "uTitle", (box.left - cam.x) / NEAR, (box.top - cam.y) / NEAR, box.width / NEAR, box.height / NEAR);
    gl.useProgram(letters);
    set(letters, "uBox", box.left, box.top, box.width, box.height);
    struck = null;
  };

  return {
    *bake() {
      const target = gl.createFramebuffer();
      for (const m of materials) {
        gl.activeTexture(gl.TEXTURE0 + m.unit);
        gl.bindTexture(gl.TEXTURE_2D, m.texture);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(m.size)) + 1, m.format, m.size, m.size);
        if (m.unit < 2) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
        else if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 6);
        for (let i = 0; i < m.slices; i++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, target);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.texture, 0);
          gl.viewport(0, 0, m.size, m.size);
          gl.disable(gl.BLEND);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, Math.floor((i * m.size) / m.slices), m.size, Math.ceil(m.size / m.slices));
          gl.bindVertexArray(null);
          gl.useProgram(m.program);
          set(m.program, "uBake", m.size, m.pass, 0, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
          gl.enable(gl.BLEND);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          yield;
        }
        gl.activeTexture(gl.TEXTURE0 + m.unit);
        gl.generateMipmap(gl.TEXTURE_2D);
        yield;
      }
      gl.deleteFramebuffer(target);
    },
    place(scene, grown, life) {
      [l, ivy] = [scene, grown];
      gl.bindBuffer(gl.ARRAY_BUFFER, leafPlaces);
      gl.bufferData(gl.ARRAY_BUFFER, grown.leaves, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, leafLife);
      gl.bufferData(gl.ARRAY_BUFFER, life, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, stemPlaces);
      gl.bufferData(gl.ARRAY_BUFFER, grown.stems, gl.STATIC_DRAW);
      forget();
      for (const part of PARTS) {
        const stems = stemMesh.array();
        point(stemPlaces, [0, 1, 2], STEM, grown.stemSpans[part].start);
        const leaves = leafMesh.array();
        point(leafPlaces, [0, 1, 2], LEAF, grown.leafSpans[part].start);
        point(leafLife, [3], 4, grown.leafSpans[part].start);
        arrays.push(stems, leaves);
        ready.set(part, { stems, leaves });
      }
      standFaces(scene);
      gl.bindVertexArray(null);
      const { s, cam, gap, text } = scene;
      const put = (at: number, ...v: number[]) => frame.set(v, at * 4);
      put(AT.view, scene.width, scene.height, cam.x, cam.y);
      put(AT.deep, cam.deep, s, 0, 1);
      put(AT.gap, (gap.left + gap.right) / 2, (gap.right - gap.left) / 2, 1, (scene.phone ? 40 : 60) * Math.min(1, s));
      put(AT.slit, 0, 0, 0, scene.front - 0.5 * s);
      put(AT.text, text.left, text.top, text.left + text.width, text.top + text.height);
    },
    relive(life, from, count) {
      gl.bindBuffer(gl.ARRAY_BUFFER, leafLife);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 16, life, from * 4, count * 4);
    },
    strew(data, from, count) {
      strewn = true;
      gl.bindBuffer(gl.ARRAY_BUFFER, grains);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * GRAIN * 4, data, from * GRAIN, count * GRAIN);
    },
    draw(m) {
      if (!l || !ivy) return;
      const { cam, phone, hasDoor } = l;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      frame[AT.deep * 4 + 2] = m.time;
      frame[AT.gap * 4 + 2] = m.open;
      frame[AT.slit * 4] = cam.x + m.slit[0] * NEAR;
      frame[AT.slit * 4 + 1] = cam.x + m.slit[1] * NEAR;
      frame[AT.slit * 4 + 2] = m.slit[2];
      frame.set(m.season, AT.season * 4);
      frame.set(m.gust, AT.gust * 4);
      frame.set(m.move, AT.move * 4);
      frame.set(m.touches, AT.touch * 4);
      gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuffer);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, frame);
      const spans = ivy;
      const growth = (part: Part) => {
        const st = spans.stemSpans[part];
        if (st.count) {
          gl.useProgram(stem);
          gl.bindVertexArray(ready.get(part)?.stems ?? null);
          gl.drawElementsInstanced(gl.TRIANGLES, stemMesh.count, gl.UNSIGNED_SHORT, 0, st.count);
        }
        const lf = spans.leafSpans[part];
        if (!lf.count) return;
        gl.useProgram(leaf);
        gl.bindVertexArray(ready.get(part)?.leaves ?? null);
        gl.drawElementsInstanced(gl.TRIANGLES, leafMesh.count, gl.UNSIGNED_SHORT, 0, lf.count);
      };
      if (struck !== m.hits) {
        struck = m.hits;
        const data = new Float32Array(HITS * 4);
        struck.slice(-HITS).forEach((h, i) => data.set([h.x, h.y, h.at, h.block * 2 + h.much], i * 4));
        gl.useProgram(wall);
        gl.uniform4fv(loc(wall, "uHit"), data);
      }
      const face = (name: string) => {
        gl.useProgram(wall);
        gl.bindVertexArray(faces.get(name) ?? null);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      };
      const titled = () => {
        gl.useProgram(letters);
        gl.bindVertexArray(null);
        set(letters, "uRide", phone ? 0 : m.move[4] * NEAR, 0, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        growth("crown");
        if (m.lush) growth("overWall");
      };
      // From the back to the front.
      if (phone) face("ground");
      face("farLeft");
      face("farRight");
      growth("far");
      face("wallEnd");
      growth("wallEnd");
      face("wall");
      growth("wall");
      if (!phone) titled();
      if (hasDoor) {
        face("doorEnd");
        growth("doorEnd");
        face("door");
        growth("door");
        if (m.lush) growth("overDoor");
      }
      face("otherEnd");
      growth("otherEnd");
      face("other");
      growth("other");
      if (m.lush) growth("overOther");
      if (strewn) {
        gl.useProgram(grain);
        gl.bindVertexArray(grainArray);
        gl.drawElementsInstanced(gl.TRIANGLES, grainMesh.count, gl.UNSIGNED_SHORT, 0, MOST_GRAINS);
      }
      // On a phone the letters stand in front of the gap, and the dust falls behind them.
      if (phone) titled();
    },
    dispose() {
      materials.forEach((m) => gl.deleteTexture(m.texture));
      gl.deleteTexture(title);
      forget();
      gl.deleteVertexArray(grainArray);
      buffers.forEach((b) => gl.deleteBuffer(b));
    },
  };
}

