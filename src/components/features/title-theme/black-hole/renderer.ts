/**
 * WebGL2 runner for the black-hole shader: builds the geodesic + noise
 * textures once, ray-traces the scene into an 8-bit texture, then composites
 * it with a mip-chain bloom onto the canvas. The React wrapper
 * (black-hole-canvas.tsx) owns the lifecycle and the CSS fallback.
 *
 * Shaders compile in the background where KHR_parallel_shader_compile exists
 * (ANGLE/D3D can take 100ms+ for the loop-heavy scene shader): `ready()` polls
 * without blocking, and every status query that would block waits until then.
 */

import { buildGeodesicTables, type TableSpec } from "./geodesic-table";
import { buildNoiseTexture } from "./noise";
import { COMPOSITE_SHADER, FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";

export interface BlackHoleParams {
  /** Camera elevation above the disk plane, degrees. */
  elevationDeg: number;
  /** Image roll, degrees (positive = counter-clockwise). */
  rollDeg: number;
  /** Disk inner / outer radius, in Schwarzschild radii. */
  rIn: number;
  rOut: number;
  /** +1 or -1: which side of the disk comes toward the camera. */
  spin: number;
  exposure: number;
  stars: number;
  /** Unused since the v2 starfield (space is masked by `FrameInput.sky`); kept for callers. */
  space: number;
  /** Doppler beaming power (physical value is 3-4; the film's render used far less). */
  beam: number;
  bloom: number;
}

export const DEFAULT_PARAMS: BlackHoleParams = {
  elevationDeg: 5,
  rollDeg: -4,
  rIn: 2.6,
  rOut: 10.5,
  spin: -1,
  exposure: 1.85,
  stars: 1,
  space: 0.35,
  beam: 1.3,
  bloom: 1.0,
};

/**
 * Camera distance from the hole, rs. Close, as the film's camera was: from 30 rs
 * the distant sky's Einstein ring (sqrt(2 rs / r0) rad) sits about 3 shadow
 * radii out, so the lensed starfield reads as one ring round the hole; from
 * 50 rs it sat ~3.8 radii out and read as stray streaks.
 */
const R0 = 30;
export const TABLE_SPEC: TableSpec = {
  r0: R0,
  bMax: 24,
  nPhi: 1024,
  nB: 512,
  phiMax: 4.2 * Math.PI,
};

/**
 * Apparent shadow radius on the camera's screen plane (at distance r0), rs:
 * r0 · tan(asin(b_crit · sqrt(1 - 1/r0) / r0)) ≈ 2.56.
 */
export const SHADOW_RADIUS_RS = R0 * Math.tan(Math.asin(((3 * Math.sqrt(3)) / 2) * Math.sqrt(1 - 1 / R0) / R0));

export interface FrameInput {
  time: number;
  /** Canvas size in device pixels. */
  width: number;
  height: number;
  /** Schwarzschild radii per device pixel. */
  rsPerPx: number;
  /** Brand colour, sRGB 0..255. */
  brand: readonly [number, number, number];
  /**
   * Title letter band to keep dark: centre x, y (device px, y up from the
   * bottom) and half width, half height. Half height 0 = no scrim.
   */
  band: readonly [number, number, number, number];
  /** Camera pose for this frame; omitted = the authored pose. */
  camera?: CameraAngles;
  /** Rays per pixel: 2 (default, anti-aliased) or 1 (the governor's cheap mode). */
  samples?: 1 | 2;
  /** Overall opacity, 0..1 (the hero scrolling away). Default 1. */
  fade?: number;
  /** The hole's centre in device px (GL, y up). Default: the canvas centre. */
  center?: readonly [number, number];
  /**
   * Where space (black, with stars) shows, device px: fully up to x = xFull,
   * gone by x = xZero; with rZero > 0 also only within rFull..rZero of the hole.
   * Default: the whole canvas.
   */
  sky?: { xFull: number; xZero: number; rFull: number; rZero: number };
  /** The sky's slow turn, radians. Default 0. */
  skyAngle?: number;
  /** Star density multiplier (1 = desktop). Default 1. */
  starDensity?: number;
}

export interface CameraAngles {
  elevationDeg: number;
  azimuthDeg: number;
  rollDeg: number;
}

export interface BlackHoleRenderer {
  /** True once the shaders are linked; throws if they failed. Never blocks. */
  ready(): boolean;
  draw(frame: FrameInput): void;
  dispose(): void;
}

const SCENE_UNIFORMS = [
  "uTable",
  "uEsc",
  "uNoise",
  "uRes",
  "uCenter",
  "uRsPerPx",
  "uTime",
  "uBrand",
  "uCamPos",
  "uRight",
  "uUp",
  "uFwd",
  "uR0",
  "uLapse",
  "uBMax",
  "uPhiMax",
  "uTableSize",
  "uRIn",
  "uROut",
  "uSpin",
  "uExposure",
  "uStars",
  "uBeam",
  "uBand",
  "uSamples",
  "uSky",
  "uBandN",
  "uSkyRot",
  "uStarDensity",
] as const;
const COMPOSITE_UNIFORMS = ["uScene", "uRes", "uTime", "uBloom", "uBand", "uFade"] as const;

type Vec3 = [number, number, number];
type Locations<N extends string> = Record<N, WebGLUniformLocation | null>;

interface PendingProgram {
  prog: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
}

function startProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): PendingProgram {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) throw new Error("webgl object creation failed");
  gl.shaderSource(vs, vsSrc);
  gl.shaderSource(fs, fsSrc);
  gl.compileShader(vs);
  gl.compileShader(fs);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  return { prog, vs, fs };
}

