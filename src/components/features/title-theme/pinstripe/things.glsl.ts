/** What lies on the cloth: chalk strokes, the pull of each stitch, thread, needle and pins, the flattened shot, the piece of chalk. */
import { REACH, SWING } from "./cloth.glsl";

const PLACE = `
uniform vec4 uSheet;
vec4 onSheet(vec2 p) { vec2 s = (p - uSheet.xy) / uSheet.zw * 2. - 1.; return vec4(s.x, -s.y, 0., 1.); }
vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1); }
`;
/** Things sewn to the cloth go where the cloth goes. */
const CARRIED = `
uniform sampler2D uWave, uPucker;
${SWING}
vec2 carried(vec2 p) { vec2 s = (p - uSheet.xy) / uSheet.zw; return p - (swing(s) + texture(uPucker, s).xy * .62) * ${REACH.toFixed(1)}; }
`;
const LIGHT = `
const vec3 KEY = vec3(.47, -.56, .68);
const vec3 DAY = vec3(.93, .98, 1.08);
const vec3 LAMP = vec3(1.0, .62, .27);
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 shown(vec3 c) { c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
/** What polished metal sees: the grey street up right, the lit window at the right, dark cloth everywhere else. */
vec3 around(vec3 d) {
  vec3 k = normalize(KEY); float up = dot(d, k);
  vec3 c = vec3(.026, .029, .038) + DAY * (.15 * smoothstep(-.1, .7, up) + 3.4 * smoothstep(.86, .97, up));
  c += LAMP * 1.0 * smoothstep(.62, .92, dot(d, normalize(vec3(.96, .12, .25))));
  return c + DAY * .24 * smoothstep(.6, .85, dot(d, normalize(vec3(-.7, -.35, .55))));
}
`;

export const CHALK_VERTEX = `#version 300 es
layout(location = 0) in vec4 aLine; layout(location = 1) in vec2 aSoft;
${PLACE}
out vec2 vP; flat out vec4 vLine; flat out vec2 vSoft;
void main() {
  vec2 d = aLine.zw - aLine.xy; float l = length(d); vec2 t = l > .01 ? d / l : vec2(1., 0.), n = vec2(-t.y, t.x);
  float r = aSoft.x + 2.; vec2 c = corner();
  vP = aLine.xy + t * mix(-r, l + r, c.x) + n * mix(-r, r, c.y); vLine = aLine; vSoft = aSoft;
  gl_Position = onSheet(vP); gl_Position.y *= -1.;
}`;
export const CHALK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vLine; flat in vec2 vSoft; out vec4 mark;
void main() {
  vec2 p = vP - vLine.xy, d = vLine.zw - vLine.xy; float h = clamp(dot(p, d) / max(dot(d, d), .001), 0., 1.);
  float e = length(p - d * h) / vSoft.x;
  mark = vec4(vSoft.y * smoothstep(1.15, .55, e) * mix(.82, 1., smoothstep(.2, .75, e)));
}`;

export const PUCKER_VERTEX = `#version 300 es
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aPull;
${PLACE}
out vec2 vP; flat out vec2 vT; flat out vec4 vPull;
void main() {
  vec2 c = corner() * 2. - 1., t = aAt.zw, n = vec2(-t.y, t.x);
  vP = c * vec2(aPull.x + 8., 12. + aPull.w * 2.6); vT = t; vPull = aPull;
  gl_Position = onSheet(aAt.xy + t * vP.x + n * vP.y); gl_Position.y *= -1.;
}`;
/** aPull: length of stitch and gap, depth of the holes, height of the gathers, how far those reach. */
export const PUCKER_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; flat in vec2 vT; flat in vec4 vPull; out vec4 slope;
void main() {
  float u = vP.x, v = vP.y, L = vPull.x; vec2 g = vec2(0.);
  for (int i = 0; i < 2; i++) {
    float c = (float(i) - .5) * L * .64, s = 3.4; vec2 d = vec2(u - c, v) / s;
    g += d / s * vPull.y * s * .7 * exp(-dot(d, d) * .5);
  }
  // Under the stitch the cloth is pressed flat, beside it it bulges.
  g.y += vPull.y * .55 * (v / 5.) * exp(-v * v / 50.) * exp(-u * u / (L * L * .16)) * -1.;
  float w = abs(u) < L ? .5 + .5 * cos(3.1416 * u / L) : 0., k = 6.2832 / L, reach = vPull.w, e = exp(-abs(v) / reach) * (1. - exp(-v * v / 18.));
  g.x += vPull.z * k * sin(k * u) * w * e;
  g.y += vPull.z * cos(k * u) * w * -sign(v) / reach * e;
  vec2 n = vec2(-vT.y, vT.x);
  slope = vec4(vT * g.x + n * g.y, 0., 0.);
}`;

