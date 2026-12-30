import { JOINTS } from "./cat";

/** One quad per thing: 0 = a bead, 1 = a glow, 2 = the beam under the sand, 3 = a shadow on the ground, 4 = the light on the ground. */
export const BEAD_VERT = `#version 300 es
layout(location=0) in vec4 aBox;                                              // x, y, half size (px), kind
layout(location=1) in vec4 aTurn;                                             // cord direction, roll about it, lean to the viewer, mark
layout(location=2) in vec4 aLook;                                             // glow, light it gets, dice, how near the gold letters are
uniform vec2 uRes;
out vec2 vP; flat out vec4 vBox; flat out vec4 vTurn; flat out vec4 vLook;
void main(){
  vP = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (aBox.w < .5 ? 1.08 : 1.);
  vBox = aBox; vTurn = aTurn; vLook = aLook;
  vec2 at = (aBox.xy + vP * aBox.z) / uRes * 2. - 1.;
  gl_Position = vec4(at.x, -at.y, 0, 1);
}`;

export const BEAD_FRAG = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vBox; flat in vec4 vTurn; flat in vec4 vLook;
uniform sampler2D uMarks; uniform vec3 uKeyDir, uKey, uFill, uRim, uGlow; uniform vec4 uLamp;
out vec4 outColor;
float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float mark(vec2 uv, float k){ vec2 c = vec2(mod(k, 4.), floor(k / 4.)); return any(greaterThan(abs(uv), vec2(1.))) ? 0. : smoothstep(.1, .8, texture(uMarks, (c + uv * .5 + .5) / vec2(4., 2.), -.7).r); }
vec2 cut(vec3 n, float k){                                                      // depth of the engraving: x = the mark, y = the turned rings
  vec2 uv = n.xy / (1. + abs(n.z)) * 1.5; float r = length(uv);
  float ring = smoothstep(.075, .0, abs(r - 1.1)) + .5 * smoothstep(.04, .0, abs(r - 1.26));
  ring = max(ring, smoothstep(.035, .0, abs(abs(n.x) - .9)));
  return vec2(mark(uv, n.z > 0. ? k : mod(k + 3., 8.)), ring);
}
vec3 room(vec3 d, float rough){
  float w = mix(.05, .5, rough), win = smoothstep(.74 - w, .87 + w * .4, dot(d, uKeyDir)), card = smoothstep(.5 - w, .95, dot(d, normalize(vec3(-.75, .1, -.35))));
  return uKey * win * 1.1 + uRim * card * .3 + uFill * (.4 + .5 * d.y);
}
void main(){
  float r = length(vP);
  if (vBox.w > 3.5) { float f = max(0., 1. - length(vP * vec2(1., 1.5))); outColor = vec4(uRim * vLook.x * f * f * (3. - 2. * f), 0.); return; }
  if (vBox.w > 2.5) { float f = smoothstep(1., .25, length(vP * vec2(1., 1.35))); outColor = vec4(0., 0., 0., f * vLook.x); return; }
  if (vBox.w > 1.5) {                                                             // the beam: a fan of light that opens towards the sand
    float a = -vTurn.x; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(vP.x, vP.y); float x = q.x * .5 + .5, w = .03 + .42 * x;
    float f = exp(-q.y * q.y / (w * w) * 2.4) * smoothstep(0., .04, x) * pow(max(1. - x, 0.), 1.3) * smoothstep(1., .8, r);
    outColor = vec4(uGlow * f * vLook.x, 0.); return;
  }
  if (vBox.w > .5) { float f = max(0., 1. - r); outColor = vec4(uGlow * vLook.x * (f * f * f * .8 + .5 * exp(-r * r * 22.)), 0.); return; }
  float edge = clamp((1. - r) * vBox.z + .5, 0., 1.); if (edge <= 0.) discard;
  float l = min(r, .9995); vec2 q = vP / max(r, 1e-4) * l; vec3 N = vec3(q.x, -q.y, sqrt(1. - l * l));
  float ca = cos(vTurn.x), sa = -sin(vTurn.x), cl = cos(vTurn.z), sl = sin(vTurn.z), cr = cos(vTurn.y), sr = sin(vTurn.y);
  vec3 X = vec3(ca * cl, sa * cl, sl), up = normalize(cross(vec3(0, 0, 1), X)), out0 = cross(X, up);
  if (up.y < 0.) { up = -up; out0 = cross(X, up); if (out0.z < 0.) { X = -X; out0 = -out0; } }                 // marks stand upright on both legs
  vec3 Y = up * cr + out0 * sr, Z = out0 * cr - up * sr, n = vec3(dot(N, X), dot(N, Y), dot(N, Z));
  vec2 c = cut(n, vTurn.w); const float E = .035;
  vec2 cx = cut(normalize(n + vec3(E, 0, 0)), vTurn.w), cy = cut(normalize(n + vec3(0, E, 0)), vTurn.w);
  float g = noise(n * 5. + vLook.z * 40.), fine = noise(n * vec3(60., 22., 60.) + vLook.z * 9.);
  float pit = smoothstep(.7, .86, noise(n * 31. + vLook.z * 70.)), grit = noise(n * 74. + vLook.z * 13.), rub = noise(n * 3.1 + vLook.z * 90.);
  vec2 bump = (cx - c) * vec2(.6, 1.) * mat2(1, 0, 0, 1) / E; vec2 bumpY = (cy - c) * vec2(.6, 1.) / E;
  vec3 m = normalize(n + .07 * vec3(bump.x + bump.y, bumpY.x + bumpY.y, 0.) + .07 * (fine - .5) + .05 * (grit - .5) - .1 * pit * vec3(.5, .6, 0.));
  N = normalize(X * m.x + Y * m.y + Z * m.z);
  float worn = smoothstep(.55, .8, g) * .55, silver = c.x * (.12 + .88 * smoothstep(.25, .62, rub * .65 + fine * .35));
  vec3 alb = mix(vec3(.02, .022, .028), vec3(.055, .057, .066), g * .7 + worn); alb = mix(alb, vec3(.4, .43, .5), silver * .8); alb *= (1. - .75 * c.y) * (1. - .6 * pit) * (.72 + .56 * grit) * (1. - .55 * c.x * (1. - silver));
  float rough = mix(mix(.36, .58, g) + .12 * (grit - .5), .34, silver), metal = silver * .85, a = rough * rough, a2 = a * a;
  float ao = (.22 + .78 * smoothstep(1., .7, abs(n.x))) * vLook.y * (1. - .5 * c.y);
  vec3 V = vec3(0, 0, 1), L = uKeyDir, H = normalize(L + V); float nl = max(dot(N, L), 0.), nv = max(N.z, .03), nh = max(dot(N, H), 0.);
  vec3 f0 = mix(vec3(.05), alb, metal), dif = alb * (1. - metal);
  float D = a2 / (3.1416 * pow(nh * nh * (a2 - 1.) + 1., 2.)), k = a * .5, G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k) * 4.);
  vec3 F = f0 + (1. - f0) * pow(1. - max(dot(H, V), 0.), 5.);
  vec3 col = (dif / 3.1416 + min(D, 40.) * G * F) * uKey * 3.1 * nl * ao + dif * uFill * (.6 + .4 * N.y) * ao;
  col += room(reflect(-V, N), rough) * (f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - nv, 5.)) * ao;
  col += uRim * pow(1. - nv, 2.4) * (.1 + 2.3 * pow(max(dot(N, normalize(vec3(.72, .58, -.38))), 0.), 2.)) * ao;                       // the blue of the picture, behind it to the right
  col += uRim * silver * max(dot(N, normalize(vec3(.5, .5, .7))), 0.) * .3 * ao;
  col += vec3(.5, .33, .08) * vLook.w * pow(max(dot(N, vec3(-.95, .2, .24)), 0.), 2.) * (.03 + .3 * pow(1. - nv, 2.));          // and the gold of the letters
  vec3 to = vec3(uLamp.x - (vBox.x + N.x * vBox.z), (vBox.y - N.y * vBox.z) - uLamp.y, vBox.z * 1.1) / vBox.z; float d2 = dot(to, to); vec3 T = to / sqrt(d2);
  float lit = uLamp.w * max(dot(N, T), 0.) / (1. + .22 * d2);
  col += uGlow * lit * (dif * 9. + f0 * 1.6 * pow(max(dot(normalize(T + V), N), 0.), 24.) + .02) * vLook.y;
  col += (uGlow * (c.x * 2.3 * (.45 + .8 * rub) + c.y * .5 + .035) + vec3(.8, .82, 1.) * c.x * c.x * .55 * rub * vLook.x) * vLook.x;
  col = col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14);
  outColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)) * edge, edge);
}`;

/** The sand: every grain knows its place on the cat and finds its own way there and back down. */
export const SAND_VERT = `#version 300 es
layout(location=0) in vec4 aGrain;                                            // the bone's two joints, along it, across it
layout(location=1) in vec2 aDice;
uniform vec2 uRes, uFrom; uniform vec4 uFig; uniform float uT, uEnd; uniform vec3 uJoint[${JOINTS}]; uniform vec3 uGlow;
out vec4 vCol;
void main(){
  vec3 a = uJoint[int(aGrain.x)], b = uJoint[int(aGrain.y)]; vec2 dir = b.xy - a.xy; float len = max(length(dir), 1e-3); vec2 n = vec2(-dir.y, dir.x) / len;
  float r = mix(a.z, b.z, clamp(aGrain.z, 0., 1.)); vec2 body = a.xy + dir * aGrain.z + n * aGrain.w * r; float S = uFig.z;
  vec2 home = uFig.xy + vec2(body.x, -body.y) * S + (aDice.yx - .5) * S * .014;
  float start = .1 + aDice.x * .66, k = clamp((uT - start) / (.5 + .36 * aDice.y), 0., 1.), e = k * k * (3. - 2. * k), way = (1. - k) * k;
  vec2 off = home - uFrom, side = vec2(-off.y, off.x) / max(length(off), 1.);
  vec2 p = mix(uFrom, home, e) + side * sin(k * 5. + aDice.y * 6.283) * way * S * .75 - vec2(0, way * S * .5);
  float alpha = step(start, uT) * smoothstep(0., .08, k);
  if (aDice.y > .87) { float t = fract(uT * 1.5 + aDice.x * 17.); p += e * vec2(-t * S * .62, (sin(aDice.x * 90.) * .16 * t - .03) * S); alpha *= 1. - e * t; }   // blown off as it runs
  float f = max(uT - uEnd - aDice.x * .4 - .28 * clamp(1. - body.x, 0., 1.4), 0.);                  // head first, it comes apart
  p += vec2((aDice.y - .35) * S * .8 * f, S * (2.3 + 1.5 * aDice.x) * f * f - S * .22 * f * aDice.y);
  alpha *= 1. - smoothstep(.45, 1.05, f);
  float far = step(19.5, aGrain.x), lightSide = dot(n * aGrain.w, vec2(.45, .89));
  float rim = smoothstep(.35, .9, abs(aGrain.w)) * (.3 + .9 * smoothstep(-.1, .5, lightSide)) * (1. - .7 * far);
  float loose = max(1. - k, min(f * 3., 1.)), spark = step(.93, fract(sin(dot(aDice, vec2(127.1, 311.7)) + floor(uT * 11. + aDice.x * 5.) * 1.7) * 43758.5));
  vec3 c = vec3(.012, .013, .026) + uGlow * (rim * 1.05 + .07 * (1. - far) + spark * (.5 + .4 * loose)) + vec3(.7, .75, 1.) * (spark * .28 + rim * rim * .16) + uGlow * loose * .22;
  vCol = vec4(c, 1.) * alpha * .96;
  gl_PointSize = uFig.w * (1.25 + 1.15 * aDice.x) * (alpha > 0. ? 1. : 0.);
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0, 1);
}`;
export const SAND_FRAG = `#version 300 es
precision mediump float; in vec4 vCol; out vec4 outColor;
void main(){ outColor = vCol * smoothstep(.5, .32, length(gl_PointCoord - .5)); }`;
