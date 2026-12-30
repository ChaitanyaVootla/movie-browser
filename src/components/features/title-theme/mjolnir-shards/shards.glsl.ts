import { litFragment } from "../kit";
import { HEAD_Y, SEEDS } from "./pieces";

const f = (n: number) => n.toFixed(3);
const seeds = SEEDS.map((s) => `vec3(${s.map(f).join(",")})`).join(",");
const N = SEEDS.length;

/** Shared by both: which piece, where its middle is, light in the breaks, lightning beside it. */
const COMMON = `
uniform float uPiece; uniform vec3 uOff; uniform float uGlow; uniform vec3 uArcP; uniform float uArcI; uniform float uSeed;
vec3 bolt(vec3 o, vec3 n, float gloss){                                             // the arc as a small lamp beside it
  vec3 l = uArcP - o; float d2 = dot(l, l); l /= sqrt(d2) + 1e-4;
  return vec3(.5, .7, 1.) * uArcI * (max(dot(n, l), 0.) * .5 + gloss * pow(max(dot(n, l), 0.), 9.)) / (.05 + 3.2 * d2);
}
// Broken cast metal: coarse dull grain with a few flat bright grains, and what is left of the lightning in it.
Mat torn(vec3 p, vec3 o, vec3 n, float glow){
  float v[5]; v[0] = 11.; v[1] = 29.; v[2] = 4.3; v[3] = 43.; v[4] = 5.5;
  for (int i = ZERO; i < 5; i++) v[i] = vnoise(p * v[i] + v[i]);                       // one call in a loop compiles faster than five
  float a = v[0], b = v[1], c = v[2];
  vec3 k = mix(vec3(.022, .022, .024), vec3(.105, .102, .104), smoothstep(.3, .72, a * .45 + b * .35 + c * .25));
  float grain = step(.8, v[3]);
  k = mix(k, vec3(.4, .41, .43), grain * .6);
  float vein = smoothstep(.04, .0, abs(v[4] - .5)) * smoothstep(.45, .7, c);
  return Mat(k, mix(.82, .4, grain), .25, vec3(.16, .48, 1.) * glow * (.01 + 1.5 * vein + .8 * glow * (1. - a)) + k * bolt(o, n, 1.) * 2.4);
}
`;

/**
 * A piece of the head: a forged block with tapering ends, an engraved border and a plaited band near each
 * end, cut into cells (seed `uPiece`) whose walls are rough torn metal.
 */
