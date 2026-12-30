import { litFragment } from "../kit";
import { warningGlsl } from "./warning";

/** Door units: the pair stands from FLOOR to the top of its steel frame at TOP, SIDE to each side. */
export const FLOOR = -0.92;
export const TOP = 0.93;
export const SIDE = 0.905;
/** A leaf's hinge from the middle, its width, where its handle is (from the hinge) and how high, how far the chain's way is off the leaf. */
export const HINGE = 0.8;
export const LEAF = 0.78;
export const HANDLE = 0.6;
export const HANDLE_Y = -0.17;
export const REACH = 0.058;

/**
 * Two hospital doors that open towards us, chained by their handles. uOpen: the leaves' angles.
 * uA, uB: where the chain goes through the handles; uSag: how far its two strands hang, how far it bows out.
 * uLurk: where something pale goes by in the dark, and how much of it shows.
 * uHandA, uHandB: how far each finger is through the gap (0..1): A on the right door's edge, B low on the left one's.
 */
export const DOORS_FRAGMENT = litFragment(`
uniform vec2 uOpen; uniform vec3 uA, uB, uSag; uniform float uLock; uniform vec4 uHandA, uHandB; uniform vec2 uLurk;
const float LINKS1 = 7., LINKS2 = 9.;
${warningGlsl()}
// A leaf's own space: x from the hinge to the free edge, z out of its face. The right door is the left one seen in a mirror.
vec3 leafOf(vec3 p){ float a = p.x < 0. ? uOpen.x : uOpen.y, e = ${HINGE.toFixed(3)} - abs(p.x), c = cos(a), s = sin(a); return vec3(e * c + p.z * s, p.y, p.z * c - e * s); }
float leaf(vec3 l, float side){
  // Something has been thrown against them from the inside, over and over.
  float dent = exp(-dot(l.xy - vec2(.50, -.02 + .2 * side), l.xy - vec2(.50, -.02 + .2 * side)) * 26.) + .8 * exp(-dot(l.xy - vec2(.27, -.38), l.xy - vec2(.27, -.38)) * 34.) - .6 * exp(-dot(l.xy - vec2(.62, .62 - .3 * side), l.xy - vec2(.62, .62 - .3 * side)) * 60.);
  float z = l.z - .020 * dent - .010 * sin(l.x * 9. + side * 2.) * sin(l.y * 5. + 1.) * step(0., l.z);
  float d = sdRoundBox(vec3(l.x - ${(LEAF / 2).toFixed(3)}, l.y + .058, z), vec3(${(LEAF / 2).toFixed(3)}, .855, .024), .007);
  vec2 kick = abs(vec2(l.x - .39, l.y + .765)) - vec2(.350, .115);
  d = min(d, max(max(kick.x, kick.y), abs(z - .026) - .004));
  vec3 h = l - vec3(${HANDLE.toFixed(3)}, ${HANDLE_Y.toFixed(3)}, 0.); float ay = abs(h.y);
  d = min(d, sdCapsule(vec3(h.x, ay, h.z), vec3(0, 0, .098), vec3(0, .135, .098), .0165));
  d = min(d, sdCapsule(vec3(h.x, ay, h.z), vec3(0, .135, .098), vec3(0, .135, .01), .0165));
  return min(d, sdRoundBox(vec3(h.x, ay - .135, h.z - .030), vec3(.030, .036, .005), .003));
}
float frame(vec3 p){
  vec2 q = vec2(abs(p.x), p.y);
  float hole = max(q.x - .806, q.y - .810), outer = max(q.x - .900, q.y - .925);
  float foot = -.920 - p.y, d = max(max(outer, -hole), abs(p.z + .010) - .060);
  d = min(d, max(max(q.x - .870, q.y - .880), max(-hole - .014, abs(p.z + .03) - .018)));   // the stop the leaves shut against
  return max(min(d, max(hole, abs(p.z + .235) - .010)), foot);                              // nothing to see behind them
}
float link(vec3 q, float turn){ q.yz = mix(q.yz, vec2(q.z, -q.y), turn); vec3 r = vec3(max(abs(q.x) - .0185, 0.), q.yz); return length(vec2(length(r.xy) - .0215, r.z)) - .0098; }
// Both strands in one loop (two links each: the one at p and its neighbour): written out twice it costs a second of compiling.
float strands(vec3 p){
  float d = 9.;
  for (int i = ZERO; i < 4; i++) {
    float two = float(i >> 1), n = mix(LINKS1, LINKS2, two), slip = .5 * two, sag = mix(uSag.x, uSag.y, two), bow = uSag.z + .012 * two;
    vec3 o = p - vec3(0, -.012, .016) * two, ab = uB - uA; float u = clamp(dot(o - uA, ab) / dot(ab, ab), 0., 1.), k = floor(u * n - .5 + slip) + float(i & 1);
    float w = (k + .5 - slip) / n, b = 4. * w * (1. - w), db = 4. * (1. - 2. * w);
    vec3 c = uA + ab * w + vec3(0, -sag * b, bow * b), x = normalize(ab + vec3(0, -sag * db, bow * db)), y = normalize(vec3(-x.y, x.x, 0.)), q = o - c;
    d = min(d, link(vec3(dot(q, x), dot(q, y), dot(q, cross(x, y))), mod(k, 2.)));
  }
  return d;
}
vec3 lockOf(vec3 p){ vec3 c = (uA + uB) * .5 + vec3(0, -uSag.y - .010, uSag.z + .012), q = p - c; q.xy = rot2(uLock) * q.xy; return q; }
float lock(vec3 q){
  float d = sdRoundBox(q - vec3(0, -.128, 0), vec3(.064, .056, .024), .012);
  vec3 s = vec3(q.x, max(abs(q.y + .045) - .034, 0.), q.z);
  return min(d, max(length(vec2(length(s.xy) - .038, s.z)) - .0105, -.082 - q.y));
}
float chain(vec3 p){
  vec3 m = p - (uA + uB) * .5;
  float box = sdBox(m - vec3(0, -.16, .03), vec3(.36, .24, .12));
  if (box > .12) return box;
  return min(strands(p), lock(lockOf(p)));
}
vec3 tip;
float bone(vec3 p, vec3 a, vec3 b, float r, float q){ vec3 e = b - a; float h = clamp(dot(p - a, e) / dot(e, e), 0., 1.); return length(p - a - e * h) - mix(r, q, h); }
float finger(vec3 e, float g, float s){                                                     // e: x from the door's edge on to its face, z out
  float a = mix(.15, 1.80, smoothstep(.40, 1., g)), z = mix(-.215, .060, smoothstep(0., .62, g));
  vec3 k = vec3(-.030, 0, z), m = k + .078 * s * vec3(sin(a * .66), -.05, cos(a * .66)), t = m + .066 * s * vec3(sin(a * 1.16), -.16, cos(a * 1.16));
  tip = t;
  float d = min(length(e - k) - .0265 * s, length(e - m) - .0235 * s);                          // the joints, thicker than the bones
  d = smin(d, bone(e, k - vec3(-.004, 0, .15), k, .024, .024 * s), .012);
  d = smin(d, min(bone(e, k, m, .0225 * s, .0210 * s), bone(e, m, t, .0205 * s, .0150 * s)), .010); return d;
}
float gNail;
float fingers(vec3 p){
  gNail = 9.; float right = step(0., p.x); vec4 hand = right > .5 ? uHandA : uHandB;
  if (max(max(hand.x, hand.y), max(hand.z, hand.w)) < .01) return 9.;
  vec3 l = leafOf(p); vec3 e = vec3(${LEAF.toFixed(3)} - l.x, l.y - (right > .5 ? .012 : -.600), l.z); float d = 9.;
  float box = sdBox(e - vec3(.05, 0, 0), vec3(.16, .16, .24)); if (box > .1) return box;
  for (int i = ZERO; i < 4; i++) {
    float n = float(i), g = dot(hand, vec4(i == 0, i == 1, i == 2, i == 3)), s = i == 3 ? .84 : i == 1 ? 1.06 : 1.;
    vec3 q = e - vec3(0, .084 - .055 * n + .010 * sin(n * 2.4 + right * 3.), 0); q.y += q.x * (.10 * (n - 1.2) + .08 * right);
    d = min(d, finger(q, g, s)); vec3 c = q - tip - vec3(-.010, .004, .016); gNail = min(gNail, length(c * vec3(1., 1.35, 1.)));
  }
  return d;
}
int gId;                                                                                    // what map() found, for the material: 0 leaf, 1 frame, 2 chain, 3 finger
float map(vec3 p){
  vec4 d = vec4(leaf(leafOf(p), step(0., p.x)) * .86, frame(p), chain(p) * .9, fingers(p) * .9);
  float m = min(min(d.x, d.y), min(d.z, d.w)); gId = m == d.w ? 3 : m == d.z ? 2 : m == d.x ? 0 : 1; return m;
}
int hitId; float hitNail;                                                                   // the same, kept from the hit: map() is asked again for the shadow
Mat material(vec3 p, vec3 n){
  float side = step(0., p.x); vec3 l = leafOf(p), h = l - vec3(${HANDLE.toFixed(3)}, ${HANDLE_Y.toFixed(3)}, 0.), q = lockOf(p), c;
  bool leafy = hitId == 0, handle = leafy && abs(h.x) < .034 && abs(h.y) < .178 && l.z > .030, kick = leafy && l.z > .021 && l.y < -.648 && abs(l.x - .39) < .352;
  bool brass = hitId == 2 && abs(q.x) < .068 && q.y < -.068 && abs(q.z) < .03, metal = hitId == 2 || handle || kick;
  vec3 o = leafy || hitId == 3 ? l + side * 7. : p;                                            // wear stays on the leaf when it swings
  // Every surface draws on the same four noises, at its own scale: noise written out per surface is what makes this slow to compile.
  float g = fbm(o * (kick ? 24. : metal ? 14. : hitId == 3 ? 22. : 5.) + (brass ? 3. : 0.));
  float grit = vnoise(o * (metal ? 60. : hitId == 3 ? 44. : 85.)), fine = vnoise(vec3(o.x * 60., o.y * 9., side)), chips = vnoise(o * (metal ? 45. : 19.));
  if (metal) {
    float how = .22, rough = .40; c = vec3(.250, .245, .235);
    if (brass) {
      float key = min(length(q.xy + vec2(0, .120)) - .010, max(abs(q.x) - .004, abs(q.y + .136) - .014));
      c = vec3(.330, .215, .075) * (.75 + .25 * smoothstep(.3, .7, abs(fract(q.y * 62.) - .5) * 2.)) * (key < 0. && q.z > 0. ? .05 : 1.); how = .16;
    }
    if (handle) { c = vec3(.300, .300, .290); how = .10; }
    if (kick) { float sc = scratches(l.xy * vec2(1.6, 2.6)); c = vec3(.170, .172, .162) * (.7 + .5 * fine) * (1. + 1.3 * sc); rough -= .10 * sc; how = -.05 + .10 * smoothstep(-.80, -.88, l.y); }   // scraped by beds
    float r = smoothstep(.62 - how, .86 - how, g + .3 * grit);
    return Mat(mix(c, mix(vec3(.105, .040, .014), vec3(.040, .016, .008), chips), r), mix(rough, .85, r), mix(.85, .15, r), vec3(0));
  }
  if (hitId == 3) {                                                                             // weeks dead: grey-green, mottled, black at the ends
    c = mix(vec3(.150, .160, .118), vec3(.085, .070, .078), smoothstep(.40, .66, g));
    c = mix(c, vec3(.030, .022, .015), .75 * smoothstep(.45, .75, grit)); c = mix(c, vec3(.022, .016, .012), smoothstep(.020, .013, hitNail)); c = mix(c, vec3(.070, .018, .010), .7 * smoothstep(.030, .021, hitNail) * smoothstep(.013, .021, hitNail));
    return Mat(c, .52, 0., vec3(0));
  }
  if (p.z < -.2) {                                                                           // black; now and then a cheek and a socket go past
    vec2 k = (p.xy - vec2(uLurk.x, .16)) / vec2(.16, .27); float face = smoothstep(1., .35, length(k)) * uLurk.y;
    face *= 1. - .9 * smoothstep(.34, .16, length((k - vec2(.28, .22)) * vec2(1., 1.3))); face *= .55 + .6 * chips;
    return Mat(vec3(0), 1., 1., vec3(.060, .066, .048) * face);
  }
  if (!leafy) {                                                                               // the frame: institution green
    c = mix(vec3(.125, .135, .108), vec3(.072, .078, .062), smoothstep(.3, .7, g)) * (.8 + .3 * fine);
    float edge = smoothstep(.018, .0, .900 - abs(p.x)) + smoothstep(.02, .0, .925 - p.y) + smoothstep(.016, .0, abs(max(abs(p.x) - .806, p.y - .810)));
    float chip = smoothstep(.72, .78, .55 * chips + .3 * g + .28 * edge);
    return Mat(mix(c, vec3(.080, .038, .018), chip), mix(.55, .85, chip), 0., vec3(0));
  }
  // The leaves: hospital cream over green over steel.
  float ink = 0.; c = mix(vec3(.330, .322, .245), vec3(.225, .222, .165), smoothstep(.35, .7, g)) * (.88 + .16 * fine);
  float hand = exp(-dot(h.xy * vec2(1., .55), h.xy * vec2(1., .55)) * 34.), low = smoothstep(-.35, -.75, l.y), edge = smoothstep(.030, .0, min(${LEAF.toFixed(3)} - l.x, l.x)) + smoothstep(.05, .0, .797 - l.y);
  c = mix(c, vec3(.075, .062, .038), clamp(.55 * hand + .5 * low * (.4 + g) + .4 * edge * g, 0., .85));                 // years of hands, trolleys and mops
  c *= 1. - .35 * smoothstep(.62, .80, vnoise(vec3(o.x * 30., o.y * 1.7, 4.))) * smoothstep(.75, .1, l.y);
  float worn = .60 * chips + .28 * g + .16 * edge + .16 * hand + .10 * grit, chip = smoothstep(.69, .73, worn), rough = mix(.50, .80, chip);
  c = mix(mix(c, vec3(.080, .118, .078), chip), vec3(.085, .040, .020), smoothstep(.75, .78, worn));
  if (l.z > .0) {
    vec2 t = vec2((side * 2. - 1.) * (.80 - l.x), l.y); t += .0075 * vec2(vnoise(vec3(t * 15., 1.)) - .5, fine - .5);
    int w = int(side) + (t.y > .405 ? 0 : 2); float d = strokes(t, w);
    float brush = vnoise(vec3(t.x * 70. + t.y * 30., t.y * 70. - t.x * 30., 2.)), wide = .0200 + .005 * (chips - .5);
    ink = smoothstep(wide + .0035, wide - .0035, d + .010 * (brush - .5)) * smoothstep(.10, .30, brush + .55 * smoothstep(wide, .0, d) + .1);
    ink = max(ink, smoothstep(.0205, .0165, min(runs(t, int(side)), runs(t, int(side) + 2))));
    ink = max(ink, .35 * smoothstep(.060, .020, d) * step(.80, grit));                                                 // spatter
    c = mix(c, vec3(.0050, .0048, .0042), ink * .98); rough = mix(rough, .80, ink);
  }
  if (l.x > ${(LEAF - 0.004).toFixed(3)} || l.z < -.02) c *= .5;
  return Mat(c, rough, ink * .8, vec3(0));                                                    // "metal" kills the haze a flat black would still give back
}`, 2, { ground: false, keepLast: "hitId=gId;hitNail=gNail;" });
