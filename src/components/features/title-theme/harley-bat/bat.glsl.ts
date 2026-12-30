import { GLSL_COMMON } from "../kit";

/**
 * The bat, standing on its knob in a narrow canvas of its own. It was turned on a lathe, so it needs no ray march:
 * radius at height `v` gives the outline, the angle round it gives the ink, the dents and the light, and rolling it
 * only adds to that angle. All lengths are in bat lengths. The canvas is VIEW_W wide and VIEW_H high.
 */
export const VIEW_W = 0.17;
export const VIEW_H = 1.03;

export const BAT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uRoll; uniform float uHits; uniform float uExposure;
uniform vec3 uKeyDir; uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uRim; uniform vec3 uBounce;
uniform sampler2D uInk; uniform float uLod;
out vec4 outColor;
// 0, but D3D cannot know, so it does not unroll the loops (4 s of compiling).
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float PI = 3.14159265;
float radius(float v){
  float r = mix(.0192, .0225, smoothstep(.20, .44, v)) + .0405 * smoothstep(.41, .80, v) + .0012 * smoothstep(.80, .92, v);
  r += .0125 * exp(-max(v - .026, 0.) / .0085);                               // flare into the knob
  float k = (v - .0150) / .0155;
  if (v < .026) r = max(.0350 * sqrt(max(0., 1. - k * k * abs(k))), 0.);
  float e = max(0., v - .938) / .062;
  return r * sqrt(max(0., 1. - pow(e, 2.7)));
}
float turn(float a){ return mod(a + PI, 2. * PI) - PI; }
float dent(float f, float v, vec4 d, float r){                                // d = angle, height, half width, half height
  vec2 q = vec2(turn(f - d.x) * r, v - d.y) / d.zw; float k = max(0., 1. - dot(q, q)); return k * k * (3. - 2. * k);
}
const vec4 DENTS[7] = vec4[7](vec4(.95, .800, .019, .030), vec4(-1.25, .872, .016, .022), vec4(-.75, .660, .012, .026), vec4(2.4, .770, .020, .026), vec4(-2.6, .845, .018, .034), vec4(1.45, .905, .012, .013), vec4(.35, .560, .008, .016));
const float DEEP[7] = float[7](.0042, .0034, .0030, .0036, .0040, .0026, .0022);
float dents(float f, float v, float r){
  float s = 0.; for (int i = ZERO; i < 7; i++) s += DEEP[i] * dent(f, v, DENTS[i], r);
  return s;
}
float tapeZone(float f, float v){ return smoothstep(.0012, -.0012, v - .338 - .0030 * sin(f + 1.) - .0016 * (hash21(vec2(floor(f * 9.), 2.)) - .5)) * smoothstep(.046, .049, v); }
float wrap(float f, float v){ return fract(v * 27. + f / (2. * PI)); }        // the tape climbs in a spiral, each turn over the last
vec3 round3(float f, float v, float r){ return vec3(sin(f) * r, v, cos(f) * r); }
float relief(float f, float v){
  float r = radius(v); vec3 p = round3(f, v, r);
  float h = -dents(f, v, r) + .0010 * (vnoise(p * vec3(210., 9., 210.)) - .5) + .0011 * (vnoise(p * vec3(70., 40., 70.)) - .5);
  float t = tapeZone(f, v), w = wrap(f, v);
  float cloth = .0024 + .0013 * w - .0016 * smoothstep(.93, 1., w) + .0010 * (vnoise(p * vec3(150., 60., 150.)) - .5);
  float split = smoothstep(.0011, .0, abs(turn(f - 1.02 - .05 * sin(v * 33.)) * r)) * smoothstep(.60, .66, v) * smoothstep(.80, .74, v);
  return mix(h - .0026 * split, cloth, t);
}
vec3 shade(float x, float v){
  float r = radius(v), k = clamp(x / max(r, 1e-4), -.9995, .9995), a = asin(k), f = a + uRoll;
  float e = .0011;
  vec2 g2 = vec2(0); for (int i = ZERO; i < 4; i++) { vec2 o = vec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0); g2 += o * relief(f + o.x * e / max(r, .01), v + o.y * e); }
  float df = g2.x / (2. * e), dv = g2.y / (2. * e);
  float slope = (radius(v + .0015) - radius(v - .0015)) / .003;
  vec3 n0 = normalize(vec3(k, -clamp(slope, -3., 3.), sqrt(1. - k * k))), side = vec3(sqrt(1. - k * k), 0., -k);
  vec3 n = normalize(n0 - side * df * .8 - vec3(0, 1, 0) * dv * .8), p = round3(f, v, r);
  // Ash: pale, open grain in long dark runs, bare where the varnish went, brown from hands near the tape.
  float g = vnoise(p * vec3(230., 7., 230.)), bands = vnoise(p * vec3(75., 2.2, 75.) + 3.), fine = fbm(p * 170.), cloud = fbm(p * vec3(26., 15., 26.) + 5.);
  float pores = smoothstep(.60, .80, vnoise(p * vec3(520., 26., 520.) + 9.)) * smoothstep(.35, .7, bands);
  vec3 c = mix(vec3(.335, .215, .105), vec3(.205, .115, .048), clamp(bands * .75 + g * .4 - .15, 0., 1.));
  float bare = smoothstep(.50, .66, cloud + .16 * smoothstep(.72, .86, v));
  c = mix(c, vec3(.345, .262, .165) * (.75 + .4 * g), bare * .8);
  c *= 1. - .55 * pores;
  float grime = smoothstep(.44, .72, fbm(p * vec3(34., 20., 34.) + 31.)), hands = smoothstep(.50, .345, v);
  c = mix(c, vec3(.052, .034, .021), clamp(grime * .50 + hands * .55 * (.5 + fine) , 0., .9));
  float rough = mix(.36, .72, clamp(bare + grime * .5, 0., 1.));
  float hollow = clamp(dents(f, v, r) / .0032, 0., 1.);                        // dents: crushed, dark with dirt, a pale lip
  c = mix(c, vec3(.050, .032, .021), hollow * (.45 + .5 * fine)); rough = mix(rough, .85, hollow);
  float knock = smoothstep(.70, .80, vnoise(p * vec3(60., 95., 60.) + 17.)) * smoothstep(.66, .80, v);
  c = mix(c, vec3(.39, .31, .21), knock * .45);
  // The ink sank into the grain and wore off with the wood.
  vec4 ink = textureLod(uInk, vec2(f / (2. * PI) + .5, v), uLod);
  float keep = ink.a * (1. - .55 * smoothstep(.55, .75, fine)) * (1. - .75 * hollow) * (1. - .30 * bare) * (.86 + .3 * g);
  c = mix(c, pow(ink.rgb / max(ink.a, .01), vec3(2.2)) * .85, clamp(keep * 1.25, 0., 1.)); rough = mix(rough, .5, keep * .5);
  // Paint it brought home from other walls, more after every hit.
  float spot = vnoise(p * vec3(58., 34., 58.) + 40.) * .65 + fine * .45, reach = smoothstep(.70, .84, v) * smoothstep(.965, .93, v);
  float pink = smoothstep(.0, .05, spot - .735 + .055 * uHits) * reach, blue = smoothstep(.0, .05, vnoise(p * vec3(50., 40., 50.) + 71.) * .65 + fine * .45 - .755 + .045 * uHits) * reach;
  c = mix(c, vec3(.62, .045, .20), pink * .9); c = mix(c, vec3(.025, .19, .46), blue * .9); rough = mix(rough, .42, max(pink, blue));
  // Cloth tape: grubby white, black in the folds, pink where dyed hair and hands met it.
  float t = tapeZone(f, v), w = wrap(f, v);
  if (t > .0) {
    float weave = .5 + .5 * sin(p.y * 1900.) * sin(f * 95.);
    vec3 q = mix(vec3(.36, .335, .30), vec3(.27, .245, .215), weave * .6) * (.72 + .5 * fine);
    q = mix(q, vec3(.055, .048, .044), clamp(smoothstep(.42, .72, fbm(p * vec3(40., 26., 40.) + 8.)) * .85 + .30 * smoothstep(.16, .27, v) * smoothstep(.32, .27, v), 0., .9));
    q = mix(q, vec3(.42, .09, .17), smoothstep(.55, .75, vnoise(p * vec3(45., 22., 45.) + 60.)) * .40);
    q *= 1. - .75 * smoothstep(.90, .99, w) - .35 * smoothstep(.10, .0, w);
    float fray = smoothstep(.325, .334, v); q = mix(q, vec3(.028, .027, .030), fray);   // finished with a turn of black
    c = mix(c, q, t); rough = mix(rough, mix(.95, .45, fray), t);
  } else c *= 1. - .5 * smoothstep(.352, .340, v);
  // Light: the club's gold lamps from the right, a purple return from the letters on the left.
  vec3 V = vec3(0, 0, 1), H = normalize(uKeyDir + V);
  float nl = max(dot(n, uKeyDir), 0.), nv = max(n.z, .05), nh = max(dot(n, H), 0.), al = rough * rough, a2 = al * al, dd = nh * nh * (a2 - 1.) + 1.;
  float spec = a2 / (PI * dd * dd) * .25 / mix(nv, 1., .5) * (.04 + .96 * pow(1. - max(dot(H, V), 0.), 5.));
  float open = 1. - .5 * hollow;
  vec3 col = (c / PI * 3.9 + spec * 1.9) * uKey * nl + c * uFill * (.65 + .35 * n.y) * open;
  col += (c * .8 + .012) * uBounce * max(dot(n, normalize(vec3(-.9, .05, .30))), 0.) * open;
  col += uRim * pow(1. - n.z, 3.) * smoothstep(-.2, .9, n.x) * (.05 + c);
  col *= uExposure; return pow(clamp(col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14), 0., 1.), vec3(1. / 2.2));
}
void main(){
  float px = ${VIEW_H.toFixed(3)} / uRes.y; vec4 sum = vec4(0);
  for (int j = ZERO; j < 3; j++) for (int i = ZERO; i < 2; i++) {
    vec2 q = (gl_FragCoord.xy + vec2((float(i) - .5) * .5, (float(j) - 1.) * .333)) * px - vec2(${(VIEW_W / 2).toFixed(4)}, .0100);
    float r = radius(q.y), s = q.x < 0. ? -1.5708 : 1.5708, edge = r + (r > .004 ? relief(s + uRoll, q.y) : 0.);
    float slope = (radius(q.y + .001) - radius(q.y - .001)) / .002;
    float a = clamp((edge - abs(q.x)) / sqrt(1. + slope * slope) / px + .5, 0., 1.) * step(-.0004, q.y) * step(q.y, 1.0003);
    if (a > 0.) sum += vec4(shade(q.x, q.y) * a, a);
  }
  outColor = sum / 6.;
}`;
