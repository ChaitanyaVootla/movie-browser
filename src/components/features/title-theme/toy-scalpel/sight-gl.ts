/** WebGL2 host for glowing line drawings: every bit of line is one small quad that knows when the pen passes it. */
import type { Line } from "./contours";

export interface SightPose {
  /** How far the drawing has got, 0..1. */
  drawn: number;
  turn: number;
  nod: number;
  /** A beat or a breath: how much bigger. */
  swell: number;
  /** Line width in backing pixels. */
  line: number;
}
export interface SightGl {
  setLines: (lines: readonly Line[]) => void;
  draw: (pose: SightPose) => void;
  dispose: () => void;
}
/** Half the side of the picture, in the drawing's own units. */
export const REACH = 1.36;
const FLOATS = 12;

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aAt;            // along 0..1, across -1..1
layout(location=1) in vec3 aFrom; layout(location=2) in vec3 aTo; layout(location=3) in vec3 aNormal; layout(location=4) in vec3 aWhen; // from, to, weight (< 0: does not turn)
uniform float uDrawn, uTurn, uNod, uSwell, uLine, uSide;
out float vAcross; out float vLight; out float vPen; out float vHalf;
vec3 turned(vec3 p){ float c = cos(uTurn), s = sin(uTurn); p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); c = cos(uNod); s = sin(uNod); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec2 onPage(vec3 p){ return p.xy / (1. - p.z * .16) / ${REACH.toFixed(2)}; }
void main(){
  float share = clamp((uDrawn - aWhen.x) / max(aWhen.y - aWhen.x, 1e-5), 0., 1.);
  bool still = aWhen.z < 0.;
  vec3 a = aFrom * (still ? 1. : 1. + uSwell), b = mix(aFrom, aTo, share) * (still ? 1. : 1. + uSwell), n = aNormal;
  if (!still) { a = turned(a); b = turned(b); n = turned(n); }
  vec2 A = onPage(a), B = onPage(b), d = (B - A) * uSide * .5;
  float len = length(d); d = len > 1e-4 ? d / len : vec2(1, 0);
  float w = abs(aWhen.z), thick = uLine * (.42 + .4 * w), reach = thick * 5.5 + 2.;
  vec2 q = mix(A, B, aAt.x) * uSide * .5 + vec2(-d.y, d.x) * aAt.y * reach + d * (aAt.x * 2. - 1.) * thick * .5;
  vAcross = aAt.y * reach; vHalf = thick;
  // Lines round the edge gather light, those facing us are fine, those behind barely show: the drawing keeps its form.
  float face = n.z, z = mix(a.z, b.z, aAt.x);
  float form = dot(n, n) < .1 ? .85 : mix(.1 + .16 * smoothstep(-.7, 0., face), .5 + .5 * pow(1. - max(face, 0.), 1.7), smoothstep(-.16, .1, face));
  vLight = (still ? .62 : form * (.8 + .25 * z)) * (.62 + .42 * w) * step(1e-4, share);
  vPen = still ? 0. : exp(-max(uDrawn - aWhen.y, 0.) * 26.) * step(uDrawn, .999);
  gl_Position = share <= 0. ? vec4(2., 2., 2., 1.) : vec4(q / (uSide * .5), 0., 1.);
}`;
const FRAG = `#version 300 es
precision highp float;
in float vAcross; in float vLight; in float vPen; in float vHalf; out vec4 outColor;
void main(){
  float d = abs(vAcross), core = 1. - smoothstep(vHalf - .55, vHalf + .55, d), halo = exp(-d * d / (vHalf * vHalf * 5. + 3.)) * .2;
  float l = vLight * (1. + 1.3 * vPen);
  vec3 c = vec3(.66, .96, 1.) * core * l + vec3(.08, .56, .72) * halo * l * 1.5 + vec3(.5, .4, .3) * core * vPen * .6;
  outColor = vec4(c, min(1., max(c.r, max(c.g, c.b)))); }`;

export function createSightGl(canvas: HTMLCanvasElement): SightGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type);
    if (!s) continue;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  const vao = gl.createVertexArray(), corners = gl.createBuffer(), data = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, data);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i + 1);
    gl.vertexAttribPointer(i + 1, 3, gl.FLOAT, false, FLOATS * 4, i * 12);
    gl.vertexAttribDivisor(i + 1, 1);
  }
  let count = 0, ready = false, lost = false, poll = 0;
  let queued: SightPose | null = null;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const paint = (p: SightPose) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!count || p.drawn <= 0) return;
    gl.useProgram(program);
    // The brighter line wins: joints and crossings do not burn out.
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    for (const [name, v] of [["uDrawn", p.drawn], ["uTurn", p.turn], ["uNod", p.nod], ["uSwell", p.swell], ["uLine", p.line], ["uSide", canvas.width]] as const) gl.uniform1f(gl.getUniformLocation(program, name), v);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
  const check = () => {
    if (lost) return;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      poll = window.setTimeout(check, 60);
      return;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`sight shader: ${gl.getProgramInfoLog(program)}`);
      lost = true;
      return;
    }
    ready = true;
    if (queued) paint(queued);
    queued = null;
  };
  poll = window.setTimeout(check, 60);
  return {
    setLines(lines) {
      if (lost) return;
      const out: number[] = [];
      for (const l of lines) {
        const n = l.points.length - 1;
        for (let i = 0; i < n; i++) {
          const a = l.points[i], b = l.points[i + 1], normal = l.normals?.[i] ?? [0, 0, 0], step = (l.to - l.from) / n;
          out.push(...a, ...b, ...normal, l.from + step * i, l.from + step * (i + 1), l.flat ? -l.weight : l.weight);
        }
      }
      count = out.length / FLOATS;
      gl.bindBuffer(gl.ARRAY_BUFFER, data);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    },
    draw(p) {
      if (lost) return;
      if (ready) paint(p);
      else queued = p;
    },
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(program);
      gl.deleteBuffer(corners);
      gl.deleteBuffer(data);
      gl.deleteVertexArray(vao);
    },
  };
}
