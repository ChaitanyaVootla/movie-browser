import { litFragment } from "../kit";
import { CROWN, RIB } from "./shape";

/**
 * A worn black umbrella: eight ribs, one of them bent, cloth sagging between them, a wooden crook.
 * The canopy is one circular arc turned about the shaft; uArc = its slope at the crown and at the hem,
 * so the same shape opens (0.12, 1.05) and shuts (1.38, 1.5). One rib is modelled and folded eight times.
 */



export const UMBRELLA_FRAGMENT = litFragment(`
uniform vec2 uArc; uniform float uShut;
#define TAU 6.28318
float bent(float a){ float d = abs(mod(a - .785 + 3.14159, TAU) - 3.14159); return smoothstep(.56, .0, d); }   // how near the bad rib
vec3 ribSpace(vec3 p, float a){ float s = TAU / 8., f = mod(a + s * .5, s) - s * .5, r = length(p.xz); return vec3(r * cos(f), p.y, r * sin(f)); }
vec2 along(vec2 q){                                                                       // x = above the arc, y = 0 crown .. 1 hem
  float R = ${RIB.toFixed(2)} / (uArc.y - uArc.x); vec2 v = q - vec2(0., ${CROWN.toFixed(2)}) + R * vec2(sin(uArc.x), cos(uArc.x));
  return vec2(length(v) - R, (atan(v.x, v.y) - uArc.x) / (uArc.y - uArc.x));
}
float web(float a){ float t = abs(fract(a / TAU * 8. + .5) - .5) * 2.; return 1. - (1. - t) * (1. - t); }          // 0 on a rib, 1 mid panel
float cloth(vec3 p, float a){
  vec2 c = along(vec2(length(p.xz), p.y)); float w = web(a), b = bent(a), s = clamp(c.y, 0., 1.);
  float d = c.x + mix(.085 * w * s * (1.15 - .45 * s), -.12 * w * s, uShut) + .21 * b * smoothstep(.56, .98, s) * (1. - uShut);
  d += .009 * sin(a * 24. + s * 5.) * s * w;                                                       // slack cloth
  float hem = 1. - .115 * w - .03 * b + .012 * sin(a * 11.);
  float past = max(c.y - hem, -c.y) * ${RIB.toFixed(2)};
  return (past > 0. ? length(vec2(d, past)) : abs(d)) - .0075;
}
float frame(vec3 p, float a){                                                                // ribs under the cloth, stretchers, runner
  vec3 q = ribSpace(p, a); vec2 c = along(q.xy); float b = bent(a);
  float off = c.x + .022 + .21 * b * smoothstep(.56, .98, clamp(c.y, 0., 1.)) * (1. - uShut);
  float past = max(max(c.y - 1.035, -c.y), 0.) * ${RIB.toFixed(2)};
  float d = length(vec3(off, q.z, past)) - .011;
  float mid = mix(uArc.x, uArc.y, .5), R = ${RIB.toFixed(2)} / (uArc.y - uArc.x);
  vec2 j = vec2(0., ${CROWN.toFixed(2)}) - R * vec2(sin(uArc.x), cos(uArc.x)) + (R - .03) * vec2(sin(mid), cos(mid));
  float run = mix(.02, -.62, uShut);
  d = min(d, sdCapsule(q, vec3(.04, run, 0), vec3(j, 0), .009));
  return min(d, sdCyl(p - vec3(0, run - .03, 0), .04, .07));
}
float stick(vec3 p){
  float d = sdCapsule(p, vec3(0, -.55, 0), vec3(0, .7, 0), .019);
  d = min(d, sdCone2(p, vec3(0, .68, 0), vec3(0, .86, 0), .027, .012));                      // ferrule
  return min(d, sdCyl(p - vec3(0, .665, 0), .06 - .02 * uShut, .012));
}
float crook(vec3 p){
  float d = sdCone2(p, vec3(0, -.52, 0), vec3(0, -.93, 0), .036, .04);
  vec3 q = p - vec3(.135, -.93, 0); float t = length(vec2(length(q.xy) - .135, q.z)) - .041 - .003 * sin(atan(q.y, q.x) * 9.);
  t = q.y < 0. ? t : 9.; d = min(d, t);
  return min(d, length(p - vec3(.27, -.915, 0)) - .045);
}
float map(vec3 p){
  float a = atan(p.z, p.x);
  return min(min(cloth(p, a) * .72, frame(p, a)), min(stick(p), crook(p)));
}
Mat material(vec3 p, vec3 n){
  float a = atan(p.z, p.x), dc = cloth(p, a) * .72, dk = crook(p);
  float g = fbm(p * 5.), fine = fbm(p * 21.);
  if (dk < .003) {
    float grain = fbm(vec3(p.x * 30., p.y * 5., p.z * 30.));
    vec3 wood = mix(vec3(.16, .066, .026), vec3(.045, .019, .01), smoothstep(.35, .65, grain));
    wood = mix(wood, vec3(.012, .01, .01), smoothstep(.5, .72, g) * .7);
    return Mat(wood, .2 + .3 * g, 0., vec3(0));
  }
  if (dc < .003) {
    vec2 c = along(vec2(length(p.xz), p.y)); float s = clamp(c.y, 0., 1.), w = web(a);
    bool under = dot(n, vec3(p.x, .9, p.z)) < 0.;
    float weave = .85 + .15 * sin(p.x * 210.) * sin(p.y * 210. + p.z * 210.);
    vec3 black = mix(vec3(.0075, .0075, .008), vec3(.024, .0235, .023), smoothstep(.38, .72, g)) * weave;      // sun-faded cotton
    black += vec3(.034, .033, .032) * smoothstep(.07, .0, w) * smoothstep(.35, .6, fine);                      // rubbed over the ribs
    black += vec3(.03) * smoothstep(.02, .0, abs(s - (.955 - .115 * w))) * step(.3, fract(a * 26.));       // hem stitches
    float panel = floor(mod(a / TAU * 8. + .5, 8.));
    float patchy = step(.5, 1. - abs(panel - 2.)) * smoothstep(.02, .0, max(abs(s - .62) - .13, abs(w - .8) - .2));
    black = mix(black, vec3(.03, .019, .019) * weave, patchy);                                                // a mend in other cloth
    if (under) return Mat(black * 1.25 + .004, .82, 0., vec3(0));                                              // dry inside
    float runs = smoothstep(.52, .74, vnoise(vec3(a * 26., s * 3.4, 2.))) * smoothstep(.12, .5, s);
    float wet = clamp(.35 + .65 * smoothstep(.35, .6, g) + runs, 0., 1.);
    float bead = smoothstep(.24, .1, cells(vec3(a * 26. * max(s, .1), s * 32., 4.))) * step(.5, fine + .1) * smoothstep(.03, .2, s);
    return Mat(black * (1. - .35 * wet), mix(.74, .36, wet) - .1 * runs, 0., vec3(.1, .115, .135) * bead * (.35 + .65 * max(n.y, 0.)));
  }
  float rust = smoothstep(.5, .7, fine);
  return Mat(mix(vec3(.24, .25, .27), vec3(.07, .035, .018), rust), .3 + .4 * rust, .95 - .7 * rust, vec3(0));
}`);
