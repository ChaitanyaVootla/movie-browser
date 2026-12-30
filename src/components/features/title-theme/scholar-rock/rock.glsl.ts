import { GLSL_COMMON } from "../kit";
import { DRAUGHT, SEAT } from "./motion";

/** Camera pitch: a thing on a low table. */
export const PITCH = 0.22;

/**
 * A scholar's rock on its carved stand in the garden's hard sun, and the flood. One marched scene, orthographic:
 * limestone (flutes, pits, holes that go through), dark carved wood with the rock's seat, and
 * brown water with real depth: what is under it goes out of sight.
 * What is hit only picks inputs; there is one copy of the light code (compile time).
 * World: floor y = 0; uOrigin = where (0,0,0) falls in device px, uUnit = device px per unit.
 */
export const ROCK_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uOrigin; uniform float uTime, uClock, uFine, uUnit, uWater, uTide, uMud, uFloor, uLeft; uniform vec3 uAt, uKeyDir; uniform mat3 uM;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const vec3 KEY = vec3(1.42, 1.32, 1.06), WARM = vec3(.34, .60, .30);      // sun; the lawn throws green back from the right
float which;                                                                 // what map() was nearest to: 1 rock, 2 stand
float ell(vec3 p, vec3 r){ float k = length(p / r); return k * (k - 1.) / length(p / (r * r)); }
float stone(vec3 q){                                                         // its foot at y = 0, a mountain with a second peak
  float d = ell(q - vec3(-.09, .56, 0.), vec3(.47, .74, .34));
  d = smin(d, ell(q - vec3(.31, .36, .04), vec3(.37, .46, .32)), .16);
  d = smin(d, ell(q - vec3(-.44, .27, .05), vec3(.27, .36, .28)), .13);
  d = smin(d, ell(q - vec3(-.20, 1.20, -.02), vec3(.19, .39, .19)), .17);
  d = smin(d, ell(q - vec3(.35, .86, .0), vec3(.14, .31, .15)), .11);
  float n = vnoise(q * vec3(3.7, 1.7, 3.7) + 3.1), f = vnoise(q * vec3(8.6, 4.4, 8.6) + 9.);
  d += .26 * abs(n - .5) + .17 * abs(f - .5) + .055 * smoothstep(.66, .84, f) - .055;                                          // hollows the rain cut, sharp crests between them
  vec3 h = q - vec3(.115, .80, 0.); h.x += .22 * h.y; d = smax(d, -(length(h.xy / vec2(.080, .150)) - 1.) * .080, .05);      // the holes
  h = q - vec3(-.235, .47, 0.); h.y -= .4 * h.z; d = smax(d, -(length(h.xy / vec2(.066, .088)) - 1.) * .066, .05);
  h = q - vec3(.315, .30, .30); d = smax(d, .115 - length(h * vec3(1., .8, .9)), .06);
  return smax(d, -q.y, .04);
}
float skin(vec3 q){                                                          // the fine relief of the stone, only for the light: crests, grain, pits
  float c = cells(q * vec3(10., 8., 10.)), here = smoothstep(.42, .62, vnoise(q * 3.3 + 11.));
  return .62 * abs(vnoise(q * vec3(15., 9., 15.)) - .5) + .30 * abs(vnoise(q * 31.) - .5) + .10 * vnoise(q * 70.) - .34 * smoothstep(.40, .16, c) * here;
}
float stand(vec3 p){                                                         // carved: a lip, a band of petals, a waist, six curled feet
  float a = atan(p.z / .44, p.x / .74), r = length(p.xz / vec2(.74, .44)), lobe = .012 * cos(a * 6.);
  float o = (r - 1.) * .47 - lobe, y = p.y;                                                                                    // o: out from the outline
  float lip = length(max(abs(vec2(o + .05, y - ${(SEAT - 0.035).toFixed(3)})) - vec2(.045, .012), 0.)) - .020;
  float petal = abs(sin(a * 12.)), band = length(max(abs(vec2(o + .085 - .040 * petal * smoothstep(.13, .20, y), y - .185)) - vec2(.05, .042), 0.)) - .012;
  float foot = smoothstep(-.25, .55, cos(a * 6.)), curl = .050 * smoothstep(.10, .0, y) - .03 * sin(clamp(y / .13, 0., 1.) * 3.14);
  float legs = .8 * max(length(max(abs(vec2(o + .075 - curl, y - .070)) - vec2(.030, .058), 0.)) - .012, (.42 - foot) * .045);
  float top = max(max(o + .05, abs(y - .19) - .085), -.3);
  return min(min(smin(lip, band, .025), legs), top);
}
float map(vec3 p){
  float a = stone(uM * (p - uAt)), b = stand(p); which = a < b ? 1. : 2.; return min(a, b);
}
vec3 sky(vec3 d, float rough){                                               // daylight above, the lawn to the right
  float w = mix(.05, .5, rough); vec3 c = vec3(.034, .046, .046) + vec3(.22, .29, .31) * smoothstep(-.1 - w, .9, d.y) * (.75 + .5 * smoothstep(.3, .9, dot(d, uKeyDir)));
  return c + WARM * .62 * smoothstep(.86 - w, 1., dot(d, vec3(.9535, .1192, .2769))) * mix(1., .4, rough);
}
vec3 film(vec3 c){ c *= 1.08; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

vec4 pixel(vec2 px){
  vec2 s = (px - uOrigin) / uUnit; float low = uFloor > .5 ? smoothstep(-.40, -.17, s.y) : smoothstep(-.13, .10, s.y); float cp = ${Math.cos(PITCH).toFixed(5)}, sp = ${Math.sin(PITCH).toFixed(5)};
  vec3 rd = vec3(0., -sp, -cp), ro = vec3(s.x, 0., 0.) + vec3(0., cp, -sp) * s.y - rd * 5.;
  float tg = -ro.y / rd.y, t = 0., hit = 0.;
  // March inside the box the things stand in.
  vec3 bc = ro - vec3(0., 1.10, 0.), k0 = vec3(1.02, 1.14, .62) / max(abs(rd), 1e-4), m0 = bc / (abs(rd) + 1e-4) * sign(rd); vec3 lo = -m0 - k0, hi = -m0 + k0;
  float enter = max(lo.y, lo.z), leave = min(min(hi.y, hi.z), tg);
  if (abs(s.x) < 1.02 && enter < leave) { t = enter; for (int i = ZERO; i < 96; i++) { float d = map(ro + rd * t); if (d < .0014) { hit = which; break; } t += d * .62; if (t > leave) break; } }
  if (hit < .5) t = tg;
  vec3 p = ro + rd * t, n = vec3(0., 1., 0.), q = p; float tw = (uWater - ro.y) / rd.y; bool sea = uWater > .004 && tw < t; vec3 pw = ro + rd * tw;

  // Every question to the scene in one loop: 0-3 the normal, 4 the water's edge, 5-8 closeness, 9+ the shadow.
  float ao = 1., k = 1., shade = 1., ts = .03, edge = 1.; vec3 g0 = vec3(0.), e = vec3(0.), at = p; float solid = step(.5, hit);
  for (int i = hit > .5 ? ZERO : ZERO + 4; i < 34; i++) {
    if (i < 4) { e = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.; at = p + e * .0035; }
    else if (i == 4) at = pw; else if (i < 9) at = p + n * .055 * float(i - 4); else at = p + n * .012 + uKeyDir * ts;
    float d = map(at);
    if (i < 4) { g0 += e * d; if (i == 3) n = normalize(g0); }
    else if (i == 4) edge = d; else if (i < 9) { ao -= max(.055 * float(i - 4) - d, 0.) * k * 1.9; k *= .68; }
    else { shade = min(shade, 7. * d / ts); ts += clamp(d, .025, .16); if (shade < .02 || ts > 1.9) break; }
  }
  ao = clamp(ao, 0., 1.); shade = smoothstep(0., 1., clamp(shade, 0., 1.));

  // Surface.
  bool rock = hit > .5 && hit < 1.5, wood = hit > 1.5; if (rock) q = uM * (p - uAt);
  vec3 c1 = rock ? q * vec3(3.1, 2.2, 3.1) : wood ? vec3(p.x * 3., p.y * 22., p.z * 6.) : vec3(p.xz * 2.3, 1.), c2 = wood ? p * vec3(26., 60., 26.) : vec3(p.xz * 24., 3.);
  float f = fbm(c1), fine0 = 0.; vec3 g = vec3(0.);
  for (int i = ZERO; i < 4; i++) { vec3 o = vec3(i == 1, i == 2, i == 3); float v = rock ? skin(q + o * .0065) : vnoise(c2 + o * .3); if (i == 0) fine0 = v; else g += o * (v - fine0); }
  vec3 b = rock ? transpose(uM) * g : g; n = normalize(n - (b - dot(b, n) * n) * (rock ? 4.6 : wood ? .24 : .12)); n = normalize(n + rd * max(dot(n, rd), 0.) * 1.15);
  vec3 col; float rough = .5;
  if (rock) {
    float pit = smoothstep(.06, -.16, fine0); col = mix(vec3(.030, .031, .027), vec3(.215, .205, .165), smoothstep(.30, .74, f)) * (.72 + 1.3 * fine0);
    float vein = smoothstep(.034, .0, abs(vnoise(q * vec3(2.6, 3.4, 2.6) + 1.7 * f + 20.) - .5)) * smoothstep(.45, .6, vnoise(q * 2. + 5.)); col = mix(col, vec3(.42, .41, .37) * (.6 + fine0), vein * .8);        // calcite
    col = mix(col, vec3(.085, .098, .040), .60 * smoothstep(.50, .74, vnoise(q * 4.3 + 40.)));                       // moss
    col *= mix(.30, 1., smoothstep(.2, .9, ao)) * (1. - .72 * pit); ao *= 1. - .6 * pit; rough = mix(.36, .66, vnoise(q * 9. + 2.));
  } else if (wood) {
    col = mix(vec3(.022, .009, .005), vec3(.085, .031, .014), smoothstep(.25, .75, f)); col *= mix(.45, 1., ao); float worn = smoothstep(.55, .9, fine0) * smoothstep(.75, 1., ao); col = mix(col, vec3(.15, .070, .032), worn * .5); rough = .30 + .16 * f;
  } else { col = vec3(.030, .032, .040) * (.6 + .8 * f); rough = .32 + .2 * fine0; }
  // The tide line: a scum of silt, below it everything is stained.
  float tide = rock ? min(uTide, ${(SEAT + DRAUGHT).toFixed(3)}) : uTide, line = (rock ? q.y + ${(SEAT - 0.045).toFixed(3)} : p.y) + .020 * (vnoise(vec3(p.xz * 9., 2.)) - .5) + .010 * fine0;
  if (hit > .5 && uMud > 0.) { float under = smoothstep(tide + .008, tide - .012, line), scum = under * smoothstep(tide - .055, tide - .010, line); col = mix(col, vec3(.120, .080, .042) * (.6 + .6 * fine0), uMud * (under * .42 + scum * .50)); rough = mix(rough, .55, under * uMud * .6); }

  // Light.
  vec3 v = -rd, h = normalize(uKeyDir + v), wd = vec3(.9535, .1192, .2769); float nl = max(dot(n, uKeyDir), 0.), nv = max(dot(n, v), .03), nh = max(dot(n, h), 0.), a = max(rough * rough, .02), a2 = a * a;
  float D = a2 / (3.1416 * pow(nh * nh * (a2 - 1.) + 1., 2.)), G = 1. / ((nl * (1. - a * .5) + a * .5) * (nv * (1. - a * .5) + a * .5) * 4.), F = .04 + .96 * pow(1. - max(dot(h, v), 0.), 5.);
  vec3 c = (col / 3.1416 + min(D, 30.) * G * F) * KEY * 3.3 * nl * shade + col * (vec3(.15, .16, .22) * (.55 + .45 * n.y) + WARM * .42 * pow(max(dot(n, wd), 0.), 1.4) * smoothstep(-.9, .5, p.x)) * ao;
  c += sky(reflect(rd, n), rough) * (.045 + .75 * (1. - rough) * pow(1. - nv, 5.)) * ao * 1.6;
  float pool = smoothstep(1., .35, length((p.xz - vec2(.05, .02)) / vec2(1.16, .86))) * uFloor, al = hit > .5 ? 1. : pool;
  if (hit < .5) c *= mix(.06, .42, ao);

  if (sea) {
    // The flood. Wind on it, rain in it.
    vec2 w = pw.xz; float d = t - tw; vec2 wn = (vec2(vnoise(vec3(w * vec2(3.2, 7.) + uClock * vec2(.7, .2), uClock * .8)), vnoise(vec3(w * vec2(3.2, 7.) - uClock * vec2(.3, .5), uClock * .9 + 9.))) - .5) * vec2(.16, .30);
    for (int i = ZERO; i < 2; i++) {                                          // rings where drops fall
      vec2 u = w * vec2(3.1, 3.1) + float(i) * 7.7, ic = floor(u); float ph = uClock * 1.7 + hash21(ic + 3.), n0 = floor(ph), age = fract(ph); vec2 o = u - ic - .5 - (vec2(hash21(ic + n0), hash21(ic + n0 + 9.)) - .5) * .4; float l = length(o), z = l - age * .42;
      wn += o / max(l, .02) * sin(z * 38.) * exp(-z * z * 170.) * (1. - age) * .34 * smoothstep(.5, .36, l);
    }
    vec3 nw = normalize(vec3(wn.x, 1., wn.y)), r = reflect(rd, nw); float fr = .02 + .98 * pow(1. - max(dot(nw, v), 0.), 5.);
    vec3 mir = sky(r, .12); vec3 ro2 = uM * (pw - uAt) - vec3(-.03, .62, 0.), rr = uM * r; vec3 er = vec3(.44, .80, .32); float A = dot(rr / er, rr / er), B = dot(ro2 / er, rr / er), C = dot(ro2 / er, ro2 / er) - 1.; mir = mix(mir, vec3(.030, .031, .036), smoothstep(-.10, .10, B * B - A * C) * step(B, 0.));     // the rock, upside down
    float silt = fbm(vec3(w * vec2(1.7, 3.6) + vec2(uClock * .22, 0.), uClock * .15)); vec3 mud = mix(vec3(.042, .027, .013), vec3(.088, .058, .029), silt);
    vec3 body = mud * (vec3(.62, .60, .66) + KEY * .9 * max(dot(nw, uKeyDir), 0.) * .6 + WARM * .16 * smoothstep(-.4, 1.2, w.x));
    float scum = smoothstep(.052, .008, edge + .022 * (vnoise(vec3(w * 22., uClock)) - .5)) + .5 * smoothstep(.70, .84, vnoise(vec3(w * vec2(13., 30.) + vec2(uClock * 1.3, 0.), 4.))) * smoothstep(.45, .7, vnoise(vec3(w * vec2(1.6, 3.) + vec2(uClock * .2, 0.), 8.)));
    c = mix(body, c, exp(-max(d, 0.) * 6.5)) * (1. - fr) + mir * fr * 1.05; c = mix(c, vec3(.165, .135, .100), clamp(scum, 0., 1.) * .40);
    float wide = 1.22 + .55 * uWater, brk = .22 * (fbm(vec3(w * vec2(2.6, 5.) + vec2(uClock * .25, 0.), 6.)) - .5), m = smoothstep(1., .30, brk + length(vec2(w.x / (w.x < 0. ? min(wide, uLeft) : wide), min(w.y, 0.) / 1.35))) * low * smoothstep(.0, .10, uWater);
    al = max(solid * exp(-max(d, 0.) * 5.) * low, m);
  }
  return vec4(film(c), al);
}
void main(){
  int n = uFine > .5 ? 2 : 1; vec4 c = vec4(0.);
  for (int y = ZERO; y < n; y++) for (int x = ZERO; x < n; x++) { vec4 s = pixel(gl_FragCoord.xy + (vec2(x, y) + .5) / float(n) - .5); c += vec4(s.rgb * s.a, s.a); }
  outColor = c / float(n * n);
}
`;