function verifyProgram(gl: WebGL2RenderingContext, p: PendingProgram): void {
  if (gl.getProgramParameter(p.prog, gl.LINK_STATUS)) return;
  const log =
    gl.getShaderInfoLog(p.fs) || gl.getShaderInfoLog(p.vs) || gl.getProgramInfoLog(p.prog) || "unknown";
  throw new Error(`black-hole shader failed: ${log}`);
}

function locations<N extends string>(gl: WebGL2RenderingContext, prog: WebGLProgram, names: readonly N[]) {
  const loc = {} as Locations<N>;
  for (const name of names) loc[name] = gl.getUniformLocation(prog, name);
  return loc;
}

/**
 * Camera basis for an observer at r0 on a sphere round the hole: elevation
 * above the disk plane, azimuth round the spin (y) axis, then roll about the
 * line of sight. At azimuth 0 this is the original fixed camera.
 */
export function cameraBasis(a: CameraAngles): { cam: Vec3; fwd: Vec3; right: Vec3; up: Vec3 } {
  const el = (a.elevationDeg * Math.PI) / 180;
  const az = (a.azimuthDeg * Math.PI) / 180;
  const roll = (a.rollDeg * Math.PI) / 180;
  const se = Math.sin(el);
  const ce = Math.cos(el);
  const sa = Math.sin(az);
  const ca = Math.cos(az);
  const cam: Vec3 = [R0 * ce * sa, R0 * se, R0 * ce * ca];
  const fwd: Vec3 = [-ce * sa, -se, -ce * ca];
  const right0: Vec3 = [ca, 0, -sa];
  const up0: Vec3 = [-se * sa, ce, -se * ca]; // right × fwd
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const right: Vec3 = [right0[0] * c + up0[0] * s, right0[1] * c + up0[1] * s, right0[2] * c + up0[2] * s];
  const up: Vec3 = [up0[0] * c - right0[0] * s, up0[1] * c - right0[1] * s, up0[2] * c - right0[2] * s];
  return { cam, fwd, right, up };
}

/** The Milky Way band's tilt on screen at rest (rising to the right). */
const BAND_TILT = (35 * Math.PI) / 180;
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));

const authoredAngles = (p: BlackHoleParams): CameraAngles => ({
  elevationDeg: p.elevationDeg,
  azimuthDeg: 0,
  rollDeg: p.rollDeg,
});