export const HEAD_FRAGMENT = litFragment(`${COMMON}
const vec3 S[${N}] = vec3[](${seeds});
const vec3 HB = vec3(.65, .405, .405);
float block(vec3 p){
  vec3 q = abs(p) - HB; float yz = max(q.y, q.z);
  float d = max(q.x, max(yz, (q.y + q.z + .085) * .7071));                      // the long edges
  d = max(d, dot(vec2(yz + .1, q.x), vec2(.8192, .5736)));                       // the ends taper in
  return max(d, dot(q + vec3(0., .1, .1), vec3(.5774)));
}
// How deep the engraving is here: 0 = flush, 1 = the floor of the cut.
float carve(vec3 p){
  vec3 a = abs(p) / HB;
  if (a.x > max(a.y, a.z)) return smoothstep(.014, .004, abs(max(abs(p.y), abs(p.z)) - .215)) * .8;
  float u = abs(p.x), v = a.y > a.z ? p.z : p.y;
  float line = smoothstep(.012, .003, abs(max(u - .29, abs(v) - .27)));            // a border round the middle
  float w = u - .425, band = smoothstep(.078, .066, abs(w)) * smoothstep(.33, .318, abs(v));
  float k = v * 23., s = .036 * sin(k), c = cos(k);
  vec2 e = abs(vec2(w - s, w + s)), th = vec2(.0165 + .004 * abs(c));
  vec2 st = smoothstep(th, th - .007, e) * mix(vec2(1.), smoothstep(th, th + .009, e.yx), step(vec2(c, -c), vec2(0.)));
  return max(line * .8, band * (1. - max(st.x, st.y)));
}
float gWall, gSkin, gCut;                                                          // what the last map() call saw: material() runs right after the normal, so it need not ask again
float skinD(vec3 p, float d, float n, float ding){                                            // hammered faces, dings on the edges, the engraving
  float edge = smoothstep(.0, .06, .06 - HB.y + min(abs(p.y), abs(p.z)) + .02);
  return d + .009 * (n - .5) + .013 * (gCut = carve(p)) + smoothstep(.66, .86, ding) * (.005 + .02 * edge);
}
float walls(vec3 p, float t, float g){                                             // distance to the walls of its cell (negative inside)
  int me = int(uPiece + .5); float m = -9.;
  for (int j = ZERO; j < ${N}; j++) { vec3 a = S[me], b = S[j]; if (j != me) m = max(m, dot(p - .5 * (a + b), normalize(b - a + 1e-5)) + (j > me ? t : -t)); }
  return m + g + .004;
}
float map(vec3 o){
  vec3 h = o - uOff - vec3(0., ${f(HEAD_Y)}, 0.);
  float b = block(h); if (b > .1) return b - .03;
  vec4 w = vec4(0.); float ding = 0.;
  for (int i = ZERO; i < 5; i++) { float f = i == 0 ? 2.7 : i == 1 ? 7.3 : i == 2 ? 5. : i == 3 ? 25. : 6.2, v = vnoise(h * f + f); w += v * vec4(i == 0, i == 1, i == 2, i == 3); ding = v; }
  gCut = 0.; gSkin = b > -.05 ? skinD(h, b, w.x, ding) : b;
  gWall = walls(h, (w.x - .5) * .22 + (w.y - .5) * .08, abs(fract(w.z * 2.6) - .5) * .06 + (w.w - .5) * .024 - .015);
  return smax(gSkin, gWall, .012);
}
Mat material(vec3 o, vec3 n){
  vec3 h = o - uOff - vec3(0., ${f(HEAD_Y)}, 0.);
  float wall = gWall, skin = gSkin;
  if (skin < -.012) return torn(h, o, n, uGlow);
  // Uru: dark, a little blue, dull where grime sits, knocked bright on the edges.
  float g = fbm(h * 5.), fine = vnoise(h * 41.), cut = gCut * smoothstep(-.03, -.004, skin);
  vec3 q = abs(h) - HB; float a1 = max(q.x, max(q.y, q.z)), two = q.x + q.y + q.z - a1 - min(q.x, min(q.y, q.z));
  float edge = smoothstep(-.13, -.03, two), chipped = smoothstep(-.03, -.004, wall);
  float wear = clamp(edge * smoothstep(.38, .7, g + .25 * fine) + chipped * .85 + smoothstep(.8, .9, fine) * .15, 0., 1.) * (1. - cut);
  vec2 face = abs(n.y) > .6 ? h.xz : abs(n.z) > .6 ? h.xy : h.zy;
  float scr = scratches(face * 1.7 + 3.), grime = smoothstep(.42, .72, fbm(h * 2.6 + 13.));
  vec3 c = mix(vec3(.19, .2, .225), vec3(.27, .28, .305), g);
  c = mix(c, vec3(.075, .07, .066), grime * .72); c = mix(c, vec3(.36, .375, .4), wear * .8 + scr * .22 * (1. - grime));
  c *= 1. - .84 * cut;
  float rough = clamp(.5 + .22 * (g - .5) + .2 * grime - .04 * wear + .3 * cut - .1 * scr, .2, .9);
  float seam = exp(-abs(wall) * 70.) + .22 * exp(-abs(wall) * 13.);
  return Mat(c, rough, .62, vec3(.22, .55, 1.) * uGlow * uGlow * seam * 1.6 + c * bolt(o, n, 1.) * 1.7);
}`);

