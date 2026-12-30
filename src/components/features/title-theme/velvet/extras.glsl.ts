/** What goes with the velvet: the gold fringe, the hand's strokes in the pile, the silk letters, dust in the light, the pile's own grain. */
import { CLOTH, HEAD, LAID, LIGHT, NOISE } from "./cloth.glsl";

/** Points down a thread of the fringe. */
export const JOINTS = 7;
/** Specks a click shakes out of the cloth. */
export const SPECKS = 34;

export const FULL_VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

/** One tile of 512 x 512, two texels a px: grain, tufts, crushed places, lint. */
export const PILE_FRAGMENT = `${HEAD}
uniform float uSize;
out vec4 color;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float tile(vec2 p, vec2 n) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec2 a = mod(i, n), b = mod(i + 1., n);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float many(vec2 u, vec2 n) { return tile(u * n, n) * .5 + tile(u * n * 2. + 0., n * 2.) * .27 + tile(u * n * 4., n * 4.) * .23; }
void main() {
  vec2 u = gl_FragCoord.xy / uSize;
  float grain = tile(u * vec2(256., 128.), vec2(256., 128.)) * .42 + tile(u * vec2(512., 256.), vec2(512., 256.)) * .38 + tile(u * vec2(128., 40.), vec2(128., 40.)) * .20;
  float tuft = many(u, vec2(38., 17.));
  float bend = many(u + .5, vec2(5., 3.));
  float crush = 1. - abs(many(u + (bend - .5) * .09, vec2(6., 4.)) * 2. - 1.) ;
  float lint = 0.;
  vec2 g = u * 34.; vec2 c = floor(g);
  if (hash(c + 7.) > .80) { vec2 o = fract(g) - .3 - .4 * vec2(hash(c + 1.), hash(c + 2.)); float a = hash(c + 3.) * 6.3; o = mat2(cos(a), -sin(a), sin(a), cos(a)) * o; lint = exp(-dot(o * vec2(14., 60.), o * vec2(14., 60.))); }
  color = vec4(clamp((grain - .5) * 1.7 + .5, 0., 1.), clamp((tuft - .5) * 1.8 + .5, 0., 1.), crush, lint);
}`;

/** One piece of a stroke, drawn into the map of the pile. */
export const BRUSH_VERTEX = `${HEAD}
uniform vec4 uNapBox;
layout(location = 0) in vec4 line;
layout(location = 1) in vec4 dirs;
layout(location = 2) in vec4 how;
layout(location = 3) in vec2 when;   // how far along the stroke, until when it stays
flat out vec4 vLine; flat out vec4 vDirs; flat out vec4 vHow; flat out vec2 vWhen;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float r = max(how.x, how.y) * 1.2 + 1.;
  vec2 at = mix(min(line.xy, line.zw) - r, max(line.xy, line.zw) + r, c);
  vLine = line; vDirs = dirs; vHow = how; vWhen = when;
  gl_Position = vec4(((at - uNapBox.xy) * uNapBox.zw) * 2. - 1., 0., 1.);
}`;
export const BRUSH_FRAGMENT = `${HEAD}${NOISE}${LAID}
uniform vec4 uNapBox;
flat in vec4 vLine; flat in vec4 vDirs; flat in vec4 vHow; flat in vec2 vWhen;
out vec4 color;
void main() {
  // (From the px itself, not from the corners: so two pieces agree to the last bit where one ends and the next begins.)
  vec3 o = laid(gl_FragCoord.xy + uNapBox.xy, vLine, vDirs, vHow, vWhen.x);
  color = vec4(o.xy, vWhen.y * o.z, o.z);
}`;
/** Where the breath of air has been when the hand interrupts it, the pile stands again for good (the map is multiplied by what this leaves). */
export const AIR_FRAGMENT = `${HEAD}
uniform vec2 uFront;   // how far down it has come, how long it takes (px of the map)
out vec4 color;
void main() { color = vec4(clamp(1. - 1.25 * (uFront.x - gl_FragCoord.y) / uFront.y, 0., 1.)); }`;
export const FRINGE_VERTEX = `${HEAD}${NOISE}${CLOTH}
uniform float uCords;
uniform vec3 uCord;    // length, half width, seconds
out vec3 vP; out vec4 vCord; out vec3 vWarm;
void main() {
  float id = float(gl_InstanceID);
  int back = gl_InstanceID % 3 == 0 ? 1 : 0;
  float k = float(gl_VertexID >> 1) / ${(JOINTS - 1).toFixed(1)}, side = float(gl_VertexID & 1) * 2. - 1.;
  float r1 = hash(vec2(id, 3.)), r2 = hash(vec2(id, 9.)), r3 = hash(vec2(id, 17.));
  float s = (id + .5 + (r1 - .5) * .8) / uCords * float(uN);
  Cloth c = cloth(s, .9995);
  float len = uCord.x * (.86 + .20 * r2 - .14 * noise(vec2(id * .06, 2.)));
  if (r3 > .982) len *= .45;                       // torn off
  if (r3 < .012) len *= 1.10;
  vec3 p = c.p + vec3(0., -1., back == 1 ? -2.5 : 1.5);
  float bow = (r1 - .5) * 3.2 + (noise(vec2(id * .11, 7.)) - .5) * 5.;
  p.y += len * k;
  p.x += c.lag * k * k * 1.15 + bow * k * k + sin(k * 3.1 + id) * .35;
  p.y -= abs(c.lag) * k * k * .22;
  float wide = uCord.y * (.86 + .3 * r2) * (1. - .25 * smoothstep(.85, 1., k));
  p.x += side * wide;
  vP = p;
  vCord = vec4(side, len * k, r2, back == 1 ? .42 : 1.);
  float open = mix(1., .16 + .84 * c.ridge, clamp(c.high / 30., 0., 1.));
  vWarm = vec3(open, r1, k);
  gl_Position = seen(p);
}`;
export const FRINGE_FRAGMENT = `${HEAD}${LIGHT}
uniform vec4 uText; uniform vec4 uUp;
in vec3 vP; in vec4 vCord; in vec3 vWarm;
out vec4 color;
void main() {
  float x = vCord.x;
  vec3 N = vec3(x * .95, .12, sqrt(max(.05, 1. - x * x * .9)));
  float twist = .5 + .5 * sin((vCord.y * 1.9 + x * 1.5) + vCord.z * 6.);
  vec3 gold = mix(vec3(.40, .200, .045), vec3(.86, .54, .16), twist * .65 + vCord.z * .35) * (.72 + .45 * vWarm.y);
  vec3 L = footDir(vP);
  vec3 light = footLight(vP) * (.30 + .85 * max(0., dot(N, L))) + skyLight(vP) * .75 * max(0., dot(N, skyDir())) + vec3(.075, .070, .075);
  float shine = pow(max(0., dot(N, normalize(L + vec3(0., 0., 1.)))), 22.) * twist;
  vec3 c = (gold * light * 1.35 + footLight(vP) * vec3(1., .86, .6) * shine * .32) * vWarm.x * vCord.w;
  c *= 1. - .45 * smoothstep(.0, .10, vWarm.z) * smoothstep(.22, .10, vWarm.z);
  float text = 1. - smoothstep(0., 26., max(max(uText.x - vP.x, vP.x - uText.z), max(uText.y - 8. - vP.y, vP.y - uText.w)));
  color = vec4(shown(c * (1. - (.35 + .30 * min(uUp.x * 3., 1.)) * text)), 1.);
}`;