export const STRAND_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aLine; layout(location = 1) in vec4 aKind; layout(location = 2) in vec3 aUp;
uniform float uShade; uniform float uU;
${PLACE}${CARRIED}
out vec2 vP; flat out vec4 vKind; flat out vec4 vRun; out float vUp;
void main() {
  vec2 a = carried(aLine.xy), b = carried(aLine.zw), d = b - a; float l = max(length(d), .01); vec2 t = d / l, n = vec2(-t.y, t.x), c = corner();
  float r = aKind.x, pad = r + 1.5 + uShade * 4.;
  vP = vec2(mix(-pad, l + pad, c.x), mix(-pad, pad, c.y));
  float up = mix(aUp.x, aUp.y, c.x); vUp = up;
  vec2 p = a + t * vP.x + n * vP.y + uShade * vec2(-.78, .86) * (up + r * .9);
  vKind = aKind; vRun = vec4(l, t, aUp.z);
  gl_Position = onSheet(p);
}`;
/** aKind: radius, colour (0 gold silk, 1 white cotton), stitch or loose, run of the twist. aUp: height at both ends, how much is there. */
export const STRAND_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vKind; flat in vec4 vRun; in float vUp;
uniform float uShade, uDpr; out vec4 color;
${LIGHT}
void main() {
  float l = vRun.x, x = vP.x, r = vKind.x, t = clamp(x / l, 0., 1.);
  bool stitch = vKind.z > .5;
  if (stitch) r *= mix(.62, 1., smoothstep(0., .2, t) * smoothstep(1., .8, t));
  float d = length(vec2(x - clamp(x, 0., l), vP.y));
  if (uShade > .5) { float w = 1.6 + vUp * .5; color = vec4(0., 0., 0., vRun.w * .62 / (1. + vUp * .07) * smoothstep(r + w, r - w * .8, d)); return; }
  float cover = clamp((r - d) * uDpr + .5, 0., 1.) * vRun.w; if (cover <= 0.) discard;
  float y = clamp(vP.y / r, -1., 1.); vec2 T = vRun.yz, N = vec2(-T.y, T.x);
  // Two plies turned round each other.
  float turn1 = (vKind.w + x) / (r * 3.3) + y * .42, ply = abs(fract(turn1) - .5) * 2.;
  float lie = stitch ? (smoothstep(0., .3, t) * smoothstep(1., .7, t)) : 1.;
  float lean = stitch ? (smoothstep(.42, 0., t) - smoothstep(.58, 1., t)) * .9 : 0.;
  vec3 n = normalize(vec3(N * y * 1.1 + T * ((fract(turn1) - .5) * 1.1 - lean), sqrt(max(1. - y * y, .02))));
  vec3 key = normalize(KEY), h = normalize(key + vec3(0, 0, 1));
  bool gold = vKind.y < .5;
  vec3 dye = gold ? vec3(.66, .40, .125) : vec3(.62, .60, .54);
  dye *= .82 + .36 * vn(vec2((vKind.w + x) * .9, y * 2.));
  float th = dot(normalize(vec3(T + N * .35, -lean)), h);
  float shine = pow(sqrt(max(1. - th * th, 0.)), 40.);
  vec3 c = dye * (DAY * max(dot(n, key), 0.) * 1.25 + .16) * mix(.42, 1., smoothstep(0., .5, 1. - ply)) * mix(.35, 1., lie);
  c += (gold ? vec3(.62, .46, .24) : vec3(.12)) * shine * max(dot(n, h), 0.) * mix(.3, 1., lie) * .8;
  color = vec4(shown(c) * cover, cover);
}`;

