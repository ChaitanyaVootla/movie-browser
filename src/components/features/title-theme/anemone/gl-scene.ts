/** The scene on the GPU: one shadow pass, then the anemone, the fish, the bubbles and the light on the letters. */
import type { Rect } from "../kit";
import { bodyMesh, eyeMesh, FIN_FLOATS, midFins, outlineAt, pectoralFin, SHOULDER } from "./fish-mesh";
import { columnMesh, discMesh, tentacleMesh, tentacleRoots, TENTACLE_FLOATS, type Mesh } from "./meshes";
import * as S from "./shaders";

export type Vec3 = readonly [number, number, number];
export type Vec4 = readonly [number, number, number, number];

export interface FishPose {
  at: Vec3;
  /** Columns: forward, up, side. */
  pose: readonly number[];
  size: number;
  /** Tail beat clock, its reach, the bend of a turn. */
  beat: Vec3;
  row: readonly [number, number];
  spread: number;
  haze: number;
}
export interface Frame {
  /** What the canvas shows, layer px, and device px per layer px. */
  win: Rect;
  px: number;
  eye: Vec3;
  crown: Vec3;
  r: number;
  time: number;
  swell: Vec4;
  pointer: Vec4;
  kick: Vec4;
  kickT: number;
  shut: number;
  fish: FishPose;
  /** How much room the tentacles leave him, px. */
  room: number;
  ripples: number;
  sun: number;
  fade: readonly [number, number];
  ink: Rect | null;
  /** The whole still (layer px); what is behind the picture's corals and fish hides behind them. */
  picture: Rect;
  /** The letters and the outlines have arrived. */
  masked: readonly [letters: boolean, reef: boolean];
  lean: readonly [number, number];
  lit: number;
  cast: Vec4;
  castDir: readonly [number, number];
  /** x, y, z, radius each. */
  bubbles: Float32Array;
  bubbleCount: number;
}
export interface Scene3 {
  readonly ready: boolean;
  readonly lost: boolean;
  setLetters: (alpha: HTMLCanvasElement) => void;
  /** Red = in front of him, green = the dark close behind an edge. */
  setReef: (masks: HTMLCanvasElement) => void;
  draw: (f: Frame) => void;
  dispose: () => void;
}
interface Program {
  use: () => (name: string, v: number | readonly number[]) => void;
  raw: WebGLProgram;
}
interface Geometry {
  vao: WebGLVertexArrayObject;
  count: number;
}
const EMPTY_FS = `#version 300 es
precision lowp float;void main(){}`;
/** Towards the light: high, a little right and in front, as the shafts of the still fall. */
const SUN: Vec3 = (() => {
  const v = [0.28, -0.86, 0.43];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ACROSS: Vec3 = (() => {
  const c = cross(SUN, [0, 0, 1]);
  const l = Math.hypot(...c);
  return [c[0] / l, c[1] / l, c[2] / l];
})();
const LIGHT: Record<string, readonly number[]> = { uL: SUN, uShA: ACROSS, uShB: cross(SUN, ACROSS), uKey: [1.3, 1.42, 1.24], uDeep: [0.0012, 0.0075, 0.0125] };
const TILT = 0.3;
const [TC, TS] = [Math.cos(TILT), Math.sin(TILT)];
/** The crown leans towards the glass. */
const LEAN = [1, 0, 0, 0, TC, -TS, 0, TS, TC];

const same = (a: number | readonly number[] | undefined, b: number | readonly number[]): boolean =>
  a === b || (typeof a === "object" && typeof b === "object" && a.length === b.length && a.every((n, i) => n === b[i]));

export function createScene(canvas: HTMLCanvasElement, tentacles: number, phone: boolean, onReady: () => void): Scene3 | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  let ready = false;
  const programs: WebGLProgram[] = [];

  function program(vs: string, fs: string): Program {
    const p = gl!.createProgram();
    for (const [type, src] of [[gl!.VERTEX_SHADER, vs], [gl!.FRAGMENT_SHADER, fs]] as const) {
      const s = gl!.createShader(type);
      if (!s) continue;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      gl!.attachShader(p, s);
      gl!.deleteShader(s);
    }
    gl!.linkProgram(p);
    programs.push(p);
    const where = new Map<string, WebGLUniformLocation | null>();
    const last = new Map<string, number | readonly number[]>();
    const set = (name: string, v: number | readonly number[]) => {
      let l = where.get(name);
      if (l === undefined) where.set(name, (l = gl!.getUniformLocation(p, name)));
      // Most of them stay the same from frame to frame.
      if (!l || same(last.get(name), v)) return;
      last.set(name, typeof v === "number" ? v : v.slice());
      if (typeof v === "number") gl!.uniform1f(l, v);
      else if (v.length === 2) gl!.uniform2fv(l, v);
      else if (v.length === 3) gl!.uniform3fv(l, v);
      else if (v.length === 4) gl!.uniform4fv(l, v);
      else gl!.uniformMatrix3fv(l, false, v);
    };
    return {
      raw: p,
      use: () => {
        gl!.useProgram(p);
        return set;
      },
    };
  }

  const tentacle = program(S.TENTACLE_VS, S.TENTACLE_FS);
  const tentacleShade = program(S.TENTACLE_VS, EMPTY_FS);
  const solid = program(S.SOLID_VS, S.SOLID_FS);
  const contact = program(S.PATCH_VS, S.CONTACT_FS);
  const letters = program(S.PATCH_VS, S.LETTERS_FS);
  const body = program(S.BODY_VS, S.BODY_FS);
  const bodyShade = program(S.BODY_VS, EMPTY_FS);
  const eye = program(S.BODY_VS, S.EYE_FS);
  const fin = program(S.FIN_VS, S.FIN_FS);
  const bubble = program(S.BUBBLE_VS, S.BUBBLE_FS);

  const buffer = (target: number, data: Float32Array | Uint16Array, usage: number = gl.STATIC_DRAW) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    return b;
  };
  const attribs = (sizes: readonly number[], first: number, divisor = 0) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let offset = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, offset);
      if (divisor) gl.vertexAttribDivisor(first + i, divisor);
      offset += n * 4;
    });
  };
  function geometry(m: Mesh, sizes: readonly number[], more?: () => void): Geometry {
    const vao = gl!.createVertexArray();
    gl!.bindVertexArray(vao);
    buffer(gl!.ARRAY_BUFFER, m.data);
    attribs(sizes, 0);
    buffer(gl!.ELEMENT_ARRAY_BUFFER, m.index);
    more?.();
    gl!.bindVertexArray(null);
    return { vao, count: m.index.length };
  }
  const roots = tentacleRoots(tentacles);
  const crowd = roots.length / TENTACLE_FLOATS;
  const stand = () => {
    buffer(gl.ARRAY_BUFFER, roots);
    attribs([3, 3, 4], 1, 1);
  };
  const strand = geometry(tentacleMesh(phone ? 6 : 8), [2], stand);
  const thinStrand = geometry(tentacleMesh(4), [2], stand);
  const [disc, column, trunk] = [geometry(discMesh(), [3, 3]), geometry(columnMesh(), [3, 3]), geometry(bodyMesh(), [3, 3])];
  const eyes = [geometry(eyeMesh(1), [3, 3]), geometry(eyeMesh(-1), [3, 3])];
  const finSizes = [3, 2, 3];
  if (finSizes.reduce((a, b) => a + b, 0) !== FIN_FLOATS) throw new Error("fin layout");
  const [fins, leftPec, rightPec] = [geometry(midFins(), finSizes), geometry(pectoralFin(1), finSizes), geometry(pectoralFin(-1), finSizes)];
  const quad: Mesh = { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), index: new Uint16Array([0, 1, 2, 2, 1, 3]) };
  const patch = geometry(quad, [2]);
  let bubbleData: WebGLBuffer | null = null;
  const bubbleQuad = geometry(quad, [2], () => {
    bubbleData = buffer(gl.ARRAY_BUFFER, new Float32Array(64 * 4), gl.DYNAMIC_DRAW);
    attribs([4], 1, 1);
  });

  // Depth from the sun, compared in hardware.
  const side = phone ? 384 : 640;
  const depth = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const flat = (unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  const [ink, reef] = [flat(gl.TEXTURE1), flat(gl.TEXTURE2)];
  const upload = (unit: number, texture: WebGLTexture, inner: number, format: number, from: HTMLCanvasElement) => {
    if (lost) return;
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, format, gl.UNSIGNED_BYTE, from);
  };

  let poll = window.setTimeout(check, 40);
  function check(): void {
    if (lost) return;
    // Asking for the link status early would wait for the compiler on the page's own thread.
    if (parallel && programs.some((p) => !gl!.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 40);
      return;
    }
    for (const p of programs) {
      if (gl!.getProgramParameter(p, gl!.LINK_STATUS)) continue;
      if (process.env.NODE_ENV !== "production" && !gl!.isContextLost()) {
        const logs = (gl!.getAttachedShaders(p) ?? []).map((s) => gl!.getShaderInfoLog(s)).join("\n");
        console.error(`anemone shader: ${gl!.getProgramInfoLog(p) ?? ""}\n${logs}`);
      }
      lost = true;
      return;
    }
    for (const p of programs) {
      gl!.useProgram(p);
      gl!.uniform1i(gl!.getUniformLocation(p, "uShadow"), 0);
      gl!.uniform1i(gl!.getUniformLocation(p, "uLogo"), 1);
      gl!.uniform1i(gl!.getUniformLocation(p, "uReef"), 2);
    }
    ready = true;
    onReady();
  }
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    canvas.style.visibility = "hidden";
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const render = (g: Geometry, instances = 0) => {
    gl.bindVertexArray(g.vao);
    if (instances) gl.drawElementsInstanced(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0, instances);
    else gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
  };

  function draw(f: Frame): void {
    if (lost || !ready || canvas.width < 2) return;
    const common = (p: Program, pass = 0) => {
      const set = p.use();
      set("uWin", [f.win.left, f.win.top, f.win.width, f.win.height]);
      set("uEye", f.eye);
      set("uC", f.crown);
      set("uR", f.r);
      set("uTime", f.time);
      set("uPass", pass);
      set("uShR", f.r * 1.5);
      for (const [k, v] of Object.entries(LIGHT)) set(k, v);
      if (pass) return set;
      set("uPx", f.px);
      set("uCaus", f.ripples);
      set("uSun", f.sun);
      set("uFade", f.fade);
      set("uMask", [f.masked[0] && f.ink ? 1 : 0, f.masked[1] ? 1 : 0]);
      set("uPic", [f.picture.left, f.picture.top, f.picture.width, f.picture.height]);
      if (f.ink) set("uInk", [f.ink.left, f.ink.top, f.ink.width, f.ink.height]);
      return set;
    };
    const { fish } = f;
    const crown = (set: ReturnType<Program["use"]>) => {
      set("uTilt", LEAN);
      set("uSwell", f.swell);
      set("uFish", [...fish.at, f.room]);
      set("uFwd", fish.pose.slice(0, 3));
      set("uPtr", f.pointer);
      set("uKick", f.kick);
      set("uKickT", f.kickT);
      set("uShut", f.shut);
      set("uLean", f.lean);
    };
    const pose = (set: ReturnType<Program["use"]>) => {
      set("uPose", fish.pose);
      set("uAt", fish.at);
      set("uSize", fish.size);
      set("uBeat", fish.beat);
      set("uHaze", fish.haze);
    };
    gl!.enable(gl!.DEPTH_TEST);
    gl!.depthFunc(gl!.LEQUAL);
    gl!.disable(gl!.BLEND);
    gl!.depthMask(true);

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, target);
    gl!.viewport(0, 0, side, side);
    gl!.clear(gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.POLYGON_OFFSET_FILL);
    gl!.polygonOffset(1.5, 2);
    crown(common(tentacleShade, 1));
    render(thinStrand, crowd);
    pose(common(bodyShade, 1));
    render(trunk);
    gl!.disable(gl!.POLYGON_OFFSET_FILL);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);

    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);

    gl!.disable(gl!.DEPTH_TEST);
    if (f.ink && (f.lit > 0.004 || f.cast[3] > 0.004)) {
      const set = common(letters);
      set("uBox", [f.ink.left + f.ink.width / 2, f.ink.top + f.ink.height / 2, f.ink.width / 2, f.ink.height / 2]);
      set("uZ", 0);
      set("uLit", f.lit);
      set("uCast", f.cast);
      set("uCastDir", f.castDir);
      render(patch);
    }
    const ground = common(contact);
    ground("uBox", [f.crown[0] + f.r * 0.05, f.crown[1] + f.r * 0.84, f.r * 1.12, f.r * 0.34]);
    ground("uZ", 0);
    render(patch);

    gl!.enable(gl!.DEPTH_TEST);
    const set = common(solid);
    set("uTilt", LEAN);
    set("uColumn", 1);
    render(column);
    set("uColumn", 0);
    render(disc);
    crown(common(tentacle));
    render(strand, crowd);

    pose(common(body));
    render(trunk);
    pose(common(eye));
    render(eyes[0]);
    render(eyes[1]);
    const fan = common(fin);
    pose(fan);
    fan("uRow", fish.row);
    fan("uSpread", fish.spread);
    fan("uShoulder", [SHOULDER.x, SHOULDER.y, outlineAt(SHOULDER.x).half * 0.93]);
    // The far pectoral first, the near one last: skin between the rays lets the water through.
    const nearIsLeft = fish.pose[8] > 0;
    render(nearIsLeft ? rightPec : leftPec);
    render(fins);
    render(nearIsLeft ? leftPec : rightPec);

    if (f.bubbleCount) {
      common(bubble);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, bubbleData);
      gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, f.bubbles, 0, f.bubbleCount * 4);
      gl!.depthMask(false);
      render(bubbleQuad, f.bubbleCount);
      gl!.depthMask(true);
    }
    gl!.bindVertexArray(null);
  }

  return {
    get ready() {
      return ready;
    },
    get lost() {
      return lost;
    },
    setLetters: (alpha) => upload(gl.TEXTURE1, ink, gl.R8, gl.RED, alpha),
    setReef: (masks) => upload(gl.TEXTURE2, reef, gl.RG8, gl.RG, masks),
    draw,
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      programs.forEach((p) => gl.deleteProgram(p));
      gl.deleteFramebuffer(target);
      gl.deleteTexture(depth);
      gl.deleteTexture(ink);
      gl.deleteTexture(reef);
      // Not loseContext(): React strict mode mounts twice on the same canvas.
    },
  };
}