/** The handle: `uPiece` 0 = the stub with the collar (moves with the head's piece 0), 1 = the grip with pommel and strap. No noise in the shape: it is asked for many times a pixel and compiles slowly. */
export const GRIP_FRAGMENT = litFragment(`${COMMON}
float cylY(vec3 p, float r, float h, float ch){ vec2 q = vec2(length(p.xz) - r, abs(p.y) - h); return max(max(q.x, q.y), (q.x + q.y + ch) * .7071); }
float wrapH(vec3 p){ float t = fract(p.y * 10.5 + atan(p.z, p.x) / 6.2832); return smoothstep(0., .16, t) * (1. - .55 * t); }
float shaft(vec3 p){                                                             // leather, wound on the bias
  float r = length(p.xz);
  return r > .16 ? r - .1 : (r - .074 - .011 * wrapH(p) - .005 * (.5 * sin(p.y * 23. + p.x * 19.) * sin(p.z * 27. - p.y * 9.))) * .8;
}
float snap(vec3 p){ return dot(p - vec3(0., -.36, 0.), vec3(.42, .9, .12)) + .034 * sin(p.x * 57. + p.y * 9.) + .026 * sin(p.z * 71. - p.x * 33.) + .014 * sin((p.x + p.z) * 143.); }
float strap(vec3 p){                                                              // a worn loop of leather, not quite closed on itself
  vec3 s = p - vec3(.03, -1.26, .01); s.x += .09 * s.y + .02 * sin(s.y * 14.); s.x *= 1.75 + s.y * 1.6;
  return length(max(vec2(abs(length(s.xy) - .175) - .01, abs(s.z) - .03), 0.)) * .6 - .005;
}
float map(vec3 o){
  vec3 p = o - uOff;
  float d = shaft(p), s = snap(p);
  if (uPiece < .5) return min(max(d, max(-s, p.y - .1)), min(cylY(p - vec3(0., -.015, 0.), .13, .034, .02), cylY(p - vec3(0., -.075, 0.), .1, .018, .012)));
  d = max(d, max(s + .01, -1.02 - p.y));
  d = min(d, min(max(cylY(p - vec3(0., -1.03, 0.), .118, .055, .035), -cylY(p - vec3(0., -1.002, 0.), .2, .006, 0.)), cylY(p - vec3(0., -.955, 0.), .098, .014, .01)));
  return min(d, strap(p));
}
Mat material(vec3 o, vec3 n){
  vec3 p = o - uOff;
  float r = length(p.xz), s = snap(p), g = fbm(p * 5.), fine = vnoise(p * 41.); bool loop = uPiece > .5 && p.y < -1.09;
  if (!loop && abs(s) < .03 && r < .072) return torn(p, o, n, uGlow);
  if (!loop && r > .09 && (p.y > -.1 || p.y < -.93)) {
    float grime = smoothstep(.4, .7, fbm(p * 7. + 3.));
    vec3 c = mix(vec3(.27, .28, .3), vec3(.07, .066, .06), grime * .8);
    return Mat(mix(c, vec3(.5), smoothstep(.66, .8, fine) * .5), .42 + .2 * grime, .7, c * bolt(o, n, 1.) * 1.7);
  }
  float seam = loop ? 0. : 1. - wrapH(p);
  vec3 c = mix(vec3(.05, .027, .016), vec3(.15, .08, .043), g);
  c = mix(c, vec3(.21, .135, .085), smoothstep(.5, .75, fbm(p * 11. + 3.)) * .6 * (1. - seam));         // dry, rubbed leather
  c *= (1. - .75 * smoothstep(.45, 1., seam)) * (.72 + .5 * fine);
  return Mat(c, .62, 0., c * bolt(o, n, .2) * 2.);
}`);


/** A splinter of metal; `uPiece` is its seed, `uSeed` its size. */
export const SPLINTER_FRAGMENT = litFragment(`${COMMON}
float splinter(vec3 p){
  vec3 s = vec3(hash31(vec3(uPiece, 1., 2.)), hash31(vec3(uPiece, 5., 3.)), hash31(vec3(uPiece, 7., 11.))), q = p / uSeed;
  float d = sdBox(q, vec3(.35, .8, .3) * (.6 + .6 * s));
  d = max(d, max(dot(q, normalize(s - .5)) - .22, dot(q, normalize(s.zxy - vec3(.3, .7, .5))) - .26));
  return (d + (vnoise(q * 3.) - .5) * .3 + (vnoise(q * 9.) - .5) * .08) * uSeed * .8;
}
float map(vec3 o){ return splinter(o - uOff); }
Mat material(vec3 o, vec3 n){ return torn(o - uOff + uPiece, o, n, uGlow * .3); }`);
