/** Turns a point of a face (u, v, h) into the cube, turns the upper layer, then the whole, then the camera. */
const PLACE = `
uniform mat3 uRot; uniform vec4 uTwist; uniform vec3 uEye; uniform vec2 uRes;      // twist: cos, sin, rise; eye: centre x, y (px), px per unit
const float CAM = 6.;
mat3 basis(float f){
  if (f < .5) return mat3(1,0,0, 0,1,0, 0,0,1); if (f < 1.5) return mat3(0,0,-1, 0,1,0, 1,0,0);
  if (f < 2.5) return mat3(-1,0,0, 0,1,0, 0,0,-1); if (f < 3.5) return mat3(0,0,1, 0,1,0, -1,0,0);
  if (f < 4.5) return mat3(1,0,0, 0,0,-1, 0,1,0); return mat3(1,0,0, 0,0,1, 0,-1,0);
}
mat3 turned(float upper){ return upper > .5 ? uRot * mat3(uTwist.x,0,-uTwist.y, 0,1,0, uTwist.y,0,uTwist.x) : uRot; }
vec4 seen(vec3 p){ float w = CAM - p.z; vec2 at = uEye.xy * w + vec2(p.x, -p.y) * uEye.z * CAM; at = at / uRes * 2. - w; return vec4(at.x, -at.y, -p.z / 3. * w, w); }`;

export const BOX_VERT = `#version 300 es
layout(location=0) in vec3 aSign; layout(location=1) in vec3 aInset; layout(location=2) in vec3 aN;
layout(location=3) in vec3 iC; layout(location=4) in vec3 iHalf; layout(location=5) in vec3 iKind;   // face, kind (0 plate, 1 frame, 2 core), upper
layout(location=6) in vec3 iMove;                                                                     // slid along u, v; lifted
${PLACE}
out vec3 vO; out vec3 vN; out vec3 vNo; out vec3 vView; out float vDeep; flat out mat3 vM; flat out vec2 vKind;
void main(){
  mat3 B = basis(iKind.x); vec3 l = iC + aSign * (iHalf - aInset * (iKind.y > .5 ? .02 : .016)), m = l + iMove;
  vO = B * l; vNo = B * aN; vM = turned(iKind.z); vec3 q = B * m; vDeep = 1. - max(max(abs(q.x), abs(q.y)), abs(q.z));
  vec3 p = vM * (q + vec3(0, iKind.z * uTwist.z, 0)); vN = vM * vNo; vView = vec3(0, 0, CAM) - p; vKind = iKind.xy;
  gl_Position = seen(p);
}`;

