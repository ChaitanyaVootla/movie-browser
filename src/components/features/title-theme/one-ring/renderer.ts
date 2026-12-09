/**
 * WebGL2 runner for the One Ring: one band mesh (a torus whose section is a
 * rounded, slightly squared superellipse: a plain, heavy band, wider than it is
 * thick), drawn with 4x MSAA into a small canvas that the page moves with a
 * CSS transform, over a halo quad. The writing strip is a two-channel texture.
 *
 * Units: the band's outer radius is 1. The camera looks down -z from
 * CAM_DIST; the projection maps radius 1 at that depth to `diameter / 2` CSS px.
 */

import { HALO_FS, HALO_VS, RING_FS, RING_VS } from "./shaders";
import { SCRIPT_HEIGHT, SCRIPT_WIDTH } from "./script";

export const CAM_DIST = 6;
/** Section: radial half-thickness and axial half-width; major radius so the outer radius is 1. */
export const TUBE_R = 0.13;
export const TUBE_W = 0.2;
export const MAJOR_R = 1 - TUBE_R;
/** Superellipse exponent of the section (2 = round; higher = squarer). */
const SECTION_N = 2.6;
/** Half-angle round the section covered by the writing (0 = the outer equator). */
export const BAND = 0.95;
/** Looking down on it a little, so you see into it. */
export const CAM_PITCH = 13;

const SEG_U = 144;
const SEG_V = 36;

export interface RingFrame {
  /** Canvas size, device px. */
  width: number;
  height: number;
  dpr: number;
  /** Outer diameter, CSS px. */
  diameter: number;
  /** The Ring's centre in the canvas, CSS px from the top-left. */
  cx: number;
  cy: number;
  scale: number;
  yaw: number;
  tilt: number;
  roll: number;
  spin: number;
  heat: number;
  flash: number;
  time: number;
  warmth: number;
  shimmer: number;
}

export interface RingRenderer {
  draw(frame: RingFrame): void;
  dispose(): void;
}

type Mat3 = [number, number, number, number, number, number, number, number, number];

const rad = (d: number) => (d * Math.PI) / 180;

function mul(a: Mat3, b: Mat3): Mat3 {
  const o = new Array<number>(9).fill(0) as Mat3;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += (a[r * 3 + k] ?? 0) * (b[k * 3 + c] ?? 0);
      o[r * 3 + c] = s;
    }
  return o;
}
const rx = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const ry = (a: number): Mat3 => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const rz = (a: number): Mat3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

/** The band's orientation (row-major 3x3): camera pitch, roll, chain yaw, plane tilt, own spin. */
export function ringRotation(f: Pick<RingFrame, "yaw" | "tilt" | "roll" | "spin">): Mat3 {
  return mul(mul(mul(mul(rx(rad(CAM_PITCH)), rz(rad(f.roll))), ry(rad(f.yaw))), rx(rad(f.tilt))), rz(rad(f.spin)));
}

const spow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

/** Point on the band for u (round the ring) and v (round the section, 0 = outer equator). */
function bandPoint(u: number, v: number): [number, number, number] {
  const e = 2 / SECTION_N;
  const radial = MAJOR_R + TUBE_R * spow(Math.cos(v), e);
  const axial = TUBE_W * spow(Math.sin(v), e);
  return [radial * Math.cos(u), radial * Math.sin(u), axial];
}

/** Interleaved position, normal, uv (u 0..1, v in radians) and the index list. */
export function buildBand(): { verts: Float32Array; index: Uint16Array } {
  const cols = SEG_U + 1;
  const rows = SEG_V + 1;
  const verts = new Float32Array(cols * rows * 8);
  const h = 1e-4;
  let o = 0;
  for (let j = 0; j < rows; j++) {
    const v = -Math.PI + (j / SEG_V) * Math.PI * 2;
    for (let i = 0; i < cols; i++) {
      const u = (i / SEG_U) * Math.PI * 2;
      const p = bandPoint(u, v);
      const pu = bandPoint(u + h, v);
      const pv = bandPoint(u, v + h);
      const du = [pu[0] - p[0], pu[1] - p[1], pu[2] - p[2]];
      const dv = [pv[0] - p[0], pv[1] - p[1], pv[2] - p[2]];
      // Normal = du × dv, oriented outward from the section's centre.
      let nx = (du[1] ?? 0) * (dv[2] ?? 0) - (du[2] ?? 0) * (dv[1] ?? 0);
      let ny = (du[2] ?? 0) * (dv[0] ?? 0) - (du[0] ?? 0) * (dv[2] ?? 0);
      let nz = (du[0] ?? 0) * (dv[1] ?? 0) - (du[1] ?? 0) * (dv[0] ?? 0);
      const cxs = MAJOR_R * Math.cos(u);
      const cys = MAJOR_R * Math.sin(u);
      if (nx * (p[0] - cxs) + ny * (p[1] - cys) + nz * p[2] < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      verts.set([p[0], p[1], p[2], nx / len, ny / len, nz / len, i / SEG_U, v], o);
      o += 8;
    }
  }
  const index = new Uint16Array(SEG_U * SEG_V * 6);
  let k = 0;
  for (let j = 0; j < SEG_V; j++)
    for (let i = 0; i < SEG_U; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      index.set([a, c, b, b, c, d], k);
      k += 6;
    }
  return { verts, index };
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const v = gl.createShader(gl.VERTEX_SHADER);
  const f = gl.createShader(gl.FRAGMENT_SHADER);
  const p = gl.createProgram();
  if (!v || !f || !p) throw new Error("one-ring: webgl object creation failed");
  gl.shaderSource(v, vs);
  gl.shaderSource(f, fs);
  gl.compileShader(v);
  gl.compileShader(f);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(p) || "unknown";
    throw new Error(`one-ring shader failed: ${log}`);
  }
  gl.deleteShader(v);
  gl.deleteShader(f);
  return p;
}

