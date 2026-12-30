import { GLSL_COMMON } from "../kit";
import { STONES } from "./motion";

/** Camera pitch: standing in front of it, looking a little down. */
export const PITCH = 0.2;
export const STONE_COUNT = STONES.length / 4;

/**
 * Two rough branches tied with cord in a heap of stones, in a wood with the sun behind it. One
 * marched scene, orthographic. What is hit only picks inputs; one copy of the light code.
 * World: ground y = 0; uOrigin = where (0,0,0) falls in device px, uUnit = device px per unit.
 */
export const GRAVE_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uOrigin; uniform float uTime, uFine, uUnit, uOver; uniform vec3 uJoint; uniform mat3 uM; uniform vec4 uS[${STONE_COUNT}];
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const vec3 SUN = vec3(.7071, .4596, -.5374), SUNC = vec3(1.35, 1.16, .80);
float which, wood, cordd; int stoneId; vec3 local;                            // what map() was nearest to: 1 stone, 2 branch, 3 cord
float h1(float x){ return hash21(vec2(x, 3.7)); }
float ell(vec3 p, vec3 r){ float k = length(p / r); return k * (k - 1.) / max(length(p / (r * r)), 1e-3); }
float limb(vec3 p, float a, float b, float r){                               // along y from a to b, bent, thinner to the end, broken off
  p.x -= .022 * sin(p.y * 2.6 + r * 60.) + .010 * sin(p.y * 6.1 + r * 90.); p.z -= .015 * sin(p.y * 3.3 + 2.);
  float an = atan(p.z, p.x), w = r * (1. - .22 * smoothstep(a, b, p.y)) * (1. + .07 * sin(an * 3. + p.y * 4.) + .05 * sin(p.y * 9. + r * 200.));
  float l = length(p.xz), d = l - w; if (d > .09) return max(d, max(p.y - b, a - p.y));
  d += .020 * abs(vnoise(vec3(cos(an) * 2.6, p.y * 5.5, sin(an) * 2.6) + r * 300.) - .5) * 2. - .013 - .009 * smoothstep(.50, .85, vnoise(vec3(p.xz * 9., p.y * 6.) + r * 500.));      // ribs of bark, knots
  float tear = .105 * vnoise(vec3(p.xz * 27., 3.)) + .022 * vnoise(vec3(p.xz * 62., 3.)), cut = max(p.y - b + tear - .25 * p.x, a - p.y + tear + .3 * p.x);
  return smax(d, cut, .006);
}
float cross3(vec3 p){
  vec3 c = uM * (p - uJoint); local = c; float far = length(c - vec3(0., clamp(c.y, -1.3, .5), 0.)); 
  float a = limb(c, -1.28, .50, .052), b = limb(vec3(c.y - .035 * c.x, c.x, c.z - .055), -.49, .46, .043), d = min(a, b);
  vec3 s = c - vec3(-.045, .26, .02); d = smin(d, max(length(s - vec3(-.66, .62, .42) * clamp(dot(s, vec3(-.66, .62, .42)), 0., .10)) - .018, -1.), .02);       // where a twig was
  wood = d;
  // The cord: tight turns over the two diagonals, lying on the wood.
  vec3 k = c - vec3(0., 0., .026); float round0 = length(k * vec3(1., 1., .9)), body = smin(a, b, .085); vec2 dg = vec2(c.x + c.y, c.x - c.y) * .7071;
  vec2 t1 = vec2(body - .004, dg.x - clamp(floor(dg.x / .0185 + .5), -2., 2.) * .0185), t2 = vec2(body - .012, dg.y - clamp(floor(dg.y / .0185 + .5), -2., 1.) * .0185);
  cordd = max(min(length(t1), length(t2)) - .0105, round0 - .155);
  vec3 e = c - vec3(.035, -.045, .115); e.x -= .10 * e.y * e.y * 9. - .015 * sin(e.y * 30.); cordd = min(cordd, max(length(e.xz) - .0085, abs(e.y + .09) - .095));  // the loose end
  return min(d, cordd);
}
float heap(vec3 p){
  float d = 9.; stoneId = 0;
  for (int i = ZERO; i < ${STONE_COUNT}; i++) {
    vec4 s = uS[i]; vec3 q = p - s.xyz; float h = h1(float(i) * 7.3 + 1.);
    q.xz = rot2(h * 6.3) * q.xz; q.xy = rot2((h - .5) * .9) * q.xy;
    vec3 r = s.w * vec3(1.05 + .25 * h, .62 + .22 * fract(h * 9.), .86); float e = ell(q, r);
    e = smax(e, dot(q, normalize(vec3(fract(h * 17.) - .5, .8, fract(h * 31.) - .5))) - r.y * .70, .035);            // a flat side
    e = smax(e, dot(q, normalize(vec3(fract(h * 53.) - .5, .15, fract(h * 71.) - .5))) - s.w * .72, .03);
    e = smax(e, dot(q, normalize(vec3(fract(h * 91.) - .5, .35, fract(h * 113.) - .5))) - s.w * .60, .02);
    if (e < d) { d = e; stoneId = i; }
  }
  return d;
}
float map(vec3 p){
  float c = cross3(p), s = p.y > .62 ? p.y - .46 : heap(p) - .050 * (vnoise(p * 6.3) - .5) + .022 * abs(vnoise(p * 15.) - .5) - .012 * (vnoise(p * 33.) - .5), d = min(c, s);
  which = s < c ? 1. : cordd < wood ? 3. : 2.; return d;
}
vec3 filmic(vec3 c){ c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }

