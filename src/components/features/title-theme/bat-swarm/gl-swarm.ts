/** WebGL2 for the swarm: the photo's changes, then every bat in one instanced draw, then the few near the lens, blurred. */
import type { Rect } from "../kit";
import { BLUR_FRAG, FULL_VERT, BAT_FRAG, BAT_VERT, MAX_AWAY, PLATE_FRAG } from "./swarm.glsl";
import { ROWS, type BatMesh } from "./mesh";

/** Floats per bat in the instance buffer: position + size, nose + beat, back + alpha, folds + speed + rate. */
export const STRIDE = 16;
export type Vec4 = readonly [number, number, number, number];

export interface Stage {
  width: number;
  height: number;
  picture: Rect;
  /** The page's fades over the picture: left edge, width, bottom edge, height. */
  fade: Vec4;
  /** Box of the words and buttons: left, top, right, bottom. */
  words: Vec4;
  /** The page's ground under them, 0..1. */
  base: readonly [number, number, number];
  eye: readonly [number, number, number];
}
export interface Shot {
  /** STRIDE floats per bat: first `shadows`, then `sharp`, then `near`. */
  bats: Float32Array;
  shadows: number;
  sharp: number;
  near: number;
  /** Exposure in seconds: 0 = one crisp picture. */
  shutter: number;
  flare: Vec4;
  glow: Vec4;
  /** Wings all round the lens: what stays open (x, y, radius) and how dark the rest is. */
  dark: Vec4;
  /** 1 for each painted bat that has flown. */
  away: readonly number[];
  gone: number;
  whole: number;
  time: number;
}
export interface SwarmGl {
  readonly ready: boolean;
  readonly lost: boolean;
  resize: (cssW: number, cssH: number, dpr: number) => void;
  stage: (s: Stage) => void;
  sky: (image: TexImageSource) => void;
  /** The photo without the painted bats that can fly off. */
  behind: (image: TexImageSource) => void;
  cape: (rgba: Uint8Array, width: number, height: number) => void;
  mask: (image: TexImageSource) => void;
  draw: (shot: Shot) => void;
  dispose: () => void;
}

const SUN: readonly [number, number, number] = [0.72, -0.42, -0.55];
const SOFT = 4;

