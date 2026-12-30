/** Draws the letters and the silk. A frame sends up the cloth's few hundred points; everything else is made once per layout. */
import { SHAPE_FIELDS } from "./letters";
import type { Play } from "./play";
import type { Air, Sheet } from "./sheet";
import { createSim } from "./sim";
import { LOGO_SIZE, type Stage } from "./stage";

const LETTERS = 24;
const FIELDS = 12;

export interface Renderer {
  setView: (s: Stage, dpr: number, title: HTMLCanvasElement, play: Play) => void;
  /** Moves the silk on by `dt` seconds. */
  step: (play: Play, dt: number, air: Air) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}

interface Mesh {
  vao: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  count: number;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer {
  const [silk, shade, letter, glow, shape, ...moves] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  const spots = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  let now = silk;
  const pick = (p: WebGLProgram) => {
    now = p;
    gl.useProgram(p);
  };
  const at = (name: string): WebGLUniformLocation | null => {
    const of = spots.get(now) ?? new Map<string, WebGLUniformLocation | null>();
    spots.set(now, of);
    if (!of.has(name)) of.set(name, gl.getUniformLocation(now, name));
    return of.get(name) ?? null;
  };
  const set = (name: string, ...v: number[]) => {
    const l = at(name);
    if (!l) return;
    if (v.length === 1) gl.uniform1f(l, v[0]);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };
  const unit = (name: string, n: number) => gl.uniform1i(at(name), n);
  const texture = (n: number, filter: number, min = filter): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  // 0 the cloth's points, 1 the letters' heights, 2 how far the silk stands off, 3 the title, 4 to 6 the cloth's movement, 7 the stamps.
  const relief = texture(1, gl.LINEAR);
  const row = texture(7, gl.LINEAR);
  const far = texture(2, gl.LINEAR);
  const title = texture(3, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
  const pass = gl.createFramebuffer();
  const deep = gl.createRenderbuffer();
  const heights = gl.createFramebuffer();
  const meshes = new Map<Sheet, Mesh>();
  const empty = gl.createVertexArray() as WebGLVertexArrayObject;
  const sim = createSim(gl, moves, relief, empty);
  /** A list of quads, one per letter. */
  const quads = () => {
    const vao = gl.createVertexArray();
    const list = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, list);
    gl.bufferData(gl.ARRAY_BUFFER, LETTERS * FIELDS * 4, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, 4, gl.FLOAT, false, FIELDS * 4, k * 16);
      gl.vertexAttribDivisor(k, 1);
    }
    gl.bindVertexArray(null);
    return { vao, list };
  };
  const [seen, felt] = [quads(), quads()];
  const data = new Float32Array(LETTERS * FIELDS);
  const sent = new Float32Array(LETTERS * FIELDS);

  let stage: Stage | null = null;
  let dpr = 1;
  let small = { w: 4, h: 4 };
  /** The sheet whose sizes the programs know. */
  let known: Sheet | null = null;