vec4 pixel(vec2 px){
  vec2 s = (px - uOrigin) / uUnit; float cp = ${Math.cos(PITCH).toFixed(5)}, sp = ${Math.sin(PITCH).toFixed(5)};
  vec3 rd = vec3(0., -sp, -cp), ro = vec3(s.x, 0., 0.) + vec3(0., cp, -sp) * s.y - rd * 5.;
  float tg = -ro.y / rd.y, hit = 0., t = 0.;
  vec3 bc = ro - vec3(0., .93, 0.), k0 = vec3(1., .95, .62) / max(abs(rd), 1e-4), m0 = bc / (abs(rd) + 1e-4) * sign(rd), lo = -m0 - k0, hi = -m0 + k0;
  float enter = max(lo.y, lo.z), leave = min(min(hi.y, hi.z), tg);
  if (abs(s.x) < 1. && enter < leave) { t = enter; for (int i = ZERO; i < 88; i++) { float d = map(ro + rd * t); if (d < .0016) { hit = which; break; } t += d * .72; if (t > leave) break; } }
  if (hit < .5) t = tg;
  vec3 p = ro + rd * t, n = vec3(0., 1., 0.), c0 = local; float id = float(stoneId);

  // Every question to the scene in one loop: 0-3 the normal, 4-7 closeness, 8+ the sun.
  float ao = 1., k = 1., sun = 1., ts = .02; vec3 g0 = vec3(0.), e, at;
  for (int i = hit > .5 ? ZERO : ZERO + 4; i < 32; i++) {
    if (i < 4) { e = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.; at = p + e * .003; }
    else if (i < 8) at = p + n * .045 * float(i - 3); else at = p + n * .010 + SUN * ts;
    float d = map(at);
    if (i < 4) { g0 += e * d; if (i == 3) n = normalize(g0); }
    else if (i < 8) { ao -= max(.045 * float(i - 3) - d, 0.) * k * 2.3; k *= .7; }
    else { sun = min(sun, 9. * d / ts); ts += clamp(d, .02, .15); if (sun < .02 || ts > 1.8) break; }
  }
  ao = clamp(ao, 0., 1.); sun = clamp(sun, 0., 1.);

  // Surface.
  bool stone = hit > .5 && hit < 1.5, bark = hit > 1.5 && hit < 2.5, cord = hit > 2.5;
  bool across = abs(c0.x) > .062; vec3 q = across ? c0.yxz : c0;                                                               // along the limb = y
  vec3 c1 = stone ? p * 5. + id * 3.7 : bark ? vec3(atan(q.z, q.x) * 1.3, q.y * 2.4, across ? 5. : 1.) : vec3(p.xz * 3., 7.), c2 = stone ? p * 34. + id : bark ? vec3(atan(q.z, q.x) * 6.5, q.y * 9., across ? 5. : 1.) : cord ? vec3(dot(c0, vec3(90., 60., 40.)), 0., 0.) : vec3(p.xz * 40., 2.);
  float f = fbm(c1), v0 = 0.; vec3 g = vec3(0.);
  for (int i = ZERO; i < 4; i++) { vec3 o = .0045 * vec3(i == 1, i == 2, i == 3), pp = p + o, cc = uM * (pp - uJoint); if (across) cc = cc.yxz;
    float v = stone ? vnoise(pp * 34. + id) * .6 + vnoise(pp * 90.) * .4 : bark ? ridged(vec3(atan(cc.z, cc.x) * 3.2, cc.y * 5., across ? 5. : 1.)) : cord ? .5 + .5 * sin(dot(cc, vec3(260., 170., 90.))) : vnoise(vec3(pp.xz * 40., 2.)); if (i == 0) v0 = v; else g += (o / .0045) * (v - v0); }
  n = normalize(n - (g - dot(g, n) * n) * (stone ? .55 : bark ? .95 : cord ? .30 : .5)); n = normalize(n + rd * max(dot(n, rd), 0.) * 1.1);
  vec3 col; float rough = .85;
  if (stone) {
    float h = h1(id * 5.1 + 2.); col = mix(vec3(.038, .038, .039), vec3(.120, .112, .100), h) * (.35 + 1.25 * f) * (.55 + .9 * v0);
    float moss = smoothstep(.60, .74, vnoise(p * 6.5 + 30.) + .20 * n.y - .25 * (vnoise(p * 60.) - .3)); col = mix(col, vec3(.036, .036, .014) * (.4 + 1.2 * v0), moss * .8);
    col = mix(col, vec3(.19, .19, .155), smoothstep(.66, .72, vnoise(p * 17. + 60.)) * smoothstep(.5, .6, vnoise(p * 4. + 9.)) * .6);      // lichen
    rough = mix(.62, .9, moss);
  } else if (bark) {
    float tip = across ? abs(q.y) - .40 : q.y - .43, bare = max(smoothstep(.56, .64, f + .10 * (v0 - .5)), smoothstep(-.02, .015, tip + .03 * (v0 - .5))); col = mix(vec3(.016, .012, .009), vec3(.095, .073, .052), v0 * v0 * 1.4);
    col = mix(col, vec3(.185, .140, .092) * (.55 + .6 * vnoise(vec3(q.x * 90., q.y * 12., q.z * 90.))), bare * .85);                       // bark gone, dry wood
    col = mix(col, vec3(.060, .070, .034), .5 * smoothstep(.55, .7, vnoise(c0 * 9. + 4.)) * (1. - bare));
  } else if (cord) { col = vec3(.215, .165, .100) * (.45 + .75 * v0); rough = .95; }
  else { float nd = smoothstep(.62, .80, vnoise(vec3(p.x * 14. + p.z * 34., p.z * 60. - p.x * 22., 4.))) + smoothstep(.66, .82, vnoise(vec3(p.x * 44. - p.z * 16., p.z * 26. + p.x * 40., 9.))); col = mix(vec3(.026, .022, .016), vec3(.105, .066, .032), clamp(nd, 0., 1.) * .8) * (.5 + f); }        // needles on the soil

  // Light: the sun behind it to the right, through mist; a cold sky; a little back from the clearing.
  vec3 v = -rd, h = normalize(SUN + v); float nl = max(dot(n, SUN), 0.), nv = max(dot(n, v), .03), wrap = max((dot(n, SUN) + .35) / 1.35, 0.);
  float a = rough * rough, nh = max(dot(n, h), 0.), D = a * a / (3.1416 * pow(nh * nh * (a * a - 1.) + 1., 2.)), F = .04 + .96 * pow(1. - max(dot(h, v), 0.), 5.);
  float rim = pow(1. - nv, 2.6) * smoothstep(-.1, .75, dot(n, vec3(.93, .34, 0.)));
  vec3 c = col * (SUNC * (3.4 * nl * sun + .35 * wrap * ao) + vec3(.40, .47, .58) * (.50 + .50 * n.y) * ao * .80 + vec3(.34, .36, .38) * max(dot(n, normalize(vec3(-.35, .35, .87))), 0.) * ao * .85);
  c += SUNC * (D * F * nl * sun * .9 + rim * (.16 + .30 * sun) * mix(.4, 1., ao));
  c += vec3(.030, .036, .042) * smoothstep(.5, -.05, p.y) * .5;                // mist between us and its foot
  float pool = smoothstep(1., .30, length((p.xz - vec2(.02, .05)) / vec2(1.18, .86)) + .45 * (fbm(vec3(p.xz * 3.4, 5.)) - .5)) * .9;
  return vec4(filmic(c), hit > .5 ? 1. : pool);
}
void main(){
  int n = uFine > .5 ? 2 : 1; vec4 c = vec4(0.);
  for (int y = ZERO; y < n; y++) for (int x = ZERO; x < n; x++) { vec4 s = pixel(gl_FragCoord.xy + (vec2(x, y) + .5) / float(n) - .5); c += vec4(s.rgb * s.a, s.a); }
  outColor = c / float(n * n);
}
`;
