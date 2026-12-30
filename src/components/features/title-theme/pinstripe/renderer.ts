/** Draws the cloth and what lies on it. How the cloth lies is painted once per layout; a frame is the cloth and a few small things. */
import { CHALK_FRAGMENT, CHALK_VERTEX, PIECE_FRAGMENT, PIECE_VERTEX, PUCKER_FRAGMENT, PUCKER_VERTEX, ROD_FRAGMENT, ROD_VERTEX, SLUG_FRAGMENT, SLUG_VERTEX, STRAND_FRAGMENT, STRAND_VERTEX } from "./things.glsl";
import { CLOTH_FRAGMENT, FULL_VERTEX, LIE_FRAGMENT } from "./cloth.glsl";
import { LINE, MOST, PULL, STRAND, type Picture } from "./scene";
import type { Stage } from "./stage";

export const PROGRAMS = [
  [FULL_VERTEX, LIE_FRAGMENT],
  [FULL_VERTEX, CLOTH_FRAGMENT],
  [CHALK_VERTEX, CHALK_FRAGMENT],
  [PUCKER_VERTEX, PUCKER_FRAGMENT],
  [STRAND_VERTEX, STRAND_FRAGMENT],
  [ROD_VERTEX, ROD_FRAGMENT],
  [SLUG_VERTEX, SLUG_FRAGMENT],
  [PIECE_VERTEX, PIECE_FRAGMENT],
] as const;

/** Bare cloth round the title in its picture, css px: room for its shade. */
export const HEM = 10;
const MARKS = ["uMark[0]", "uMark[1]", "uMark[2]"] as const;
const BOTH = [1, 0] as const;
const DENTS = ["uDent[0]", "uDent[1]", "uDent[2]"] as const;
export interface Letters {
  picture: HTMLCanvasElement;
  depths: Uint8Array;
  w: number;
  h: number;
}
export interface Look {
  /** Slant of the stripes on front, lapel and collar, and of the silk. */
  tilt: readonly [number, number, number, number];
  hole: readonly [number, number, number, number];
  stripe: number;
}
export interface Renderer {
  setView: (s: Stage, dpr: number, letters: Letters, look: Look, words: readonly [number, number, number, number]) => void;
  draw: (p: Picture) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer | null {
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  const [lie, cloth, chalk, pucker, strand, rod, slug, piece] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  const known = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  let now = lie;
  const bind = (p: WebGLProgram) => {
    now = p;
    gl.useProgram(p);
  };
  const at = (name: string): WebGLUniformLocation | null => {
    const of = known.get(now) ?? new Map<string, WebGLUniformLocation | null>();
    known.set(now, of);
    if (!of.has(name)) of.set(name, gl.getUniformLocation(now, name));
    return of.get(name) ?? null;
  };
  const set = (name: string, ...v: number[]) => {
    const l = at(name);
    if (!l) return;
    if (v.length === 1) gl.uniform1f(l, v[0]);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };
  const textures: WebGLTexture[] = [];
  const texture = (unit: number, min: number = gl.LINEAR): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  // 0 how the cloth lies, 1 the title, 2 its depths, 3 the moving cloth, 4 the pull of the stitches, 5 chalk.
  const [lies, letters, , , pulled, chalked] = [texture(0), texture(1, gl.LINEAR_MIPMAP_LINEAR), texture(2), texture(3), texture(4), texture(5)];
  const frames = [lies, pulled, chalked].map(() => gl.createFramebuffer());
  const target = (k: number, t: WebGLTexture, unit: number, w: number, h: number, format: number, kind: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format === gl.R8 ? gl.RED : gl.RGBA, kind, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[k]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  };
  const empty = gl.createVertexArray();
  const list = (floats: number, most: number, sizes: readonly number[]) => {
    const [vao, buffer] = [gl.createVertexArray(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, floats * most * 4, gl.DYNAMIC_DRAW);
    let o = 0;
    sizes.forEach((size, k) => {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, size, gl.FLOAT, false, floats * 4, o * 4);
      gl.vertexAttribDivisor(k, 1);
      o += size;
    });
    gl.bindVertexArray(null);
    return { vao, buffer, fill: (data: Float32Array, count: number) => {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * floats);
    } };
  };
  const strands = list(STRAND, MOST.strands, [4, 4, 3]);
  const pulls = list(PULL, MOST.pulls, [4, 4]);
  const lines = list(LINE, MOST.lines, [4, 2]);

