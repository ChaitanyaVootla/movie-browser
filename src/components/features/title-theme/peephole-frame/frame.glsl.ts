import { litFragment } from "../kit";

/**
 * The yellow frame: cast scrollwork under too many coats of enamel. A moulded band
 * round the opening, a fluted shell at the middle of each side, curled volutes,
 * leaves on the corners. Half sizes about 0.98 x 1.13; its opening 0.52 x 0.66.
 */
export const FRAME_FRAGMENT = litFragment(`
float flute(vec2 c, float n){ return cos(atan(c.x, c.y) * n); }
float curl(vec2 c, float z, float R, float r){                       // a volute: a scroll wound to its button, thinning as it goes in
  float l = length(c), a = atan(c.y, c.x) / 6.2832;
  float turn = fract(l / (R * .62) - a);
  float w = R * .62 * (abs(turn - .5));                              // distance to the wound ridge
  float roll = length(vec2(w, z)) - r * (.55 + .45 * min(1., l / R));
  float d = max(roll, l - R - r * .5);
  d = min(d, length(vec3(c, z - .02)) - R * .36);
  return min(d, max(l - R, abs(z) - .025));                          // the leaf it is wound from: never a hole
}
float map(vec3 p){
  p.xy += .014 * vec2(sin(p.y * 2.7 + 1.), sin(p.x * 3.1));          // hand cast, never quite square
  p.xy *= 1. + .02 * p.z;
  vec2 q = abs(p.xy);
  float z = p.z;
  if (max(q.x - 1.1, q.y - 1.25) > .25) return max(q.x - 1.1, q.y - 1.25);
  vec2 b = q - vec2(.44, .58);
  float e = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .08;       // 0 at the opening's edge, grows outward
  vec2 s = abs(vec2(e - .16, z + .01)) - vec2(.145, .05);
  float d = length(max(s, 0.)) + min(max(s.x, s.y), 0.) - .02;       // the flat of the band
  d = smin(d, length(vec2(e - .035, z - .07)) - .042, .025);         // bead at the opening
  d = smin(d, length(vec2(e - .25, z - .06)) - .062, .05);           // the big roll
  float w = q.y > q.x * 1.27 ? 1. : 0.;                              // top and bottom, or the sides
  vec2 c = w > .5 ? q - vec2(0., .945) : q.yx - vec2(0., .80);       // shell in the middle of each side
  vec3 sr = w > .5 ? vec3(.27, .185, .15) : vec3(.21, .165, .13);
  float shell = sdEllipsoid(vec3(c, z - .03), sr) - .015 * flute(c + vec2(0., .1), w > .5 ? 15. : 13.) * smoothstep(.09, .22, length(c + vec2(0., .1)));
  d = smin(d, shell, .03);
  d = smin(d, length(vec3(c + vec2(0., .07), z - .135)) - .056, .02);
  vec2 v = w > .5 ? q - vec2(.37, .955) : q.yx - vec2(.315, .815);   // volutes beside the shells
  d = smin(d, curl(v, z - .05, .088, .036), .03);
  vec2 k = rot2(.72) * (q - vec2(.775, .915));                         // corner leaf, veined
  float vein = .011 * cos(k.x * 46. + abs(k.y) * 24.) * smoothstep(.015, .05, abs(k.y));
  float leaf = sdEllipsoid(vec3(k, z - .035), vec3(.15, .235, .125)) + vein;
  d = smin(d, leaf, .035);
  return d * .82;
}
Mat material(vec3 p, vec3 n){
  float g = fbm(p * 5.), f = fbm(p * vec3(17., 13., 17.) + 3.);
  vec3 yellow = mix(vec3(.62, .335, .012), vec3(.80, .50, .045), g);
  yellow = mix(yellow, vec3(.86, .62, .16), .35 * smoothstep(.55, .8, fbm(p * 2.2 + 9.)));       // sun-bleached coat
  float low = smoothstep(.115, .0, p.z) * .55 + smoothstep(.9, .35, n.z) * .45;                    // dirt keeps to the deep places
  vec3 c = mix(yellow, vec3(.17, .068, .008), clamp(low * (.55 + .8 * f), 0., .82));
  float chip = smoothstep(.735, .76, fbm(p * 6.4 + 21.) + .16 * smoothstep(.1, .19, p.z));        // knocked spots: old gold, then plaster
  float core = smoothstep(.775, .795, fbm(p * 6.4 + 21.) + .16 * smoothstep(.1, .19, p.z));
  c = mix(c, vec3(.30, .16, .045), chip);
  c = mix(c, vec3(.62, .57, .47), core);
  float brush = vnoise(p * vec3(60., 9., 20.));
  return Mat(c, mix(.30, .55, brush * .6 + chip * .7), 0., vec3(0.));
}`);
