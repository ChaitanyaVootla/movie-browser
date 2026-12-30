import { litFragment } from "../kit";
import { PARTS } from "./parts";

/**
 * All plates in one distance field. Every part carries its own position, scale and
 * turn (uniforms), so the same shader draws the locked gauntlet and the plates in
 * flight. A sphere round each part keeps the far ones cheap. `map` holds the bare
 * shapes; seams, edges and wear live in `material` (short compile on Windows).
 */
export const MARK42_FRAGMENT = litFragment(`
#define N ${PARTS.length}
#define LENS ${PARTS.findIndex((p) => p.name === "lens")}
uniform vec4 uPos[N];    // xyz + scale
uniform vec4 uTurn[N];   // object -> part
uniform vec4 uSize[N];   // half sizes + bounding radius
uniform vec4 uKind[N];   // kind, tone, taper, seed
uniform float uGlow;     // the repulsor
vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float groove(float d, float w){ return smoothstep(w, 0., abs(d)); }

float link(vec3 q, vec3 h, float taper){                       // a finger link: a faceted sleeve over a ribbed joint
  float y = q.y / h.y, k = (1. - taper * smoothstep(-.1, 1.05, y)) * (1. + .07 * smoothstep(-.35, -.7, y));
  vec3 c = vec3(q.x / k, q.y - h.y * .13, q.z / k + .16 * h.z * y * y), a = abs(c);
  float d = sdRoundBox(c, vec3(h.x, h.y * .91, h.z), h.x * .55) * .9;
  d = smax(d, (a.x * .82 + a.z * .58 - h.x * 1.02) * .9, h.x * .16);
  d = smax(d, (a.x * .3 + c.y - h.y * (taper > .3 ? .74 : 1.02)) * .8, h.x * .12);        // the end is cut, not round
  float r = h.x * (.78 + .07 * sin(q.y / h.x * 15.));
  return min(d, max(length(q.xz) - r, abs(q.y + h.y * .5) - h.y * .7));
}
vec3 unroll(vec3 q, vec3 h, float seed){       // round the arm, up the arm, radius; cut with a dog-leg, no two alike
  float z = q.z + h.z, s = sin(seed * 9.), big = step(.2, h.y);
  float u = atan(q.x, z) * h.z;
  return vec3(u + big * s * (.10 * q.y + .05 * smoothstep(-.05, .1, q.y)), q.y, length(vec2(q.x, z)));
}
float outline(vec2 m, vec3 h){ m = abs(m) - vec2(h.x * h.z, h.y); return max(max(m.x, m.y), (m.x + m.y + .05 + .05 * step(.2, h.y)) * .7071); }
float plate(vec3 q, vec3 h, float taper, float seed){       // a sheet bent round the arm, hammered a little full
  vec3 m = unroll(q, h, seed);
  float belly = .016 * step(.2, h.y) * (1. - min(m.x * m.x / (h.x * h.x * h.z * h.z), 1.)) + .003 * sin(m.x * 31. + seed) * sin(m.y * 23.);
  return smax(outline(m.xy, h), abs(m.z - h.z - taper * q.y - belly) - .022, .022);
}
float palm(vec3 q, vec3 h){
  float y = q.y / h.y, w = 1. - .30 * smoothstep(.15, -1.1, y) - .05 * smoothstep(.5, 1.1, y);
  vec3 c = vec3((q.x + .02 * y) / w, q.y + .30 * q.x * q.x + .05 * q.x, q.z - .7 * q.x * q.x + .05 * y * y);
  float d = sdRoundBox(c, h, .085) * .84;
  d = smin(d, sdEllipsoid(q - vec3(0, .20, .03), vec3(.30, .085, .105)), .06);                 // pads under the fingers
  d = smin(d, sdEllipsoid(q - vec3(-.2, -.06, .035), vec3(.085, .2, .10)), .06);               // the outer edge of the hand
  float r = length(q.xy + vec2(0, .02));
  return smax(d + .012 * step(0., q.z) * groove(r - .212, .010), -max(r - .152, .035 - q.z), .02);      // the seat of the repulsor
}
float lens(vec3 q, vec3 h){
  return min(sdTorus(q.xzy - vec3(0, .02, 0), h.x, .021), sdEllipsoid(q + vec3(0, 0, .03), vec3(h.x * .92, h.x * .92, .05)));
}
float core(vec3 q, vec3 h, float taper){
  return max((length(q.xz * vec2(1., h.x / h.z)) - h.x - taper * q.y - .013 * sin(q.y * 62.)) * .8, abs(q.y) - h.y);
}
float part(int i, vec3 q){
  vec3 h = uSize[i].xyz; vec4 k = uKind[i];
  if (k.x < .5) return link(q, h, k.z);
  if (k.x < 1.5) return plate(q, h, k.z, k.w);
  if (k.x < 2.5) return palm(q, h);
  if (k.x < 3.5) return lens(q, h);
  return core(q, h, k.z);
}
int near_;
float map(vec3 p){
  float d = 9.;
  for (int i = ZERO; i < N; i++){
    vec4 at = uPos[i]; vec3 q = p - at.xyz;
    float b = length(q) - uSize[i].w * at.w;
    if (b > d) continue;
    if (b > .28) { d = b; continue; }
    b = part(i, qrot(uTurn[i], q) / at.w) * at.w;
    if (b < d) { d = b; near_ = i; }
  }
  return d;
}
/** Seams (x) and nearness to an outer edge (y) at a point of part \`i\`. */
vec2 detail(vec3 q, vec3 h, vec4 k, vec3 n){
  if (k.x < .5) {
    float tip = step(.3, k.z), a = abs(q.x) / h.x;
    float s = groove(q.y - h.y * mix(.46, .02, tip) + .3 * abs(q.x) * tip, .010) + groove(q.x, .006) * step(q.y, h.y * .4);
    float f = abs(abs(n.x) - abs(n.z) * .7);
    return vec2(s, max(smoothstep(.3, .0, f) * .8, smoothstep(.3, .6, abs(n.y))));
  }
  if (k.x < 1.5) {
    vec3 m = unroll(q, h, k.w); float s = sin(k.w * 9.);
    float g = groove(m.y - .3 * h.y * s - .55 * m.x * s, .009) + groove(m.x - .42 * h.x * h.z * s, .008) * step(m.y * s, .3 * h.y);
    return vec2(g * step(.2, h.y), smoothstep(-.034, -.004, outline(m.xy, h)));
  }
  if (k.x < 2.5) {
    vec2 m = q.xy + vec2(0, .02); float r = length(m), a = atan(m.x, m.y);
    float s = groove(abs(fract(a * .9549 + .13) - .5) / .9549 * r, .010) * smoothstep(.17, .19, r) + groove(r - .212, .010);
    return vec2(s * step(0., q.z), max(smoothstep(.95, .6, abs(n.z)) * .75, smoothstep(.166, .156, r) * step(.146, r)));
  }
  return vec2(0);
}
// Every noise the wear needs, in one loop: one inlined call instead of twelve.
const vec4 F[12] = vec4[12](vec4(7,7,7,0), vec4(14.2,14.2,14.2,17), vec4(28.8,28.8,28.8,3), vec4(60,60,60,0), vec4(17,17,17,0), vec4(41,41,41,0),
  vec4(3.4,1.4,3.4,5), vec4(38,3.5,38,0), vec4(3.1,3.1,3.1,7), vec4(5,5,5,2), vec4(6.3,6.3,6.3,1.7), vec4(1.9,1.9,1.9,11));
Mat material(vec3 p, vec3 n){
  int id = near_;                                                        // set by the last map() call of this pixel's normal
  vec4 k = uKind[id]; vec3 h = uSize[id].xyz;
  vec3 q = qrot(uTurn[id], p - uPos[id].xyz) / uPos[id].w, m = qrot(uTurn[id], n), s = q + k.w * 3.7;
  float z[12]; for (int i = ZERO; i < 12; i++) z[i] = vnoise(s * F[i].xyz + F[i].w);
  float g = z[0] * .52 + z[1] * .27 + z[2] * .17, fine = z[3], blot = z[4] * .5 + z[5] * .22 + g * .45, tone = k.y;
  if (k.x < .5 && q.y < -h.y * .7) tone = 2.;                                                   // the ribbed joint under a link
  if (k.x > 1.5 && k.x < 2.5 && length(q.xy + vec2(0, .02)) < .146) tone = 2.;                      // the empty seat of the repulsor
  if (tone > 2.5) {                                                                              // repulsor
    float r = length(q.xy) / h.x;
    if (r > .9) return Mat(vec3(.30, .31, .32) * (.5 + g), .36, 1., vec3(.05, .08, .10) * uGlow);
    float web = smoothstep(.05, .015, abs(r - .52)) + smoothstep(.05, .02, abs(sin(atan(q.x, q.y) * 1.5)) * r);
    vec3 light = mix(vec3(.36, .68, 1.), vec3(.86, .96, 1.), smoothstep(.75, .1, r));
    return Mat(vec3(.08, .10, .11), .2, 0., light * (.05 + 1.9 * uGlow) * (1. - .8 * clamp(web, 0., 1.)) * (1. - .4 * r));
  }
  vec3 toLens = uPos[LENS].xyz + qrot(vec4(-uTurn[LENS].xyz, uTurn[LENS].w), vec3(0, 0, .2)) - p;      // its light on the hand
  vec3 cold = vec3(.42, .74, 1.) * uGlow * max(dot(n, normalize(toLens)) + .15, 0.) * .045 / (dot(toLens, toLens) + .03);
  if (tone > 1.5) { vec3 c = vec3(.030, .031, .034) * (.5 + .9 * g); return Mat(c, .42, .8, c * cold * 6.); }
  vec2 sharp = detail(q, h, k, m);
  vec3 gold = mix(vec3(.40, .265, .12), vec3(.58, .43, .24), smoothstep(.3, .7, g));
  vec3 red = mix(vec3(.105, .006, .010), vec3(.20, .013, .018), g);
  vec3 c = tone < .5 ? gold : red;
  float rough = tone < .5 ? .34 : .27, metal = tone < .5 ? .95 : .62;
  float soot = smoothstep(.33, .60, z[6] * .55 + g * .45 + .22 * smoothstep(.2, -1., p.y + .55));      // burnt and handled, worse low down
  c *= mix(1., .16, soot * .85); rough += .24 * soot;
  c *= .72 + .5 * z[7];                                                // brushed, then rubbed
  float knocks = smoothstep(.40, .54, z[8]);                                       // they come in patches
  float rid = ridged(vec3(s.x * 5.2 + s.y * 2.4, s.y * 1.7, s.z * 4.));
  float cut = smoothstep(.885, .915, rid) * knocks, bruise = smoothstep(.80, .87, rid) * knocks;
  float hair = scratches(s.xy * 1.9 + s.z) * smoothstep(.4, .6, z[9]);
  float edgy = sharp.y * .34 + blot * .72;
  float hit = z[10] + .22 * z[2] + .4 * step(.62, z[11]);       // a few torn spots
  float chip = max(max(smoothstep(.705, .725, edgy), cut), smoothstep(.215, .20, hit));
  float burnt = max(max(smoothstep(.625, .67, edgy), bruise), smoothstep(.28, .235, hit)) * (1. - chip);      // a dark line round the bare metal
  c *= 1. - .86 * clamp(burnt, 0., 1.); rough += .2 * burnt;
  c *= 1. - .6 * hair;
  c = mix(c, vec3(.55, .56, .58), chip); rough = mix(rough, .24 + .25 * fine, chip); metal = mix(metal, 1., chip);
  float seam = clamp(sharp.x, 0., 1.);
  c *= 1. - .93 * seam; rough = mix(rough, .8, seam);
  return Mat(c, clamp(rough + .1 * (fine - .5), .12, .9), metal, c * cold);
}`).replace(/^ if\(uShadow>0\..*$/m, ""); // no ground shadow here (snow is painted): a third less to compile
