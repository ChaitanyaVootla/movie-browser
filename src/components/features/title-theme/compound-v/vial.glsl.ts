import { GLSL_COMMON } from "../kit";

/**
 * The vial, standing in a small canvas of its own and seen from a little above. It is round, so no ray march: each
 * pixel meets the front and the back of the glass in closed form, and what lies between them (how much liquid, its
 * tilted surface, bare glass) decides the colour. Lengths are in vial heights. The canvas is VIEW_W x VIEW_H.
 */
export const VIEW_W = 0.5;
export const VIEW_H = 1.02;
/** Below the vial's foot in the canvas: the near edge of the base hangs lower than its middle. */
export const FOOT_PAD = 0.045;

export const VIAL_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uLevel; uniform vec2 uLean; uniform float uChop; uniform float uFlow;
uniform float uGlow; uniform float uHeat; uniform float uRise; uniform float uExposure;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float PI = 3.14159265, S = .15, R = .198, C0 = .762, C1 = .918, RC = .137, WALL = .915;
const vec3 DEEP = vec3(.0008, .008, .105), BLUE = vec3(.004, .105, .74), HOT = vec3(.16, .72, 1.20);
float radius(float v){ return mix(R, .098, smoothstep(.600, .712, v)); }
vec3 p3(vec2 q){ return vec3(q, 4.); }
float strip(float f, float at, float w){ float d = (f - at) / w; return exp(-d * d * d * d); }
float surface(vec2 q){ return uLevel + uLean.x * q.x + uLean.y * q.y + uChop * (.55 * sin(q.x * 27. + uFlow * 9.) + .45 * sin(q.x * 13. - q.y * 21. - uFlow * 7.)); }
vec3 glowing(vec3 p, float path){                                              // clouds hanging in it, turned by every knock
  float t = uFlow * .6; vec3 w = p * vec3(9., 6.5, 9.) + vec3(t, -t * .5, 3.); w.xz += .9 * vec2(vnoise(w * .8 + 5.), vnoise(w * .8 + 9.));
  float cloud = smoothstep(.30, .78, .62 * vnoise(w) + .38 * vnoise(w * 2.3 + 4.));
  float thick = 1. - exp(-path * 7.5), low = 1. - .42 * smoothstep(.06, uLevel, p.y);
  float core = exp(-pow(p.x / .13, 2.) - pow((p.y - .20) / .19, 2.)), lit = clamp(cloud * .72 + core * .50, 0., 1.4) * low;
  vec3 c = mix(DEEP, BLUE, clamp(thick * lit * 1.15, 0., 1.)) + HOT * thick * (pow(cloud, 3.) * (.10 + .42 * core) + .16 * core * core);
  return c * (.72 + 1.0 * uGlow);
}
vec4 cap(vec2 q, float px){                                                    // aluminium, crimped under the lip, a rubber bung in the top
  float ax = abs(q.x), a = clamp((RC - ax) / px + .5, 0., 1.); if (a <= 0.) return vec4(0);
  float zz = sqrt(max(0., RC * RC - q.x * q.x)), v = q.y + S * zz, zt = (C1 - q.y) / S, rt = length(vec2(q.x, zt));
  float dull = fbm(vec3(q * 34., 2.));
  if (v > C1 && rt < RC) {
    float lip = smoothstep(RC, RC - .012, rt), bung = smoothstep(.074, .066, rt), ang = atan(q.x, zt);
    float sheen = .30 + .55 * pow(.5 + .5 * cos(2. * ang - 1.1), 3.);
    vec3 c = vec3(.60, .62, .66) * sheen * mix(1.25, .62, lip) * (.65 + .6 * dull);
    c = mix(c, vec3(.040, .036, .038) * (.7 + dull) + vec3(.03) * smoothstep(.056, .070, rt), bung);
    c *= 1. - .8 * bung * smoothstep(.010, .005, length(vec2(q.x - .015, zt + .010)));                                      // where the needle went in
    c += vec3(1.0, .05, .015) * uHeat * .10 * smoothstep(-.2, .9, sin(ang));
    return vec4(c, 1.) * a;
  }
  float w = clamp(asin(clamp(q.x / RC, -1., 1.)), -1.57, 1.57), wob = .0030 * sin(w * 5.) + .0022 * sin(w * 11. + 1.);
  if (v < C0 + wob - .002 || v > C1 + .004) return vec4(0);
  a *= smoothstep(C0 + wob - .002, C0 + wob + px, v);
  float skirt = smoothstep(C0 + .052, C0 + .030, v + wob), fold = .5 + .5 * sin(w * 21. + 1.4 * sin(w * 5.)), f = w + skirt * .16 * cos(w * 21. + 1.4 * sin(w * 5.));
  float dent = exp(-dot(vec2(w + .45, (v - .868) * 14.), vec2(w + .45, (v - .868) * 14.)) * 9.); f += dent * .22;
  float env = .045 + .62 * strip(f, -.62, .22) + .16 * strip(f, .08, .42) + .34 * strip(f, 1.02, .13) + .10 * strip(f, -1.25, .2);
  float brushed = vnoise(vec3(w * 3., v * 420., 1.)), scuff = scratches(vec2(w * .32, v) * 5.);
  vec3 c = vec3(.58, .60, .64) * env * (.62 + .55 * brushed) * (.62 + .62 * dull);
  c = mix(c, c * (.35 + .95 * fold), skirt); c += vec3(.10, .105, .11) * scuff * (.3 + env);
  float groove = exp(-pow((v - (C0 + .054 + wob)) / .0045, 2.)) + .8 * exp(-pow((v - (C1 - .020)) / .0035, 2.));
  c *= 1. - .72 * clamp(groove, 0., 1.); c += vec3(.5) * env * exp(-pow((v - (C1 - .005)) / .0045, 2.));
  c *= 1. - .55 * smoothstep(.52, .74, vnoise(vec3(w * 4., v * 40., 7.))) * (.4 + .6 * skirt);                           // handled, tarnished
  c += BLUE * (.10 + .28 * uGlow) * smoothstep(C0 + .075, C0, v) * (.35 + .65 * fold);
  c += vec3(1.0, .05, .015) * uHeat * (strip(f, 1.0, .20) * .75 + .12 * strip(f, .5, .5)) * (.5 + .7 * brushed);
  return vec4(c, 1.) * a;
}
vec4 glass(vec2 q, float px){
  float v = q.y; for (int i = ZERO; i < 3; i++) { float r0 = radius(v); v = q.y + S * sqrt(max(0., r0 * r0 - q.x * q.x)); }
  float r = radius(max(v, 0.)), a = clamp((r - abs(q.x)) / px + .5, 0., 1.) * smoothstep(-px, px, v) * step(v, C0 + .03);
  if (a <= 0.) return vec4(0);
  float x = q.x, z = sqrt(max(0., r * r - x * x)), f = asin(clamp(x / r, -1., 1.)), slope = (radius(v + .004) - radius(v - .004)) / .008;
  vec3 n = normalize(vec3(x / r, -slope, z / r)); float edge = abs(x) / r;
  // Through the glass.
  float ri = r * WALL, zi = sqrt(max(0., ri * ri - x * x)), floorY = .052;
  vec3 c = vec3(.006, .010, .018); float al = .40;
  if (abs(x) < ri) {
    float vf = q.y + S * zi, vb = q.y - S * zi, hf = surface(vec2(x, zi)), hb = surface(vec2(x, -zi)), zb = max(-zi, (floorY - q.y) / S);
    float wet = smoothstep(px, -px, vf - hf), top = smoothstep(px, -px, vb - hb) * (1. - wet);
    float path = max(0., zi - zb);
    vec3 liquid = glowing(vec3(x * 1.25, q.y, .06), path * 2.6 * step(floorY, vf));
    liquid *= 1. - .86 * pow(abs(x) / ri, 3.2);
    for (int i = ZERO; i < 9; i++) {                                           // bubbles: most cling to the glass, a few rise
      float k = float(i), up = i < 3 ? fract(uRise * (1.2 + .3 * k) + k * .27) : 0.;
      vec2 b = i < 3 ? vec2(.05 * sin(k * 2.6 + up * 5.), mix(.07, uLevel - .02, up)) : vec2((hash21(vec2(k, 3.)) - .5) * .30, .07 + hash21(vec2(k, 8.)) * (uLevel - .12));
      float rb = (i < 3 ? .0050 : .0028 + .0036 * hash21(vec2(k, 1.))), d = length(q - b);
      float on = i < 3 ? step(.001, uRise) * step(uRise, .999) : 1.;
      liquid += on * (HOT * .20 * exp(-pow((d - rb) / .0018, 2.)) + vec3(.5, .7, .8) * .7 * smoothstep(.0024, .0006, length(q - b - vec2(-.3, .4) * rb)));
    }
    float sz = clamp((uLevel + uLean.x * x - q.y) / (S - uLean.y), -zi, zi);
    vec3 lid = mix(DEEP * 1.4, BLUE * .85 + HOT * .10, smoothstep(.2, .9, vnoise(vec3(x * 15., sz * 8., uFlow)) + .35 * exp(-x * x * 90.))) * (.70 + .9 * uGlow);
    lid += vec3(.35, .52, .75) * .17 * smoothstep(.55, .95, sin(x * 11. + sz * 6. + 1.8 + uFlow * 2.));
    // Above it: bare glass lit from below, and beads left behind by the last slosh.
    float over = max(0., q.y - uLevel); vec3 bare = vec3(.004, .006, .010) + BLUE * .16 * exp(-over * 13.) * (.5 + uGlow); al = max(al, .42 + .4 * exp(-over * 9.));
    vec2 bc = vec2(f * 7., v * 34.), id = floor(bc); float hb2 = hash21(id), bead = smoothstep(.26, .12, length(fract(bc) - .5 - .25 * (vec2(hash21(id + 3.), hash21(id + 7.)) - .5))) * step(.72, hb2);
    bare += (BLUE * .6 + HOT * .22) * bead * exp(-over * 13.) * step(v, .62) * .8;
    if (v > .69) { bare = (vec3(.016, .015, .017) + vec3(.05, .055, .065) * strip(f, -.6, .3)) * (.5 + .8 * vnoise(p3(q * 60.))) + BLUE * .03 * smoothstep(.74, .69, v); al = .95; }    // the bung, down in the neck
    c = mix(mix(bare, lid, top), liquid, wet); al = mix(al, 1., max(wet, top));
    float men = exp(-pow((vf - hf - .003) / .0042, 2.)) * smoothstep(1., .8, abs(x) / ri), back = exp(-pow((vb - hb) / .0032, 2.)) * (1. - wet);
    c += HOT * (men * .62 + back * .22) * (.50 + .7 * uGlow) * (.45 + .75 * vnoise(vec3(x * 26., 4., uFlow)));
  } else c += BLUE * (.04 + .34 * smoothstep(1., WALL, edge)) * smoothstep(uLevel + .10, uLevel - .02, v) * (.5 + .8 * uGlow);
  {
    float vf = mix(v, q.y + S * zi, .7);
    if (vf < floorY) {                                                         // the thick foot pipes the light
      float k = smoothstep(.0, floorY, vf); c = mix(DEEP + BLUE * .22, BLUE * .55 + HOT * .32, k * k) * (.55 + .8 * uGlow) * (.40 + .75 * strip(f, .22, .55) + .22 * sin(f * 9. + 2.)) * (1. - .75 * pow(edge, 4.)); al = 1.;
      c *= .30 + .70 * smoothstep(.003, .020, abs(vf - .031));
    }
  }
  // On the glass: a label somebody tore off, grease, a thumb.
  float rag = -.16 + 1.15 * (v - .315) + .34 * smoothstep(.385, .40, v) - .30 * smoothstep(.235, .20, v) + .30 * (vnoise(vec3(v * 17., 1.5, 4.)) - .5) + .10 * (fbm(vec3(v * 70., 3., 1.)) - .5);
  float inV = smoothstep(.148, .152, v + .003 * sin(f * 9.)) * smoothstep(.482, .478, v - .004 * sin(f * 7. + 1.)), paper = inV * smoothstep(.02, -.01, f - rag), core = inV * smoothstep(.02, -.02, f - rag + .04 + .17 * fbm(vec3(v * 24., f * 3., 9.)));
  float hz = fbm(vec3(f * 5., v * 13., 21.)), wipe = smoothstep(.42, .75, vnoise(vec3(f * 2.2 + v * 7., v * 30. - f * 9., 5.)));
  if (paper > 0.) {
    float fib = fbm(vec3(f * 24., v * 90., 6.)), lit = .085 + .30 * strip(f, -.62, .52), crease = fbm(vec3(f * 5. + v * 9., v * 15. - f * 3., 2.));
    vec3 p = mix(vec3(.62, .60, .55), mix(vec3(.50, .45, .36), vec3(.24, .185, .125), smoothstep(.32, .72, hz)), core) * (.60 + .7 * fib) * (.62 + .75 * smoothstep(.30, .62, crease));
    float rule = (exp(-pow((v - .405) / .0022, 2.)) + exp(-pow((v - .360) / .0022, 2.)) + exp(-pow((v - .315) / .0022, 2.))) * step(-1.05, f);
    p *= 1. - .55 * rule * core;
    vec2 bp = vec2(f + .62, (v - .235) * 5.) * mat2(.88, -.47, .47, .88); float drag = fbm(vec3(bp.x * 2.2, bp.y * 17., 5.));      // two fingers, wiped across
    float blood = smoothstep(.42, .62, drag + .34 * exp(-bp.x * bp.x * 5.) - .30) * smoothstep(.20, .13, abs(abs(bp.y) - .17)) * smoothstep(.62, .2, abs(bp.x)) + smoothstep(.030, .020, length(vec2(f + .98, (v - .428) * 5.))) + smoothstep(.018, .010, length(vec2(f + .80, (v - .447) * 5.)));
    p = mix(p, vec3(.105, .008, .005) * (.6 + .8 * fib), clamp(blood, 0., 1.) * .90);
    p *= 1. - .45 * smoothstep(.05, .0, abs(fract(f * .9 + v * 3.1 + .35) - .5)) * smoothstep(.3, .6, hz);
    vec3 pc = p * lit + p * (BLUE + HOT * .25) * (.06 + .16 * uGlow) * (1.7 - .75 * core) * smoothstep(-1.6, -.1, f) * 2.1 + p * vec3(.8, .05, .02) * uHeat * smoothstep(-.6, .5, f);
    c = mix(c, pc, paper); al = mix(al, 1., paper);
  }
  c *= 1. - .30 * inV * (1. - paper) * smoothstep(.40, .75, fbm(vec3(f * 16., v * 34., 14.))) * smoothstep(.85, .1, f - rag);      // glue it left behind
  float grime = smoothstep(.42, .72, fbm(vec3(f * 6., v * 16., 51.))) * (smoothstep(.17, .03, v) * .75 + exp(-pow((v - .66) / .045, 2.)) * .7 + .22);   // dirt settles at the foot and the shoulder
  c = mix(c, vec3(.022, .019, .017) + c * .25, grime * .75 * (1. - .5 * paper)); al = max(al, grime * .7);
  float shadowed = 1. - .5 * paper, nv = clamp(n.z * .99 + n.y * S, 0., 1.), fres = .04 + .96 * pow(1. - nv, 4.);
  vec3 env = vec3(.75, .82, .90) * exp(-pow((f + .82) / .075, 2.)) * smoothstep(.05, .16, v) * smoothstep(.62, .47, v) * (.12 + .88 * smoothstep(.60, .36, hz)) * .52;
  env += vec3(.30, .58, 1.) * strip(f, 1.02, .060) * smoothstep(.05, .12, v) * smoothstep(.60, .50, v) * (.2 + .8 * smoothstep(.62, .40, hz)) * .60;
  float sh = v + .010 * f * f; env += (vec3(.80, .88, 1.) * exp(-pow((sh - .648) / .0055, 2.) - pow((f + .50) / .42, 2.)) * .85 + vec3(.35, .6, 1.) * exp(-pow((sh - .662) / .005, 2.) - pow((f - .72) / .34, 2.)) * .6) * (.25 + .75 * smoothstep(.60, .38, hz));
  env += vec3(1.5, .07, .02) * uHeat * (strip(f, .86, .07) * smoothstep(.04, .12, v) * smoothstep(.62, .52, v) * (.3 + .7 * smoothstep(.62, .4, hz)) + .35 * strip(f, 1.15, .22) + .5 * exp(-pow((v - .650) / .014, 2.) - pow((f - .6) / .35, 2.)));
  c *= 1. - .55 * clamp(uHeat, 0., 1.) * strip(f, .95, .30);
  c += env * mix(.62, .16, paper) + vec3(.30, .45, .68) * fres * .30 * shadowed + vec3(.10, .14, .19) * scratches(vec2(f * .2, v) * 3.6) * smoothstep(.45, .7, hz) * (.6 + .6 * uGlow) * (1. - paper);
  float grease = .5 * wipe * smoothstep(.35, .7, hz) + .5 * smoothstep(.60, .85, hz);
  vec2 t = vec2((f - .60) * .19, v - .315); t = mat2(.94, -.34, .34, .94) * t; float dt = length(t * vec2(1., .72)), ridge = .5 + .5 * sin(dt * 780. + 3. * vnoise(vec3(t * 60., 2.)) + t.x * 60.);
  float thumb = smoothstep(.052, .036, dt) * (.30 + .70 * ridge) * smoothstep(.25, .6, vnoise(vec3(t * 48., 11.)));
  c = mix(c, vec3(.075, .115, .175) * (.7 + .6 * uGlow), (grease * .42 + thumb * .42) * (1. - paper)); al = max(al, (grease * .3 + thumb * .4));
  al = max(al, clamp(max(env.b, env.r) * .9 + fres * .8, 0., 1.));
  return vec4(c * al, al) * a;
}
void main(){
  float px = ${VIEW_H.toFixed(3)} / uRes.y; vec4 sum = vec4(0);
  for (int j = ZERO; j < 2; j++) for (int i = ZERO; i < 2; i++) {
    vec2 q = (gl_FragCoord.xy + (vec2(i, j) - .5) * .5) * px - vec2(${(VIEW_W / 2).toFixed(3)}, ${FOOT_PAD.toFixed(3)});
    vec4 g = glass(q, px), k = cap(q, px); sum += k + g * (1. - k.a);
  }
  sum *= .25; if (sum.a <= 0.) { outColor = vec4(0); return; }
  vec3 col = sum.rgb / sum.a * uExposure; col = pow(clamp(col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14), 0., 1.), vec3(1. / 2.2));
  outColor = vec4(col * sum.a, sum.a);
}`;
