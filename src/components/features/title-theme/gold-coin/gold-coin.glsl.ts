import { GLSL_COMMON } from "../kit";
import { HALF } from "./motion";

/** Camera pitch: a coin on a bar top, seen by somebody standing at it. */
export const PITCH = 0.74;

/**
 * One heavy gold coin on wet black stone at night. The coin is a traced cylinder; its relief (ours: a
 * sitting dog in laurel, on the back a pencil) is a height field that bends the normal and holds the dirt.
 * Everything it shows is a reflection, so the lights are real ones at real distances: a warm window,
 * the teal smoke he walks out of. The wet stone mirrors the coin.
 * World: radius 1, floor y = 0, orthographic; uOrigin = where (0,0,0) falls in device px.
 */
export const GOLD_COIN_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uOrigin; uniform float uTime, uFine, uUnit, uY, uWet, uFloor; uniform mat3 uM; uniform vec4 uRing;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float H = ${HALF.toFixed(4)};
// ---- the relief, 0..1 ----
float dome(vec2 p, vec2 c, vec2 r, float a){ vec2 q = rot2(a) * (p - c) / r; return pow(max(1. - dot(q, q), 0.), .74); }
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.), d = length(pa - ba * h) / mix(ra, rb, h); return pow(max(1. - d * d, 0.), .74); }
float dog(vec2 p){                                                            // a young hound, sitting, looking left
  p = p / 1.12 + vec2(.015, .005);
  float h = .62 * limb(p, vec2(.10, -.14), vec2(-.05, .10), .215, .145);
  h = smax(h, .72 * dome(p, vec2(-.095, .03), vec2(.115, .17), .1), .10);
  h = max(h, .92 * dome(p, vec2(.145, -.215), vec2(.205, .195), .25));                                     // haunch
  h = max(h, .40 * limb(p, vec2(-.02, -.06), vec2(-.045, -.385), .050, .036));
  h = max(h, .74 * limb(p, vec2(-.115, -.02), vec2(-.125, -.375), .060, .040));
  h = max(h, .62 * dome(p, vec2(-.160, -.395), vec2(.078, .034), 0.)); h = max(h, .70 * dome(p, vec2(.045, -.395), vec2(.150, .038), 0.));
  h = max(h, .50 * limb(p, vec2(.30, -.345), vec2(.405, -.23), .040, .036)); h = max(h, .50 * limb(p, vec2(.405, -.23), vec2(.385, -.09), .036, .018));
  h = smax(h, .74 * limb(p, vec2(-.045, .10), vec2(-.085, .27), .135, .105), .12);
  float head = smax(.92 * dome(p, vec2(-.105, .335), vec2(.128, .122), 0.), .80 * limb(p, vec2(-.175, .300), vec2(-.268, .285), .072, .060), .06);
  h = max(h, head); h = max(h, .95 * dome(p, vec2(-.322, .312), vec2(.026, .024), 0.));
  h -= .50 * dome(p, vec2(-.176, .362), vec2(.021, .018), .3) + .26 * limb(p, vec2(-.318, .258), vec2(-.215, .252), .010, .010);
  float ear = dome(p, vec2(-.022, .262), vec2(.070, .150), -.20), gap = dome(p, vec2(-.024, .262), vec2(.092, .172), -.20);
  h = mix(h * (1. - .16 * smoothstep(.0, .5, gap)), .52 + .42 * ear, smoothstep(.0, .6, ear));
  return max(max(h - .07, 0.) * 1.06, .30 * limb(p, vec2(-.35, -.437), vec2(.42, -.437), .013, .013));
}
float pencil(vec2 p){                                                         // he has one, too
  p = rot2(.42) * p; float x = abs(p.x), w = .078, top = smoothstep(w, w - .008, x);
  float body = (x < .031 ? .92 : mix(.80, .30, (x - .031) / (w - .031))) * top * step(-.235, p.y) * step(p.y, .315);
  float k = (p.y + .505) / .27, cone = step(-.505, p.y) * step(p.y, -.235 + .02 * cos(p.x * 82.)) * sqrt(max(1. - pow(x / max(k * w, .001), 2.), 0.)) * (.25 + .5 * k);
  float h = max(cone - .25 * smoothstep(.02, .0, abs(p.y + .425)), body - .3 * smoothstep(.016, .0, abs(p.y + .235 - .02 * cos(p.x * 82.))) * top);
  float round_ = sqrt(max(1. - pow(x / (w + .008), 2.), 0.));
  h = max(h, round_ * step(.315, p.y) * step(p.y, .405) * (.72 + .22 * cos(p.y * 210.)));
  return max(h, .85 * sqrt(max(1. - pow(x / w, 2.) - pow(max(p.y - .43, 0.) / .065, 2.), 0.)) * step(.405, p.y));
}
float wreath(vec2 p, float r){
  float th = atan(abs(p.x), -p.y), v = abs(r - .695), h = .34 * sqrt(max(1. - pow((r - .695) / .013, 2.), 0.)) * step(.05, th) * step(th, 2.72);
  for (int k = ZERO; k < 2; k++) {
    float i = floor(th / .215) - float(k), at = (i + .35) * .215; if (at < .12 || at > 2.7) continue;
    vec2 q = rot2(.56) * (vec2((th - at) * .695, v) - vec2(.066, .040)); q /= vec2(.092, .032); float d = 1. - dot(q, q) - .25 * q.x * q.y * q.y;
    if (d > 0.) h = max(h, sqrt(d) * .66 - .20 * smoothstep(.22, .0, abs(q.y)) * step(-.8, q.x));
  }
  return max(h, .8 * dome(p, vec2(0., -.695), vec2(.052, .034), 0.));
}
float relief(vec2 p, float face){
  float r = length(p), h = r < .54 ? (face > 0. ? dog(p) : pencil(p)) : 0.;
  h = max(h, r > .54 && r < .84 ? wreath(p, r) : 0.);
  float a = atan(p.y, p.x) * 10.186, b = (fract(a) - .5) / 10.186 * .868; h = max(h, .62 * sqrt(max(1. - (b * b + (r - .868) * (r - .868)) / .00046, 0.)));   // beads
  float wear = vnoise(vec3(p * 3.1, face * 4.)), rim = smoothstep(.893, .925, r + .010 * (wear - .5));
  h = 1.12 * (1. - exp(-1.5 * h)) * mix(.62, 1.05, wear);                                                        // a lifetime in pockets: the tops are flat
  return max(h, rim * (.86 + .06 * wear)) - .05 * smoothstep(.55, .2, vnoise(vec3(p * 7., face)));
}
// ---- the street ----
float pane(vec2 p, vec2 b, float w){ vec2 q = abs(p) - b; return smoothstep(w, -w, length(max(q, 0.)) + min(max(q.x, q.y), 0.)); }
vec3 street(vec3 o, vec3 d, float rough){                                    // what is seen from o along d
  vec3 c = vec3(.024, .031, .038) * (.6 + .6 * d.y); float w = .34 + 2.6 * rough;
  if (d.z < -.02) {
    vec2 h = o.xy + d.xy * (-4. - o.z) / d.z;
    c += vec3(2.1, 1.66, 1.14) * pane(h - vec2(-1.55, 4.75), vec2(1.15, .95), w * 1.25);
    c += vec3(.60, 1.15, 1.32) * pane(h - vec2(1.75, 3.0), vec2(.22, 1.7), w) + vec3(.10, .22, .26) * pane(h - vec2(3.0, 2.2), vec2(1.2, 1.3), w + .9);
    c += vec3(.05, .34, .42) * pane(h - vec2(-4.0, 1.5), vec2(1.3, .8), w + .7);
  }
  if (d.z < -.02) { vec2 h = o.xy + d.xy * (-4. - o.z) / d.z; c += vec3(8.5, 7.2, 5.4) * pane(h - vec2(-.75, 6.1), vec2(.20, .20), .16 + 1.3 * rough) * mix(1., .35, rough * 2.); }             // the street lamp
  if (d.z > .02) {                                                             // behind us: a shop front, a sign, the lamp over the door
    vec2 h = o.xy + d.xy * (5. - o.z) / d.z; c += vec3(1.05, .76, .44) * pane(h - vec2(-1.7, -.1), vec2(1.9, 2.3), w + .9) + vec3(.10, .46, .62) * pane(h - vec2(-3.9, 4.2), vec2(.35, 1.8), w + .2) + vec3(.30, .56, .64) * pane(h - vec2(3.0, 3.2), vec2(.30, 1.6), w + .1);
    c += vec3(5.5, 4.6, 3.3) * pane(h - vec2(.75, 3.0), vec2(.22, .16), .18 + 1.2 * rough) * mix(1., .4, rough * 2.) + vec3(.34, .30, .30) * pane(h - vec2(.6, 5.6), vec2(2.4, 1.), w + .9);
  }
  c += vec3(.075, .115, .12) * smoothstep(.05, -.5, d.y) * (1. + .8 * d.x);    // the wet street gives some of it back
  if (d.y > .02) { vec2 h = o.xz + d.xz * (6. - o.y) / d.y; c += vec3(.92, .74, .56) * pane(h - vec2(-.9, 1.6), vec2(2.2, 2.6), w * 1.4 + .8) + vec3(.09, .27, .31) * pane(h - vec2(4.2, .5), vec2(1.4, 3.), w + 1.); }      // low clouds, lit by the city
  return c;
}
vec3 film(vec3 c){ c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

vec4 pixel(vec2 px){
  vec2 s = (px - uOrigin) / uUnit; float cp = ${Math.cos(PITCH).toFixed(5)}, sp = ${Math.sin(PITCH).toFixed(5)};
  vec3 rd = vec3(0., -sp, -cp), ro = vec3(s.x, 0., 0.) + vec3(0., cp, -sp) * s.y - rd * 8., c = vec3(0.), w = vec3(1.), mid = vec3(0., uY, 0.); float al = 0., dull = 0.;
  for (int b = ZERO; b < 2; b++) {
    vec3 o = uM * (ro - mid), d = uM * rd; float t = -1., yc = d.y > 0. ? -H : H, tc = (yc - o.y) / d.y; vec2 e = o.xz + d.xz * tc; bool side = false;
    if (tc > 0. && dot(e, e) < 1.) t = tc;
    else { float A = dot(d.xz, d.xz), B = dot(o.xz, d.xz), C = dot(o.xz, o.xz) - 1., D = B * B - A * C; if (D > 0.) { float ts = (-B - sqrt(D)) / A; if (ts > 0. && abs(o.y + d.y * ts) < H) { t = ts; side = true; } } }
    if (t > 0.) {
      vec3 q = o + d * t, p = ro + rd * t, nl; float face = yc > 0. ? 1. : -1., h0 = .5, hollow = 0., r = length(q.xz), hair = 0.; vec2 p2 = vec2(q.x * face, -q.z);
      if (side) {
        float a = atan(q.z, q.x), reed = sin(a * 118.) * smoothstep(1., .55, abs(q.y) / H); hollow = .5 - .5 * reed; h0 = .55 + .4 * reed;
        nl = normalize(vec3(q.x, 0., q.z) + vec3(-q.z, 0., q.x) * .62 * cos(a * 118.) * smoothstep(1., .55, abs(q.y) / H) + vec3(0., sign(q.y) * .9 * smoothstep(.62, 1., abs(q.y) / H), 0.)); p2 = vec2(a * 3., q.y * 4.);
      } else {
        vec2 g = vec2(0.); float ring = 0.;
        for (int i = ZERO; i < 7; i++) {
          vec2 f = i == 0 ? vec2(0.) : i == 1 ? vec2(.0055, 0.) : i == 2 ? vec2(0., .0055) : .034 * vec2(i == 3 ? 1 : i == 4 ? -1 : 0, i == 5 ? 1 : i == 6 ? -1 : 0);
          float h = relief(p2 + f, face); if (i == 0) h0 = h; else if (i == 1) g.x = (h - h0) / .0055; else if (i == 2) g.y = (h - h0) / .0055; else ring += h * .25;
        }
        hollow = clamp((ring - h0) * 2.6, 0., 1.); g *= .040; hair = scratches(p2 * .55 + 3.) * .5 + scratches(p2.yx * 1.3) * .5;
        g += (vec2(vnoise(vec3(p2 * 60., 1.)), vnoise(vec3(p2 * 60., 8.))) - .5) * .045 + (hair - .2) * .022 + (vec2(vnoise(vec3(p2 * 1.7, 3.)), vnoise(vec3(p2 * 1.7, 6.))) - .5) * .10;
        float nick = smoothstep(.70, .84, vnoise(vec3(q.xz * 9.5, 3. + face))) * smoothstep(.90, .97, r); g += nick * vec2(.5, -.35) * (vnoise(vec3(q.xz * 21., 1.)) + .4); hollow = max(hollow, nick * .55);          // knocks on the rim
        nl = normalize(vec3(-g.x * face, face, g.y) + vec3(q.x, 0., q.z) * 1.1 * smoothstep(.962, 1., r + .010 * vnoise(vec3(p2 * 14., 2.))));
      }
      // Gold: pale where fingers polish it, brown where they never reach.
      float spot = fbm(vec3(p2 * 3.6, 5. + face)), dirt = clamp(hollow * 1.25 + (1. - smoothstep(.10, .42, h0)) * .42 + .28 * smoothstep(.50, .74, spot), 0., 1.), rough = mix(.15, .36, dirt) + .10 * spot;
      vec3 f0 = mix(vec3(1., .735, .335), vec3(.33, .165, .050), dirt * .86); f0 = mix(f0, vec3(1., .80, .46), .35 * smoothstep(.70, .95, h0));
      vec3 n = transpose(uM) * nl; if (dot(n, rd) > -.02) n = normalize(n - rd * (dot(n, rd) + .06));
      vec3 v = reflect(rd, n); float ao = (1. - .62 * hollow) * mix(.22, 1., smoothstep(-.25, .30, v.y + .25 * p.y)), fr = pow(1. - max(dot(n, -rd), 0.), 5.);
      vec3 g3 = (f0 + (1. - f0) * fr) * street(p, v, rough) * ao + f0 * vec3(.24, .19, .16) * (.15 + .85 * max(dot(n, vec3(-.42, .72, -.55)), 0.)) * (1. - .5 * hollow) * .40;
      // Rain standing on it in beads.
      if (!side && uWet > 0. && n.y > .5) {
        vec2 k = p2 * 7., ic = floor(k), at = vec2(hash21(ic + face), hash21(ic + 31.)) * .5 + .25; float hs = hash21(ic + 77.), rr = mix(.10, .30, hs * hs) * smoothstep(hs * .9, hs * .9 + .1, uWet); vec2 dd = (k - ic - at) * vec2(1., 1. + .2 * hs); float l = length(dd) / max(rr, .001);
        if (hash21(ic + 5.) > .46 && l < 1. && r < .985) {
          vec3 bn = normalize(vec3(dd.x * face / rr, 1.05 * face * sqrt(1. - l * l) + .25 * face, -dd.y / rr)); bn = transpose(uM) * bn; vec3 bv = reflect(rd, bn);
          g3 = g3 * mix(.95, .38, smoothstep(.45, 1., l)) + f0 * .30 * smoothstep(.2, 1., dot(normalize(dd + 1e-4), normalize(vec2(.5, -.8))) * l) + street(p, bv, .02) * (.05 + .7 * pow(1. - max(dot(bn, -rd), 0.), 4.)) * 1.5;
        }
      }
      c += w * g3; if (b == 0) al = 1.; break;
    }
    if (b == 1) { c += w * street(ro, rd, dull) * 1.0; break; }
    // The stone: black, worn, a film of water in its low places.
    vec3 p = ro + rd * (-ro.y / rd.y); al = smoothstep(1., .30, length(p.xz / vec2(1.78, 1.52))) * uFloor; if (al <= 0.) return vec4(0.);
    float lie = fbm(vec3(p.xz * 1.35, 2.)), pool = smoothstep(.40, .56, lie), grain = vnoise(vec3(p.xz * 42., 1.)); vec2 g = (vec2(vnoise(vec3(p.xz * 27., 4.)), vnoise(vec3(p.xz * 27., 9.))) - .5) * mix(.16, .012, pool) + (vec2(grain, vnoise(vec3(p.xz * 42., 7.))) - .5) * mix(.12, .0, pool);
    if (uRing.z >= 0.) { vec2 e2 = p.xz - uRing.xy; float l = length(e2), k = l - uRing.z * 2.3; g += e2 / max(l, .01) * .20 * sin(k * 30.) * exp(-k * k * 26.) * exp(-uRing.z * 2.4) * smoothstep(${"0."}, .1, uRing.z + .02); }
    vec3 n = normalize(vec3(g.x * .5, 1., g.y * 1.4)); float near = length(p.xz), under = smoothstep(1.32, .98, near) * smoothstep(1.3, .1, uY);
    c += vec3(.013, .021, .025) * (.5 + grain) * (1. - .6 * pool) * (1. - .8 * under);
    float fr = .035 + .965 * pow(1. - max(dot(n, -rd), 0.), 5.); w = vec3(fr * mix(.75, 2.2, pool)); dull = mix(.40, .10, pool); ro = p + n * .003; rd = reflect(rd, n); if (rd.y < .02) rd = normalize(vec3(rd.x, .02, rd.z));
  }
  return vec4(film(c), al);
}
void main(){
  int n = uFine > .5 ? 3 : uFine > .25 ? 2 : 1; vec4 c = vec4(0.);
  for (int y = ZERO; y < n; y++) for (int x = ZERO; x < n; x++) { vec4 s = pixel(gl_FragCoord.xy + (vec2(x, y) + .5) / float(n) - .5); c += vec4(s.rgb * s.a, s.a); }
  outColor = c / float(n * n);
}
`;
