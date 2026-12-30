import { GLSL_COMMON } from "../kit";

/** Sparks alive at once, at most. */
const SPARKS = 14;

/**
 * The unstable blade and its two vents: a white core that never keeps its edge, torn by noise that streams out of the hilt, with
 * licks of plasma leaving it, sparks, and the flakes that hit it going up in steam. Everything is in px, y up from the mouth.
 * uBlade = length, half width, power, rage. uVent = how far out the vents sit, how far below the mouth, left and right lengths.
 * uPuffA..C = a flake: height, side, age (below 0 it is still falling), seed. uSmoke = steam off the dead, hot mouth.
 */
export const BLADE_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uSize, uAt; uniform vec4 uBlade, uVent, uPuffA, uPuffB, uPuffC; uniform float uTime, uSmoke;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
// One blade along s, across v. Returns light; a = cover.
vec3 blade(float s, float v, float len, float w, float seed, float rage, inout float a){
  if (len < 1.) return vec3(0.); float t = uTime, f = s / w;
  float slow = vnoise(vec3(f * .11 - t * 3.1, seed, t * 1.2)), mid = vnoise(vec3(f * .36 - t * 9.5, seed + 4., t * 2.)), fine = vnoise(vec3(f * 1.25 - t * 23., v / w * .7 + seed, t * 5.));
  float out0 = smoothstep(0., 6., f), taper = clamp((len - s) / (w * 6.), 0., 1.); v -= w * out0 * ((.5 + .3 * rage) * (slow - .5) + (.25 + .45 * rage) * (mid - .5));
  float wd = w * mix(.22, 1., sqrt(taper)) * (.92 + (.34 + .30 * rage) * (mid - .5) + (.62 + .55 * rage) * (fine - .5)), d = abs(v) - wd;
  float end = max(max(-s, s - len + w * 1.6 * fine), 0.), o = length(vec2(max(d, 0.), end)), core = smoothstep(.75, -.95, d) * smoothstep(1.5, 0., end);
  float tear = ridged(vec3(f * .20 - t * 7.5, v / w * .50 + seed, t * 2.6)), lick = smoothstep(.72 - .03 * rage, .97, tear) * exp(-o / (w * (.75 + .42 * rage))) * (1. - core);
  vec3 c = vec3(2.9, 2.35, 2.2) * core * (.72 + .5 * fine) + vec3(2.3, .30, .22) * exp(-o / (w * .55)) + vec3(1.05, .050, .055) * exp(-o / (w * 2.1)) * (.75 + .5 * mid) + vec3(.30, .010, .018) * exp(-o / (w * 4.4));
  c += vec3(2.6, .62, .40) * lick * (.8 + .45 * rage); a = max(a, max(core, min(1., lick * .8 + .55 * exp(-o / (w * .8))))); return c; }
// A flake on its way in, the flash, and the little cloud it leaves.
vec3 puff(vec4 k, vec2 q, float w, float power, inout float a){
  if (k.z > 1.25 || k.z < -.3) return vec3(0.); vec2 at = vec2(k.y * w * 1.3, k.x);
  if (k.z < 0.) { vec2 r = q - at - vec2(k.y * 30., 34.) * (-k.z / .3); float f = smoothstep(1.7, .4, length(r)); a = max(a, f * .8); return mix(vec3(.75, .85, 1.), vec3(1., .5, .45), 1. + k.z / .3) * f; }
  vec3 c = vec3(2., 1.1, .8) * exp(-k.z * 26.) * smoothstep(w * 2.6, 0., length(q - at)); vec2 m = at + vec2(k.y * (3. + 17. * sqrt(k.z)) + 4. * sin(k.z * 5. + k.w), 34. * k.z); float R = 3.5 + 15. * sqrt(k.z);
  vec2 r = (q - m) / R; float n = fbm(vec3(r * 1.5 + k.w, k.z * 2.2)), s = smoothstep(1., .1, length(r) + .9 * (n - .45)) * smoothstep(1.25, .25, k.z) * smoothstep(0., .06, k.z) * .55;
  a = max(a, s * .75); return c + s * mix(vec3(.30, .36, .46), vec3(1., .42, .38) * power, .62 * exp(-abs(q.x) / 34.)); }
void main(){
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uSize.x / uRes.x, q = css - uAt; q.y = -q.y; float a = 0., rage = uBlade.w, w = uBlade.y; vec3 c = vec3(0.);
  if (uBlade.z > .01) {
    c = blade(q.y, q.x, uBlade.x, w, 1., rage, a); float side = q.x < 0. ? uVent.z : uVent.w; vec3 b = blade(abs(q.x) - uVent.x, q.y + uVent.y, side, w * .74, q.x < 0. ? 21. : 37., rage + .35, a);
    c = (c + b) * uBlade.z; a *= min(1., uBlade.z * 1.4);
    for (int i = ZERO; i < ${SPARKS}; i++) {                                           // it spits: off the vents mostly, some off the blade
      float k = float(i), T = .55 + .8 * hash21(vec2(k, 1.)), x = uTime / T + hash21(vec2(k, 2.)), n = floor(x), age = fract(x) * T, h = hash21(vec2(n, k)); if (h > .16 + .34 * rage) continue;
      float h1 = hash21(vec2(n, k + 40.)), h2 = hash21(vec2(n + 9., k)), sd = h1 < .5 ? -1. : 1.; vec2 o = h2 < .62 ? vec2(sd * (uVent.x + 5.), -uVent.y) : vec2(sd * w, uBlade.x * fract(h2 * 7.));
      vec2 v0 = vec2(sd * (50. + 120. * fract(h1 * 9.)), -20. + 130. * fract(h2 * 13.)) * (.8 + .35 * rage), at = o + v0 * age - vec2(0., 190.) * age * age, vel = v0 - vec2(0., 380.) * age, dir = normalize(vel), r = q - at;
      float l = clamp(dot(r, dir), -length(vel) * .020, 0.), s = smoothstep(1.15, .2, length(r - dir * l)) * (1. - age / T); c += vec3(2.4, .95, .38) * s; a = max(a, s); }
  }
  c += puff(uPuffA, q, w, uBlade.z, a) + puff(uPuffB, q, w, uBlade.z, a) + puff(uPuffC, q, w, uBlade.z, a);
  if (uSmoke > .01) { float s = max(q.y, 0.), x = q.x - 5. * sin(s * .055 - uTime * 2.1) * min(s * .03, 1.) - s * .10, W = 4. + s * .15, n = fbm(vec3(q.x * .085, s * .055 - uTime * 1.9, uTime * .4));
    float k = uSmoke * exp(-x * x / (W * W)) * smoothstep(.30, .66, n) * smoothstep(105., 12., s) * step(0., q.y); c += k * mix(vec3(.30, .36, .46), vec3(1., .36, .16), exp(-s * .07)) * .8; a = max(a, k * .6); }
  vec2 e = smoothstep(vec2(0.), vec2(34.), css) * smoothstep(vec2(0.), vec2(34.), uSize - css); float k = e.x * e.y;
  c = 1. - exp(-c * 1.1); outColor = vec4(c, clamp(max(a, max(c.r, c.b) * .45), 0., 1.)) * k;
}`;
