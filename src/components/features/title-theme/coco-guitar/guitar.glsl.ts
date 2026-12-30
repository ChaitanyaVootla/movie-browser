import { litFragment } from "../kit";

/** Units: the canvas shows ±HALF_W by ±HALF_H; the guitar stands on FOOT and ends at HEAD. */
export const HALF_W = 0.78;
export const HALF_H = 1.32;
export const FOOT = -1.13;
export const HEAD = 1.2;
export const HOLE_Y = -0.27;
/** The strings' ends: spread, height and how far in front of the body's middle. */
export const BRIDGE = { y: -0.66, z: 0.142, width: 0.15 };
export const NUT = { y: 0.79, z: 0.128, width: 0.096 };

/** The white skull guitar: pearl lacquer gone to ivory, a mother-of-pearl edge, a sunburst rosette, gold frets, the head a skull whose teeth hold the strings. Scrollwork of our own. */
export const GUITAR_FRAGMENT = litFragment(`
float plan(vec2 p){ p.x *= p.x < 0. ? .985 : 1.; float a = length(p - vec2(0, -.715)) - .412, b = length(p - vec2(0, -.115)) - .305; return smin(a, b, .20) + .012 * smoothstep(.16, .0, abs(p.y + .36)); }
float slab(float d2, float z, float h, float r){ vec2 d = vec2(d2, abs(z) - h) + r; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - r; }
float box2(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float skull(vec2 p){ return smin(length((p - vec2(0, 1.062)) * vec2(1., 1.04)) - .140, box2(p, vec2(0, .872), vec2(.056, .080)) - .014, .060); }
float eyes(vec2 p){ vec2 q = vec2(abs(p.x) - .060, p.y - 1.045); q = rot2(.18) * q; return (length(q / vec2(.037, .050)) - 1.) * .037; }
float nose(vec2 p){ vec2 q = vec2(abs(p.x) - .009, p.y - .956); return max(length(q * vec2(1., .55)) - .0155, q.x - .011); }
vec3 headOf(vec3 p){ vec3 h = p - vec3(0, .80, .085); h.yz = rot2(.20) * h.yz; h.y += .80; return h; }
float map(vec3 p){
  float d2 = plan(p.xy), hole = length(p.xy - vec2(0, -.27)) - .112;
  float d = slab(d2, p.z, .100, .014);
  d = max(d, -max(hole, .02 - p.z));                                                                   // the sound hole
  d = min(d, sdRoundBox(p - vec3(0, -.66, .112), vec3(.165, .032, .017), .008));                         // bridge, and its bone saddle
  d = min(d, sdRoundBox(p - vec3(0, -.646, .131), vec3(.086, .006, .010), .003));
  float w = mix(.076, .062, clamp((p.y + .16) / .95, 0., 1.));
  d = min(d, sdRoundBox(p - vec3(0, .315, .100), vec3(w, .475, .020), .006));                            // fingerboard
  d = min(d, smax(length((p.xz - vec2(0, .082)) / vec2(1., .82)) - w, abs(p.y - .50) - .32, .02) * .9);   // neck
  d = min(d, sdRoundBox(p - vec3(0, .795, .112), vec3(.064, .008, .018), .003));                         // nut
  if (p.y < .72) return d;
  vec3 h = headOf(p);
  float face = skull(h.xy), brow = .012 * smoothstep(.05, .0, abs(eyes(h.xy))) + .010 * smoothstep(.10, .0, length((vec2(abs(h.x) - .088, h.y - .962)) * vec2(1., 1.5)));
  float head = slab(face, h.z, .036, .020) - brow * step(0., h.z);
  head = max(head, -max(min(eyes(h.xy), nose(h.xy)), .004 - h.z));                                       // sockets
  d = min(d, head * .85);
  float k = clamp(floor((h.y - 1.040) / .072 + .5), -1., 1.); vec3 t = vec3(abs(h.x), h.y - 1.040 - k * .072, h.z);
  d = min(d, max(length(t.yz) - .0085, t.x - .165));                                                      // gold rollers through the sockets, and their buttons
  return min(d, sdEllipsoid(t - vec3(.180, 0, 0), vec3(.024, .024, .013)));
}
// A curl of paint that thins into its middle.
float curl(vec2 p, vec2 at, float r, float dir, float turn){
  vec2 d = p - at; float l = length(d), v = (log(max(l, .001) / r) / .30 - atan(d.y, d.x) * dir - turn) / 6.2832;
  float hw = mix(.0045, .0125, l / r);
  float knob = smoothstep(.0035, -.0035, l - r * .20);
  return max(knob, smoothstep(hw + .0035, hw - .0035, abs(fract(v + .5) - .5) * 1.885 * l) * smoothstep(.002, -.002, l - r));
}
float leafC(vec2 p, vec2 at, float a, float s){ vec2 q = rot2(a) * (p - at) / s; return smoothstep(.004, -.004, (length(vec2(q.x, abs(q.y) + .55)) - 1.14) * s); }
float scrolls(vec2 p){
  vec2 q = vec2(abs(p.x), p.y); float c = 0.;
  if (p.y < -.71) {
    c = max(curl(q, vec2(.112, -.822), .072, 1., 2.2), curl(q, vec2(.232, -.800), .058, -1., .4));
    c = max(c, max(curl(q, vec2(.186, -.925), .062, -1., 2.6), curl(q, vec2(.080, -1.000), .046, 1., 1.0)));
    c = max(c, max(max(leafC(q, vec2(.302, -.790), .5, .032), leafC(q, vec2(.258, -.890), -.8, .030)), max(leafC(q, vec2(.146, -1.005), .3, .028), leafC(q, vec2(.045, -.770), .9, .026))));
    vec2 f = p - vec2(0, -.895); float a = atan(f.y, f.x), l = length(f);                                  // a marigold where the scrolls meet
    float two = max(smoothstep(.004, -.004, l - .054 * (.74 + .26 * abs(cos(a * 5.)))) * smoothstep(.026, .031, l) , smoothstep(.019, .015, l));
    c = max(c, two * (1. - .9 * smoothstep(.16, .06, abs(sin(a * 5.))) * step(.030, l)));
    c = max(c, smoothstep(.0105, .0065, min(length(q - vec2(.030, -.818)), min(length(q - vec2(.0, -.972)), length(q - vec2(.162, -.850))))));
  } else if (p.y > -.16) {
    c = max(curl(q, vec2(.150, -.020), .060, 1., .6), curl(q, vec2(.205, -.108), .044, -1., 2.4));
    c = max(c, max(leafC(q, vec2(.140, .068), 1.1, .026), leafC(q, vec2(.222, -.030), .2, .024)));
  }
  return c;
}
// Mother-of-pearl: every tile its own tint, turning with the eye.
vec3 pearl(vec2 cell, vec2 p, vec3 n){ float h = hash21(cell); vec3 t = .5 + .5 * cos(6.2832 * (h * 1.3 + vec3(.0, .28, .52)) + n.x * 7. + 2.5 * vnoise(vec3(p * 14., h * 9.))); return mix(vec3(.42, .41, .43), vec3(.30, .28, .32) + .30 * t, .62); }
Mat material(vec3 p, vec3 n){
  float d2 = plan(p.xy), g = fbm(p * 5.), r = length(p.xy - vec2(0, -.27));
  float fine = vnoise(vec3(p.x * 62., p.y * 5., 3.)), blotch = vnoise(p * 15.);
  float w = mix(.076, .062, clamp((p.y + .16) / .95, 0., 1.));
  vec3 gold = mix(vec3(.300, .150, .030), vec3(.620, .380, .100), .4 + .6 * g);
  vec3 bounce = vec3(1., .30, .035) * (.012 + .62 * pow(smoothstep(.05, -1.12, p.y), 1.6)) * (.75 - .35 * n.y);                   // the field of petals lights it from below
  // Lacquer: white once; ivory where it is thick, crazed all over, rubbed on the edges.
  vec3 white = mix(vec3(.470, .455, .430), vec3(.600, .605, .615), smoothstep(.22, .58, g));
  white *= 1. - .17 * smoothstep(.030, .0, abs(vnoise(vec3(p.x * 10., p.y * 24., 4.)) - .5));
  if (abs(p.x) < w + .002 && p.y > -.165 && p.y < .795 && p.z > .101) {                                            // pearl board, gold frets, gold dots
    float f = -log2(clamp((p.y + .66) / 1.455, .01, 1.)) * 12.;
    float fret = smoothstep(.095, .045, abs(f - floor(f + .5)) / (1. + f * .06)) * step(.3, f);
    vec3 c = pearl(vec2(floor(f + .5), 3.), p.xy, n) * (.80 + .25 * fine);
    float dot5 = 9.; for (int i = ZERO; i < 4; i++) { float k = i == 0 ? 4.5 : i == 1 ? 6.5 : i == 2 ? 8.5 : 11.5; dot5 = min(dot5, length((p.xy - vec2(0, 1.455 * exp2(-k / 12.) - .66)) * vec2(1., 1.15)) - .0165); }
    fret = max(fret, smoothstep(.003, -.003, dot5));
    return Mat(mix(c, gold, fret), mix(.38, .30, fret), fret * .7, bounce * c * .5);
  }
  if (p.y > .785) {
    if (p.y < .81 && p.z > .10 && abs(p.x) < .066) return Mat(vec3(.46, .41, .31), .40, 0., vec3(0.));                 // bone nut
    vec3 h = headOf(p); float face = skull(h.xy), ey = min(eyes(h.xy), nose(h.xy));
    if (face > .003) return Mat(gold, .24, .9, vec3(0.));
    if (ey < .001 && h.z > -.01) { bool roller = h.z > .004 - .001 && abs(fract((h.y - 1.040) / .072 + .5) - .5) * .072 < .0095 && eyes(h.xy) < 0.; return Mat(roller ? gold : vec3(.012, .010, .014), roller ? .3 : .9, roller ? .9 : 0., vec3(0.)); }
    vec3 c = white;
    float x = abs(h.x), teeth = smoothstep(.0050, .0022, abs(fract(h.x / .0235 + .5) - .5) * .0235) * step(.812, h.y) * step(h.y, .892) * step(x, .062);
    teeth = max(teeth, smoothstep(.0050, .0022, abs(h.y - .852 - .010 * cos(h.x * 26.))) * step(x, .068));
    teeth = max(teeth, .8 * smoothstep(.0045, .0020, abs(h.y - .894 - .008 * cos(h.x * 26.))) * step(x, .060));
    float ring = smoothstep(.0045, .0015, abs(eyes(h.xy) - .014));
    float brow = max(curl(vec2(x, h.y), vec2(.062, 1.137), .028, 1., 1.4), leafC(vec2(x, h.y), vec2(.0, 1.140), 1.57, .026));
    float cheek = smoothstep(.030, .0, length((vec2(x, h.y) - vec2(.092, .930)) * vec2(1., .7)));
    c = mix(c, vec3(.030, .035, .060), max(max(teeth, brow), ring * .8) * .92 * step(0., h.z));
    c = mix(c, vec3(.200, .170, .150), cheek * .7);
    if (abs(h.x - .0118) < .010 && h.y > .856 && h.y < .890 && h.z > 0.) return Mat(gold * 1.15, .22, .9, vec3(0.));      // and the gold tooth
    c = mix(c, vec3(.190, .120, .065), smoothstep(.62, .74, g * .6 + .3 * smoothstep(-.018, .0, face) + .25 * blotch));
    return Mat(c, .34, 0., bounce * c * .3);
  }
  if (abs(p.x) < .172 && abs(p.y + .66) < .036 && p.z > .098) {
    bool bone = p.z > .124 && abs(p.y + .646) < .010;
    return Mat(bone ? vec3(.50, .45, .34) : mix(vec3(.170, .075, .040), vec3(.340, .175, .105), fine), bone ? .4 : .5, 0., bounce * .12);
  }
  if (r < .125 && p.z < .085 && p.z > -.09 && d2 < -.1) return Mat(vec3(.020, .011, .007), .8, 0., vec3(0.));                  // the dark inside
  float along = p.y < -.42 ? atan(p.x, -p.y - .715) * .41 : 2. + atan(p.x, p.y + .115) * .30;
  if (p.z < .084 || d2 > -.004) {                                                                                    // sides: ash-white blocks between two gold lines
    float tile = floor(along / .085), seam = smoothstep(.05, .0, abs(fract(along / .085) - .5) - .45);
    vec3 c = mix(vec3(.250, .225, .205), vec3(.430, .405, .385), hash21(vec2(tile, 2.)) * .6 + .4 * vnoise(vec3(p.y * 5., p.x * 5., p.z * 60.)));
    c = mix(vec3(.110, .080, .055), c, seam);
    float line = smoothstep(.007, .004, abs(abs(p.z) - .066));
    return Mat(mix(c, gold, line), mix(.42, .28, line), line * .7, bounce * c * 1.2);
  }
  vec3 c = white; float rough = .30, metal = 0.;
  float sc = scrolls(p.xy) * (1. - .85 * smoothstep(.60, .70, .5 * fine + .5 * blotch));
  c = mix(c, mix(vec3(.022, .028, .058), vec3(.060, .085, .130), blotch), sc);
  float a = atan(p.y + .27, p.x), pa = abs(fract(a / 6.2832 * 14. + .5) - .5), pr = (r - .124) / .062;                      // sunburst rosette
  if (pr > -.1 && pr < 1.15) {
    vec3 tile = pearl(vec2(floor(a / 6.2832 * 14.), 7.), p.xy, n);
    float ray = smoothstep(.03, -.03, pa - .46 * (1. - pr)) * step(0., pr), rim = smoothstep(.0050, .0025, abs(r - .188)) + smoothstep(.0055, .003, abs(r - .122));
    c = mix(tile, gold * .9, clamp(ray + rim, 0., 1.)); c = mix(c, vec3(.05, .04, .04), smoothstep(.0045, .002, abs(r - .195)));
    metal = .5 * clamp(ray + rim, 0., 1.);
  }
  float in1 = smoothstep(-.058, -.054, d2), edge1 = smoothstep(.0045, .002, abs(d2 + .058)) + smoothstep(.0045, .002, abs(d2 + .010));   // the pearl edge, set in chevrons
  float slant = along / .062 + (d2 + .034) * (mod(floor(along / .062), 2.) > .5 ? 9. : -9.);
  c = mix(c, pearl(vec2(floor(slant), floor((d2 + .034) * 40.)), p.xy, n) * (.55 + .45 * smoothstep(.0, .10, abs(fract(slant) - .5) * 2. * .5)), in1);
  c = mix(c, gold * .7, clamp(edge1, 0., 1.));
  float strumWear = smoothstep(.13, .02, length((p.xy - vec2(.165, -.40)) * vec2(1., .62)));
  float bare = strumWear * .33 + g * .55 + .30 * blotch + .25 * smoothstep(-.012, .0, d2);
  c = mix(c, mix(vec3(.200, .110, .050), vec3(.380, .240, .130), fine), smoothstep(.72, .80, bare));
  c = mix(c, vec3(.300, .235, .160), .45 * smoothstep(.50, .72, bare));
  c = mix(c, vec3(.170, .120, .080), scratches(p.xy * vec2(2.2, 2.6) + 3.) * .35);
  c *= 1. - .40 * smoothstep(.075, .0, abs(p.y + .675)) * step(abs(p.x), .19);
  return Mat(c, mix(rough, .62, smoothstep(.72, .8, bare)), metal, bounce * c);
}`);
