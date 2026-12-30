import { litFragment } from "../kit";

/** Where things are on the guitar (its own units; x along the necks, y up). Shared with the strings, the cords and the flame. */
export const GUITAR = {
  /** The burner's mouth. */
  muzzle: { x: 1.2, y: 0.0 },
  /** Bridge x, nut x of the short and the long neck, neck slope, neck offset at the pocket. */
  bridge: -0.36,
  nut: [0.66, 0.82],
  slope: 0.055,
  pocket: 0.14,
  /** The cords' hooks: a chain link on the body's top edge, a clamp on the burner pipe. */
  hooks: [
    { x: -0.62, y: 0.42 },
    { x: 0.45, y: 0.26 },
  ],
} as const;

/**
 * Two necks on a body of scrap: a hubcap with its knock-off nut, sheet steel cut into two horns and riveted, exhaust
 * stubs at the back, a brass fuel bottle strapped below, a hose to the burner between the headstocks.
 * uFire = the flame's light on it, uFlash = the lightning's, uSand = how much of the desert lies on it.
 */
export const GUITAR_FRAGMENT = litFragment(`
uniform float uFire, uFlash, uSand;
const vec2 HUB = vec2(-.70, .0);
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
float ext(float d, float z, float h){ vec2 w = vec2(d, abs(z) - h); return min(max(w.x, w.y), 0.) + length(max(w, 0.)); }
float horn(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
float outline(vec2 p){                                                              // plate off a truck door, cut by torch
  float d = length((p - HUB) * vec2(1., 1.04)) - .375;
  vec2 q = p; q.y -= .22 * (p.x + .45) * (p.x + .45);                                // horns bend outwards
  d = smin(d, horn(q, vec2(-.62, .22), vec2(.02, .315), .135, .012), .05);
  d = smin(d, horn(vec2(q.x, p.y + .26 * (p.x + .45) * (p.x + .45)), vec2(-.60, -.24), vec2(.16, -.335), .125, .010), .05);
  d = min(d, max(abs(p.x + .34) - .20, abs(p.y) - .235));
  d = smax(d, -(length(p - vec2(-1.14, .05)) - .12), .03);
  return d + .006 * sin(p.x * 23. + 2. * sin(p.y * 17.));
}
vec3 neckSpace(vec3 p, out float s, out float len){ s = p.y < 0. ? -1. : 1.; len = s > 0. ? ${GUITAR.nut[0]} : ${GUITAR.nut[1]};
  vec2 q = vec2(p.x, abs(p.y)) - vec2(-.2, ${GUITAR.pocket}); q = rot2(${GUITAR.slope}) * q; return vec3(q, p.z); }
float dSheet(vec3 p){ return ext(outline(p.xy) + .009, p.z, .048) - .009; }
float dHub(vec3 p){
  vec3 q = p - vec3(HUB, .062); float r = length(q.xy), a = atan(q.y, q.x);
  float prof = .035 + .06 * smoothstep(.29, .16, r) - .035 * smoothstep(.15, .10, r) + .018 * smoothstep(.022, .0, abs(r - .275));
  float slot = smoothstep(.045, .02, abs(r - .222)) * smoothstep(.12, .3, abs(fract(a * 1.592 + .1) - .5)); prof -= .03 * slot;
  float d = max(r - .305, q.z - prof) * .8;
  float k = abs(mod(a + .35, 2.0944) - 1.0472);                                     // the knock-off nut: three ears
  vec2 e = r * vec2(cos(k), sin(k)); d = min(d, sdRoundBox(vec3(e.x - .055, e.y, q.z - .075), vec3(.085, .024, .022), .016));
  return min(d, sdEllipsoid(q - vec3(0, 0, .07), vec3(.05, .05, .05)));
}
float dNeck(vec3 p){
  float s, len; vec3 q = neckSpace(p, s, len);
  float w = .052 - .010 * clamp(q.x / len, 0., 1.);
  float d = sdRoundBox(q - vec3(len * .5 + .10, 0, .075), vec3(len * .5 + .10, w, .030), .014);
  vec3 h = q - vec3(len + .31, .010 * s, .052);
  float head = sdRoundBox(h, vec3(.118, .062 + .018 * sin(h.x * 14. + 1.), .019), .012);
  d = min(d, head);
  vec3 g = h; float n = s > 0. ? 3. : 2.; float st = s > 0. ? .072 : .096; g.x -= st * clamp(floor(g.x / st + .5), -(n - 1.) * .5 - .01, 1.); g.y = abs(g.y);
  d = min(d, sdCapsule(g, vec3(0, .06, -.005), vec3(0, .105, -.005), .0085));
  return min(d, sdEllipsoid(g - vec3(0, .118, -.005), vec3(.022, .017, .012)));
}
float dBurner(vec3 p){                                                               // pipe, flared shroud, pilot tube
  vec3 q = p; q.y += .018 * sin(p.x * 5. + 1.);
  float d = sdCapsule(q, vec3(.16, .0, .06), vec3(1.0, .0, .06), .030);
  float x = p.x - 1.08, R = .050 + .035 * smoothstep(-.12, .12, x), r = length(vec2(p.y, p.z - .06));
  d = min(d, max(abs(r - R) - .008, abs(x) - .125) * .85);
  d = min(d, sdCapsule(p, vec3(.72, .055, .10), vec3(1.17, .088, .11), .013));
  vec3 c = p - vec3(.45, 0, .035); d = min(d, sdRoundBox(c, vec3(.030, .262, .018), .008));   // the clamp across both necks
  c = p - vec3(.66, 0, .030); return min(d, sdRoundBox(c, vec3(.026, .235, .016), .010));
}
float dRear(vec3 p){                                                                 // two exhaust stubs, burnt open
  float s = p.y < 0. ? .86 : 1.; vec3 q = vec3(p.x, abs(p.y), p.z), a = vec3(-.90, .13, -.06), dir = normalize(vec3(-.80, .30, .50)); // they point back and a little at you
  float h = dot(q - a, dir), L = .40 * s, r = length(q - a - dir * h), R = .050 + .022 * smoothstep(.5, 1., h / L) + .010 * smoothstep(.016, .0, abs(h - .22));
  return max(abs(r - R) - .009, abs(h - L * .5) - L * .5) * .85;
}
float dTank(vec3 p){
  float d = smin(sdCapsule(p, vec3(-.60, -.475, .02), vec3(-.17, -.502, .02), .084), sdCapsule(p, vec3(-.17, -.502, .02), vec3(-.075, -.508, .02), .036), .05); // shoulder and neck
  d = min(d, sdCapsule(p, vec3(-.095, -.45, .02), vec3(-.02, -.415, .02), .011));                       // its squeeze lever
  d = min(d, sdCapsule(p, vec3(-.06, -.51, .02), vec3(.05, -.515, .02), .026));
  d = min(d, sdTorus((p - vec3(.045, -.515, .075)).xzy, .040, .010));
  float t = clamp((p.x - .05) / .72, 0., 1.); vec3 c = vec3(.05 + .72 * t, -.515 + .515 * t * t * (3. - 2. * t) - .05 * sin(t * 3.1416), .0 + .03 * t);
  return min(d, length((p - c) * vec3(.62, .8, 1.)) - .020);                         // the hose up to the burner
}
float dParts(vec3 p){                                                                // bridge, pickups, taps
  float d = sdRoundBox(p - vec3(${GUITAR.bridge}, 0, .085), vec3(.022, .225, .034), .010);
  vec3 q = vec3(p.x + .20, abs(p.y) - .145, p.z - .066); d = min(d, sdRoundBox(q, vec3(.034, .072, .030), .010));
  q = p - vec3(-.30, -.325, .06); q.x -= .105 * clamp(floor(q.x / .105 + .5), -1., 1.); return min(d, sdCyl(q.xzy - vec3(0, .02, 0), .026, .03) - .006);
}
// How far each part is, from the last call of \`map\`, and the same where the ray met it: \`material\` need not measure again.
vec4 now, meet; vec3 nowParts, parts;
float map(vec3 p){
  now = vec4(9.); nowParts = vec3(9.);
  float far = sdBox(p - vec3(-.04, -.05, .06), vec3(1.30, .58, .22)); if (far > .3) return far;
  if (p.x < .3) { now.x = dSheet(p); now.y = dHub(p); nowParts.z = dParts(p); }
  now.z = dNeck(p); now.w = dBurner(p); nowParts.x = dRear(p); nowParts.y = dTank(p);
  float d = min(min(min(min(now.x, now.y), nowParts.z), now.z), min(now.w, min(nowParts.y, nowParts.x)));
  if (d < .05 && p.x < .1) d += .0045 * sin(p.x * 11. + 2. * sin(p.y * 9.)) * sin(p.y * 13. + p.z * 8. + 1.5);                        // hammered, dropped, dented
  return d;
}
Mat material(vec3 p, vec3 n){
  float sh = meet.x, hu = meet.y, ne = meet.z, bu = meet.w, re = parts.x, ta = parts.y, pa = parts.z;
  float m = min(min(min(sh, hu), min(ne, bu)), min(min(re, ta), pa));
  float s, len; vec3 q = neckSpace(p, s, len);
  float blot = fbm(p * 4.1), fine = fbm(p * 17.), pit = vnoise(p * 46.), run = fbm(m == ne ? vec3(q.x * 5., q.y * 60., q.z * 40.) : p * vec3(3., 14., 3.));   // run: grain, brushing
  float rust = smoothstep(.44, .62, blot + .28 * (fine - .5));
  vec3 rustC = mix(vec3(.135, .058, .026), vec3(.050, .023, .013), smoothstep(.35, .7, fine));
  vec3 c = vec3(.30, .28, .25); float metal = 1., rough = .36;
  if (m == sh) {                                                                     // door skin: old ochre paint, rust under it, bare torch-cut edge
    float o = outline(p.xy), edge = smoothstep(-.045, -.008, o + .02 * (fine - .5)), old = clamp(.75 * smoothstep(-.10, .0, o + .10 * (blot - .5)) * smoothstep(.36, .56, fine) + .4 * smoothstep(.62, .80, blot), 0., 1.);   // rust creeps in from the cut edge and runs down in streaks
    c = mix(vec3(.44, .44, .43), vec3(.27, .27, .27), smoothstep(.3, .7, run)); rough = .34 + .26 * fine; metal = 1.;
    c = mix(c, rustC, old); metal = 1. - old; rough = mix(rough, .93, old);
    float cut = edge * smoothstep(.58, .42, fine) * smoothstep(.5, .9, n.z + abs(n.x) + abs(n.y)); c = mix(c, vec3(.50, .48, .44), cut * .7); metal = max(metal, cut * .7);
    c = mix(c, vec3(.52, .50, .46), scratches(p.xy * .9) * .5);
    float seam = min(abs(p.x + .545 + .02 * sin(p.y * 9.)) + step(abs(p.y), .20), abs(length(p.xy - HUB) - .352) + step(p.x, -.62)); float bead = smoothstep(.016, .006, seam + .006 * sin(p.y * 190.)); // welds
    c = mix(c, vec3(.10, .085, .08), smoothstep(.05, .01, seam) * .7); c = mix(c, vec3(.42, .38, .36), bead); metal = max(metal, bead); rough = mix(rough, .36, bead);
    float a = atan(p.y - HUB.y, p.x - HUB.x), rv = length(vec2((fract(a * 3.5) - .5) * .285 * 1.25, length(p.xy - HUB) - .345)); 
    c = mix(c, c * .25, smoothstep(.026, .018, rv)); c = mix(c, vec3(.34, .31, .27), smoothstep(.016, .010, rv)); metal = mix(metal, .9, smoothstep(.016, .010, rv));
  } else if (m == hu) {
    float r = length(p.xy - HUB); c = mix(vec3(.62, .61, .59), vec3(.40, .38, .35), blot); rough = .17 + .20 * fine;
    float g = rust * smoothstep(.0, .06, abs(r - .15) ) * .8 + smoothstep(.028, .0, abs(r - .222) - .02) * .55 + smoothstep(.022, .0, abs(r - .108)) * .8; g = clamp(g, 0., 1.);
    c = mix(c, rustC * .8, g); metal = 1. - g; rough = mix(rough, .9, g);
  } else if (m == ne) {
    c = mix(vec3(.055, .026, .012), vec3(.135, .066, .028), run); metal = 0.; rough = .55;
    if (n.z > .5 && q.x > .16 && q.x < len + .19) {
      c *= .55; float k = log2(max(1.02 - (q.x - .02) / (len + .78), .1)) * -12.; float fr = smoothstep(.17, .07, abs(fract(k) - .5) * 1.);
      c = mix(c, vec3(.42, .30, .14), fr); metal = fr; rough = mix(.5, .35, fr);
      c = mix(c, vec3(.16, .10, .05), .5 * smoothstep(.42, .6, fine) * (1. - fr));   // played down to the pale wood
    }
    if (q.x > len + .195) { float bl = smoothstep(.50, .60, blot + .3 * (fine - .5) + .35 * smoothstep(.035, .062, abs(q.y))); c = mix(vec3(.020, .019, .018), vec3(.30, .28, .25), bl); metal = bl; rough = mix(.4, .5, fine); }   // headstocks cut from plate, black paint chipped off
    if (abs(q.y) > .078 && q.x > len + .15) { c = mix(vec3(.34, .31, .26), rustC, rust); metal = 1. - rust; rough = .42; }
    c = mix(c, rustC * .5, .35 * smoothstep(.55, .75, blot));
  } else if (m == bu || m == re) {                                                     // heat-blued pipe, soot at the mouth
    float t = m == bu ? smoothstep(.62, 1.2, p.x) : smoothstep(-.98, -1.30, p.x); rust = smoothstep(.56, .70, blot + .25 * (fine - .5));
    c = mix(vec3(.42, .41, .40), vec3(.40, .29, .17), smoothstep(.05, .35, t)); c = mix(c, vec3(.17, .18, .33), smoothstep(.35, .6, t) * .85); c = mix(c, vec3(.035, .030, .028), smoothstep(.62, .95, t + .25 * (fine - .5)));
    float rr = rust * (1. - .6 * t); metal = 1. - rr; c = mix(c, rustC, rr); rough = mix(.34 + .3 * fine, .9, max(rr, smoothstep(.7, 1., t)));
  } else if (m == ta) {
    bool hose = p.x > .09, valve = p.x > -.055; float chip = smoothstep(.60, .66, fine * .75 + blot * .35 + .10 * smoothstep(-.50, -.42, p.x) * smoothstep(-.34, -.42, p.x) + .16 * smoothstep(.20, .26, abs(p.x + .36)));
    c = hose ? vec3(.020, .018, .017) : (valve ? vec3(.42, .27, .10) : mix(vec3(.125, .009, .007) * (.5 + 1. * blot), mix(vec3(.34, .33, .32), rustC, rust), chip)); metal = hose ? 0. : (valve ? 1. : chip * (1. - rust)); rough = hose ? .7 : mix(.26 + .3 * fine, .5, chip);   // an old extinguisher, red under the dirt
    if (!hose && !valve) { float st = smoothstep(.026, .020, abs(abs(p.x + .36) - .13)); c = mix(c, vec3(.30, .28, .26), st); metal = max(metal, st); rough = mix(rough, .4, st); }
    if (hose) c *= .6 + .8 * step(.5, fract((p.x + p.y) * 26.));
  } else { c = mix(vec3(.10, .095, .09), rustC, rust * .7); metal = 1. - rust * .7; rough = .5; if (p.x > -.24 && p.y > -.24) { c = vec3(.022, .020, .019); metal = 0.; rough = .42; } if (p.y < -.27 && p.y > -.42 && p.x < -.1) { c = vec3(.40, .26, .10); metal = 1.; rough = .3 + .3 * fine; } }
  c *= .72 + .5 * pit;
  float lies = n.y + .5 * (blot - .5) + .30 * (fine - .5) + .22 * smoothstep(-.02, -.10, dSheet(p + vec3(0., .05, .05)));
  float dust = clamp((smoothstep(.12, .95, n.y) * .5 + .26 * smoothstep(.42, .75, blot)) * (.5 + .5 * uSand), 0., 1.) * (m == ta ? .4 : .8);
  dust = max(dust, uSand * smoothstep(.52, .86, lies) * .93);                          // the desert: a film everywhere, drifts on what looks up
  c = mix(c, vec3(.42, .275, .115) * (.62 + .7 * pit), dust); metal *= 1. - dust; rough = mix(rough, .97, dust);
  vec3 L = vec3(1.42, .10, .30) - p; float fl = uFire * pow(max(dot(n, normalize(L)) * .75 + .25, 0.), 1.5) / (.30 + dot(L, L));
  vec3 mouth = vec3(1.2, .30, .05) * uFire * smoothstep(.16, .0, abs(p.x - 1.15)) * smoothstep(.09, .05, length(vec2(p.y, p.z - .06))) * .6;
  float over = uFire * max(n.y * .8 + n.x * .2 + .1, 0.) * .34;                         // the flame the wind throws back over it
  vec3 glow = vec3(1., .36, .08) * (fl + over) * (c * .62 + .04 * (1. - rough)) + vec3(.62, .9, 1.) * uFlash * (.12 + max(n.y, 0.)) * (c * .9 + .10 * (1. - rough));
  return Mat(c, rough, metal, glow + (m == bu ? mouth : vec3(0.)));
}`, 2, { ground: false, keep: "meet=now;parts=nowParts;" });
