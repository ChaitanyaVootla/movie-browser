/**
 * WebGL2 runner for the Time-Turner: a handful of small meshes (two rings, the
 * bail, four pins, two caps, the glass and its sand) plus the halo/chain quad
 * and the sand's stream, drawn with 4x MSAA into a canvas the page leaves in
 * place (the pendant's swing is drawn, not moved).
 *
 * Units: the outer ring's outer radius is 1. The camera looks down -z from
 * CAM_DIST; radius 1 at that depth maps to `diameter / 2` CSS px.
 */

import { buildMeshes, BAIL_Y, CAP_Y, INNER, KNOB_Y, OUTER, type Mesh } from "./geometry";
import { apply, DEG, mul, rx, ry, rz, type Mat3, type Vec3 } from "./math3";
import { GLASS_FS, GOLD_FS, HALO_FS, HALO_VS, MESH_VS, SAND_FS, STREAM_FS, STREAM_VS } from "./shaders";

export const CAM_DIST = 6;
/** Looking down on it a little (you see the sand's top, and the rings as ellipses). */
export const CAM_PITCH = 18;
/** Pins: between the rings on the outer ring's horizontal axis, and at the glass's ends. */
const PIVOT_X = (OUTER.major - OUTER.halfW + (INNER.major + INNER.halfW)) / 2;

export interface TurnerFrame {
  /** Canvas size, device px. */
  width: number;
  height: number;
  dpr: number;
  /** Outer ring diameter, CSS px. */
  diameter: number;
  /** The pendant's centre in the canvas, CSS px from the top-left. */
  cx: number;
  cy: number;
  /** The chain's top in the canvas, CSS px (above the canvas). */
  pivotX: number;
  pivotY: number;
  outer: number;
  inner: number;
  roll: number;
  pitch: number;
  /** World up in the glass's frame; the sand tops of its two bulbs. */
  up: Vec3;
  levels: { top: number; bottom: number };
  /** The stream: its length (pendant units), opacity and grain phase; flow < 0 climbs. */
  stream: { length: number; alpha: number; phase: number; flow: number };
  glow: number;
  ripple: number;
}

export interface TurnerRenderer {
  draw(frame: TurnerFrame): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const v = gl.createShader(gl.VERTEX_SHADER);
  const f = gl.createShader(gl.FRAGMENT_SHADER);
  const p = gl.createProgram();
  if (!v || !f || !p) throw new Error("time-turner: webgl object creation failed");
  gl.shaderSource(v, vs);
  gl.shaderSource(f, fs);
  gl.compileShader(v);
  gl.compileShader(f);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(p) || "unknown";
    throw new Error(`time-turner shader failed: ${log}`);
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

const MESH_U = ["uRot", "uOff", "uProj", "uCamDist"] as const;
const GOLD_U = [...MESH_U, "uKind", "uMajor", "uHalfW", "uDashes", "uSeed", "uGlow"] as const;
const SAND_U = [...MESH_U, "uUp", "uUpView", "uLevels"] as const;
const STREAM_U = ["uP0", "uP1", "uSide", "uProj", "uCamDist", "uLen", "uPhase", "uAlpha"] as const;
const HALO_U = ["uRes", "uC", "uR", "uGlow", "uRipple", "uChainA", "uChainB", "uLink", "uDpr"] as const;

interface GpuMesh {
  vao: WebGLVertexArrayObject | null;
  vbo: WebGLBuffer | null;
  ibo: WebGLBuffer | null;
  count: number;
}

function upload(gl: WebGL2RenderingContext, m: Mesh): GpuMesh {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);
  return { vao, vbo, ibo, count: m.index.length };
}

