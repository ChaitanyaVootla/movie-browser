import { litFragment } from "../kit";

/** Half width, half height, half depth of the box, and the card's thickness (shared with the raindrops). */
export const BOX = { w: 0.8, h: 0.55, d: 0.66, t: 0.042 } as const;
/** Damp spots kept on the lid; the oldest dries as a new one lands. */
export const SPOTS = 11;

/** Where raindrop `i` lands on the lid (object x, z). The shader has the same formula. */
export function spotAt(i: number): { x: number; z: number } {
  const f = (v: number) => v - Math.floor(v);
  return { x: (f(i * 0.6180339 + 0.21) * 2 - 1) * BOX.w * 0.86, z: (f(i * 0.7548776 + 0.43) * 2 - 1) * BOX.d * 0.82 };
}

/**
 * A small corrugated box: four flaps, brown tape, a crushed corner, courier scuffs, a torn-off label, a stain that
 * came through at one bottom corner. uLift = the right flap's angle, uCut = how far the blade has run, uRain = drops landed so far.
 */
export const BOX_FRAGMENT = litFragment(`
uniform float uLift, uCut, uRain;
const float W=${BOX.w.toFixed(3)}, H=${BOX.h.toFixed(3)}, D=${BOX.d.toFixed(3)}, T=${BOX.t.toFixed(3)}, TAPE=.135;
vec3 warp(vec3 p){                                                                    // carried, stacked, dropped once
  float up = clamp(p.y / H, -1., 1.);
  p.xz *= 1. - .026 * (1. - up * up);                                                 // the walls bow out
  p.x += .018 * p.y + .008 * sin(p.z * 3.);
  vec3 c = p - vec3(-W, H, D); p += vec3(-.045, .05, .045) * exp(-dot(c, c) / .012);     // crushed corner
  c = p - vec3(W, -H * .2, D); p.x += .03 * exp(-dot(c, c) / .06);
  return p;
}
vec3 hinge(vec3 p){ vec2 q = p.xy - vec2(W - .012, H); q = rot2(-uLift) * q; return vec3(q + vec2(W - .012, H), p.z); }  // the lifting flap, as if shut
float lidL(vec3 p){ float sag = .010 * (p.x + W) * (1. - p.z * p.z); return sdRoundBox(p - vec3(-W * .5 - .001, H + T * .5 - sag, .0), vec3(W * .5 - .002, T * .5, D - .004), .010); }
float lidR(vec3 q){ return sdRoundBox(q - vec3(W * .5 + .001, H + T * .5, .0), vec3(W * .5 - .003, T * .5, D - .006), .010); }
float inner(vec3 p){ return min(sdBox(p - vec3(0, H - T * .55, D - .19), vec3(W - .05, T * .45, .18)), sdBox(p - vec3(0, H - T * .55, -D + .19), vec3(W - .05, T * .45, .18))); }
float walls(vec3 p){ return max(sdRoundBox(p, vec3(W, H + .004, D), .022), -sdBox(p - vec3(0, .2, 0), vec3(W - T, H + .2 - T, D - T))); }
float folds(vec3 p){ vec3 q = vec3(abs(p.x) - W + .024, p.y - H - .004, p.z); return sdRoundBox(q, vec3(.024, T - .006, D - .006), .02); }  // the lid is the wall, bent over
float tapeTop(vec3 p){ float e = TAPE + .004 * sin(p.z * 21.) ; return smoothstep(e + .004, e - .004, abs(p.x + .012 * p.z)); }
float tapeFront(vec3 p){ float end = H - .361 + .006 * sin(p.x * 61.) + .004 * sin(p.x * 133. + 1.); return smoothstep(TAPE + .004, TAPE - .004, abs(p.x + .010)) * smoothstep(end - .004, end + .004, p.y); }
// Walls, left and lifted flap, what is under them: from the last call of \`map\`, and where the ray met the box, for \`material\`.
vec4 now, meet;
float map(vec3 p0){
  float far = sdBox(p0 - vec3(0, .3, 0), vec3(W + .1, H + .72, D + .1)); if (far > .35) return far;
  vec3 p = warp(p0), q = hinge(p);
  float a = walls(p), l = lidL(p), r = lidR(q), in_ = inner(p), d = min(min(a, in_), min(min(l, folds(p)), r)); now = vec4(a, l, r, in_);
  if (d < .06) {
    float tape = max(l < r ? tapeTop(p) * step(l, a) : tapeTop(q) * step(r, a), tapeFront(p) * step(D - .03, p.z));
    float g = vnoise(p * vec3(17., 11., 13.));                                          // one noise for both: map() is inlined six times
    d += .0065 * (.5 + .5 * sin(p.x * 4.1 + 1.3 * sin(p.y * 5.3)) * sin(p.z * 4.7 + p.y * 3.1) - .5) + .0026 * (g - .5) - .006 * tape * (.6 + .8 * g);
  }
  return d;
}
float spot(vec2 q){                                                                   // rain soaking in
  float s = 0., n = ${SPOTS}.;
  for (int j = ZERO; j < ${SPOTS}; j++) {
    float k = float(j), i = floor(uRain) - k; if (i < 0.) break;
    float age = uRain - i;
    vec2 at = (fract(vec2(i * .6180339 + .21, i * .7548776 + .43)) * 2. - 1.) * vec2(W * .86, D * .82);
    float r = (.035 + .055 * hash21(vec2(i, 3.))) * (.45 + .55 * smoothstep(0., 1.4, age)) ;
    float e = length(q - at) + .018 * (vnoise(vec3(q * 24., i)) - .5);
    s = max(s, smoothstep(r + .012, r - .014, e) * (1. - smoothstep(n - 4., n, age)));
  }
  return s;
}
Mat material(vec3 p0, vec3 n0){
  vec3 p = warp(p0), q = hinge(p), n = n0;
  float a = meet.x, l = meet.y, r = meet.z, in_ = meet.w; bool lifted = r < min(min(a, l), in_) + .002;
  if (lifted) { p = q; n = vec3(rot2(-uLift) * n0.xy, n0.z); }
  bool lid = lifted || l < min(a, in_) + .002, top = lid && n.y > .5, under = lid && n.y < -.5, edge = lid && !top && !under;
  bool inside = !lid && (in_ < a || (max(abs(p.x) - W, abs(p.z) - D) < -.02));
  bool front = !lid && n.z > .6, side = !lid && abs(n.x) > .6;
  if (inside) { float lip = smoothstep(H - .07, H - .01, p.y); lip *= smoothstep(-.02, .10, min(abs(p.z) - .30, 1.) + .0) ; return Mat(vec3(.046, .025, .012) * lip * lip, 1., 0., vec3(0.)); }
  vec2 uv = top || under ? p.xz : (front ? p.xy : p.zy);
  float fib = vnoise(vec3(uv * vec2(9., 70.), 2.)), blot = fbm(vec3(uv * 2.3, 5.)), fine = fbm(vec3(uv * 11., 9.));
  vec3 kraft = mix(vec3(.215, .124, .056), vec3(.300, .182, .090), blot * .5 + .15 + fib * .3);
  float flute = sin((top || under ? p.z : (front ? p.x : p.z)) * 150.); kraft *= 1. + .035 * flute;
  float rough = .92;
  // Rubbed edges and corners: the brown skin is gone, pale fibres show.
  vec3 e = vec3(W, H + T, D) - abs(p); float ed = min(max(e.x, e.y), min(max(e.y, e.z), max(e.x, e.z)));
  float worn = smoothstep(.075, .0, ed + .07 * (fine - .45)); kraft = mix(kraft, vec3(.40, .285, .175), worn * .62);
  // Dirt from hands and van floors.
  float dirt = smoothstep(.52, .80, fbm(vec3(uv * vec2(4.1, 6.6), 21.))); kraft *= 1. - .34 * dirt;
  float pulp = vnoise(vec3(uv * vec2(54., 44.), 8.)); kraft *= .90 + .20 * pulp;                    // the pulp: specks and fibres
  kraft = mix(kraft, vec3(.10, .055, .028), .32 * smoothstep(.84, .94, pulp));
  kraft *= 1. - .5 * smoothstep(-H + .22, -H, p.y + .1 * (blot - .5));
  if (front) {
    float crease = smoothstep(.010, .0, abs(uv.y - .33 - (uv.x + W) * .62 + .02 * sin(uv.x * 14.))) * smoothstep(-.33, -.5, uv.x);
    float strap = smoothstep(.014, .0, abs(uv.y + .10 + .012 * sin(uv.x * 5.))) * smoothstep(.25, .6, vnoise(vec3(uv.x * 6., 1., 1.)));
    kraft = mix(kraft, vec3(.40, .29, .18), max(crease * .7, strap * .35));
    float scr = scratches(uv * .8 + 3.) * smoothstep(.45, .7, fbm(vec3(uv * 3., 31.))); kraft = mix(kraft, vec3(.42, .31, .2), scr * .5);
    // Where a label was torn off: the skin went with it, paper stayed in ragged islands.
    vec2 lb = abs(uv - vec2(.42, -.16)) - vec2(.245, .165); float ins = -max(lb.x, lb.y), rag = fbm(vec3(uv * vec2(7., 11.), 4.)) - .5;
    float on = smoothstep(.0, .008, ins + .035 * rag - .006), paper = on * smoothstep(.03, .05, .5 * (uv.x - .30) + .34 * rag + .22 * (uv.y + .16) + .10 * smoothstep(.05, .0, ins));
    kraft = mix(kraft, vec3(.35, .235, .135) * (.85 + .3 * fib), on * .6); kraft = mix(kraft, vec3(.46, .42, .35) * (.72 + .5 * fine), paper * .9);
  }
  if (edge) { kraft = abs(n.z) > .5 ? mix(vec3(.10, .055, .026), vec3(.27, .17, .09), .5 + .10 * sin(p.x * 150.) + .5 * (vnoise(vec3(p.x * 13., 0., 1.)) - .5)) : kraft * .92; }
  if (under) { kraft *= .8; }
  // The stain: it came through from inside, dried at the rim, still wet at the heart.
  vec3 c = (p - vec3(-W + .05, -H - .02, D)) * vec3(.9, .95, .9); float reach = length(c) + .30 * (fbm(p * vec3(4., 2.6, 4.)) - .5) + .05 * (fine - .5) - .045 * vnoise(vec3((front ? p.x : p.z) * 22., p.y * 2., 2.));
  float st = lid ? 0. : smoothstep(.50, .40, reach), tide = lid ? 0. : smoothstep(.055, .0, abs(reach - .47)), heart = lid ? 0. : smoothstep(.40, .16, reach);
  kraft = mix(kraft, vec3(.052, .018, .011) * (.75 + .5 * fib), st * .84); kraft = mix(kraft, vec3(.026, .009, .006), tide * .7); kraft = mix(kraft, vec3(.015, .0035, .003), heart * .9);
  rough = mix(rough, .34, heart);
  kraft *= mix(1., .66, smoothstep(-.45, .85, p.x) * (top ? .55 : 1.));                     // the lamp is on the left and close
  // Rain.
  float w = 0.;
  if (top) w = spot(p.xz);
  else if (!under && !edge) {                                                          // soaks down from the lid's edge: a crooked tide line and a few thin runs
    float u = front ? p.x : p.z + 7., drop = H - p.y, h = hash21(vec2(floor(u * 4.2), 7.));
    float line = .05 + .17 * pow(vnoise(vec3(u * 3.4, 1., 2.)), 2.) + .05 * vnoise(vec3(u * 17., 4., 2.)); w = .75 * smoothstep(line + .012, line - .012, drop);
    float dx = abs(fract(u * 4.2) - .5 + .07 * sin(p.y * 11. + h * 30.)) / 4.2, len = .16 + .6 * h * h; w = max(w, step(.5, h) * .6 * smoothstep(.012, .004, dx) * smoothstep(len, len - .05, drop));
  }
  kraft *= 1. - .46 * w; rough = mix(rough, .42, w * .8);
  vec3 glow = vec3(0.);
  // Brown tape, wrinkled, dust along its edges; the cut runs down its middle.
  float tp = top ? tapeTop(p) : (front ? tapeFront(p) : 0.);
  if (tp > 0.) {
    float wr = ridged(vec3(p.x * 9., (top ? p.z : p.y) * 3.2, 2.)), air = smoothstep(.58, .75, fbm(vec3(uv * 7., 40.)));
    vec3 tcol = mix(vec3(.105, .056, .024), vec3(.175, .105, .052), air); tcol = mix(tcol, vec3(.22, .16, .1), smoothstep(TAPE - .03, TAPE, abs(p.x + .01)) * fine * .9);
    kraft = mix(kraft, tcol, tp); rough = mix(rough, mix(.20, .42, wr * .7 + air * .3), tp);
    glow += tp * (top ? vec3(.030, .038, .034) : vec3(.030, .021, .013)) * smoothstep(.35, .95, wr) * (1. - w * .5);   // the sky and the lamp in its creases
  }
  if (top) {
    float z = D - uCut * 2. * D, seam = smoothstep(.013, .004, abs(p.x)); float done = smoothstep(z - .01, z + .01, p.z) * step(.001, uCut);
    kraft = mix(kraft, vec3(.006, .003, .002), seam * mix(1. - tp, 1., done));
    if (uCut > 0. && uCut < 1.) glow += vec3(1.5, 1.3, 1.) * exp(-pow(p.x / .009, 2.)) * smoothstep(z - .012, z + .004, p.z) * smoothstep(z + .42, z, p.z);   // the light runs along the blade
  }
  return Mat(kraft, rough, 0., glow);
}`, 2, { keep: "meet=now;" });