  let stage: Stage | null = null;
  let scale = 1;
  let look: Look | null = null;
  let words: readonly [number, number, number, number] = [0, 0, 0, 0];
  let waved = { w: 0, h: 0 };
  let size = { w: 1, h: 1 };
  let struck = true;
  /** Where the numbers live that change in every frame. */
  let places: { strand: WebGLUniformLocation | null; rod: (WebGLUniformLocation | null)[] } = { strand: null, rod: [] };
  const sheet = (s: Stage) => set("uSheet", s.sheet.left, s.sheet.top, s.sheet.width, s.sheet.height);

  /** All numbers that stay the same until the page has another size. */
  const still = (s: Stage, l: Look) => {
    for (const p of [cloth, chalk, pucker, strand, rod, slug, piece]) {
      bind(p);
      sheet(s);
      set("uDpr", scale);
      set("uU", s.u);
    }
    bind(rod);
    const ofRod = ["uRod", "uForm", "uStep", "uIn", "uLift", "uShade"].map(at);
    bind(strand);
    places = { strand: at("uShade"), rod: ofRod };
    gl.uniform1i(at("uWave"), 3);
    gl.uniform1i(at("uPucker"), 4);
    bind(cloth);
    ["uLie", "uLogo", "uDeep", "uWave", "uPucker", "uChalk"].forEach((n, k) => gl.uniform1i(at(n), k));
    set("uPx", canvas.width, canvas.height);
    set("uYarn", s.yarn);
    set("uStripe", l.stripe);
    set("uSide", s.side ? 1 : 0);
    set("uTilt", ...l.tilt);
    set("uLogoBox", s.logo.left - HEM, s.logo.top - HEM, 1 / (s.logo.width + 2 * HEM), 1 / (s.logo.height + 2 * HEM));
    set("uWords", ...words);
    set("uHole", ...l.hole);
    struck = true;
  };
  /** Chalk and the pull of the stitches, each into its own picture. */
  const soften = (p: Picture) => {
    gl.viewport(0, 0, size.w, size.h);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[1]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (p.pullCount) {
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
      pulls.fill(p.pulls, p.pullCount);
      bind(pucker);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.pullCount);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames[2]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (p.lineCount) {
      gl.blendEquation(gl.MAX);
      lines.fill(p.lines, p.lineCount);
      bind(chalk);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.lineCount);
      gl.blendEquation(gl.FUNC_ADD);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  return {
    setView: (s, dpr, title, l, w) => {
      [stage, scale, look, words] = [s, dpr, l, w];
      size = { w: Math.ceil(s.sheet.width), h: Math.ceil(s.sheet.height) };
      target(0, lies, 0, size.w, size.h, gl.RGBA16F, gl.HALF_FLOAT);
      gl.viewport(0, 0, size.w, size.h);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      bind(lie);
      sheet(s);
      set("uSize", s.width, s.height);
      set("uEnd", s.end[0], s.end[1], s.end[2], s.side ? 1 : 0);
      const corners = s.lapel.slice(0, 12);
      gl.uniform1i(at("uCorners"), corners.length);
      const l0 = at("uLapel[0]") ?? at("uLapel");
      if (l0 && corners.length) gl.uniform2fv(l0, corners.flatMap((c) => [c.x, c.y]));
      if (s.gorge) set("uGorge", s.gorge[0].x, s.gorge[0].y, s.gorge[1].x, s.gorge[1].y);
      set("uCalm", s.logo.left, s.logo.top, s.logo.left + s.logo.width, s.logo.top + s.logo.height);
      set("uU", s.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      target(1, pulled, 4, size.w, size.h, gl.RGBA16F, gl.HALF_FLOAT);
      target(2, chalked, 5, size.w, size.h, gl.R8, gl.UNSIGNED_BYTE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, letters);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, title.picture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE2);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, title.w, title.h, 0, gl.RG, gl.UNSIGNED_BYTE, title.depths);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      waved = { w: 0, h: 0 };
      still(s, l);
    },
    draw: (p) => {
      const s = stage;
      if (!s || !look || gl.isContextLost()) return;
      if (p.wave.fresh || waved.w !== p.wave.w || waved.h !== p.wave.h) {
        gl.activeTexture(gl.TEXTURE3);
        if (waved.w !== p.wave.w || waved.h !== p.wave.h) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, p.wave.w, p.wave.h, 0, gl.RED, gl.FLOAT, p.wave.data);
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, p.wave.w, p.wave.h, gl.RED, gl.FLOAT, p.wave.data);
        if (waved.w !== p.wave.w || waved.h !== p.wave.h)
          for (const q of [cloth, strand]) {
            bind(q);
            set("uCell", 0.5 / p.wave.cell);
          }
        waved = { w: p.wave.w, h: p.wave.h };
        p.wave.fresh = false;
      }
      if (p.soft) {
        soften(p);
        p.soft = false;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      bind(cloth);
      // Without a shot nothing of the cloth's own numbers changes.
      if (p.marks.length || p.dents.length || struck) {
        struck = p.marks.length + p.dents.length > 0;
        for (let k = 0; k < 3; k++) {
          const [m, d] = [p.marks[k], p.dents[k]];
          set(MARKS[k], m?.x ?? 0, m?.y ?? 0, m?.radius ?? 1, m?.fresh ?? 0);
          set(DENTS[k], d?.x ?? 0, d?.y ?? 0, d?.reach ?? 1, d?.deep ?? 0);
        }
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (p.strandCount) {
        if (p.spun) strands.fill(p.strands, p.strandCount);
        else gl.bindVertexArray(strands.vao);
        p.spun = false;
        bind(strand);
        for (const shade of BOTH) {
          gl.uniform1f(places.strand, shade);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.strandCount);
        }
      }
      gl.bindVertexArray(empty);
      if (p.rods.length) {
        bind(rod);
        for (const r of p.rods) {
          gl.uniform4f(places.rod[0], r.ax, r.ay, r.bx, r.by);
          gl.uniform4f(places.rod[1], r.radius, r.pin ? 1 : 0, s.u, r.there);
          gl.uniform4f(places.rod[2], r.over, r.step, r.from, r.through ? 1 : 0);
          gl.uniform2f(places.rod[3], r.inFrom, r.inTo);
          gl.uniform1f(places.rod[4], r.lift);
          for (const shade of BOTH) {
            gl.uniform1f(places.rod[5], shade);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
      }
      if (p.piece && p.piece.there > 0.01) {
        bind(piece);
        set("uPiece", p.piece.x, p.piece.y, p.piece.angle, p.piece.size);
        set("uThere", p.piece.there);
        set("uHigh", p.piece.high);
        for (const shade of [1, 0]) {
          set("uShade", shade);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      if (p.slugs.length) {
        bind(slug);
        for (const b of p.slugs) {
          set("uAt", b.x, b.y, b.radius, b.there);
          set("uFlat", b.flat);
          set("uHigh", b.high);
          gl.uniformMatrix3fv(at("uTurn"), false, b.turn);
          for (const shade of [1, 0]) {
            set("uShade", shade);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
      }
      gl.bindVertexArray(null);
    },
    dispose: () => {
      textures.forEach((t) => gl.deleteTexture(t));
      frames.forEach((f) => gl.deleteFramebuffer(f));
      gl.deleteVertexArray(empty);
      for (const l of [strands, pulls, lines]) {
        gl.deleteVertexArray(l.vao);
        gl.deleteBuffer(l.buffer);
      }
    },
  };
}
