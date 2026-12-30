/** Light and weather: what is behind the wall, the shafts that come through it, the rain in them, and dust. */
import { NOISE } from "./wall.glsl";

/** The rain of the still: thin bright strokes, falling to the left. */
const RAIN = `
float strokes(vec2 p, float wide, float high, float speed, float seed, float some) {
  vec2 q = vec2(p.x * .79 + p.y * .613, p.y * .79 - p.x * .613); // across, along the fall
  float lane = floor(q.x / wide);
  float r = hash1(vec2(lane, seed));
  float y = q.y / (high * (.6 + .9 * r)) - uCam.w * speed * (.8 + .5 * r) + r * 37.;
  float cell = floor(y), f = fract(y);
  float on = hash1(vec2(lane * 1.7 + seed, cell));
  float x = (fract(q.x / wide) - .5 - (on - .5) * .5) * wide;
  float body = smoothstep(.0, .55, f) * smoothstep(1., .86, f);
  return step(1. - some, fract(on * 7.31 + r)) * body * smoothstep(.85, .1, abs(x)) * (.3 + .7 * on);
}`;

const COMMON = `
uniform vec4 uCam;
uniform vec4 uView;
uniform vec4 uGlow;
uniform vec4 uSun;
uniform vec4 uHole;  // the hole round him: middle, left, down
uniform vec4 uHole2; // right, up, how open the whole wall is, weather
uniform vec4 uWords;
uniform vec4 uTitle;
uniform vec4 uLook;  // .., .., .., left edge of the still
float hole(vec2 p) { vec2 d = p - uHole.xy; return length(vec2(d.x / (d.x < 0. ? uHole.z : uHole2.x), d.y / (d.y < 0. ? uHole2.y : uHole.w))); }
float boxed(vec2 p, vec4 b, float soft) { vec2 d = max(b.xy - p, p - b.zw); return 1. - smoothstep(0., soft, length(max(d, 0.))); }`;

/** Behind the wall. Where he stands it is clear: there the still itself shows. */
export const BEHIND_FRAG = `#version 300 es
precision highp float;
uniform float uMask; // 1 = only how bright it is, for the shafts
out vec4 color;
${NOISE}
${COMMON}
${RAIN}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uView.w - gl_FragCoord.y) / uView.w;
  float u = uView.z;
  float e = hole(p);
  float wall = smoothstep(.86, 1.06, e);
  if (uMask > .5) { color = vec4(vec3(mix(.22, 1., wall)), 1.); return; }
  float open = uHole2.z;
  vec2 q = p / u;
  // Bright above, dark red-brown below, like the still.
  float high = p.y / uView.y;
  vec2 src = vec2(mix(uTitle.z + 40. * u, uGlow.x, .12), -.12 * uView.y);
  float d = length((p - src) * vec2(.62, 1.)) / uView.y;
  float glow = exp(-d * d * 1.35);
  glow = max(glow, .60 - .22 * high);
  float haze = fbm(vec2(q.x * .79 + q.y * .613, (q.y * .79 - q.x * .613) * .16) * .021 + vec2(0., -uCam.w * .05), 4);
  glow *= .62 + .75 * haze;
  // Behind the title it is the still's own dark side: there it rains, but it does not shine.
  glow *= 1. - .80 * max(boxed(p, uTitle, 95. * u), boxed(p, uWords, 70. * u));
  vec3 lin = mix(vec3(.012, .003, .003), vec3(.16, .045, .012), smoothstep(.0, .35, glow));
  lin = mix(lin, vec3(.62, .27, .065), smoothstep(.22, .62, glow));
  lin = mix(lin, vec3(1.25, .86, .42), smoothstep(.55, 1.05, glow));
  // With the wall down it is the still that goes on to the left: dark, a little red, brown at the top.
  float away = length((p - uGlow.xy) * vec2(.8, 1.)) / uView.y;
  vec3 night = mix(vec3(.0035, .0006, .0004), vec3(.030, .0075, .002), exp(-high * 2.6) * (.35 + haze)) + vec3(.30, .12, .02) * exp(-away * away * 2.2);
  lin = mix(lin, night, open);
  wall = mix(wall, 1. - smoothstep(uLook.w + 60. * u, uLook.w + 330. * u, p.x), open);
  float rain = strokes(q, 3.1, 46., 7.5, 1., .5) * .55 + strokes(q + 9., 5.3, 84., 6.4, 2., .42) * .8 + strokes(q + 31., 10.7, 128., 5.6, 3., .3);
  lin *= .72 + 1.5 * rain;
  lin += vec3(1., .74, .40) * rain * mix(.05 + .5 * glow, .035, open) * .55;
  lin = lin / (1. + max(lin.r, max(lin.g, lin.b)) * .28);
  color = vec4(pow(lin, vec3(1. / 2.2)), 1.) * wall;
}`;