export const ROD_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uRod; uniform vec4 uForm; uniform float uShade, uLift, uSide2;
${PLACE}
out vec2 vP; out float vL;
void main() {
  vec2 d = uRod.zw - uRod.xy; float l = max(length(d), .01); vec2 t = d / l, n = vec2(-t.y, t.x), c = corner();
  float pad = uForm.x * 4. + 6. + uShade * 14.; vL = l;
  vP = vec2(mix(-pad, l + pad, c.x), mix(-pad, pad, c.y));
  gl_Position = onSheet(uRod.xy + t * vP.x + n * vP.y);
}`;
/** uForm: radius, kind (0 needle, 1 pin), size, how much is there. uStep: over, over and under, where it begins, whether it runs through the cloth. */
export const ROD_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; in float vL;
uniform vec4 uRod, uForm, uStep; uniform vec2 uIn; uniform float uShade, uDpr, uLift; out vec4 color;
${LIGHT}
float over(float x, out float up) {
  float f = mod(x + uStep.z, uStep.y); up = 0.;
  if (uStep.w < .5) return 1.;
  if (x > uIn.y) return clamp((x - uIn.y) * uDpr + .5, 0., 1.);
  if (x < uIn.x) { up = .3; return 1.; }
  up = sin(3.1416 * clamp(f / uStep.x, 0., 1.));
  return clamp(min(f, uStep.x - f) * uDpr + .5, 0., 1.);
}
void main() {
  vec2 T = normalize(uRod.zw - uRod.xy), N = vec2(-T.y, T.x);
  float R = uForm.x, k = uForm.z, up; bool pin = uForm.y > .5;
  vec2 p = vP; vec2 fallen = vec2(-.78, .86);
  if (uShade > .5) {
    // Where the shade falls depends on how high the metal stands there: two steps are enough.
    float high = uLift; for (int i = 0; i < 2; i++) { vec2 o = fallen * (high + R * .9); float x = vP.x - dot(o, T); over(x, up); high = uLift + (uStep.w > .5 ? up * 4.2 * k : 0.); if (pin) high = uLift + 9. * k * (1. - clamp(x / vL, 0., 1.)); }
    p -= vec2(dot(fallen, T), dot(fallen, N)) * (high + R * .9);
    float r = pin && p.x < R * 2. ? R * 3.4 : R * mix(1., .3, smoothstep(.6, 1., p.x / vL)); float w = 1.8 + high * .35;
    float d = length(vec2(p.x - clamp(p.x, 0., vL), p.y));
    color = vec4(0., 0., 0., uForm.w * .66 / (1. + high * .035) * smoothstep(r + w, r - w * .7, d) * over(p.x, up)); return;
  }
  float x = p.x, seen = over(x, up);
  vec3 c; float cover;
  if (pin && length(p) < R * 3.6 + 1.) {
    float r = R * 3.5, d = length(p); cover = clamp((r - d) * uDpr + .5, 0., 1.);
    vec2 q = p / r; vec3 n = vec3(T * q.x + N * q.y, sqrt(max(1. - dot(q, q), 0.)));
    vec3 e = around(reflect(vec3(0, 0, -1), n)); float fres = .04 + .96 * pow(1. - n.z, 5.);
    c = vec3(.66, .63, .56) * (DAY * max(dot(n, normalize(KEY)), 0.) * .95 + .10 + .12 * max(n.y, 0.)) + e * (fres + .05);
  } else {
    float s = clamp(x / vL, 0., 1.), r = R * (pin ? 1. : mix(1., .07, pow(smoothstep(.48, 1., s), 1.25)));
    if (!pin) r *= 1. + .22 * smoothstep(26. * k, 12. * k, x);
    r = max(r, .55);
    float d = length(vec2(min(x, 0.) * .8 + max(x - vL, 0.), p.y));
    cover = clamp((r - d) * uDpr + .5, 0., 1.) * seen;
    if (cover <= 0.) discard;
    float y = clamp(p.y / r, -1., 1.);
    float scratch = vn(vec2(x * .06, y * 5. + 3.)) - .5, smudge = vn(vec2(x * .03, y * 1.2));
    float bow = uStep.w > .5 ? cos(3.1416 * clamp(mod(x + uStep.z, uStep.y) / uStep.x, 0., 1.)) * .34 : 0.;
    vec3 n = normalize(vec3(N * (y * 1.04 + scratch * .14) - T * bow, sqrt(max(1. - y * y, .015))));
    vec3 e = around(reflect(vec3(0, 0, -1), n));
    vec3 metal = pin ? vec3(.72, .74, .78) : vec3(1., .69, .29);
    c = metal * e * mix(1., .62, smudge * smudge) + metal * .035;
    if (!pin) {
      float hole = length(vec2(max(abs(x - 14. * k) - 7.5 * k, 0.), p.y)) - r * .40;
      c *= mix(.05, 1., smoothstep(-.4, .5, hole)); c += metal * .5 * smoothstep(1.1, .2, abs(hole - .5)) * step(0., p.y);
      c *= mix(.55, 1., smoothstep(0., 3., abs(abs(x - 14. * k) - 8. * k)));
    }
    if (uStep.w > .5) { float f = mod(x + uStep.z, uStep.y); c *= mix(.25, 1., smoothstep(0., 3.5 * k, x > uIn.y ? x - uIn.y : min(f, uStep.x - f))); }
  }
  cover *= uForm.w;
  color = vec4(shown(c) * cover, cover);
}`;

