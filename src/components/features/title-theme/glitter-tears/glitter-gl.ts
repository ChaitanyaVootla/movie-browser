/** WebGL2 host: the wet gel the glitter sits in (one picture-sized quad) and the flakes (one point each). */
import type { Drop } from "./field";
import { LIVE } from "./field";
import type { Flake } from "./flakes";

/** Places in css px from the canvas' corner; `size` is the flakes' scale. */
export interface GlitterPose {
  light: readonly [number, number, number];
  /** Strength of the visitor's light, 0..1. */
  near: number;
  drops: readonly { x: number; y: number; r: number }[];
  /** A burst's hole in the gel: x, y, radius, how open. */
  hole: readonly [number, number, number, number];
  live: Float32Array;
  /** The flakes of `live` that changed since the last draw. */
  changed: readonly (readonly [number, number])[];
}
export interface Lay { width: number; height: number; dpr: number; x: number; y: number; flakes: readonly Flake[]; gel: HTMLCanvasElement; size: number }
export interface GlitterGl { lay: (l: Lay) => void; draw: (p: GlitterPose) => void; readonly ready: boolean; dispose: () => void }
export type { Drop };

const GEL_VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;
const GEL_FRAG = `#version 300 es
precision highp float;
uniform vec2 uPage; uniform float uDpr; uniform sampler2D uGel; uniform vec3 uLight; uniform vec4 uHole; uniform vec3 uDrops[3]; uniform float uNear;
out vec4 outColor;
float gel(vec2 p){
  float h = texture(uGel, p / uPage).r * (1. - uHole.w * smoothstep(uHole.z, uHole.z * .45, length(p - uHole.xy)));
  for (int i = 0; i < 3; i++) if (uDrops[i].z > .01) { vec2 q = p - uDrops[i].xy; q.y *= q.y < 0. ? .55 : 1.05; float d = 1. - dot(q, q) / (uDrops[i].z * uDrops[i].z); h = max(h, sqrt(max(d, 0.)) * .95); }
  return h;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uPage.y * uDpr - gl_FragCoord.y) / uDpr;
  float h = gel(p);
  if (h < .02) { outColor = vec4(0); return; }
  vec2 e = vec2(.75, 0.);
  vec3 n = normalize(vec3(gel(p - e) - gel(p + e), gel(p - e.yx) - gel(p + e.yx), .62));
  vec3 l = normalize(vec3(mix(vec2(.55, -.6), (uLight.xy - p) / 90., uNear), .8)), v = vec3(0, 0, 1);
  float spec = pow(max(dot(n, normalize(l + v)), 0.), 70.), side = pow(max(dot(n, normalize(vec3(.86, -.25, .5) + v)), 0.), 24.);
  float a = smoothstep(.02, .3, h) * (.2 + .22 * h);
  vec3 c = mix(vec3(.2, .19, .52), vec3(.52, .5, .9), .5 + .5 * n.x - .35 * n.y) * a;
  c += (vec3(1., .94, 1.) * spec * (.75 + .3 * uNear) + vec3(1., .46, .6) * side * .34) * smoothstep(.1, .4, h);
  outColor = vec4(c, max(a, min(1., max(c.r, c.b))));
}`;
const FLAKE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aHome;   // x, y, size, tint
layout(location=1) in vec3 aFace;   // tilt x, tilt y, angle
layout(location=2) in vec4 aLive;   // offset x, y, shown, turned
uniform vec2 uPage; uniform float uDpr; uniform vec3 uLight; uniform float uNear;
out vec3 vColor; flat out vec4 vChip; flat out float vGlint; flat out float vShown;
void main(){
  vec2 p = aHome.xy + aLive.xy;
  float s = sin(aLive.w), c = cos(aLive.w);
  vec2 tilt = mat2(c, -s, s, c) * aFace.xy + vec2(sin(aLive.w * 1.7) * .5, sin(aLive.w * 1.3) * .5);
  vec3 n = normalize(vec3(tilt, 1.));
  vec3 v = vec3(0, 0, 1), to = uLight - vec3(p, 0.); float far = length(to), close = uNear / (1. + far * far / 14000.);
  // Her lamp stands far off, so all over the word a few flakes face it; the visitor's is close and finds those round it.
  vec3 lamp = normalize(vec3(uPage.x * .9 - p.x, -200. - p.y, 760.)), h = normalize(lamp + v), g = normalize(to / far + v);
  float spec = pow(max(dot(n, h), 0.), 130.) * .95 + pow(max(dot(n, g), 0.), 110.) * close * 2.2;
  // The room: a violet lamp on her side, a low warm one behind it.
  float club = pow(max(dot(n, normalize(vec3(.8, -.3, .52) + v)), 0.), 60.), warm = pow(max(dot(n, normalize(vec3(.75, .5, .4) + v)), 0.), 160.);
  float t = aHome.w;
  vec3 base = t < .46 ? mix(vec3(.7, .67, .84), vec3(.93, .91, 1.), t * 2.2) : t < .76 ? mix(vec3(.38, .4, .95), vec3(.64, .64, 1.), (t - .46) * 3.3) : t < .87 ? vec3(.24, .18, .76) : t < .95 ? vec3(1., .46, .86) : vec3(.42, .64, 1.);
  // Its colour slides with the angle, as cut foil does.
  vec3 foil = .5 + .5 * cos(6.283 * (dot(n, h) * 5. + t + vec3(0., .33, .67)));
  float turned = max(dot(n, lamp), 0.), lit = .2 + .95 * turned * turned + .9 * close * max(dot(n, to / far), 0.);
  vColor = base * lit + base * vec3(.38, .42, 1.) * club * .9 + vec3(1., .7, .35) * warm * .45 + mix(vec3(1.), foil + base, .4) * spec * 1.9;
  vGlint = clamp((spec - .46) * 2.3, 0., 1.) * step(.6 - .2 * close, fract(t * 37.7));
  float px = aHome.z * uDpr, room = px * (1. + vGlint * 8.) + 1.5;
  vChip = vec4(aFace.z + aLive.w, max(.5, n.z), px, room);
  vShown = aLive.z;
  gl_PointSize = room;
  gl_Position = aLive.z < .01 ? vec4(2., 2., 0., 1.) : vec4(p.x / uPage.x * 2. - 1., 1. - p.y / uPage.y * 2., 0., 1.);
}`;
const FLAKE_FRAG = `#version 300 es
precision highp float;
in vec3 vColor; flat in vec4 vChip; flat in float vGlint; flat in float vShown; out vec4 outColor;
void main(){
  vec2 q = (gl_PointCoord - .5) * vChip.w; float s = sin(vChip.x), c = cos(vChip.x);
  vec2 f = abs(mat2(c, -s, s, c) * q); f.y /= vChip.y;
  // A six-sided chip, seen a little from the side.
  float d = max(f.x * .866 + f.y * .5, f.y) - vChip.z * .5, a = clamp(.5 - d, 0., 1.);
  vec3 col = vColor * a;
  float halo = 0.;
  if (vGlint > 0.) {
    float r = length(q) / (vChip.w * .5), k = 1. - smoothstep(.2, 1., r);
    halo = (exp(-r * r * 9.) * .5 + (exp(-abs(q.x) * 1.7) + exp(-abs(q.y) * 1.7)) * pow(max(1. - r, 0.), 2.4) * .75) * k * vGlint;
  }
  col += vec3(.93, .86, 1.) * halo;
  outColor = vec4(min(col, 1.), max(a, min(halo, 1.))) * vShown;
}`;

export function createGlitterGl(canvas: HTMLCanvasElement): GlitterGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const build = (vert: string, frag: string) => {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at: (name: string) => {
        if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
        return where.get(name) ?? null;
      },
    };
  };
  const gel = build(GEL_VERT, GEL_FRAG), chip = build(FLAKE_VERT, FLAKE_FRAG);
  const empty = gl.createVertexArray(), vao = gl.createVertexArray(), fixed = gl.createBuffer(), moving = gl.createBuffer(), texture = gl.createTexture();
  let lost = false, ready = false, fresh = true, poll = 0, queued: GlitterPose | null = null, laid: Lay | null = null;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const paint = (p: GlitterPose) => {
    if (!laid) return;
    const { width, height, dpr, flakes } = laid;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const { program, at } of [gel, chip]) {
      gl.useProgram(program);
      gl.uniform2f(at("uPage"), width, height);
      gl.uniform1f(at("uDpr"), dpr);
      gl.uniform3f(at("uLight"), ...p.light);
      gl.uniform1f(at("uNear"), p.near);
    }
    gl.useProgram(gel.program);
    gl.bindVertexArray(empty);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform4f(gel.at("uHole"), ...p.hole);
    gl.uniform3fv(gel.at("uDrops"), [0, 1, 2].flatMap((i) => (p.drops[i] ? [p.drops[i].x, p.drops[i].y, p.drops[i].r] : [0, 0, 0])));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(chip.program);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, moving);
    if (fresh) gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.live);
    else for (const [a, b] of p.changed) gl.bufferSubData(gl.ARRAY_BUFFER, a * LIVE * 4, p.live, a * LIVE, (b - a) * LIVE);
    fresh = false;
    gl.drawArrays(gl.POINTS, 0, flakes.length);
  };
  const check = () => {
    if (lost) return;
    const programs = [gel.program, chip.program];
    if (parallel && programs.some((q) => !gl.getProgramParameter(q, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 60);
      return;
    }
    for (const q of programs)
      if (!gl.getProgramParameter(q, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`glitter shader: ${gl.getProgramInfoLog(q)}`);
        lost = true;
        return;
      }
    ready = true;
    if (queued) paint(queued);
    queued = null;
  };
  poll = window.setTimeout(check, 60);
  return {
    get ready() {
      return ready;
    },
    lay(l) {
      if (lost) return;
      laid = l;
      fresh = true;
      const data = new Float32Array(l.flakes.length * 7);
      l.flakes.forEach((f, i) => {
        // Riders (drops, spare flakes) carry their whole place in the moving part.
        const rides = f.track === -2;
        data.set([l.x + (rides ? 0 : f.x), l.y + (rides ? 0 : f.y), f.size, f.tint, f.tiltX, f.tiltY, f.angle], i * 7);
      });
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fixed);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving);
      gl.bufferData(gl.ARRAY_BUFFER, l.flakes.length * LIVE * 4, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.gel);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    },
    draw(p) {
      if (lost || !laid) return;
      if (ready) paint(p);
      else queued = p;
    },
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(gel.program);
      gl.deleteProgram(chip.program);
      for (const b of [fixed, moving]) gl.deleteBuffer(b);
      for (const v of [empty, vao]) gl.deleteVertexArray(v);
      gl.deleteTexture(texture);
    },
  };
}
