import { GLSL_COMMON } from "../kit";

/**
 * The air round the tower: the beam in the haze, the rain it passes through, the lamp's halo, the sea at the rock's foot.
 * One pass over a flat canvas. Lengths are px of a tower 270 px tall; origin = the lamp, y down, z towards us. Every drop has
 * a depth, so it lights only when the cone really crosses it.
 */
export const LIGHT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uSize, uAt; uniform float uUnit, uTime; uniform vec3 uDir; uniform float uBeam, uLamp, uFlash, uSea, uSlant, uReach, uFoot;
out vec4 outColor;
${GLSL_COMMON}
const vec3 WARM = vec3(1., .86, .62), COLD = vec3(.50, .66, .92);
float wide(float t){ return 5. + .078 * t; }
// Light at a point of the cone; 1 at the lens.
float cone(vec3 p){ float t = dot(p, uDir); if (t < 0.) return 0.; float w = wide(t), q = dot(p, p) - t * t; return exp(-q / (w * w)) * 26. / (w + 21.) * exp(-t / 620.); }
float rain(vec2 q, float k, float size, out float glow){
  vec2 r = vec2(q.x - q.y * uSlant, q.y) / size; r.x += k * 37.; float col = floor(r.x / 7.), h = hash21(vec2(col, k));
  float y = r.y - uTime * (880. + 260. * h) + h * 400., cell = floor(y / 74.); vec2 id = vec2(col, cell + k * 91.);
  float u = hash21(id), v = hash21(id + 17.3), len = 15. + 17. * v;
  float dx = (fract(r.x / 7.) - .2 - .6 * u) * 7. * size, dy = (fract(y / 74.) - .1 - .5 * v) * 74.;
  float s = exp(-dx * dx / (.42 * size)) * smoothstep(0., 5., dy) * smoothstep(len, len * .55, dy);
  float z = (hash21(id + 5.1) - .45) * 330.;
  glow = cone(vec3(q, z)); return s * (.35 + .65 * u);
}
void main(){
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uSize.x / uRes.x, q = (css - uAt) / uUnit;
  float s = max(length(uDir.xy), .12); vec2 u = uDir.xy / s; float along = dot(q, u), side = abs(q.x * u.y - q.y * u.x), t = along / s, w = wide(max(t, 0.));
  float toUs = max(uDir.z, 0.), phase = .55 + 1.5 * toUs * toUs;
  float curtain = .45 + .95 * fbm(vec3(q.x * .013 - q.y * .004 - uTime * .55, q.y * .017 - uTime * .9, uTime * .12));                 // gusts of rain, not smoke
  float haze = smoothstep(-2., 12., t) * exp(-side * side / (w * w)) * 9. / (w + 7.) * exp(-t / 430.) / (.45 + .55 * s) * phase * curtain;
  haze += smoothstep(0., 30., t) * exp(-side / (w * 1.5)) * .07 * exp(-t / 260.) * phase;
  float drops = 0., g, all = 0.;
  for (int i = ZERO; i < 5; i++) { float k = float(i), d = rain(q, k + 1., 1.25 - .15 * k, g); drops += d * g * (1.5 - .14 * k); all += d; }
  float r = length(q);
  float halo = .60 * exp(-r * r / 90.) + .24 * exp(-r / 20.) + .085 * exp(-r / 66.);
  vec3 c = WARM * (haze * 1.15 + drops * phase * 3.4) * uBeam + mix(WARM, vec3(1., .72, .38), .6) * halo * uLamp * (1. + .5 * toUs * uBeam);
  c += WARM * all * uLamp * .55 * exp(-r / 48.);                                                                              // drops passing the lantern
  c += COLD * all * uFlash * .34 * smoothstep(330., 90., length(q - vec2(-20., 60.)));
  // The sea at the rock's foot: a torn line of foam, and what a wave throws up.
  float foot = q.y - uFoot, wx = q.x / 104.;
  float lace = fbm(vec3(q.x * .075 + uTime * .10, foot * .30, uTime * .28)), line = exp(-pow((foot + 3. * sin(q.x * .05)) / 5., 2.)) * smoothstep(1.05, .45, abs(wx));
  float foam = line * smoothstep(.36, .62, lace) * .9;
  float k = clamp(uSea, 0., 1.);
  if (k > 0. && k < 1.) {
    float up = 112. * sin(3.1416 * pow(k, .55)), x = q.x + 58. - 44. * k + .20 * foot, spread = 24. + 44. * k, h = -foot / max(up, 1.);   // thrown up on the weather side, blown over the rock
    float body = exp(-x * x / (spread * spread)) * smoothstep(1.15, .15, h + .5 * vnoise(vec3(q.x * .07, 1., k * 3.))) * smoothstep(-.12, .05, h);
    float torn = fbm(vec3(q.x * .075 - k * 2.4, q.y * .050 + k * 4.5, k * 1.6)), fine = vnoise(vec3(q.x * .42, q.y * .30 + k * 26., 3.));
    foam += body * smoothstep(.36, .66, torn) * (.7 + .5 * fine) * smoothstep(1., .45, k) * 1.5;
  }
  c += foam * (vec3(.42, .50, .60) + WARM * uLamp * .16 + COLD * uFlash * 1.2);
  vec2 edge = smoothstep(vec2(0.), vec2(70., 12.) * uUnit, css) * smoothstep(vec2(0.), vec2(60., 10.) * uUnit, uSize - css);
  float right = 1. - smoothstep(uReach * .62, uReach, css.x - uAt.x);
  c *= edge.x * mix(1., edge.y, .85) * right;
  c = 1. - exp(-c * 1.25); float a = max(c.r, max(c.g, c.b));
  outColor = vec4(c, a * .72);
}`;
