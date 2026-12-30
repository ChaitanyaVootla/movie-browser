import { GLSL_COMMON } from "../kit";

/** Camera pitch: looking down on the table a little. */
export const PITCH = 0.25;
/** The orange that still has its leaf. */
export const LEAFED = 3;

/**
 * A torn brown paper bag on its side and five oranges on a dark table, one light from above.
 * The bag is a thin marched shell; the oranges are traced (slightly flattened, pores in the normal), so
 * every shadow, the bounce from peel to paper and the light through the paper are real.
 * World: floor y = 0, orthographic, uOrigin = where (0,0,0) falls in device px, uUnit = device px per unit.
 * What is hit only picks inputs; there is ONE copy of the noise, shadow and light code (compile time).
 */
export const ORANGES_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uOrigin; uniform float uTime, uFine, uUnit, uLight, uBagX, uSag, uFloor;
uniform vec4 uO[5]; uniform mat3 uM[5];
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const vec3 KEY = vec3(1.28, .91, .53), FILL = vec3(.022, .018, .015), BACK = vec3(.30, .30, .28);
const float YAW = .66, L = .80, H = .53, W = .43, T = .0065, FLAT = .945, PORES = 20.;
const vec3 KEYDIR = vec3(.1078, .8262, .5530);

// ---- the bag ----
float tri(float x){ return abs(fract(x) - .5); }
float crumple(vec3 p, float hand){                                           // folds with straight edges and flat panels between them
  float a = .66, s = 0.; vec3 b = p;
  for (int i = ZERO; i < 4; i++) { vec3 g = vec3(tri(b.z + tri(b.y)), tri(b.z + tri(b.x)), tri(b.y + tri(b.x))); p += g * .55; b = b * 1.8 + .17; p = p.yzx * 1.28; s += a * tri(p.z + tri(p.x + tri(p.y))); a *= i == 0 ? .30 : hand; }
  return s;
}
vec3 toBag(vec3 p){ p.x -= uBagX; p.z += .20; p.xz = rot2(-YAW) * p.xz; return p; }
float sheet(vec3 q){                                                         // signed: < 0 inside the bag
  float s = (q.x + L) / (2. * L);
  float dip = exp(-pow((s - .60) / .20, 2.)), hy = H * (1.05 - (.15 + .02 * uSag) * dip - .05 * uSag * (1. - s) + .04 * sin(q.z * 5. + 1.));
  float y = q.y - hy, fold = max(1. - abs(y + .04) / hy, 0.);
  float w = W * (1.07 - .10 * s) - .085 * fold * smoothstep(.10, .75, s) + .05 * (1. - s) * fold;
  vec2 b = abs(vec2(y, q.z)) - vec2(hy, w) + .022;
  float d = smax(length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .022, q.x - L + .05 * sin(q.y * 6.), .03);
  if (abs(d) < .13) d += .125 * (crumple(q * vec3(.92, 1.1, 1.1) + .3, .34 + .22 * dip + .2 * smoothstep(.35, .0, s)) - .30);
  return d;
}
float mouth(vec3 q){                                                         // > 0 where there is no paper: the pinked edge, and where it tore
  float s = q.x + L, n = vnoise(vec3(q.yz * 13., 3.)), along = abs(q.z) > W - .10 ? q.y : q.z;
  float cut = .02 + .085 * tri(along * 9.5), rag = .04 + .10 * n + .03 * vnoise(vec3(q.yz * 43., 5.));
  float rip = .56 * max(0., 1. - abs(q.y - .50 - .20 * s) / (.17 + .04 * n)) * step(0., q.z);
  float top = .26 * smoothstep(.70, .86, q.y) * smoothstep(-.30, .0, q.z + .25 * n);
  float torn = max(rip, top); return (max(mix(cut, rag, step(.02, torn)), rag * step(.02, torn) + torn) - .17 * smoothstep(.2, .02, q.y) - s) * .34;
}
float gSheet, gMouth;                                                        // what bag() saw last
float bag(vec3 p){
  vec3 q = toBag(p);
  float far = sdBox(q - vec3(0., .54, 0.), vec3(L + .16, .62, W + .16)); if (far > .12) return far;
  gSheet = sheet(q); gMouth = mouth(q); return max(abs(gSheet) - T, gMouth);
}
vec2 slab(vec3 ro, vec3 rd){                                                 // the bag's box: enter, leave
  vec3 o = toBag(ro) - vec3(0., .56, 0.), d = rd; d.xz = rot2(-YAW) * d.xz;
  vec3 m = 1. / d, k = abs(m) * vec3(L + .14, .62, W + .14), a = -m * o - k, b = -m * o + k;
  return vec2(max(max(a.x, a.y), a.z), min(min(b.x, b.y), b.z));
}
float march(vec3 ro, vec3 rd, float far){
  vec2 s = slab(ro, rd); if (s.x > s.y || s.y < 0. || s.x > far) return -1.;
  float t = max(s.x, 0.), hit = -1.;
  for (int i = ZERO; i < 120; i++) { float d = bag(ro + rd * t); if (d < .0012) { hit = t; break; } t += d * .72; if (t > min(s.y, far)) break; }
  return hit;
}
// ---- the oranges ----
vec2 balls(vec3 ro, vec3 rd){                                                // nearest: distance, which
  vec2 best = vec2(20., -1.);
  for (int i = ZERO; i < 5; i++) {
    mat3 m = uM[i]; vec3 o = m * (ro - uO[i].xyz) / uO[i].w, d = m * rd / uO[i].w; o.y /= FLAT; d.y /= FLAT;
    float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1., h = b * b - a * c, t = (-b - sqrt(max(h, 0.))) / a;
    if (h > 0. && t > 0. && t < best.x) best = vec2(t, float(i));
  }
  return best;
}
vec2 peel(vec3 o, float id){                                                 // height (pores, dimples, the pinched ends) and the pore pattern
  float r = length(o.xz), a = atan(o.z, o.x), c = cells(o * PORES + id * 7.), n = vnoise(o * 2.3 + id * 3.), top = step(0., o.y);
  float h = -.0105 * smoothstep(.60, .12, c) * (.4 + n) + .055 * n;
  h -= top * (.14 * exp(-r * r / .022) + .016 * cos(a * 8. + 2. * n) * exp(-pow((r - .20) / .10, 2.))) + (1. - top) * .06 * exp(-r * r / .004);
  return vec2(h, c);
}
// The leaf: a piece of a sphere, so it is thin, curled and exact. In the space of its orange.
const vec3 LU = vec3(-0.8037, 0.1206, 0.5827), LW = vec3(0.0976, 0.9927, -0.0708); const float LR = 1.05;
vec4 leaf(vec3 ro, vec3 rd){                                                 // distance, along 0..1, across -1..1, side
  mat3 m = uM[${LEAFED}]; float r = uO[${LEAFED}].w; vec3 at = vec3(0., .90, 0.) - LW * LR, o = m * (ro - uO[${LEAFED}].xyz) / r - at, d = m * rd / r, lv = cross(LU, LW);
  float a = dot(d, d), b = dot(o, d), c = dot(o, o) - LR * LR, h = b * b - a * c; if (h < 0.) return vec4(-1.); h = sqrt(h);
  for (int k = ZERO; k < 2; k++) {
    float t = (-b + (k == 0 ? -h : h)) / a; vec3 q = (o + d * t) / LR; float s = atan(dot(q, LU), dot(q, LW)) / 1.30, x = asin(clamp(dot(q, lv), -1., 1.));
    float w = s < .13 ? .016 : .33 * pow(sin(3.1416 * pow(clamp((s - .11) / .89, 0., 1.), .82)), .9) * (1. + .05 * sin(s * 40.)) + .012 * step(s, .9);
    if (s > .0 && s < 1. && abs(x) < w && t > 0.) return vec4(t, s, x / w, k == 0 ? 1. : -1.);
  }
  return vec4(-1.);
}
// ---- light ----
float ballShade(vec3 p, int skip){                                           // soft shadow of the oranges
  float s = 1.;
  for (int i = ZERO; i < 5; i++) { if (i == skip) continue; vec3 oc = p - uO[i].xyz; float r = uO[i].w * .97, b = dot(oc, KEYDIR), c = dot(oc, oc) - r * r, h = b * b - c;
    if (b < 0. || c < 0.) { float d = -r + sqrt(max(r * r - h, 0.)), t = -b - sqrt(max(h, 0.)); if (t > 0. || c < 0.) s = min(s, smoothstep(0., 1., 3.4 * d / max(t, .06))); } }
  return s;
}
vec4 bounce(vec3 p, vec3 n, int skip){                                       // rgb = light off the peels, a = how open the point is to the room
  float open = 1.; vec3 c = vec3(0.);
  for (int i = ZERO; i < 5; i++) { if (i == skip) continue; vec3 di = uO[i].xyz - p; float l2 = length(di), h = uO[i].w / max(l2, uO[i].w * 1.001), nl = clamp(dot(n, di / l2) * .7 + .3, 0., 1.), o = nl * h * h; open *= 1. - o * .92; c += o * vec3(.46, .145, .012) * clamp(1.1 - .8 * p.y, .0, 1.); }
  return vec4(c, open);
}
vec3 room(vec3 d, float rough){                                              // the lamp above and the pale slats behind
  float w = mix(.02, .55, rough), lamp = smoothstep(.93 - w, 1. + w * .3, dot(d, vec3(.0512, .9216, .3848)));
  float slats = smoothstep(.80 - w, 1., dot(d, vec3(.6224, .3012, -.7227)));
  return KEY * lamp * 1.25 * mix(1., .34, rough) + BACK * slats * 1.2 + FILL * (1. + d.y);
}
vec3 film(vec3 c){ c *= .90; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

vec4 pixel(vec2 px){
  vec2 s = (px - uOrigin) / uUnit; float cp = ${Math.cos(PITCH).toFixed(5)}, sp = ${Math.sin(PITCH).toFixed(5)};
  vec3 rd = vec3(0., -sp, -cp), ro = vec3(s.x, 0., 0.) + vec3(0., cp, -sp) * s.y - rd * 6.;
  // What is there: 0 floor, 1 orange, 2 paper, 3 leaf.
  float t = -ro.y / rd.y; int kind = 0, id = -1; vec2 b = balls(ro, rd); if (b.x < t + .02) { t = b.x; id = int(b.y); kind = 1; }
  vec4 lf = leaf(ro, rd); if (lf.x > 0. && lf.x < t) { t = lf.x; kind = 3; id = ${LEAFED}; }
  float tb = march(ro, rd, t); if (tb > 0.) { t = tb; kind = 2; id = -1; }
  vec3 p = ro + rd * t, n = vec3(0., 1., 0.), q = toBag(p); float pool = 1.;
  if (kind == 0) { vec2 e = (p.xz - vec2(uBagX * .52, -.02)) / vec2(uBagX * .52 + 1.12, .98); pool = smoothstep(1., .12, length(e)) * uFloor; if (pool <= 0.) return vec4(0.); }

  // Normal and the surface's own space.
  float fid = float(id) + 1., pore = 1., inside = 0., torn = 0.; vec3 o = q;
  if (kind == 1) {
    mat3 m = uM[id]; o = m * (p - uO[id].xyz) / uO[id].w; o.y /= FLAT; vec3 no = normalize(vec3(o.x, o.y / FLAT, o.z)), g = vec3(0.); float h0 = 0.;
    for (int k = ZERO; k < 4; k++) { vec3 e = vec3(k == 1, k == 2, k == 3) * .011; vec2 h = peel(o + e, fid); if (k == 0) { h0 = h.x; pore = h.y; } else g += e / .011 * (h.x - h0) / .011; }
    no = normalize(no - (g - dot(g, no) * no) * .62); n = normalize(transpose(m) * no);
  } else if (kind == 3) {
    mat3 m = uM[id]; vec3 at = vec3(0., .90, 0.) - LW * LR, no = (m * (p - uO[id].xyz) / uO[id].w - at) / LR; float rib = abs(lf.z), vein = tri(lf.y * 7. - rib * .9);
    no += cross(LU, LW) * sign(lf.z) * .30 * smoothstep(.0, .5, rib) + LU * (.16 * (vein - .25)); n = normalize(transpose(m) * no); if (dot(n, rd) > 0.) n = -n; o = vec3(lf.yz, 1.);
  }
  // Every other question to the bag, in one loop: 0-3 its normal, 4-7 how close it is, 8+ its soft shadow.
  float ao = 1., k = 1., shade = 1., ts = 0., side0 = 0., edge = 0.; vec3 g0 = vec3(0.), so = p, at = p, e = vec3(0.); vec2 sl = vec2(0.);
  for (int i = kind == 2 ? ZERO : ZERO + 4; i < 38; i++) {
    if (i < 4) { e = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.; at = p + e * .0022; }
    else if (i < 8) at = p + n * .04 * float(i - 3);
    else { if (i == 8) { so = p + n * (kind == 2 ? .016 : .012); sl = slab(so, KEYDIR); ts = max(sl.x, .03); if (sl.x >= sl.y || sl.y <= 0.) break; } at = so + KEYDIR * ts; }
    float d = bag(at);
    if (i < 4) { g0 += e * d; side0 += gSheet; edge += gMouth * .25; if (i == 3) { n = normalize(g0); if (dot(n, rd) > 0.) n = -n; } }
    else if (i < 8) { ao -= max(.04 * float(i - 3) - d - (kind == 2 ? 0. : .012), 0.) * k * 2.8; k *= .62; }
    else { shade = min(shade, 9. * d / ts); ts += clamp(d, .02, .16); if (shade < .02 || ts > sl.y) break; }
  }
  if (kind == 2) { inside = step(side0, 0.); torn = smoothstep(-.030, -.004, edge); }
  // One set of noises, read differently by each.
  vec2 uv = abs(n.y) > .75 ? q.xz : q.xy;
  vec3 c1 = kind == 1 ? o * 2.1 + fid * 5. : kind == 2 ? vec3(uv * 3.1, 2.) : kind == 0 ? vec3(p.x * 1.6, p.z * 19., 1.) : vec3(o.xy * 6., 4.);
  vec3 c2 = kind == 1 ? o * vec3(5., 3., 5.) + fid * 11. : kind == 2 ? q * 4. : vec3(p.xz * vec2(2.2, 5.), 9.);
  vec3 c3 = kind == 1 ? o * 34. + fid : kind == 2 ? vec3(uv * 58., 7.) : vec3(p.x * 7., p.z * 120., 2.), c4 = kind == 2 ? vec3(uv * vec2(16., 90.), 4.) : o * 5. + fid;
  float f = fbm(c1), f2 = fbm(c2), fine = vnoise(c3), v = vnoise(c4), rough = .5, wet = 0.; vec3 col;
  if (kind == 1) {
    float r = length(o.xz), a = atan(o.z, o.x), top = step(0., o.y);
    col = mix(vec3(.66, .150, .005), vec3(.76, .25, .012), smoothstep(.3, .7, f));
    col = mix(col, vec3(.44, .29, .02), top * smoothstep(.62, .12, r) * .42);                                           // still green round the stem
    col *= 1. - .26 * smoothstep(.42, .10, pore);                                                                         // oil in the pores
    float scuff = smoothstep(.54, .68, f2) * smoothstep(.28, .60, fine + .25 * f); col = mix(col, vec3(.33, .175, .06), scuff * .74);         // wind scars: brown, corky
    vec3 bp = normalize(vec3(.62, -.28 + .1 * fid, .74)); float br = smoothstep(.40, .10, length(o - bp) + .24 * (v - .5)); col = mix(col, vec3(.17, .042, .009), br * .66);      // the bruise
    float star = smoothstep(.012, -.012, r - (.085 + .028 * cos(a * 5. + fid) + .012 * fine)) * top;
    col = mix(col, mix(vec3(.12, .115, .04), vec3(.19, .125, .06), fine), star); col = mix(col, vec3(.05, .03, .012), top * smoothstep(.030, .018, r));
    col = mix(col, vec3(.10, .04, .012), (1. - top) * smoothstep(.055, .03, r)); rough = mix(.43, .76, max(max(scuff, br * .7), star)) + .12 * f;
  } else if (kind == 2) {
    col = mix(vec3(.165, .088, .037), vec3(.245, .140, .065), .35 * v + .65 * f) * (.86 + .26 * fine);
    col = mix(col, vec3(.36, .25, .15) * (.7 + .5 * fine), torn * .8);                                                    // torn fibres
    float reach = length((q - vec3(-.02, .16, W)) * vec3(1., 1.15, .8)) + .22 * (f2 - .5), tide = smoothstep(.030, .0, abs(reach - .30)); wet = smoothstep(.33, .26, reach);
    col = mix(col, col * vec3(.50, .40, .33), wet * .85); col = mix(col, col * .55, tide * .6); col *= 1. - .45 * smoothstep(.16, .0, q.y); rough = mix(.80, .44, wet);     // juice from a split one, soaked through
  } else if (kind == 3) {
    float rib = abs(o.y), vein = smoothstep(.10, .0, tri(o.x * 7. - rib * .9)) * .5 + smoothstep(.10, .03, rib);
    col = mix(vec3(.030, .060, .014), vec3(.065, .095, .020), f); col = mix(col, vec3(.16, .17, .05), vein * .55); col = mix(col, vec3(.17, .095, .03), smoothstep(.72, 1., rib + .35 * f) * .8); if (o.x < .13) col = vec3(.09, .07, .03); rough = .42 + .25 * f;
  } else {
    col = mix(vec3(.020, .010, .005), vec3(.062, .032, .015), f * .8 + .2 * fine); float wear = smoothstep(.5, .75, f2); col = mix(col, vec3(.085, .052, .028), wear * .5); rough = .50 + .2 * wear;
    n = normalize(vec3(.03 * (fine - .5), 1., .10 * (f - .5)));
  }
  // Shadow, closeness, bounce.
  vec3 pl = p + n * .011;
  vec4 bc = bounce(pl, n, kind == 1 ? id : -1); ao = clamp(ao, 0., 1.) * bc.a; if (kind == 1) ao *= mix(.35, 1., smoothstep(-.9, .4, n.y + p.y * .7));
  float deep = kind == 0 ? 0. : smoothstep(.02, -.16, q.y > 1.1 ? 1. : max(abs(q.z) - W, -q.x - L + .1)); if (kind != 2 || inside > .5) { ao *= mix(1., .40, deep); bc.rgb *= mix(1., .55, deep); }
  float open = ballShade(pl, id), sh = open * mix(kind == 2 ? .06 : .20, 1., smoothstep(0., 1., clamp(shade, 0., 1.)));      // paper lets a little through

  // Light.
  vec3 vw = -rd, h = normalize(KEYDIR + vw); float side = dot(n, KEYDIR), nl = max(side, 0.), nv = max(dot(n, vw), .03), nh = max(dot(n, h), 0.), a = max(rough * rough, .01), a2 = a * a;
  float D = a2 / (3.1416 * pow(nh * nh * (a2 - 1.) + 1., 2.)), g = a * .5 + .001, G = 1. / ((nl * (1. - g) + g) * (nv * (1. - g) + g) * 4.), F = .04 + .96 * pow(1. - max(dot(h, vw), 0.), 5.);
  vec3 c = (col / 3.1416 + min(D, 40.) * G * F) * KEY * 3.1 * nl * sh + col * (FILL * (.6 + .4 * n.y) * 3. * ao + bc.rgb * KEY * (kind == 0 ? .65 : .5));
  c += room(reflect(rd, n), rough) * (.04 + .5 * (1. - rough) * pow(1. - nv, 5.)) * ao + BACK * pow(1. - nv, 3.5) * max(dot(n, vec3(.5164, .3615, -.7746)), 0.) * ao * .55;
  if (kind == 1) c += max(smoothstep(-.30, .35, side) - smoothstep(0., .5, side), 0.) * vec3(.13, .020, .0) * KEY * sh;            // light that went into the rind and came out red
  if (kind == 2) c += pow(col, vec3(1.25)) * KEY * vec3(1., .70, .42) * max(-side, 0.) * open * smoothstep(.0, .7, q.y) * mix(.55, 1., wet) * .95 * inside;    // the lamp through the sheet
  if (kind == 3) c += vec3(.10, .13, .012) * KEY * max(-side, 0.) * sh * .8;
  if (kind == 0) { vec2 r = balls(p, reflect(rd, n)); if (r.y >= 0.) c += vec3(.40, .10, .006) * KEY * .10 * exp(-r.x * 5.) * (.6 + .8 * f); }                  // the varnish remembers them
  return vec4(film(c * mix(.035, 1., uLight)), kind == 0 ? pool * pool : 1.);
}
void main(){
  int n = uFine > .5 ? 2 : 1; vec4 c = vec4(0.);
  for (int y = ZERO; y < n; y++) for (int x = ZERO; x < n; x++) { vec4 s = pixel(gl_FragCoord.xy + (vec2(x, y) + .5) / float(n) - .5); c += vec4(s.rgb * s.a, s.a); }
  outColor = c / float(n * n);
}
`;