/** Light that streams away from the sun through every hole. */
export const RAYS_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec4 uRay;  // the sun in shares of the picture, how far a ray reaches, second pass
uniform vec4 uView;
out vec4 color;
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 at = gl_FragCoord.xy / vec2(textureSize(uFrom, 0));
  vec2 to = (uRay.xy - at) * uView.xy;
  float far = length(to);
  vec2 go = to / far * min(far, uRay.z) / uView.xy;
  float turn = hash1(gl_FragCoord.xy);
  float sum = 0., all = 0.;
  const int N = 30;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + turn) / float(N);
    float w = uRay.w > .5 ? 1. - t : exp(-t * 2.1);
    vec2 q = at + go * (uRay.w > .5 ? t * .10 : t);
    sum += w * texture(uFrom, q).r * step(0., q.y) * step(q.y, 1.);
    all += w;
  }
  color = vec4(vec3(sum / all), 1.);
}`;

/** The shafts over everything, with the finest dust in them, and rain in front once the wall is down. */
export const AIR_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uRays;
out vec4 color;
${NOISE}
${COMMON}
${RAIN}
float motes(vec2 p, float cell, float seed) {
  p += vec2(uCam.w * 3., uCam.w * 5.) * (seed * .3 + .5);
  vec2 i = floor(p / cell), f = p - i * cell;
  vec2 r = hash2(i + seed * 13.);
  float size = .45 + .75 * r.x * r.x;
  return smoothstep(size + .55, size - .25, length(f - (.15 + .7 * r) * cell)) * step(.55, fract(r.y * 9.7 + seed)) * (.4 + .6 * fract(r.x * 5.3));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uView.w - gl_FragCoord.y) / uView.w;
  float u = uView.z, open = uHole2.z;
  vec2 q = p / u;
  float ray = texture(uRays, gl_FragCoord.xy / (uView.xy * uView.w)).r;
  ray = 1. - exp(-ray * 2.);
  float e = hole(p);
  float wall = smoothstep(.80, 1.25, e);
  vec2 dir = normalize(uSun.xy - p);
  // Shafts are never even: thin veils lie in them along the light.
  float across = atan(dir.y, dir.x) * 46.;
  float veil = .62 + .55 * noise(vec2(across, 2.)) * noise(vec2(across * 2.7, 9.)) * 2.;
  float calm = 1. - .72 * boxed(p, uWords, 40. * u);
  float much = ray * veil * wall * calm * (1. - .985 * open);
  much = mix(much, min(much, .30 + .12 * much), boxed(p, uTitle, 60. * u));
  vec3 lin = vec3(1., .60, .24) * much * .95 + vec3(1., .82, .55) * much * much * .55;
  lin += vec3(1., .80, .50) * (motes(q, 23., 1.) + motes(q + 7., 37., 2.) * 1.2) * clamp(ray * 2.4 - .12, 0., 1.) * (1. - .6 * open) * wall * calm * .9;
  // The wall is down: one broad beam from the light over him to the title.
  vec2 from = uSun.xy, goal = (uTitle.xy + uTitle.zw) * .5 - from, v = p - from;
  float along = length(v) / length(goal);
  float off = atan(v.x * goal.y - v.y * goal.x, dot(v, goal));
  float lanes = smoothstep(.22, .95, noise(vec2(off * 19. + 3., uCam.w * .09)) * .75 + .45 * noise(vec2(off * 67. + 7., uCam.w * .15)));
  float beam = exp(-off * off / .030) * (.05 + lanes) * smoothstep(.18, .85, along) * exp(-max(along - .7, 0.) * 1.3) * open * smoothstep(.95, 2.3, e);
  lin += (vec3(1., .44, .11) * .10 + vec3(1., .66, .27) * .52 * beam) * beam * (1. - .5 * boxed(p, uWords, 120. * u)) * (1. - .45 * boxed(p, uTitle, 110. * u));
  float front = strokes(q + 57., 15., 150., 5.2, 6., .2) + .6 * strokes(q + 11., 8.3, 96., 6.1, 7., .22);
  lin += vec3(1., .78, .46) * front * uHole2.w * wall * (.10 + .95 * beam) * calm;
  lin *= smoothstep(uView.y, uView.y - 30. * u, p.y);
  color = vec4(pow(lin, vec3(1. / 1.7)) * .92, 0.);
}`;

/** Dust of the stone: little of it, torn, gone soon. */
export const DUST_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt;   // place, radius
layout(location = 1) in vec4 aHow;  // age 0..1, seed, much, turn
${`
uniform vec4 uCam;
uniform vec4 uView;
`}
out vec2 vAt;
flat out vec4 vHow;
void main() {
  vec2 v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vAt = v;
  vHow = aHow;
  float w = max(.05, (uCam.z - aAt.z) / uCam.z);
  vec2 s = uCam.xy + (aAt.xy + v * aAt.w - uCam.xy) / w;
  gl_Position = vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., 0., 1.);
}`;
export const DUST_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uRays;
uniform vec4 uView;
uniform vec4 uGlow;
uniform vec4 uWords;
in vec2 vAt;
flat in vec4 vHow;
out vec4 color;
${NOISE}
void main() {
  float d = length(vAt);
  if (d > 1.) discard;
  float c = cos(vHow.w), s = sin(vHow.w);
  vec2 v = mat2(c, s, -s, c) * vAt;
  vec2 w = v * 2.3 + vHow.y * 91.;
  vec2 bend = vec2(fbm(w * 1.4, 3), fbm(w * 1.4 + 19., 3)) - .47;
  float f = fbm(w + bend * 2.6 + vec2(0., vHow.x * .8), 6);
  float body = smoothstep(.30 + .42 * vHow.x + d * d * .34, .74 + .2 * vHow.x, f + .12);
  vec2 p = vec2(gl_FragCoord.x, uView.y * uView.w - gl_FragCoord.y) / uView.w;
  float ray = texture(uRays, gl_FragCoord.xy / (uView.xy * uView.w)).r;
  float reach = uGlow.z / (uGlow.z + length(uGlow.xy - p));
  vec3 lin = vec3(.80, .52, .29) * (.05 + reach * reach * .55 + ray * 1.5) * (.6 + .8 * f);
  float a = body * vHow.z * (1. - vHow.x) * (1. - vHow.x);
  color = vec4(pow(lin, vec3(1. / 2.2)), 1.) * a;
}`;