export const SILK_VERTEX = `${HEAD}
uniform vec4 uSheet; uniform vec4 uTitleBox;
out vec2 vUv; out vec3 vP;
void main() {
  vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vP = vec3(uTitleBox.xy + vUv * uTitleBox.zw, 40.);
  vec2 q = (vP.xy - uSheet.xy) / uSheet.zw * 2. - 1.;
  gl_Position = vec4(q.x, -q.y, 0., 1.);
}`;
export const SILK_FRAGMENT = `${HEAD}${NOISE}${LIGHT}
uniform sampler2D uTitle; uniform vec4 uTitleBox; uniform float uDpr;
in vec2 vUv; in vec3 vP;
out vec4 color;
void main() {
  float a = texture(uTitle, vUv).a;
  if (a < .004) discard;
  // The edge of the stuff is turned in: it rises over a px or two.
  vec2 e = 1.6 / uTitleBox.zw; float lod = .8 + log2(uDpr);
  vec2 rise = vec2(textureLod(uTitle, vUv - vec2(e.x, 0.), lod).a - textureLod(uTitle, vUv + vec2(e.x, 0.), lod).a, textureLod(uTitle, vUv - vec2(0., e.y), lod).a - textureLod(uTitle, vUv + vec2(0., e.y), lod).a);
  vec2 p = vP.xy;
  float satin = sin((p.x + p.y * .62) * 2.5) * .5 + .5;
  float slub = noise(vec2((p.x + p.y * .62) * .16, (p.y - p.x * .62) * .9));
  vec3 c = vec3(.965, .935, .872) * (.945 + .022 * satin + .04 * slub);
  // Silk lies in soft waves: warm where it turns to the footlights, cool towards the night.
  float wave = noise(p * vec2(.013, .02) + 3.);
  c = mix(c, vec3(1., .985, .95), smoothstep(.55, .85, wave) * .7);
  c *= mix(vec3(1.), vec3(1., .925, .80), smoothstep(.2, 1., vUv.y) * .55 * min(uFoot, 1.));
  c *= 1. + rise.y * .16 - rise.x * .07;
  float near = exp(-dot(p - uGlow.xy, p - uGlow.xy) / 26000.) * uGlow.z;
  c += near * .05;
  color = vec4(min(c, 1.) * a, a);
}`;

/** Dust: each speck's way is known from its number and its age. */
export const DUST_VERTEX = `${HEAD}${NOISE}
uniform vec4 uSheet; uniform vec4 uPuff; uniform float uDpr;   // x, y, age, force
out float vA; out vec2 vWhere;
void main() {
  float id = float(gl_VertexID) + uPuff.x * .37;
  float a = hash(vec2(id, 1.)) * 6.283, r = hash(vec2(id, 2.)), z = hash(vec2(id, 3.));
  float t = uPuff.z, out1 = 1. - exp(-t * (2.2 + 2. * z));
  vec2 p = uPuff.xy + vec2(cos(a) * (18. + 78. * r) * uPuff.w, sin(a) * (14. + 40. * r) - 10. * r) * out1;
  p += vec2(sin(t * 1.3 + id) * 6., t * (9. - 16. * z)) * min(t, 1.);
  vWhere = p;
  vA = smoothstep(0., .12, t) * smoothstep(3.1, .9 + 1.2 * z, t) * (.35 + .65 * z);
  vec2 q = (p - uSheet.xy) / uSheet.zw * 2. - 1.;
  gl_Position = vec4(q.x, -q.y, 0., 1.);
  gl_PointSize = (1.8 + 2.4 * z * z) * uDpr;
}`;
export const DUST_FRAGMENT = `${HEAD}${LIGHT}
in float vA; in vec2 vWhere;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  vec3 p = vec3(vWhere, 60.);
  vec3 c = (footLight(p) * .85 + skyLight(p) * .55 + vec3(.10)) * exp(-d * d * 2.2) * vA * 1.1;
  color = vec4(c, 0.);
}`;