function uniforms<N extends string>(gl: WebGL2RenderingContext, p: WebGLProgram, names: readonly N[]) {
  const out = {} as Record<N, WebGLUniformLocation | null>;
  for (const n of names) out[n] = gl.getUniformLocation(p, n);
  return out;
}

const RING_U = ["uModel", "uProj", "uCamDist", "uScale", "uScript", "uHeat", "uFlash", "uTime", "uWarmth", "uBand", "uExposure"] as const;
const HALO_U = ["uRes", "uC", "uA", "uB", "uTube", "uHeat", "uFlash", "uDark", "uShimmer", "uTime", "uDpr"] as const;

export function createRingRenderer(canvas: HTMLCanvasElement, script: Uint8Array): RingRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const ringProg = compile(gl, RING_VS, RING_FS);
  const haloProg = compile(gl, HALO_VS, HALO_FS);
  const ru = uniforms(gl, ringProg, RING_U);
  const hu = uniforms(gl, haloProg, HALO_U);

  const band = buildBand();
  const ringVao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  gl.bindVertexArray(ringVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, band.verts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, band.index, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);

  const haloVao = gl.createVertexArray();
  const qbo = gl.createBuffer();
  gl.bindVertexArray(haloVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, qbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  gl.bindVertexArray(null);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, SCRIPT_WIDTH, SCRIPT_HEIGHT, 0, gl.RG, gl.UNSIGNED_BYTE, script);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const model = new Float32Array(16);
  const proj = new Float32Array(16);

  function draw(f: RingFrame): void {
    if (!gl) return;
    const W = f.width;
    const H = f.height;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const m = ringRotation(f);
    // Column-major 4x4 from the row-major rotation.
    model.set([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1]);
    // Radius 1 at CAM_DIST maps to diameter / 2 CSS px; the centre sits at (cx, cy).
    const cssW = W / f.dpr;
    const cssH = H / f.dpr;
    const fx = (CAM_DIST * f.diameter) / cssW;
    const fy = (CAM_DIST * f.diameter) / cssH;
    const ox = (2 * f.cx) / cssW - 1;
    const oy = 1 - (2 * f.cy) / cssH;
    const near = CAM_DIST - 2;
    const far = CAM_DIST + 2;
    const A = (far + near) / (near - far);
    const B = (2 * far * near) / (near - far);
    proj.set([fx, 0, 0, 0, 0, fy, 0, 0, -ox, -oy, A, -1, 0, 0, B, 0]);

    // Projected ellipse of the band's centre line, device px (GL y up), for the halo.
    const s = MAJOR_R * f.scale;
    const project = (x: number, y: number, z: number): [number, number] => {
      const px = m[0] * x + m[1] * y + m[2] * z;
      const py = m[3] * x + m[4] * y + m[5] * z;
      const pz = m[6] * x + m[7] * y + m[8] * z - CAM_DIST;
      const w = -pz;
      const nx = (fx * px) / w + ox;
      const ny = (fy * py) / w + oy;
      return [((nx + 1) / 2) * W, ((ny + 1) / 2) * H];
    };
    const c = project(0, 0, 0);
    const a = project(s, 0, 0);
    const b = project(0, s, 0);
    const pxPerUnit = (f.diameter / 2) * f.dpr;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(haloProg);
    gl.uniform2f(hu.uRes, W, H);
    gl.uniform2f(hu.uC, c[0], c[1]);
    gl.uniform2f(hu.uA, a[0] - c[0], a[1] - c[1]);
    gl.uniform2f(hu.uB, b[0] - c[0], b[1] - c[1]);
    gl.uniform1f(hu.uTube, TUBE_R * 2 * pxPerUnit);
    gl.uniform1f(hu.uHeat, f.heat);
    gl.uniform1f(hu.uFlash, f.flash);
    gl.uniform1f(hu.uDark, 0.34);
    gl.uniform1f(hu.uShimmer, f.shimmer);
    gl.uniform1f(hu.uTime, f.time);
    gl.uniform1f(hu.uDpr, f.dpr);
    gl.bindVertexArray(haloVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(ringProg);
    gl.uniformMatrix4fv(ru.uModel, false, model);
    gl.uniformMatrix4fv(ru.uProj, false, proj);
    gl.uniform1f(ru.uCamDist, CAM_DIST);
    gl.uniform1f(ru.uScale, f.scale);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(ru.uScript, 0);
    gl.uniform1f(ru.uHeat, f.heat);
    gl.uniform1f(ru.uFlash, f.flash);
    gl.uniform1f(ru.uTime, f.time);
    gl.uniform1f(ru.uWarmth, f.warmth);
    gl.uniform1f(ru.uBand, BAND);
    gl.uniform1f(ru.uExposure, 1.15);
    gl.bindVertexArray(ringVao);
    gl.drawElements(gl.TRIANGLES, band.index.length, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  return {
    draw,
    dispose() {
      gl.deleteProgram(ringProg);
      gl.deleteProgram(haloProg);
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ibo);
      gl.deleteBuffer(qbo);
      gl.deleteVertexArray(ringVao);
      gl.deleteVertexArray(haloVao);
      gl.deleteTexture(tex);
    },
  };
}