  const meshOf = (c: Sheet): Mesh => {
    const had = meshes.get(c);
    if (had) return had;
    // About two pixels between the drawn points, so that a fold stays round.
    const fine = Math.max(3, Math.min(7, Math.round((c.width / (c.nx - 1)) / 1.9)));
    const w = (c.nx - 1) * fine + 1;
    const h = Math.min((c.ny - 1) * fine + 1, Math.floor(65535 / w));
    const at2 = new Float32Array(w * h * 2);
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 2) at2.set([i / (w - 1), j / (h - 1)], k);
    const quads = new Uint16Array((w - 1) * (h - 1) * 6);
    let o = 0;
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = j * w + i;
        quads[o++] = a;
        quads[o++] = a + 1;
        quads[o++] = a + w;
        quads[o++] = a + w;
        quads[o++] = a + 1;
        quads[o++] = a + w + 1;
      }
    const vao = gl.createVertexArray() as WebGLVertexArrayObject;
    const buffers = [gl.createBuffer() as WebGLBuffer, gl.createBuffer() as WebGLBuffer];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, at2, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quads, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const mesh = { vao, buffers, count: o };
    meshes.set(c, mesh);
    return mesh;
  };
  const free = (m: Mesh) => {
    gl.deleteVertexArray(m.vao);
    m.buffers.forEach((b) => gl.deleteBuffer(b));
  };

  /** Draws the heights of all letters into their map, the higher one where two meet. */
  const raise = (play: Play) => {
    const shapes = play.shapes;
    if (!shapes.update(play.actors)) return;
    const z = shapes.zone;
    gl.bindFramebuffer(gl.FRAMEBUFFER, heights);
    gl.viewport(0, 0, z.cols, z.rows);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    pick(shape);
    gl.bindVertexArray(felt.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, felt.list);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shapes.list, 0, shapes.count * SHAPE_FIELDS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, shapes.count);
    gl.blendEquation(gl.FUNC_ADD);
  };

  return {
    setView: (s, ratio, picture, play) => {
      [stage, dpr] = [s, ratio];
      meshes.forEach(free);
      meshes.clear();
      const { zone: z, row: r } = play.shapes;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, relief);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, z.cols, z.rows, 0, gl.RED, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, heights);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, relief, 0);
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, row);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, r.cols, r.rows, 0, gl.RED, gl.FLOAT, r.h);
      sim.setView(s, [z.left, z.top, z.cols * z.step, z.rows * z.step]);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, title);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      small = { w: Math.ceil(s.sheet.width), h: Math.ceil(s.sheet.height) };
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, far);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, small.w, small.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, far, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, small.w, small.h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // What stays the same until the page has another size.
      const { left, top, width, height } = s.sheet;
      for (const p of [silk, shade, letter, glow, shape]) {
        pick(p);
        unit("uPoints", 0);
        unit("uRelief", 1);
        unit("uShade", 2);
        unit("uTitle", 3);
        unit("uRow", 7);
        set("uSheet", left, top, width, height);
        set("uZone", z.left, z.top, z.cols * z.step, z.rows * z.step);
        set("uCells", z.cols, z.rows);
        set("uCap", s.cap);
        set("uDeep", play.shapes.deep);
        set("uDpr", dpr);
      }
      known = null;
      sent.fill(-1);
    },
    step: (play, dt, air) => {
      if (gl.isContextLost()) return;
      raise(play);
      sim.step(play.silk, dt, air);
    },
    draw: (play) => {
      const s = stage;
      if (!s || gl.isContextLost()) return;
      const cap = s.cap;
      const c = play.silk;
      const mesh = play.shown ? meshOf(c) : null;
      if (mesh) sim.bind(c);
      if (mesh && known !== c) {
        known = c;
        for (const p of [silk, shade]) {
          pick(p);
          set("uGrid", c.nx, c.ny);
          set("uFlat", c.width, c.height);
        }
      }
      gl.clearColor(0, 0, 0, 0);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass);
      gl.viewport(0, 0, small.w, small.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (mesh) {
        gl.enable(gl.DEPTH_TEST);
        gl.bindVertexArray(mesh.vao);
        pick(shade);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      for (const a of play.actors) {
        if (a.glow < 0.01) continue;
        if (now !== glow) {
          gl.bindVertexArray(empty);
          pick(glow);
        }
        const l = s.letters[a.look];
        set("uSlit", a.x + l.w / 2, a.floor + 1, l.w * 1.06, cap * (l.line ? 0.55 : 0.3));
        set("uGlow", a.glow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      let n = 0;
      // The doubles first; where they do not clear the title (a phone) they stand behind it, in less light.
      const own = s.letters.length;
      const close = s.stack < cap * 0.95 ? 1 : 0;
      for (let i = 0; i < play.actors.length; i++) {
        const j = (i + own) % Math.max(own, play.actors.length);
        const a = play.actors[j];
        if (!a?.here || n >= LETTERS) continue;
        const behind = j >= own ? close * Math.min(1, Math.max(0, -a.dy / (cap * 0.3))) : 0;
        const l = s.letters[a.look];
        const k = l.h / l.src[3];
        const pad = 6;
        const y = a.floor - (s.floors[l.line] - l.y) + a.dy;
        data.set([a.x - pad * k, y - pad * k, l.w + 2 * pad * k, l.h + 2 * pad * k], n * FIELDS);
        data.set([(l.src[0] - pad) / LOGO_SIZE.w, (l.src[1] - pad) / LOGO_SIZE.h, (l.src[2] + 2 * pad) / LOGO_SIZE.w, (l.src[3] + 2 * pad) / LOGO_SIZE.h], n * FIELDS + 4);
        // Cut off at the boards while it goes through; standing, the round ones reach a hair lower.
        data.set([a.floor + (a.dy > 0.3 || a.going === "down" ? 0.5 : cap * 0.03), a.glow, 1, behind], n * FIELDS + 8);
        n++;
      }
      gl.bindVertexArray(seen.vao);
      if (data.some((v, k) => k < n * FIELDS && v !== sent[k])) {
        sent.set(data);
        gl.bindBuffer(gl.ARRAY_BUFFER, seen.list);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * FIELDS);
      }
      pick(letter);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

      if (mesh) {
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.bindVertexArray(mesh.vao);
        pick(silk);
        set("uLamp", play.lamp.x, play.lamp.y, play.lamp.on);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => {
      meshes.forEach(free);
      sim.dispose();
      for (const t of [relief, row, far, title]) gl.deleteTexture(t);
      for (const v of [empty, seen.vao, felt.vao]) gl.deleteVertexArray(v);
      for (const l of [seen.list, felt.list]) gl.deleteBuffer(l);
      gl.deleteFramebuffer(pass);
      gl.deleteFramebuffer(heights);
      gl.deleteRenderbuffer(deep);
    },
  };
}
