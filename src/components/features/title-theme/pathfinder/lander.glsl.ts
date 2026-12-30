import { litFragment } from "../kit";

/** The lander's own units (y up); the picture is `VIEW` units wide and tall. */
export const LANDER = {
  view: { w: 2.9, h: 1.9 },
  /** Where the camera's yoke sits on the mast. */
  pivot: { x: 0.02, y: 0.44 },
  /** The sand's surface at the lander. */
  sand: -0.715,
} as const;

/**
 * An old lander after decades in a storm-blown plain: the electronics box under dusty foil, two petals of solar cells
 * (one still up, one going under), a flat antenna dish, rags of airbag, and a lattice mast with its cable.
 * The picture's own sand buries the foot (a mask), so nothing here is ground.
 */
export const LANDER_FRAGMENT = litFragment(`
vec3 petal(vec3 p){                                                                  // into the frame of the petal on this side: x out from the hinge, y off its face
  bool up = dot(p.xz, vec2(.83, .55)) < 0.; vec2 D = up ? vec2(-.80, -.60) : vec2(.93, .37); float a = up ? .98 : .15; vec2 q = vec2(dot(p.xz, D) - .34, p.y + (up ? .66 : .70)); return vec3(rot2(a) * q, dot(p.xz, vec2(-D.y, D.x))); }
float dPetal(vec3 p){ vec3 q = petal(p); float x = clamp(q.x / .74, 0., 1.), w = mix(.40, .10, x); vec3 d = abs(q - vec3(.37, 0., 0.)) - vec3(.37, .016, w); return (length(max(d, 0.)) + min(max(d.x, max(d.y, d.z)), 0.) - .008) * .9; }
float dMast(vec3 p, out float cable){
  vec3 q = p - vec3(.02 - .02 * (.44 - p.y), 0., 0.); float r = length(q.xz), a = atan(q.z, q.x) + .5, k = 2.0944;
  float b = mod(a, k) - k * .5, c = mod(a + k * .5, k) - k * .5; vec2 u = r * vec2(cos(b), sin(b)), v = r * vec2(cos(c), sin(c));
  float d = length(u - vec2(.082, 0.)) - .0125, y = mod(q.y, .125) - .0625;           // three rods; rings and crossed wires on the faces between them
  d = min(d, length(vec2(v.x - .041, y)) - .0085); d = min(d, length(vec2(v.x - .041, (abs(abs(y) - .0625) - abs(v.y)) * .66)) - .0050);
  float h = q.y * 9. + 1.; cable = (length(q.xz - vec2(cos(h), sin(h)) * .094) - .013) * .75;
  d = min(d, sdCyl(q - vec3(0, .405, 0), .088, .022) - .006);
  return max(min(d, cable), abs(p.y + .13) - .56);
}
float dBox(vec3 p, out float foil){
  vec3 q = p; q.xy = rot2(.07) * q.xy; float d = sdRoundBox(q - vec3(0., -.76, 0.), vec3(.36, .135, .29), .035);
  d = min(d, sdRoundBox(q - vec3(-.205, -.60, .10), vec3(.105, .065, .085), .018)); foil = d;
  float g = sdCyl(q - vec3(.225, -.600, -.04), .052, .055) - .006; vec3 e = q - vec3(.25, -.355, .03); e.yz = rot2(-.62) * e.yz; e.xy = rot2(.30) * e.xy;
  g = min(g, sdCyl(e, .165, .011) - .006); return min(g, sdCapsule(q, vec3(.225, -.52, -.04), vec3(.25, -.37, .02), .020));   // the dish that found Earth again
}
float dBag(vec3 p, float n){
  float d = sdEllipsoid(p - vec3(-.40, -.76, .28), vec3(.30, .145, .17)); d = smin(d, sdEllipsoid(p - vec3(-.02, -.80, .38), vec3(.28, .13, .14)), .06);
  d = smin(d, sdEllipsoid(p - vec3(.42, -.785, .28), vec3(.30, .135, .17)), .06); return (d - .055 * n) * .62; }
float map(vec3 p){
  float far = sdBox(p - vec3(0, -.18, 0), vec3(1.15, .72, .62)); if (far > .25) return far;
  float c, f, m = dMast(p, c); if (p.y > .02) return m;
  float g = dBox(p, f), n = p.y < -.42 ? abs(vnoise(p * vec3(6., 9., 6.)) * 2. - 1.) : 0.;    // folds: sharp valleys
  return min(min(m, dPetal(p)), min(min(g, f + .010 * n), dBag(p, n)));
}
Mat material(vec3 p, vec3 n){
  float cable, foil, m = dMast(p, cable), g = dBox(p, foil), pe = dPetal(p), nf = abs(vnoise(p * vec3(6., 9., 6.)) * 2. - 1.), bag = p.y < -.42 ? dBag(p, nf) : 9.;
  float near = min(min(m, g), min(min(foil + .010 * nf, pe), bag)), fine = fbm(p * 15.), blot = fbm(p * 4.6 + 3.);
  vec3 sand = vec3(.47, .30, .205) * (.8 + .4 * fine), c; float metal = 0., rough = .85, hold = 1.;
  if (near == bag) { c = mix(vec3(.40, .345, .29), vec3(.25, .19, .145), blot) * (.18 + 1.05 * nf); c *= .92 + .16 * sin(p.x * 160.) * sin(p.y * 150. + p.z * 90.); hold = .5; }
  else if (near == pe) {
    vec3 q = petal(p); vec2 u = vec2(q.x, q.z); float w = mix(.40, .10, clamp(q.x / .74, 0., 1.)); bool face = q.y > .012; float rim = min(min(q.x, .74 - q.x), w - abs(q.z));
    c = mix(vec3(.34, .32, .29), vec3(.22, .19, .165), blot); metal = .7; rough = .5;
    if (face && rim > .030) { vec2 cell = abs(fract(u / vec2(.088, .066)) - .5); float line = smoothstep(.44, .475, max(cell.x, cell.y)); float wire = smoothstep(.07, .02, abs(cell.y - .22));
      c = mix(vec3(.016, .024, .060), vec3(.030, .042, .090), hash21(floor(u / vec2(.088, .066)))); c = mix(c, vec3(.17, .16, .15), max(line, wire * .35)); metal = 0.; rough = mix(.16, .5, line); hold = .22;
      float crack = smoothstep(.90, .97, ridged(vec3(u * 3.2, 4.))); c = mix(c, vec3(.35, .33, .3), crack * .6); }
    else hold = .5;
  }
  else if (near == g) { c = mix(vec3(.40, .385, .36), vec3(.25, .21, .18), blot); metal = .35; rough = .55; hold = .85; }
  else if (near == m) { if (cable == m) { c = vec3(.030, .026, .024); rough = .6; } else { c = mix(vec3(.58, .57, .55), vec3(.36, .31, .27), smoothstep(.35, .7, blot)); metal = .5; rough = .48; } hold = .4; }
  else { c = mix(vec3(.44, .32, .18), vec3(.30, .20, .11), blot) * (.5 + .7 * nf); metal = .7; rough = .34 + .3 * fine; hold = .85;                 // kapton foil, gone brown
    float tape = smoothstep(.016, .010, abs(abs(p.x + .02) - .19)) + smoothstep(.014, .008, abs(p.y + .665)); c = mix(c, vec3(.36, .31, .24), min(tape, 1.) * .7); }
  // Decades of dust: it lies on everything that looks up, streaks down what does not, and is thick near the ground.
  float up = smoothstep(.05, .75, n.y + .35 * (fine - .5)), low = smoothstep(-.42, -.78, p.y + .10 * (blot - .5)), streak = .35 * smoothstep(.45, .75, fbm(p * vec3(16., 3., 16.)));
  float dust = clamp((up * .92 + low * .75 + streak) * hold, 0., .95);
  return Mat(mix(c, sand, dust), mix(rough, .95, dust), metal * (1. - dust), vec3(0.));
}`);
