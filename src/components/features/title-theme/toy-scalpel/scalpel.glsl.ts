import { litFragment } from "../kit";

/**
 * A child's scalpel, moulded in one piece of cheap yellow plastic. y runs up its length (blade at the top),
 * x across, z through: the outline of a real number 3 handle and a round-bellied blade, both blunt.
 */
export const SCALPEL_FRAGMENT = litFragment(`
uniform float uSight; uniform vec3 uSeen;
const float TAIL = -1.12, NECK = .36, TIP = 1.14;
vec3 warp(vec3 p){ p.z += .035 * sin(p.y * 1.5 + .4); p.xz = rot2(.11 * p.y) * p.xz; p.x += .012 * sin(p.y * 2.1); return p; }   // it cooled crooked, and he bent it for years
float wide(float y){                                                             // half width of the handle
  return .158 - .03 * smoothstep(-1., -.35, y) + .042 * smoothstep(-.42, .02, y) - .078 * smoothstep(.1, .4, y);
}
float ribs(float y){ float k = smoothstep(-.12, -.08, y) * smoothstep(.27, .23, y); return k * (.5 + .5 * sin(y * 62.)); }
float handle(vec3 p){
  float w = wide(p.y) + .009 * ribs(p.y), y = max(TAIL + .06 - p.y, p.y - NECK - .16);
  float x = abs(p.x) - w + max(TAIL + .17 - p.y, 0.) * max(TAIL + .17 - p.y, 0.) * 5.;
  float side = max(x, y);
  float t = .072 - .02 * smoothstep(.1, .45, p.y);
  vec2 q = vec2(side, abs(p.z) - t) + .04;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .04;
  float panel = max(abs(p.x) - w + .058, abs(p.y + .57) - .37);                 // the sunk panel with its scale
  float tick = (step(.5, sin(p.y * 104.)) * step(p.x, -.012 - .018 * step(.2, sin(p.y * 20.8 + .3)))) * step(abs(p.y + .57), .36);
  float sunk = smoothstep(.016, -.016, panel) * (.014 - .009 * tick) - .014 * ribs(p.y);
  return d + sunk * smoothstep(.0, .03, abs(p.z));
}
float blade(vec3 p){
  float u = clamp((p.y - .72) / (TIP - .72), 0., 1.);
  float edge = mix(.072, .148, smoothstep(.44, .64, p.y)) - .226 * (1. - sqrt(max(1. - u * u, 0.)));
  float spine = -.074 - .026 * smoothstep(.45, .6, p.y) + .012 * u;
  float side = max(max(p.x - edge, spine - p.x), max(p.y - TIP, .4 - p.y));
  float t = mix(.016, .046, smoothstep(edge, edge - .16, p.x));                 // thins toward the edge, never sharp
  t += .012 * smoothstep(.03, .0, length(vec2(p.x + .004, max(abs(p.y - .6) - .1, 0.) * .6)));   // the gate the plastic ran in by
  vec2 q = vec2(side * .82, abs(p.z) - t) + .015;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .015;
}
float bites(vec3 p){                                                               // the end he chewed as a boy
  float d = 0.;
  for (int i = ZERO; i < 4; i++) { float f = float(i); vec3 c = vec3(.13 * (mod(f, 2.) * 2. - 1.), TAIL + .1 + .085 * f, .05 * (step(2., f) * 2. - 1.)); d += smoothstep(.055, .0, length((p - c) * vec3(1., .7, 1.))); }
  return d;
}
float map(vec3 q){
  vec3 p = warp(q);
  float d = smin(handle(p), blade(p), .05);
  return (d + .012 * bites(p)) * .86;
}
Mat material(vec3 q, vec3 n){
  vec3 p = warp(q);
  float w = wide(p.y), cloud = fbm(p * vec3(5., 3., 5.) + 3.), fine = fbm(p * vec3(46., 18., 30.));
  vec3 c = mix(vec3(.9, .47, .0), vec3(1., .59, .002), cloud);
  float face = smoothstep(.5, .9, abs(n.z));
  // sun-bleached on the side that lay on the sill, greyed where the hand goes
  c = mix(c, vec3(.97, .68, .07), smoothstep(.5, .74, fbm(p * 1.7 + 9.)) * .4);
  float held = smoothstep(-.35, -.05, p.y) * smoothstep(.5, .3, p.y);
  c = mix(c, vec3(.5, .29, .03), held * smoothstep(.4, .7, fbm(p * vec3(9., 7., 9.) + 1.)) * .45);
  // dirt that never came out of the panel, the ribs and the bite marks
  float panel = max(abs(p.x) - w + .058, abs(p.y + .57) - .37);
  float corner = smoothstep(.02, .0, abs(panel)) * face;
  float grime = clamp(corner * .5 + smoothstep(.0, -.03, panel) * smoothstep(.45, .75, fine) * .4 + (1. - ribs(p.y)) * smoothstep(-.1, -.06, p.y) * smoothstep(.25, .21, p.y) * .3 * face + bites(p) * .35, 0., 1.);
  c = mix(c, vec3(.2, .1, .015), grime * (.55 + .45 * cloud));
  // white where it was bent, at the neck
  float bent = smoothstep(.07, .0, abs(p.y - .43 - .05 * sin(p.x * 30.) * .4)) * smoothstep(.35, .7, fine);
  c = mix(c, vec3(.98, .8, .3), bent * .5);
  // scratches: long along the handle, short all over the blade
  float s = max(scratches(p.xy * vec2(1.3, .5) + 2.), scratches(p.yx * vec2(.8, 1.5) + 7.) * smoothstep(.4, .6, p.y)) * face * smoothstep(.46, .66, fbm(p * vec3(7., 4., 7.) + 21.));
  c = mix(c, vec3(1., .83, .4), s * .5);
  float seam = smoothstep(.0055, .001, abs(p.z + .002)) * (1. - face);                       // the line where the mould closed
  c *= 1. - .3 * seam;
  float worn = smoothstep(.48, .7, fbm(p * vec3(12., 5., 12.) + 5.));
  float rough = clamp(.21 + .24 * worn + s * .3 + grime * .3 + bent * .2, .22, .85);
  // thin plastic lets light through: the blade most of all; and what he sees shines on it
  float thin = mix(.35, 1., smoothstep(.42, .6, p.y));
  vec3 glow = c * vec3(1., .7, .0) * (.6 + .4 * thin) * .15 + vec3(.0, .13, .17) * uSight * pow(max(dot(n, uSeen), 0.), 5.);
  return Mat(c, rough, 0., glow);
}`);