export const SLUG_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uAt;   // x, y, radius of the shot in css px, how much is there
uniform float uShade, uHigh;
${PLACE}
out vec2 vP;
void main() { vP = (corner() * 2. - 1.) * 2.15; gl_Position = onSheet(uAt.xy + vP * uAt.z + uShade * vec2(-.78, .86) * uHigh); vP.y = -vP.y; }`;
export const SLUG_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; uniform vec4 uAt; uniform float uShade, uHigh, uZero, uFlat, uDpr; uniform mat3 uTurn; out vec4 color;
#define ZERO min(int(uZero), 0)
${LIGHT}
float vn3(vec3 p) { return mix(vn(p.xy + floor(p.z) * 17.), vn(p.xy + floor(p.z) * 17. + 17.), smoothstep(0., 1., fract(p.z))); }
float smin1(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
/** z is its axis, the base looks to +z. It starts as a jacketed shot and ends as a mushroom. */
float map(vec3 p) {
  float r = length(p.xy), a = atan(p.y, p.x), f = uFlat;
  float len = mix(1.9, .82, f), mid = len * .5 - .1, rad = mix(1., .90, f) - .028 * smoothstep(.3, .8, sin(a * 6. + p.z * .7));
  vec2 b = abs(vec2(r, p.z - mid)) - vec2(rad - .1, len * .5 - .1);
  float body = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .1;
  body = max(body, -(length(p - vec3(0., 0., len + .95)) - 1.12));
  float leaf = pow(abs(sin(a * 2.5 + .4 + .35 * sin(a + 1.))), .55), wide = mix(1., 1.10 + .52 * leaf + .14 * sin(a * 2. + 2.) + .04 * sin(a * 13.), f), high = mix(.95, .27, f);
  float curl = .62 * f * smoothstep(.70, 1.7, r) * (.55 + .7 * leaf + .3 * sin(a * 3.));
  vec3 q = vec3(p.xy / wide, (p.z + mix(.1, .06, f) - curl) / high);
  float k0 = length(q), cap = (k0 - 1.) * mix(.9, .30, f);
  return smin1(body, cap, .22);
}
bool march(vec2 at, int most, out float t, out float near) {
  t = 2.4; near = 9.; vec3 o = vec3(at, 5.);
  for (int i = ZERO; i < most; i++) { float d = map(uTurn * (o - vec3(0., 0., t))); near = min(near, d); if (d < .005) return true; t += max(d, .01) * .8; if (t > 7.6) break; }
  return false;
}
vec3 seen(vec3 o, float t);
void main() {
  float t, near;
  if (uShade > .5) { bool hit = march(vP, 26, t, near); color = vec4(0., 0., 0., uAt.w * .62 * smoothstep(.34 + uHigh * .012, -.05, hit ? -.05 : near) / (1. + uHigh * .02)); return; }
  if (dot(vP, vP) > 4.4) discard;
  float px = 1. / (uAt.z * uDpr); vec3 sum = vec3(0.); float n = 0.;
  for (int k = ZERO; k < 4; k++) {
    vec2 at = vP + (vec2(k & 1, k >> 1) - .5) * px * .55 + (vec2(k >> 1, k & 1) - .5) * px * .2;
    if (march(at, 44, t, near)) { sum += seen(vec3(at, 5.), t); n += 1.; }
    else if (k == 0 && near > .16) break;
  }
  if (n < .5) discard;
  color = vec4(sum / 4., n / 4.) * uAt.w;
}
vec3 seen(vec3 o, float t) {
  vec3 p = uTurn * (o - vec3(0., 0., t)), n = vec3(0.);
  for (int i = ZERO; i < 4; i++) { vec3 e = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.; n += e * map(p + e * .012); }
  float rough = vn3(p * 7.) + .5 * vn3(p * 19.);
  n = normalize(normalize(n) + (vec3(vn3(p * 9.), vn3(p * 9. + 20.), vn3(p * 9. + 40.)) - .5) * .34);
  vec3 w = transpose(uTurn) * n; w.y = -w.y;
  float r = length(p.xy); bool lead = (p.z > .2 && r < .74) || (uFlat > .4 && p.z < .05 && r < .8 + .3 * vn(p.xy * 3.));
  vec3 e = around(reflect(vec3(0, 0, -1), w)); float l = max(dot(w, normalize(KEY)), 0.);
  vec3 c = lead ? vec3(.062, .064, .071) * (DAY * l * 1.7 + .14) + e * .08 : vec3(.96, .47, .25) * (e * 1.05 + DAY * l * .10 + .012);
  c *= mix(1.1, lead ? .72 : .42, smoothstep(.6, 1.3, rough));
  // Shade in the splits and where the body stands on the leaves.
  float hollow = clamp(map(p + n * .22) / .22, 0., 1.);
  return shown(c * (.25 + .75 * hollow));
}`;

