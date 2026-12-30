/** WebGL2 for the speed force: see shaders.ts for what each pass is. Links off the main thread like the kit's `createGlProp`. */
import type { Rect } from "../kit";
import { BODY } from "./body";
import { SEG_FLOATS, type Segments } from "./segments";
import { BODY_FRAG, BODY_VERT, COMPOSITE_FRAG, DOWN_FRAG, FULL_VERT, HAZE_FRAG, SEG_FRAG, SEG_VERT, UP_FRAG } from "./shaders";

export interface Body {
  /** His hip, css px. */
  x: number;
  y: number;
  /** The sprite's box as two vectors, css px: along the run and down. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  alpha: number;
  depth: number;
  light: number;
  /** 1 = the other one: yellow suit. */
  other: number;
}
export interface Frame {
  live: Segments;
  /** Brightness of the standing trail, how much of it shows (distance), a pulse running along it. */
  trail: { gain: number; head: number; pulseAt: number; pulse: number };
  bodies: readonly Body[];
  /** Seconds; frozen while nothing moves. */
  time: number;
  dt: number;
  glow: number;
  /** The letters' own brightness, 0..1. */
  letters: number;
  /** Black over the page, 0..1. */
  dim: number;
  haze: number;
  /** Where he is and how fast (px/s), for the wind behind him. */
  wind: readonly [number, number, number, number];
  ear: { x: number; y: number; r: number; flash: number };
  picture: number;
  smear: number;
  /** Top and right edge of the words under the title: no lines over them. */
  words: readonly [number, number];
  face: { x: number; y: number; rx: number; ry: number };
}
export interface Renderer {
  resize: (cssW: number, cssH: number, dpr: number) => void;
  setTrail: (segments: Segments) => void;
  /** The logo's letters, the still, his painted body. */
  setImage: (which: "logo" | "still" | "body", image: TexImageSource) => void;
  /** Where the letters and the still are on the canvas (css px). */
  setBoxes: (logo: Rect | null, still: Rect | null) => void;
  draw: (frame: Frame) => void;
  readonly ready: boolean;
  dispose: () => void;
}
interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}
interface Program {
  p: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}
const LEVELS = 5;
const PASSES = { seg: [SEG_VERT, SEG_FRAG], body: [BODY_VERT, BODY_FRAG], down: [FULL_VERT, DOWN_FRAG], up: [FULL_VERT, UP_FRAG], haze: [FULL_VERT, HAZE_FRAG], out: [FULL_VERT, COMPOSITE_FRAG] } as const;
type Pass = keyof typeof PASSES;
const NAMES = Object.keys(PASSES) as Pass[];

