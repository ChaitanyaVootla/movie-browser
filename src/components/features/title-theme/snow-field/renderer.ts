/**
 * Draws the snow, the storm and the caps with WebGL2 on one canvas behind the title. The lit snow is a plate that is drawn
 * again only where it changed; what stays the same for a scene is told to the shaders once, in `lay`.
 */
import { rasterMask } from "../kit";
import { MOST, type Caps } from "./caps";
import { shownIn, type Field } from "./field";
import { TILE } from "./grain";
import { MAX_CLUMPS } from "./clumps";
import { GRAIN, MAX_GRAINS } from "./grains";
import { groundY, MEN, PICTURE, RED, WHITE, type Scene } from "./layout";
import { createPlate } from "./plate";
import { GALE, type Play } from "./play";

const FLAKES = 3000;
const MASK = { w: 480, h: 270 };

export interface Renderer {
  lay: (l: Scene, f: Field, dpr: number) => void;
  caps: (c: Caps | null) => void;
  /** `copy` is called with only the resting snow on the canvas, whenever that has changed at the title's foot. */
  draw: (p: Play, eye: readonly [number, number], copy: () => void) => void;
  dispose: () => void;
}

type Value = number | readonly number[] | Float32Array;

function binder(gl: WebGL2RenderingContext, program: WebGLProgram): (values: Record<string, Value>) => void {
  const at = new Map<string, { loc: WebGLUniformLocation; type: number }>();
  const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(program, i);
    const loc = info && gl.getUniformLocation(program, info.name);
    if (info && loc) at.set(info.name.replace("[0]", ""), { loc, type: info.type });
  }
  return (values) => {
    for (const name in values) {
      const u = at.get(name);
      if (!u) continue;
      const v = values[name];
      if (typeof v === "number") {
        if (u.type === gl.FLOAT) gl.uniform1f(u.loc, v);
        else gl.uniform1i(u.loc, v);
      } else if (u.type === gl.INT_VEC2) gl.uniform2iv(u.loc, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v);
      else gl.uniform4fv(u.loc, v);
    }
  };
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly [field: WebGLProgram, laid: WebGLProgram, fly: WebGLProgram, cap: WebGLProgram], grain: Uint8Array, seed: () => number): Renderer {
  const [field, laid, flying, cap] = programs;
  const [setField, setScene, setFly, setCap] = [binder(gl, field), binder(gl, laid), binder(gl, flying), binder(gl, cap)];
  const trash: (() => void)[] = [];
  const texture = (unit: number, wrap: number, min: number): WebGLTexture => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    trash.push(() => gl.deleteTexture(t));
    return t;
  };
  const buffer = (target: number, data: ArrayBufferView | number, usage: number): WebGLBuffer => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    trash.push(() => gl.deleteBuffer(b));
    return b;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // Units: 0 snow, 1 the men, 2 grain, 3 ledges, 4 what lies on them, 5 the plate.
  texture(0, gl.CLAMP_TO_EDGE, gl.LINEAR);
  texture(1, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  const men = rasterMask(MASK.w, MASK.h, PICTURE, [{ shapes: MEN }]) ?? new Uint8ClampedArray(MASK.w * MASK.h * 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MASK.w, MASK.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(men.buffer));
  gl.generateMipmap(gl.TEXTURE_2D);
  texture(2, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain);
  gl.generateMipmap(gl.TEXTURE_2D);
  const fine = gl.getExtension("EXT_texture_filter_anisotropic");
  if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  texture(3, gl.CLAMP_TO_EDGE, gl.LINEAR);
  texture(4, gl.CLAMP_TO_EDGE, gl.LINEAR);

  const plate = createPlate(gl, 5);
  trash.push(plate.dispose);

  const ground = gl.createVertexArray();
  gl.bindVertexArray(ground);
  const index = buffer(gl.ELEMENT_ARRAY_BUFFER, 0, gl.STATIC_DRAW);
  let count = 0;
  const corners = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const quad = (): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };
  const storm = gl.createVertexArray();
  gl.bindVertexArray(storm);
  quad();
  const flakes = new Float32Array(FLAKES * 4);
  for (let i = 0; i < FLAKES; i++) flakes.set([seed(), seed(), seed(), (i + 0.5) / FLAKES], i * 4);
  buffer(gl.ARRAY_BUFFER, flakes, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  const thrown = gl.createVertexArray();
  gl.bindVertexArray(thrown);
  quad();
  const tossed = buffer(gl.ARRAY_BUFFER, (MAX_GRAINS + MAX_CLUMPS) * GRAIN * 4, gl.DYNAMIC_DRAW);
  for (const [at, off] of [[1, 0], [2, 16]] as const) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, GRAIN * 4, off);
    gl.vertexAttribDivisor(at, 1);
  }
  gl.bindVertexArray(null);
  trash.push(() => [ground, storm, thrown].forEach((v) => gl.deleteVertexArray(v)));

  let l: Scene | null = null;
  let caps: Caps | null = null;
  let dpr = 1;
  let sized = "";
  /** Draw the whole plate, tell the foot of the title. */
  let whole = true;
  let footed = true;
  const rows = new Float32Array(28);

  /** Sends the part of the snow that changed, and draws it on the plate. */
  const renew = (f: Field) => {
    if (!l) return;
    const b = f.dirty;
    if (b) {
      f.dirty = null;
      const box = { i0: Math.max(0, b.i0), j0: Math.max(0, b.j0), i1: Math.min(f.cols - 1, b.i1), j1: Math.min(f.rows - 1, b.j1) };
      gl.activeTexture(gl.TEXTURE0);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, f.cols);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, box.i0, box.j0, box.i1 - box.i0 + 1, box.j1 - box.j0 + 1, gl.RG, gl.FLOAT, f.data, (box.j0 * f.cols + box.i0) * 2);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      if (!whole) paint(shownIn(f, box));
    }
    if (whole) paint([0, 0, l.width, l.height]);
    whole = false;
  };
  const paint = ([left, top, right, bottom]: readonly [number, number, number, number]) => {
    if (!l) return;
    plate.renew(left * dpr, (l.height - bottom) * dpr, (right - left) * dpr, (bottom - top) * dpr, () => {
      gl.useProgram(field);
      gl.bindVertexArray(ground);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    });
    const foot = l.ink.top + l.ink.height;
    footed ||= left < l.ink.left + l.ink.width + 34 && right > l.ink.left - 34 && top < foot + 8 && bottom > foot - 26;
  };

  return {
    lay(scene, f, ratio) {
      l = scene;
      dpr = ratio;
      rows.fill(0);
      for (let i = 0; i < 7; i++) rows.set([-9999, -9999, 0, 0], i * 4);
      l.rows.slice(0, 6).forEach((r, i) => rows.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], i * 4));
      // Where the title stands in the middle of the snow, that keeps quiet behind it too.
      if (groundY(l.ground, l.stand) > l.crest + 4 || l.crest < l.ink.top + l.ink.height) rows.set([l.ink.left + l.ink.width / 2, l.ink.top + l.ink.height * 0.45, l.ink.width / 2, l.ink.height * 0.45], 24);
      whole = footed = true;
      const { width: W, height: H, photo, ink, ground: g } = l;
      const common = { uSize: [W, H], uDpr: dpr, uPhoto: [photo.left, photo.top, photo.width, photo.height], uRed: RED, uWhite: WHITE, uRows: rows, uGrain: 2, uMen: 1, uSnow: 0, uGround: [g.yh, g.hc, g.d0, g.cell] };
      gl.useProgram(field);
      setField({
        ...common, uGrid: [f.cols, f.rows], uX0: g.x0, uS: l.s * l.swell ** 0.4, uLight: [l.light.x, l.light.y], uKiss: l.swell ** -1.6,
        uCalm: [(l.phone ? 40 : 62) * l.s, 0.52 * l.swell ** -1.2, l.phone ? H - 40 : H - 0.08 * H, H - 1],
      });
      gl.useProgram(laid);
      setScene({ ...common, uPlate: 5, uDrift: [l.slope[0], l.slope[1], Math.max(0, l.low - l.crest), l.s * l.swell ** 0.4] });
      gl.useProgram(flying);
      setFly({ ...common, uFade: [l.phone ? H - 60 : H - 0.13 * H, H - 6], uTitle: [ink.left + ink.width / 2, ink.top + ink.height / 2, ink.width / 2, ink.height / 2] });
      gl.useProgram(cap);
      setCap({ ...common, uCap: 3, uLoad: 4, uMost: MOST });
      plate.fit(gl.drawingBufferWidth, gl.drawingBufferHeight);
      const now = `${f.cols}x${f.rows}`;
      if (now === sized) return;
      sized = now;
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, f.cols, f.rows, 0, gl.RG, gl.FLOAT, null);
      const list = new Uint16Array((f.cols - 1) * (f.rows - 1) * 6);
      let k = 0;
      // From the far edge to the near one: what is closer is painted over what is behind it.
      for (let j = f.rows - 2; j >= 0; j--) {
        for (let i = 0; i < f.cols - 1; i++) {
          const a = j * f.cols + i;
          list.set([a, a + 1, a + f.cols, a + 1, a + f.cols + 1, a + f.cols], k);
          k += 6;
        }
      }
      count = k;
      gl.bindVertexArray(ground);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    },
    caps(c) {
      caps = c;
      if (!c) return;
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, c.w, c.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.map);
      gl.useProgram(cap);
      setCap({ uBox: [c.box.left, c.box.top, c.box.width, c.box.height], uCells: [c.lw, c.lh] });
      c.changed = true;
    },
    draw(p, eye, copy) {
      if (!l || gl.isContextLost()) return;
      const { width: W, height: H } = l;
      if (caps?.changed) {
        caps.changed = false;
        gl.activeTexture(gl.TEXTURE4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, caps.lw, caps.lh, 0, gl.RED, gl.UNSIGNED_BYTE, caps.load);
      }
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      if (p.f.dirty || whole) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        renew(p.f);
        gl.disable(gl.BLEND);
      }
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const blast = Math.min(1, Math.abs(p.wind) / GALE);
      gl.useProgram(laid);
      gl.bindVertexArray(storm);
      if (footed) {
        footed = false;
        setScene({ uWind: [0, 0, 0], uEye: eye });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        copy();
      }
      setScene({ uWind: [blast * blast, p.way.x, p.time * 60], uEye: eye });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const lying = p.clumps.n;
      if (p.density > 0 || p.grains.n > 0 || lying > 0) {
        gl.useProgram(flying);
        setFly({
          uStorm: [p.way.x, p.way.y, p.wind, p.fall * (1 - p.still)], uMore: [p.density, p.time, p.still, l.phone ? 0.8 : l.s],
          uTurn: [-(eye[0] * 90 + 46 * Math.sin(p.time * 0.9)) * p.still * l.s, -eye[1] * 50 * p.still * l.s],
          uHand: [p.hollow.x, p.hollow.y, (l.phone ? 70 : 125) * l.s, p.hollow.k * 0.95],
        });
        if (p.density > 0) {
          setFly({ uMode: 0 });
          const n = Math.ceil(Math.min(1, (W * H) / 760_000) * FLAKES * Math.min(1, p.density + 0.05));
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.phone ? Math.min(n * 2, 900) : n);
        }
        if (p.grains.n > 0 || lying > 0) {
          setFly({ uMode: 1 });
          gl.bindVertexArray(thrown);
          gl.bindBuffer(gl.ARRAY_BUFFER, tossed);
          // What lies on the ground first, the powder in the air over it.
          if (lying > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.clumps.data, 0, lying * GRAIN);
          if (p.grains.n > 0) gl.bufferSubData(gl.ARRAY_BUFFER, lying * GRAIN * 4, p.grains.data, 0, p.grains.n * GRAIN);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lying + p.grains.n);
          gl.bindVertexArray(storm);
        }
      }
      if (caps) {
        gl.useProgram(cap);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => trash.forEach((f) => f()),
  };
}