export const PIECE_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uPiece; // its tip, angle, size
uniform float uShade, uHigh;
${PLACE}
out vec2 vP; flat out vec2 vT;
void main() {
  vec2 c = corner() * 2. - 1.; vP = c * 1.35 + vec2(0., .92); vT = vec2(cos(uPiece.z), sin(uPiece.z)); vec2 n = vec2(-vT.y, vT.x);
  gl_Position = onSheet(uPiece.xy + (n * vP.x - vT * vP.y) * uPiece.w + uShade * vec2(-.78, .86) * uHigh);
}`;
/** A flat piece of tailor's chalk with round corners, worn to an edge where it writes. */
export const PIECE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP; flat in vec2 vT; uniform vec4 uPiece; uniform float uShade, uHigh, uDpr, uThere; out vec4 color;
${LIGHT}
float body(vec2 p) {
  p.y -= 1.02; p.x = abs(p.x); const float k = 1.7320508; p.y = -p.y;
  p.y += .44; p.x -= .76; if (p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.;
  p.x -= clamp(p.x, -1.52, 0.); return -length(p) * sign(p.y) - .20;
}
void main() {
  float d = body(vP);
  if (uShade > .5) { color = vec4(0., 0., 0., uThere * .55 * smoothstep(.10 + uHigh * .006, -.12, d)); return; }
  // It is as thick as a coin: its side shows below and at the left.
  float side = 9.; for (int i = 1; i <= 4; i++) side = min(side, body(vP - (mat2(vT.y, vT.x, vT.x, -vT.y) * vec2(-.045, .055)) * float(i) * .55));
  float top = clamp(.5 - d * uPiece.w * uDpr, 0., 1.), cover = max(top, clamp(.5 - side * uPiece.w * uDpr, 0., 1.)) * uThere; if (cover <= 0.) discard;
  float e = .02; vec2 g = vec2(body(vP + vec2(e, 0.)) - d, body(vP + vec2(0., e)) - d) / e;
  float rim = clamp(1. + d / .17, 0., 1.), worn = vn(vP * 5.) * .6 + vn(vP * 17.) * .4;
  vec2 N = vec2(-vT.y, vT.x); vec2 s = g * rim * rim * 1.15 + (vec2(vn(vP * 11.), vn(vP * 11. + 9.)) - .5) * .28;
  vec3 n = normalize(vec3(N * s.x - vT * s.y, 1.));
  // Rubbed by many hands: fine scratches, dark wool in its pores, its tip worn white.
  float scored = vn(vec2(vP.x * 3. + vP.y * 22., vP.y * 2.)) * .5 + vn(vec2(vP.x * 26., vP.y * 3. + 4.)) * .5, pore = smoothstep(.72, .9, vn(vP * 23.));
  vec3 c = vec3(.46, .475, .465) * (DAY * max(dot(n, normalize(KEY)), 0.) * .98 + .07) * mix(.70, 1.12, worn) * mix(.84, 1.08, scored) * (1. - .22 * pore);
  c = mix(c, c * 1.5, smoothstep(.62, .0, vP.y)); c += LAMP * .05 * max(n.x, 0.);
  c = mix(vec3(.16, .165, .165) * mix(.6, 1.1, worn), c, top);
  color = vec4(shown(c) * cover, cover);
}`;