export function createRenderer(canvas: HTMLCanvasElement, onReady: () => void): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const half = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  if (!half) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  let ready = false;
  let poll = 0;
  const shaders: WebGLShader[] = [];
  const programs = {} as Record<Pass, Program>;
  for (const name of NAMES) {
    const p = gl.createProgram();
    for (const [i, src] of PASSES[name].entries()) {
      const s = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      shaders.push(s);
    }
    gl.linkProgram(p);
    const where = new Map<string, WebGLUniformLocation | null>();
    programs[name] = {
      p,
      at: (n) => {
        let l = where.get(n);
        if (l === undefined) where.set(n, (l = gl.getUniformLocation(p, n)));
        return l;
      },
    };
  }
  const check = () => {
    poll = 0;
    if (lost) return;
    // Asking for the link status early would wait for the compiler on the page's main thread.
    if (parallel && NAMES.some((n) => !gl.getProgramParameter(programs[n].p, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 40);
      return;
    }
    for (const n of NAMES) {
      if (gl.getProgramParameter(programs[n].p, gl.LINK_STATUS)) continue;
      if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`speed-force ${n}: ${gl.getProgramInfoLog(programs[n].p)} ${shaders.map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
      lost = true;
      return;
    }
    // The first run must not be the first use of its programs.
    for (const n of NAMES) gl.useProgram(programs[n].p);
    ready = true;
    onReady();
  };
  poll = window.setTimeout(check, 30);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    canvas.style.visibility = "hidden";
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const makeVao = (buffer: WebGLBuffer) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [i, size, at] of [[0, 4, 0], [1, 4, 4], [2, 3, 8]] as const) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, SEG_FLOATS * 4, at * 4);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return vao;
  };
  const liveBuffer = gl.createBuffer();
  const trailBuffer = gl.createBuffer();
  const live = makeVao(liveBuffer);
  const trail = makeVao(trailBuffer);
  const none = gl.createVertexArray();
  let trailN = 0;
  let liveBytes = 0;

  const texture = (filter: number = gl.LINEAR, min: number = filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    return t;
  };
  const picture = (withMips: boolean) => {
    const t = texture(gl.LINEAR, withMips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (withMips) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const logo = picture(true);
  const still = picture(false);
  const body = picture(true);
  const NOWHERE: Rect = { left: -9e4, top: -9e4, width: 1, height: 1 };
  let logoBox = NOWHERE;
  let stillBox = NOWHERE;
  const upload = (t: WebGLTexture, image: TexImageSource, mips: boolean) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  };

  let size: [number, number] = [1, 1];
  let ratio = 1;
  let targets: Target[] = [];
  let haze: [Target, Target] | null = null;
  const target = (w: number, h: number): Target => {
    const tex = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const drop = (t: Target) => {
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fbo);
  };
  const dropAll = () => {
    targets.forEach(drop);
    haze?.forEach(drop);
    targets = [];
    haze = null;
  };

  const activate = (name: Pass) => {
    gl.useProgram(programs[name].p);
    return programs[name].at;
  };
  const bind = (unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  };
  const into = (t: Target | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
  };
  const box = (loc: WebGLUniformLocation | null, r: Rect) => gl.uniform4f(loc, r.left, r.top, r.width, r.height);

  const drawBodies = (f: Frame, cover: boolean) => {
    if (!f.bodies.length) return;
    const at = activate("body");
    gl.bindVertexArray(none);
    gl.uniform2f(at("uSize"), size[0], size[1]);
    box(at("uLogoBox"), logoBox);
    bind(0, body, at("uTex"));
    bind(1, logo, at("uLogo"));
    for (const b of f.bodies) {
      gl.uniform4f(at("uAt"), b.x, b.y, BODY.hipX, BODY.hipY);
      gl.uniform4f(at("uAxes"), b.ax, b.ay, b.bx, b.by);
      gl.uniform3f(at("uAs"), b.other, f.words[0], f.words[1]);
      gl.uniform4f(at("uHow"), b.alpha, b.depth, cover ? 1 : 0, b.light);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  function draw(f: Frame): void {
    if (!gl || lost || !ready || !targets.length || !haze) return;
    const [e] = targets;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    into(e);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    let at = activate("seg");
    gl.uniform2f(at("uSize"), size[0], size[1]);
    gl.uniform1f(at("uMin"), 0.75 / ratio);
    box(at("uLogoBox"), logoBox);
    bind(0, logo, at("uLogo"));
    if (trailN && f.trail.gain > 0) {
      gl.uniform3f(at("uShow"), f.trail.gain, f.trail.head, 120);
      gl.uniform3f(at("uPulse"), f.trail.pulseAt, 60, f.trail.pulse);
      gl.bindVertexArray(trail);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, trailN);
    }
    if (f.live.n) {
      gl.uniform3f(at("uShow"), 1, 1e6, 1);
      gl.uniform3f(at("uPulse"), 0, 1, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, liveBuffer);
      if (liveBytes < f.live.data.byteLength) gl.bufferData(gl.ARRAY_BUFFER, (liveBytes = f.live.data.byteLength), gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.live.data, 0, f.live.n * SEG_FLOATS);
      gl.bindVertexArray(live);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.live.n);
    }
    drawBodies(f, true);

    gl.bindVertexArray(none);
    gl.disable(gl.BLEND);
    at = activate("down");
    for (let i = 1; i <= LEVELS; i++) {
      into(targets[i]);
      bind(0, targets[i - 1].tex, at("uTex"));
      gl.uniform2f(at("uPx"), 1 / targets[i - 1].w, 1 / targets[i - 1].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND);
    at = activate("up");
    for (let i = LEVELS - 1; i >= 1; i--) {
      into(targets[i]);
      bind(0, targets[i + 1].tex, at("uTex"));
      gl.uniform2f(at("uPx"), 0.5 / targets[i + 1].w, 0.5 / targets[i + 1].h);
      gl.uniform1f(at("uK"), 1.15);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (f.haze > 0) {
      gl.disable(gl.BLEND);
      at = activate("haze");
      into(haze[1]);
      bind(0, haze[0].tex, at("uTex"));
      bind(1, targets[2].tex, at("uIn"));
      gl.uniform2f(at("uSize"), size[0], size[1]);
      gl.uniform4f(at("uWind"), f.wind[0], f.wind[1], f.wind[2], f.wind[3]);
      gl.uniform4f(at("uStep"), f.dt, Math.exp(-f.dt / 0.34), Math.min(1, f.dt * 6), f.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      haze = [haze[1], haze[0]];
    }

    into(null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawBodies(f, false);
    gl.bindVertexArray(none);
    at = activate("out");
    bind(0, e.tex, at("uE"));
    bind(1, targets[1].tex, at("uB"));
    bind(2, targets[3].tex, at("uW"));
    bind(3, haze[0].tex, at("uH"));
    bind(4, logo, at("uLogo"));
    bind(5, still, at("uPic"));
    gl.uniform2f(at("uSize"), size[0], size[1]);
    box(at("uLogoBox"), logoBox);
    box(at("uPicBox"), stillBox);
    gl.uniform4f(at("uEar"), f.ear.x, f.ear.y, f.ear.r, f.ear.flash);
    gl.uniform4f(at("uTone"), f.glow, f.letters, f.dim, f.haze);
    gl.uniform3f(at("uAlso"), f.picture, f.smear, f.time);
    gl.uniform4f(at("uFace"), f.face.x, f.face.y, f.face.rx, f.face.ry);
    gl.uniform2f(at("uWords"), f.words[0], f.words[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    get ready() {
      return ready && !lost;
    },
    resize(cssW, cssH, dpr) {
      size = [cssW, cssH];
      ratio = dpr;
      dropAll();
      for (let i = 0; i <= LEVELS; i++) targets.push(target(Math.max(1, canvas.width >> i), Math.max(1, canvas.height >> i)));
      haze = [target(targets[2].w, targets[2].h), target(targets[2].w, targets[2].h)];
    },
    setTrail(s) {
      gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, s.data.subarray(0, s.n * SEG_FLOATS), gl.STATIC_DRAW);
      trailN = s.n;
    },
    setImage(which, image) {
      upload({ logo, still, body }[which], image, which !== "still");
    },
    setBoxes(l, s) {
      logoBox = l ?? NOWHERE;
      stillBox = s ?? NOWHERE;
    },
    draw,
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      dropAll();
      for (const t of [logo, still, body]) gl.deleteTexture(t);
      for (const b of [liveBuffer, trailBuffer]) gl.deleteBuffer(b);
      for (const v of [live, trail, none]) gl.deleteVertexArray(v);
      for (const n of NAMES) gl.deleteProgram(programs[n].p);
      shaders.forEach((s) => gl.deleteShader(s));
    },
  };
}