/** Column-major copy of a row-major rotation, for uniformMatrix3fv. */
function colMajor(m: Mat3, out: Float32Array): Float32Array {
  out.set([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
  return out;
}

const QUARTER_Y = ry(90 * DEG);
const QUARTER_X = rx(90 * DEG);

export function createTurnerRenderer(canvas: HTMLCanvasElement): TurnerRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const goldP = compile(gl, MESH_VS, GOLD_FS);
  const sandP = compile(gl, MESH_VS, SAND_FS);
  const glassP = compile(gl, MESH_VS, GLASS_FS);
  const streamP = compile(gl, STREAM_VS, STREAM_FS);
  const haloP = compile(gl, HALO_VS, HALO_FS);
  const gu = uniforms(gl, goldP, GOLD_U);
  const su = uniforms(gl, sandP, SAND_U);
  const lu = uniforms(gl, glassP, MESH_U);
  const tu = uniforms(gl, streamP, STREAM_U);
  const hu = uniforms(gl, haloP, HALO_U);

  const meshes = buildMeshes();
  const g = {
    outer: upload(gl, meshes.outer),
    inner: upload(gl, meshes.inner),
    cap: upload(gl, meshes.cap),
    knob: upload(gl, meshes.knob),
    pin: upload(gl, meshes.pin),
    bail: upload(gl, meshes.bail),
    glass: upload(gl, meshes.glass),
    sand: upload(gl, meshes.sand),
  };

  const haloVao = gl.createVertexArray();
  const qbo = gl.createBuffer();
  gl.bindVertexArray(haloVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, qbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  const emptyVao = gl.createVertexArray();
  gl.bindVertexArray(null);

  const proj = new Float32Array(16);
  const rot = new Float32Array(9);

  function drawMesh(
    loc: { uRot: WebGLUniformLocation | null; uOff: WebGLUniformLocation | null },
    m: GpuMesh,
    r: Mat3,
    off: Vec3,
  ): void {
    if (!gl) return;
    gl.uniformMatrix3fv(loc.uRot, false, colMajor(r, rot));
    gl.uniform3f(loc.uOff, off[0], off[1], off[2]);
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  }

  function draw(f: TurnerFrame): void {
    if (!gl) return;
    const W = f.width;
    const H = f.height;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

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

    // Frames: the camera, the swing, the outer ring (about the vertical), the inner (about the horizontal).
    const cam = rx(CAM_PITCH * DEG);
    const pend = mul(mul(cam, rz(f.roll)), rx(f.pitch));
    const ro = mul(pend, ry(f.outer));
    const ri = mul(ro, rx(f.inner));
    const upView = apply(cam, [0, 1, 0]);

    // Projection of a view-space point to device px (GL y up).
    const project = (v: Vec3): [number, number] => {
      const w = CAM_DIST - v[2];
      return [((fx * v[0]) / w + ox + 1) * 0.5 * W, ((fy * v[1]) / w + oy + 1) * 0.5 * H];
    };
    const rPx = (f.diameter / 2) * f.dpr;
    const c = project([0, 0, 0]);
    const bailTop = project(apply(ro, [0, BAIL_Y + 0.07, 0]));

    // ---- halo + chain ---------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(haloP);
    gl.uniform2f(hu.uRes, W, H);
    gl.uniform2f(hu.uC, c[0], c[1]);
    gl.uniform1f(hu.uR, rPx);
    gl.uniform1f(hu.uGlow, f.glow);
    gl.uniform1f(hu.uRipple, f.ripple);
    gl.uniform2f(hu.uChainA, bailTop[0], bailTop[1]);
    gl.uniform2f(hu.uChainB, f.pivotX * f.dpr, H - f.pivotY * f.dpr);
    gl.uniform1f(hu.uLink, Math.max(3.2, f.diameter * 0.05) * f.dpr);
    gl.uniform1f(hu.uDpr, f.dpr);
    gl.bindVertexArray(haloVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // ---- gold -----------------------------------------------------------------------------
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.useProgram(goldP);
    gl.uniformMatrix4fv(gu.uProj, false, proj);
    gl.uniform1f(gu.uCamDist, CAM_DIST);
    gl.uniform1f(gu.uGlow, f.glow);
    // Rings: engraved.
    gl.uniform1f(gu.uKind, 1);
    gl.uniform1f(gu.uMajor, OUTER.major);
    gl.uniform1f(gu.uHalfW, OUTER.halfW);
    gl.uniform1f(gu.uDashes, 46);
    gl.uniform1f(gu.uSeed, 3.1);
    drawMesh(gu, g.outer, ro, [0, 0, 0]);
    gl.uniform1f(gu.uKind, 2);
    gl.uniform1f(gu.uMajor, INNER.major);
    gl.uniform1f(gu.uHalfW, INNER.halfW);
    gl.uniform1f(gu.uDashes, 70);
    gl.uniform1f(gu.uSeed, 7.7);
    drawMesh(gu, g.inner, ri, [0, 0, 0]);
    // Fittings: plain.
    gl.uniform1f(gu.uKind, 0);
    gl.uniform1f(gu.uSeed, 1.3);
    drawMesh(gu, g.bail, mul(ro, QUARTER_Y), apply(ro, [0, BAIL_Y, 0]));
    const pinX = mul(ro, QUARTER_Y);
    drawMesh(gu, g.pin, pinX, apply(ro, [PIVOT_X, 0, 0]));
    drawMesh(gu, g.pin, pinX, apply(ro, [-PIVOT_X, 0, 0]));
    const alongY = mul(ri, QUARTER_X);
    gl.uniform1f(gu.uKind, 3);
    drawMesh(gu, g.knob, alongY, apply(ri, [0, KNOB_Y, 0]));
    drawMesh(gu, g.knob, alongY, apply(ri, [0, -KNOB_Y, 0]));
    drawMesh(gu, g.cap, alongY, apply(ri, [0, CAP_Y, 0]));
    drawMesh(gu, g.cap, alongY, apply(ri, [0, -CAP_Y, 0]));

    // ---- sand -----------------------------------------------------------------------------
    gl.useProgram(sandP);
    gl.uniformMatrix4fv(su.uProj, false, proj);
    gl.uniform1f(su.uCamDist, CAM_DIST);
    gl.uniform3f(su.uUp, f.up[0], f.up[1], f.up[2]);
    gl.uniform3f(su.uUpView, upView[0], upView[1], upView[2]);
    gl.uniform2f(su.uLevels, f.levels.top, f.levels.bottom);
    drawMesh(su, g.sand, ri, [0, 0, 0]);

    // ---- the stream through the neck ------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (f.stream.alpha > 0.01 && f.stream.length > 0.04) {
      const down: Vec3 = [-upView[0] * f.stream.length, -upView[1] * f.stream.length, -upView[2] * f.stream.length];
      // Climbing, it reaches on up into the upper bulb.
      const top: Vec3 = f.stream.flow < 0 ? [upView[0] * 0.14, upView[1] * 0.14, upView[2] * 0.14] : [0, 0, 0];
      const half = 0.011;
      gl.useProgram(streamP);
      gl.uniformMatrix4fv(tu.uProj, false, proj);
      gl.uniform1f(tu.uCamDist, CAM_DIST);
      gl.uniform3f(tu.uP0, top[0], top[1], top[2]);
      gl.uniform3f(tu.uP1, down[0], down[1], down[2]);
      gl.uniform3f(tu.uSide, upView[1] * half, -upView[0] * half, 0);
      gl.uniform1f(tu.uLen, f.stream.length + Math.hypot(top[0], top[1], top[2]));
      gl.uniform1f(tu.uPhase, f.stream.phase);
      gl.uniform1f(tu.uAlpha, f.stream.alpha);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // ---- glass: inside first, then the near side ------------------------------------------
    gl.useProgram(glassP);
    gl.uniformMatrix4fv(lu.uProj, false, proj);
    gl.uniform1f(lu.uCamDist, CAM_DIST);
    // The lathe winds counter-clockwise about its outward normal: front = outside.
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    drawMesh(lu, g.glass, ri, [0, 0, 0]);
    gl.cullFace(gl.BACK);
    drawMesh(lu, g.glass, ri, [0, 0, 0]);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  return {
    draw,
    dispose() {
      for (const p of [goldP, sandP, glassP, streamP, haloP]) gl.deleteProgram(p);
      for (const m of Object.values(g)) {
        gl.deleteBuffer(m.vbo);
        gl.deleteBuffer(m.ibo);
        gl.deleteVertexArray(m.vao);
      }
      gl.deleteBuffer(qbo);
      gl.deleteVertexArray(haloVao);
      gl.deleteVertexArray(emptyVao);
    },
  };
}