interface Program {
  use: () => WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

/** Where the shadow of a bat falls on the letters, px: soft by being three. */
const DROPS = [[-5, 3], [-6, 5], [-4, 2]] as const;
/** The open shutter in three pictures; in a crowd of more than `CROWD` two are enough. */
const SHUTTER = [-0.5, 0.5, 0] as const;
const CROWD = 160;

/** One texture unit each, for good. */
const UNITS = [["uPoses", 0], ["uPaint", 1], ["uSky", 2], ["uMask", 3], ["uCape", 4], ["uBehind", 6]] as const;

export function createSwarmGl(canvas: HTMLCanvasElement, mesh: BatMesh, paint: TexImageSource, maxBats: number, whenReady: () => void): SwarmGl | null {
  const found = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" });
  if (!found) return null;
  const gl: WebGL2RenderingContext = found;
  // Asked before compiling: a question to the GPU process waits for all the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
  let lost = false;
  let ready = false;
  let poll = 0;
  const made: { programs: WebGLProgram[]; textures: WebGLTexture[] } = { programs: [], textures: [] };

  const program = (vert: string, frag: string): Program => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    made.programs.push(p);
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      use: () => (gl.useProgram(p), p),
      at: (name) => {
        if (!where.has(name)) where.set(name, gl.getUniformLocation(p, name));
        return where.get(name) ?? null;
      },
    };
  };
  const bat = program(BAT_VERT, BAT_FRAG);
  const plate = program(FULL_VERT, PLATE_FRAG);
  const blur = program(FULL_VERT, BLUR_FRAG);

  const texture = (unit: number, wrap: number, min: number, mag: number): WebGLTexture => {
    const t = gl.createTexture();
    made.textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  };
  // Units as in UNITS; 5 is the soft pass.
  texture(0, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, mesh.points, ROWS, 0, gl.RGBA, gl.FLOAT, mesh.table);
  texture(1, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, paint);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  const blank = (rgba: readonly number[]) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
  texture(2, gl.MIRRORED_REPEAT, gl.LINEAR, gl.LINEAR);
  blank([120, 58, 18, 255]);
  texture(3, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR);
  blank([0, 0, 0, 255]);
  texture(4, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST);
  blank([0, 255, 0, 255]);
  const soft = texture(5, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR);
  texture(6, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR);
  blank([60, 30, 12, 255]);
  const softDepth = gl.createRenderbuffer();
  const softFrame = gl.createFramebuffer();
  let softSize: [number, number] = [0, 0];

  const instances = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const cornerBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.corners, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  gl.bufferData(gl.ARRAY_BUFFER, maxBats * STRIDE * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(2 + i);
    gl.vertexAttribDivisor(2 + i, 1);
  }
  const from = (first: number) => {
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, first * STRIDE * 4 + i * 16);
  };
  const empty = gl.createVertexArray();

  let stage: Stage | null = null;
  // What only a new layout changes is sent once per layout.
  const told = new Map<Program, string>();
  let layout = 0;
  const common = (p: Program, shot: Shot, w: number, h: number) => {
    if (!stage) return;
    p.use();
    gl.uniform4fv(p.at("uFlare"), shot.flare);
    gl.uniform4fv(p.at("uGlow"), shot.glow);
    gl.uniform4fv(p.at("uDark"), shot.dark);
    const now = `${layout} ${w} ${h}`;
    if (told.get(p) === now) return;
    told.set(p, now);
    const pic = stage.picture;
    gl.uniform2f(p.at("uRes"), w, h);
    gl.uniform2f(p.at("uHero"), stage.width, stage.height);
    gl.uniform4f(p.at("uPic"), pic.left, pic.top, pic.width, pic.height);
    gl.uniform4fv(p.at("uFade"), stage.fade);
    gl.uniform4fv(p.at("uWords"), stage.words);
    // Names a program does not have are ignored.
    for (const [name, unit] of UNITS) gl.uniform1i(p.at(name), unit);
    gl.uniform3fv(p.at("uBase"), stage.base);
    gl.uniform3fv(p.at("uView"), stage.eye);
    gl.uniform3fv(p.at("uSun"), SUN);
  };
  const flock = (first: number, count: number, alpha: number, shutter: number, shadow = false, smear = 2.4) => {
    if (count < 1) return;
    from(first);
    gl.uniform1f(bat.at("uAlpha"), alpha);
    gl.uniform1f(bat.at("uShutter"), shutter);
    gl.uniform1f(bat.at("uSmear"), smear);
    gl.uniform1f(bat.at("uShadow"), shadow ? 1 : 0);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_SHORT, 0, count);
  };

  function paintShot(shot: Shot): void {
    if (!stage || canvas.width < 2) return;
    const [w, h] = [canvas.width, canvas.height];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    const changed = shot.gone > 0 || shot.whole > 0 || shot.away.some((a) => a > 0);
    if (shot.flare[3] > 0.004 || shot.glow[3] > 0.004 || changed) {
      common(plate, shot, w, h);
      gl.uniform2f(plate.at("uGone"), shot.gone, shot.whole);
      gl.uniform1f(plate.at("uTime"), shot.time % 10);
      gl.uniform1f(plate.at("uChanged"), changed ? 1 : 0);
      gl.uniform1fv(plate.at("uAway[0]"), Array.from({ length: MAX_AWAY }, (_, i) => shot.away[i] ?? 0));
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const all = shot.shadows + shot.sharp + shot.near;
    if (!all) return;
    common(bat, shot, w, h);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, shot.bats, 0, all * STRIDE);
    if (shot.shadows) {
      for (const [dx, dy] of DROPS) {
        gl.uniform2f(bat.at("uDrop"), dx, dy);
        flock(0, shot.shadows, 0.26, 0, true);
      }
      gl.uniform2f(bat.at("uDrop"), 0, 0);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    if (shot.shutter <= 0) flock(shot.shadows, shot.sharp, 1, 0);
    else
      for (const k of shot.sharp > CROWD ? SHUTTER.slice(1) : SHUTTER) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        flock(shot.shadows, shot.sharp, k ? 0.34 : 0.94, k * shot.shutter);
      }
    if (!shot.near) return;
    const [sw, sh] = [Math.max(2, Math.round(w / SOFT)), Math.max(2, Math.round(h / SOFT))];
    gl.bindFramebuffer(gl.FRAMEBUFFER, softFrame);
    if (softSize[0] !== sw || softSize[1] !== sh) {
      softSize = [sw, sh];
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, soft);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, soft, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, softDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, sw, sh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, softDepth);
    }
    gl.viewport(0, 0, sw, sh);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(bat.at("uRes"), sw, sh);
    told.delete(bat);
    for (const k of [-0.5, 0.5]) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      flock(shot.shadows + shot.sharp, shot.near, 0.72, k * Math.max(shot.shutter, 0.012) * 1.6, false, 9);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    blur.use();
    gl.uniform1i(blur.at("uSoft"), 5);
    gl.uniform2f(blur.at("uRes"), w, h);
    // The closer they come, the less there is of them but shadow.
    const spread = (5.5 + 7 * shot.dark[3]) / stage.width;
    gl.uniform2f(blur.at("uStep"), spread, (spread * w) / h);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // As in the kit's createGlProp: never ask for the link status before it is done.
  const check = () => {
    poll = 0;
    if (lost) return;
    if (parallel && made.programs.some((p) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 60);
      return;
    }
    for (const p of made.programs)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
          const logs = (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n");
          console.error(`swarm shader: ${logs || gl.getProgramInfoLog(p)}`);
        }
        lost = true;
        return;
      }
    // Each is used once now: the driver finishes its work here and not in the first click.
    made.programs.forEach((p) => gl.useProgram(p));
    // The first question for a uniform waits for the GPU as well.
    [bat, plate, blur].forEach((p) => p.at("uRes"));
    ready = true;
    whenReady();
  };
  poll = window.setTimeout(check, 60);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    canvas.style.visibility = "hidden";
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const upload = (unit: number, image: TexImageSource, mips = false) => {
    if (lost) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (!mips) return;
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  };
  return {
    get ready() {
      return ready;
    },
    get lost() {
      return lost;
    },
    resize: (cssW, cssH, dpr) => {
      const [w, h] = [Math.round(cssW * dpr), Math.round(cssH * dpr)];
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    },
    stage: (s) => {
      stage = s;
      layout++;
    },
    sky: (image) => upload(2, image, true),
    behind: (image) => upload(6, image),
    cape: (rgba, width, height) => {
      if (lost) return;
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    },
    mask: (image) => upload(3, image),
    draw: (shot) => {
      if (ready && !lost) paintShot(shot);
    },
    dispose: () => {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      made.programs.forEach((p) => gl.deleteProgram(p));
      made.textures.forEach((t) => gl.deleteTexture(t));
      [instances, cornerBuffer, indexBuffer].forEach((b) => gl.deleteBuffer(b));
      [vao, empty].forEach((v) => gl.deleteVertexArray(v));
      gl.deleteFramebuffer(softFrame);
      gl.deleteRenderbuffer(softDepth);
    },
  };
}