/** Throws when WebGL2 is unavailable; the caller keeps the CSS art. */
export function createBlackHoleRenderer(
  canvas: HTMLCanvasElement,
  params: BlackHoleParams = DEFAULT_PARAMS
): BlackHoleRenderer {
  const maybeGl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!maybeGl) throw new Error("webgl2 unavailable");
  const gl: WebGL2RenderingContext = maybeGl;

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const scene = startProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  const comp = startProgram(gl, VERTEX_SHADER, COMPOSITE_SHADER);

  // Full-screen triangle, shared by both passes.
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const tables = buildGeodesicTables(TABLE_SPEC);
  const { nPhi, nB } = TABLE_SPEC;

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const makeTex = (unit: number, wrap: number, minFilter: number): WebGLTexture | null => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  };
  // R16F is filterable in core WebGL2; uploaded from float32.
  const tTable = makeTex(0, gl.CLAMP_TO_EDGE, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nPhi, nB, 0, gl.RED, gl.FLOAT, tables.u);
  const tEsc = makeTex(1, gl.CLAMP_TO_EDGE, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, nB, 1, 0, gl.RED, gl.FLOAT, tables.deflection);
  const NOISE = 256;
  const tNoise = makeTex(2, gl.REPEAT, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE, NOISE, 0, gl.RED, gl.UNSIGNED_BYTE, buildNoiseTexture(NOISE));
  // Scene target (mipmapped for the bloom), sized in draw().
  const tScene = makeTex(3, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  const fbo = gl.createFramebuffer();
  let sceneW = 0;
  let sceneH = 0;

  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  let lastCam = "";

  let L: Locations<(typeof SCENE_UNIFORMS)[number]> | null = null;
  let C: Locations<(typeof COMPOSITE_UNIFORMS)[number]> | null = null;

  /** Runs once, after linking finished: status checks and constant uniforms. */
  function finalize(): void {
    verifyProgram(gl, scene);
    verifyProgram(gl, comp);
    const sl = locations(gl, scene.prog, SCENE_UNIFORMS);
    const cl = locations(gl, comp.prog, COMPOSITE_UNIFORMS);
    gl.useProgram(scene.prog);
    gl.uniform1i(sl.uTable, 0);
    gl.uniform1i(sl.uEsc, 1);
    gl.uniform1i(sl.uNoise, 2);
    gl.uniform1f(sl.uR0, R0);
    gl.uniform1f(sl.uLapse, 1 / Math.sqrt(1 - 1 / R0));
    gl.uniform1f(sl.uBMax, TABLE_SPEC.bMax);
    gl.uniform1f(sl.uPhiMax, TABLE_SPEC.phiMax);
    gl.uniform2f(sl.uTableSize, nPhi, nB);
    gl.uniform1f(sl.uRIn, params.rIn);
    gl.uniform1f(sl.uROut, params.rOut);
    gl.uniform1f(sl.uSpin, params.spin);
    gl.uniform1f(sl.uExposure, params.exposure);
    gl.uniform1f(sl.uStars, params.stars);
    // The Milky Way band: a great circle crossing the dark side of the view
    // diagonally, through a point left of the hole (so the lens bends it round
    // the hole's upper left), set from the authored camera so it is in frame
    // at rest.
    {
      const { fwd, right, up } = cameraBasis(authoredAngles(params));
      const p = norm(add(fwd, add(scale(right, -0.2), scale(up, 0.03))));
      const t = norm(add(scale(right, Math.cos(BAND_TILT)), scale(up, Math.sin(BAND_TILT))));
      gl.uniform3fv(sl.uBandN, norm(cross(p, t)));
    }
    gl.uniform1f(sl.uBeam, params.beam);
    gl.useProgram(comp.prog);
    gl.uniform1i(cl.uScene, 3);
    gl.uniform1f(cl.uBloom, params.bloom);
    L = sl;
    C = cl;
  }

  const lin = (v: number) => Math.pow(Math.min(255, Math.max(0, v)) / 255, 2.2);

  return {
    ready() {
      if (L && C) return true;
      if (gl.isContextLost()) return false;
      if (
        parallel &&
        !(
          gl.getProgramParameter(scene.prog, parallel.COMPLETION_STATUS_KHR) &&
          gl.getProgramParameter(comp.prog, parallel.COMPLETION_STATUS_KHR)
        )
      ) {
        return false;
      }
      finalize();
      return true;
    },
    draw(frame) {
      if (gl.isContextLost() || !L || !C) return;
      const { width, height } = frame;
      if (width !== sceneW || height !== sceneH) {
        sceneW = width;
        sceneH = height;
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, tScene);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tScene, 0);
      }

      // Pass 1: ray-trace into the scene texture.
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, width, height);
      gl.useProgram(scene.prog);
      gl.uniform2f(L.uRes, width, height);
      gl.uniform2f(L.uCenter, frame.center?.[0] ?? width / 2, frame.center?.[1] ?? height / 2);
      const sky = frame.sky ?? { xFull: width * 4, xZero: width * 5, rFull: 0, rZero: 0 };
      gl.uniform4f(L.uSky, sky.xFull, Math.max(sky.xZero, sky.xFull + 1), sky.rFull, sky.rZero);
      const ang = frame.skyAngle ?? 0;
      gl.uniform2f(L.uSkyRot, Math.cos(ang), Math.sin(ang));
      gl.uniform1f(L.uStarDensity, frame.starDensity ?? 1);
      gl.uniform1f(L.uRsPerPx, frame.rsPerPx);
      gl.uniform1f(L.uTime, frame.time);
      gl.uniform3f(L.uBrand, lin(frame.brand[0]), lin(frame.brand[1]), lin(frame.brand[2]));
      gl.uniform4f(L.uBand, frame.band[0], frame.band[1], frame.band[2], frame.band[3]);
      gl.uniform1f(L.uSamples, frame.samples ?? 2);
      const angles = frame.camera ?? authoredAngles(params);
      const camKey = `${angles.elevationDeg}|${angles.azimuthDeg}|${angles.rollDeg}`;
      if (camKey !== lastCam) {
        lastCam = camKey;
        const { cam, fwd, right, up } = cameraBasis(angles);
        gl.uniform3fv(L.uCamPos, cam);
        gl.uniform3fv(L.uFwd, fwd);
        gl.uniform3fv(L.uRight, right);
        gl.uniform3fv(L.uUp, up);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Pass 2: bloom from the mip chain, onto the canvas.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, tScene);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(comp.prog);
      gl.uniform2f(C.uRes, width, height);
      gl.uniform1f(C.uTime, frame.time);
      gl.uniform4f(C.uBand, frame.band[0], frame.band[1], frame.band[2], frame.band[3]);
      gl.uniform1f(C.uFade, Math.min(1, Math.max(0, frame.fade ?? 1)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      if (!gl.isContextLost()) {
        for (const t of [tTable, tEsc, tNoise, tScene]) gl.deleteTexture(t);
        gl.deleteFramebuffer(fbo);
        gl.deleteBuffer(vbo);
        for (const p of [scene, comp]) {
          gl.deleteProgram(p.prog);
          gl.deleteShader(p.vs);
          gl.deleteShader(p.fs);
        }
      }
      // Free the context now instead of waiting for GC (browsers cap live contexts).
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