export const BOX_FRAG = `#version 300 es
precision highp float;
in vec3 vO; in vec3 vN; in vec3 vNo; in vec3 vView; in float vDeep; flat in mat3 vM; flat in vec2 vKind;
uniform sampler2D uCut; uniform float uLeak, uTime; uniform vec3 uGold, uViolet;
out vec4 outColor;
float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 spell(vec3 p){ float a = noise(p * 1.7 + vec3(0, uTime * .5, 7.)), b = noise(p * 4.3 + a * 2.6 - vec3(uTime * .7, 0, 0)); return mix(uGold, uViolet, smoothstep(.36, .62, a * .6 + b * .4)); }
vec3 city(vec3 d, float rough){                                                   // the night street it hangs in: lit signs to the right, windows, a dull sky
  float az = atan(d.x, d.z), soft = .06 + rough * .5, band = smoothstep(.5 + soft, .1, abs(d.y - .08));
  vec3 c = mix(vec3(.004, .006, .012), vec3(.03, .055, .1), smoothstep(-.4, .9, d.y));
  float w = noise(vec3(az * 5., d.y * 7., 3.)), v = noise(vec3(az * 13., d.y * 17., 9.));
  c += band * (vec3(.1, .5, .8) * smoothstep(.2 - soft, .9, sin(az + .1)) * (.5 + 1.1 * w) + vec3(.9, .5, .22) * smoothstep(.62 - soft * .5, .8, v) * .55 * (1. - rough * .6));
  c += vec3(.55, .68, .9) * smoothstep(.72 - soft, 1., dot(d, normalize(vec3(-.35, .8, .5)))) * .8;
  return c;
}
void main(){
  if (vKind.y > 1.5) { vec3 s = spell(vO * 1.4); outColor = vec4(1. - exp(-(s * 1.9 + .12) * uLeak), 1.); return; }
  vec3 an = abs(vNo), V = normalize(vView), Nr = normalize(vNo), U, W; vec2 uv; float top = 0.;
  if (an.z >= an.x && an.z >= an.y) { float s = sign(vNo.z); U = vec3(s, 0, 0); W = vec3(0, 1, 0); }
  else if (an.x >= an.y) { float s = sign(vNo.x); U = vec3(0, 0, -s); W = vec3(0, 1, 0); }
  else { float s = sign(vNo.y); U = vec3(1, 0, 0); W = vec3(0, 0, -s); top = 1.; }
  uv = vec2(dot(vO, U), dot(vO, W));
  vec3 ap = abs(vO); vec3 fa = ap.x > max(ap.y, ap.z) ? vec3(1,0,0) : ap.y > ap.z ? vec3(0,1,0) : vec3(0,0,1); float facing = abs(dot(Nr, fa));
  float outer = smoothstep(.12, .06, vDeep) * smoothstep(.5, .9, facing);                                      // only the outside is engraved
  vec2 at = vec2((clamp(uv.x, -.995, .995) * .5 + .5 + top) * .5, .5 - uv.y * .5); const float E = 1. / 512.;
  vec3 t = texture(uCut, at).rgb; float hx = texture(uCut, at + vec2(E * .5, 0)).r - t.r, hy = texture(uCut, at - vec2(0, E)).r - t.r;
  float big = noise(vO * 2.6 + vKind.x * 5.), mid = noise(vO * 9.), fine = noise(vO * 47.);
  vec3 dent = vec3(noise(vO * 6. + 11.), noise(vO * 6. + 23.), noise(vO * 6. + 37.)) - .5;
  vec3 N = normalize(vM * normalize(Nr - (U * hx + W * hy) * 1.9 * outer + dent * .07 + (fine - .5) * .03));
  vec3 nn = abs(Nr); float edge = smoothstep(.02, .2, 1. - max(nn.x, max(nn.y, nn.z)));
  float cut = (1. - t.r) * outer, worn = clamp(edge * smoothstep(.3, .75, mid) * (.4 + .6 * fine) + smoothstep(.62, .8, big) * .35 * mid + t.b * .3 * outer, 0., 1.) * (1. - cut);
  float grime = clamp(cut * 1.1 + smoothstep(.45, .2, big) * .5 + smoothstep(.0, .1, vDeep) * .6, 0., 1.), green = smoothstep(.55, .75, noise(vO * 5. + 60.)) * (.3 + .7 * cut) * (1. - worn);
  vec3 alb = mix(vec3(.2, .105, .042), vec3(.36, .2, .08), mid); alb = mix(alb, vec3(.62, .41, .19), worn * .8); alb = mix(alb, vec3(.022, .016, .012), grime * .85); alb = mix(alb, vec3(.035, .075, .06), green * .55);
  float metal = clamp(1. - grime * .55 - green * .6, 0., 1.), rough = clamp(.42 + .2 * fine - .2 * worn + .25 * grime + .12 * (big - .5), .2, .9);
  float in_ = max(abs(uv.x), abs(uv.y)), plate = 1. - step(.5, vKind.y);
  float ao = (1. - .8 * cut) * mix(.25, 1., smoothstep(.16, .03, vDeep)) * mix(1., mix(.35, 1., smoothstep(.835, .74, in_)), plate * outer);
  vec3 f0 = mix(vec3(.04), alb, metal), dif = alb * (1. - metal), col = vec3(0); float a = rough * rough, a2 = a * a, nv = max(dot(N, V), .04);
  for (int i = 0; i < 2; i++) {
    vec3 L = i == 0 ? normalize(vec3(.8, .3, .62)) : normalize(vec3(-.42, .8, .55)), c = i == 0 ? vec3(.3, .68, .95) * 1.5 : vec3(.75, .84, 1.) * 1.25, H = normalize(L + V);
    vec2 past = abs(uv + vec2(dot(L, vM * U), dot(L, vM * W)) / max(dot(L, vM * Nr), .25) * vDeep * 1.3); float shade = mix(1., smoothstep(.85, .82, max(past.x, past.y)), plate * outer);
    float nl = max(dot(N, L), 0.) * shade, nh = max(dot(N, H), 0.), D = a2 / (3.1416 * pow(nh * nh * (a2 - 1.) + 1., 2.)), k = a * .5;
    vec3 F = f0 + (1. - f0) * pow(1. - max(dot(H, V), 0.), 5.);
    col += (dif / 3.1416 + min(D, 30.) * F / ((nl * (1. - k) + k) * (nv * (1. - k) + k) * 4.)) * c * 2.4 * nl * ao;
  }
  col += city(reflect(-V, N), rough) * (f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - nv, 5.)) * ao * 1.5 + dif * vec3(.03, .05, .09) * ao;
  // The spell: on the walls of the gaps, bled over their lips, and in some of the signs.
  vec3 s = spell(vO * 1.4); float wall = smoothstep(.02, .16, vDeep) * smoothstep(.75, .3, facing);
  col += s * uLeak * (wall * (.25 + alb * 3.) + edge * outer * .1 + t.g * outer * smoothstep(.35, .75, noise(vO * 2.1 + vec3(uTime * .25, 0, 3.)) + (uLeak - 1.) * .16) * 1.1);
  col = col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14);
  outColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

/** The light standing out of the seams: thin sheets, seen edge on as rays. */
export const RAY_VERT = `#version 300 es
layout(location=0) in vec4 iLine; layout(location=1) in vec2 iKind;
uniform float uLen;
${PLACE}
out vec3 vAt; flat out float vSeed;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 l = vec3(mix(iLine.xy, iLine.zw, q.x) * (1. + .16 * q.y * uLen), mix(.86, 1. + uLen, q.y));
  vAt = vec3(q, length(iLine.zw - iLine.xy)); vSeed = iKind.x * 7. + iLine.x * 3. + iLine.y * 5.;
  gl_Position = seen(turned(iKind.y) * (basis(iKind.x) * l + vec3(0, iKind.y * uTwist.z, 0)));
}`;
export const RAY_FRAG = `#version 300 es
precision highp float; in vec3 vAt; flat in float vSeed; uniform float uLeak, uTime; uniform vec3 uGold, uViolet; out vec4 outColor;
float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  float x = vAt.x * vAt.z, ray = n1(x * 9. + vSeed * 13. + uTime * .6) * .65 + n1(x * 27. + vSeed * 31. - uTime * .9) * .35;
  float up = 1. - vAt.y, k = up * up * smoothstep(0., .1, vAt.x) * smoothstep(1., .9, vAt.x) * smoothstep(.22, .8, ray + .25 * up);
  outColor = vec4(mix(uGold, uViolet, smoothstep(.4, .6, n1(x * 2.3 + vSeed * 3. + uTime * .3))) * k * uLeak * .3, 0.);
}`;
