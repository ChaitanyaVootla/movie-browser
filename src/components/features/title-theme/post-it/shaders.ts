/** The note as a bending sheet, the pen as a turned solid, both under the lamp of the still. 1 unit = the note's width. */
const COMMON = `#version 300 es
precision highp float;
`;
const CAMERA = `
uniform vec4 uView;   // where the note's top left is on the canvas (0..1, y down) and one note width in canvas shares
uniform float uTurn;  // it hangs a little crooked from its glued corner
uniform float uEye;
vec4 project(vec3 p){
  float c = cos(uTurn), s = sin(uTurn);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float k = uEye / (uEye - p.z);
  vec2 mid = vec2(.5, -.5);
  q = mid + (q - mid) * k;
  vec2 at = uView.xy + vec2(q.x, -q.y) * uView.zw;
  return vec4(at.x * 2. - 1., 1. - at.y * 2., -p.z * .2, 1.);
}
`;
const ROOM = `
uniform vec3 uKeyDir;
// The corridor of the still: a warm wall lamp above, daylight through blinds on the right, brown dusk elsewhere.
vec3 room(vec3 d, float rough){
  float lamp = smoothstep(.86 - rough * .5, .97, dot(d, uKeyDir));
  float side = smoothstep(.25, .75, d.x) * smoothstep(-.7, .1, d.y + .5) * (.55 + .45 * smoothstep(-.2 - rough, .5, sin(d.y * 34.)));
  return vec3(1.5, 1.18, .8) * lamp * 1.7 + vec3(.62, .6, .5) * side * .75 + vec3(.05, .042, .032) * (.7 + .6 * d.y);
}
vec3 film(vec3 c){ c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;

/** Where a point of the sheet is, bent and curled; the fragment asks again for a smooth normal. */
const SHAPE = `
uniform vec4 uBend;   // lift of the free edge, a slow ripple's size, its phase, height over the wall (a note on its way in)
uniform vec2 uCurl;   // left and right lower corner, 0..1
const vec2 DL = vec2(-.697, -.717), DR = vec2(.736, -.677);
float past(vec2 q, float side, float k){ return dot(q - vec2(side, -1.), side < .5 ? DL : DR) + k * .72; }
vec3 roll(vec3 p, vec2 q, float side, float k){
  float s = past(q, side, k);
  if (s <= 0. || k < .002) return p;
  vec2 d = side < .5 ? DL : DR;
  float R = .15 + .2 * (1. - k) * (1. - k), a = s / R;
  p.xy += d * (R * sin(a) - s);
  p.z += R * (1. - cos(a));
  return p;
}
vec3 shape(vec2 uv){
  vec2 q = vec2(uv.x, -uv.y);
  float v = smoothstep(.16, 1.05, uv.y);                         // the glued strip stays flat
  vec3 p = vec3(q, uBend.x * v * v);
  p.z += uBend.y * v * (sin(uv.x * 4.2 + uBend.z) + .5 * sin(uv.x * 8.7 - uBend.z * 1.4 + uv.y * 3.));
  p.z += .03 * v * (uv.x - .35) * (uv.x - .35) * 4. - .012 * v * sin(uv.x * 5. + 1.);
  p.y += uBend.x * uBend.x * v * .5;                             // bent paper is shorter
  p = roll(p, q, 0., uCurl.x);
  p = roll(p, q, 1., uCurl.y);
  p.z += uBend.w;
  return p;
}
`;

export const SHEET_VERT = `${COMMON}
layout(location=0) in vec2 aUv;
${CAMERA}
${SHAPE}
out vec2 vUv; out vec3 vP;
void main(){ vUv = aUv; vP = shape(aUv); gl_Position = project(vP); }`;

export const SHEET_FRAG = `${COMMON}
in vec2 vUv; in vec3 vP;
uniform sampler2D uPaper; uniform sampler2D uInk; uniform sampler2D uClock;
uniform float uWritten; uniform vec3 uTip; uniform vec3 uTail; uniform float uPen; uniform float uDim;
out vec4 outColor;
${ROOM}
${SHAPE}
// How much the pen keeps the lamp off this bit of paper: the ray to the lamp against the barrel.
float penShade(vec3 p){
  vec3 u = uKeyDir, v = uTail - uTip, w = p - uTip;
  float b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), D = max(c - b * b, 1e-4);
  float t = clamp((e - b * d) / D, 0., 1.), s = max(t * b - d, 0.);
  float gap = length(p + u * s - (uTip + v * t)), r = mix(.008, .05, smoothstep(0., .1, t)), soft = .008 + s * .13;
  return 1. - (1. - smoothstep(r - soft * .6, r + soft, gap)) * mix(.78, .3, clamp(s * .8, 0., 1.)) * uPen;
}
// A rolled corner keeps the lamp off the paper just inside its fold; a corner that only lifts hardly does.
float foldShade(vec2 q, float side, float k){ float s = past(q, side, k); return s > 0. ? 1. : 1. - .5 * smoothstep(.25, .55, k) * smoothstep(-.3 * k, 0., s); }
void main(){
  vec3 dx = shape(vUv + vec2(.008, 0.)) - shape(vUv - vec2(.008, 0.)), dy = shape(vUv + vec2(0., .008)) - shape(vUv - vec2(0., .008));
  vec3 n = normalize(cross(dy, dx)); bool back = !gl_FrontFacing;
  if (back) n = -n;
  vec2 uv = vUv, q = vec2(uv.x, -uv.y);
  vec3 paper = pow(texture(uPaper, uv).rgb, vec3(2.2));
  float ink = smoothstep(.12, .72, texture(uInk, uv).r);
  vec4 c = texture(uClock, uv);
  ink *= step((c.r * 65280. + c.g * 255.) / 65535., uWritten);
  float glue = 1. - smoothstep(.19, .23, uv.y);
  if (back) { paper = mix(paper * 1.1, vec3(.36, .42, .56), .2 + glue * .3); ink *= .1; }
  float nl = dot(n, uKeyDir), front = max(nl * .92 + .08, 0.), through = max(-nl, 0.) * .42;
  float sh = back ? 1. : penShade(vP) * foldShade(q, 0., uCurl.x) * foldShade(q, 1., uCurl.y);
  float ao = mix(.6, 1., smoothstep(0., .08, vP.z - uBend.w + .03 + glue * .06));
  vec3 lampC = vec3(1.2, 1.03, .8) * (1.16 - .56 * uv.y - .12 * uv.x);                            // it falls off down the note
  vec3 light = lampC * (front * front * sh + through) + vec3(.085, .08, .078) * ao;
  paper = mix(paper, paper * vec3(.022, .024, .05), ink * .97);
  paper *= 1. - .1 * glue - smoothstep(.012, 0., abs(uv.y - .213)) * .12;
  vec3 col = paper * light;
  vec2 rim = min(uv, 1. - uv); float edge = smoothstep(.007, .0015, min(rim.x, rim.y));
  col = mix(col, col * 1.5 + .01, edge * .55);
  outColor = vec4(film(col * uDim), 1.);
}`;

export const SHADE_VERT = `${COMMON}
layout(location=0) in vec2 aUv;
${CAMERA}
uniform vec4 uBend;
out vec2 vQ;
void main(){ vec2 q = aUv * 1.6 - .3; vQ = q; float h = uBend.w; gl_Position = project(vec3(q.x - h * .12, -q.y - .03 - h * .4, -.02)); }`;
export const SHADE_FRAG = `${COMMON}
in vec2 vQ; uniform vec4 uBend; uniform float uDim; out vec4 outColor;
void main(){ float soft = .035 + uBend.x * .3 + uBend.w * .5; vec2 d = abs(vQ - .5) - .5; float o = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
  float a = (1. - smoothstep(-soft, soft, o)) * .62 * exp(-uBend.w * 1.6); outColor = vec4(0., 0., 0., a * smoothstep(-.02, .25, vQ.y)); }`;

export const PEN_VERT = `${COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN;   // aN.w = material
${CAMERA}
uniform vec3 uTip; uniform mat3 uFrame;
out vec3 vN; out vec3 vP; out vec3 vO; flat out float vM;
void main(){ vec3 p = uTip + uFrame * aP; vP = p; vO = aP; vN = uFrame * aN.xyz; vM = aN.w; gl_Position = project(p); }`;
export const PEN_FRAG = `${COMMON}
in vec3 vN; in vec3 vP; in vec3 vO; flat in float vM;
uniform float uPen; uniform float uEye; uniform mat3 uFrame; out vec4 outColor;
${ROOM}
// A long lamp reflection down a round barrel: the light's half vector with the barrel's own direction taken out.
float streak(vec3 n, vec3 v, vec3 l, float tight){ vec3 h = normalize(l + v), a = uFrame[1]; h = normalize(h - a * dot(h, a)); return pow(max(dot(n, h), 0.), tight); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 n = normalize(vN), v = normalize(vec3(.5, -.5, uEye) - vP);
  float a = atan(vO.x, vO.z), wear = vn(vec2(a * 3., vO.y * 26.)), fine = vn(vec2(a * 30., vO.y * 9.));
  float nv = max(dot(n, v), .03), nl = max(dot(n, uKeyDir), 0.);
  vec3 r = reflect(-v, n), c;
  if (vM < .5) {                                                       // steel, handled dull
    float rough = .18 + .3 * wear;
    c = vec3(.62, .6, .56) * (room(r, rough) * (.75 + .25 * fine) + .03) + vec3(.03) * nl;
    c += vec3(1., .86, .64) * streak(n, v, uKeyDir, 26.) * .34 * (.6 + .4 * wear) + vec3(.4, .42, .4) * streak(n, v, vec3(.96, -.05, .28), 14.) * .12;
  } else {                                                             // black lacquer, rubbed where fingers sit
    float rub = smoothstep(.55, .8, wear) * smoothstep(.75, .3, vO.y);
    float f = .045 + .75 * pow(1. - nv, 5.);
    c = mix(vec3(.007, .008, .013), vec3(.03, .03, .034), rub) * (nl * 2.2 + .5) + room(r, .06 + rub * .5) * f * 1.5;
    float worn = .5 + .5 * fine;
    c += vec3(.95, .78, .55) * streak(n, v, uKeyDir, 90. - 60. * rub) * (.2 - .08 * rub) * worn;
    c += vec3(.5, .52, .46) * streak(n, v, vec3(.96, -.05, .28), 40.) * .07 * smoothstep(-.3, .6, sin(vO.y * 60.));
  }
  float skim = smoothstep(.0, .18, vP.z);                              // close to the paper it takes the paper's blue
  c += vec3(.05, .09, .15) * (1. - skim) * max(-n.z * .5 + .6, 0.) * .5;
  outColor = vec4(film(c), 1.) * uPen;
}`;
