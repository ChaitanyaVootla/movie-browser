/** Folded paper: flat facets with fibres, whitened creases, light shining through one layer, its own cast shadow. */
export const PAPER_VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUv;
layout(location=3) in vec2 aSky;
uniform mat3 uTurn;
uniform vec3 uMove;
uniform float uMirror; // floor y when drawing the reflection, else 99
uniform mat4 uView, uLight;
out vec3 vPos, vNormal, vSun;
out vec2 vUv, vSky;
void main(){
  vec3 p = uTurn * aPos + uMove;
  vPos = p; vNormal = uTurn * aNormal; vUv = aUv; vSky = aSky;
  vSun = (uLight * vec4(p, 1.)).xyz * .5 + .5;
  if (uMirror < 90.) p.y = 2. * uMirror - p.y;
  gl_Position = uView * vec4(p, 1.);
}`;

const SUN = `
uniform highp sampler2DShadow uSun;
float sunlight(vec3 s, float bias, float wide){
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.;
  float a = 0.;
  float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) * 6.28;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + .5) / 12.) * wide, f = float(i) * 2.4 + turn;
    a += texture(uSun, vec3(s.xy + r * vec2(cos(f), sin(f)), s.z - bias));
  }
  return a / 12.;
}`;

export const PAPER_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos, vNormal, vSun;
in vec2 vUv, vSky;
uniform vec3 uEye, uKeyDir, uKey, uSkyLight, uBounce, uPaper, uCrease;
uniform sampler2D uSheet;
uniform float uFloor, uFade;
out vec4 o;
${SUN}
void main(){
  vec4 sheet = texture(uSheet, vUv);
  vec3 V = normalize(uEye - vPos);
  float side = gl_FrontFacing ? 1. : -1.;
  vec3 N = normalize(vNormal) * side;
  // Fibres and a slow buckle keep a facet from being a perfect mirror-flat plane.
  vec2 px = vec2(1. / 512., 0.);
  vec2 slope = vec2(texture(uSheet, vUv + px).b - sheet.b, texture(uSheet, vUv + px.yx).b - sheet.b);
  vec2 buckle = vec2(sin(vUv.x * 9. + vUv.y * 5.), cos(vUv.y * 11. - vUv.x * 4.)) * .05;
  vec3 T = normalize(cross(N, vec3(.31, .87, .39))), B = cross(N, T);
  N = normalize(N + T * (slope.x * 1.5 + buckle.x) + B * (slope.y * 1.5 + buckle.y));

  float worn = dot(sheet.rga, uCrease);
  vec2 rim = min(vUv, 1. - vUv);
  worn = max(worn, .55 * smoothstep(.0075, .001, min(rim.x, rim.y)));
  float sky = side > 0. ? vSky.x : vSky.y;
  vec3 paper = uPaper * (.72 + .56 * sheet.b) * (side > 0. ? 1. : .86);
  paper = mix(paper, vec3(.60, .24, .21), clamp(worn, 0., 1.) * .62);

  float ndl = dot(N, uKeyDir);
  float sun = sunlight(vSun, .004 + .004 * (1. - abs(ndl)), .0055);
  float lit = max(ndl, 0.) * sun;
  // One layer lets a deep red through.
  float through = max(-ndl, 0.) * sunlight(vSun, .02, .009);
  vec3 c = paper * uKey * lit;
  c += paper * vec3(1., .22, .14) * uKey * through * .5;
  float up = N.y * .5 + .5;
  c += paper * mix(uBounce, uSkyLight, up) * (.12 + .88 * sky * sky);
  // Red paper lights red paper in the pockets.
  c += uPaper * uPaper * uKey * (1. - sky) * .22;
  vec3 H = normalize(uKeyDir + V);
  float grazing = pow(1. - max(dot(N, V), 0.), 4.);
  c += uKey * (pow(max(dot(N, H), 0.), 26.) * .035 * sun + grazing * .025 * sky);
  c = c / (1. + c * .35);
  float fade = uFade < 0. ? 1. : uFade * exp(-(vPos.y - uFloor) * 11.);
  o = vec4(pow(c, vec3(1. / 2.2)) * fade, fade);
}`;

/** The dark table under it: a dim pool of the key light, the shadow in it, red picked up from the paper. */
export const TABLE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos, vSun;
uniform vec3 uKey, uCentre;
uniform float uAir, uFloor;
out vec4 o;
${SUN}
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main(){
  vec2 q = (vPos.xz - uCentre.xz - vec2(.05, 0.)) / vec2(.5, .42);
  float pool = exp(-dot(q, q) * 1.7);
  float grain = .75 + .3 * n(vPos.xz * vec2(9., 70.)) + .15 * n(vPos.xz * vec2(60., 260.));
  float sun = sunlight(vSun, .002, .014 + uAir * .03);
  float near = exp(-dot(q, q) * 7.) * (1. - uAir);
  vec3 c = uKey * vec3(.058, .025, .019) * grain * (.16 + .84 * sun) * (1. - .55 * near) + vec3(.05, .003, .002) * near * .5;
  float a = pool * smoothstep(0., .5, 1. - dot(q, q) * .3);
  // Light on black: it adds, and hardly hides the letters next to it.
  o = vec4(pow(c, vec3(1. / 2.2)) * a, a * .25);
}`;

export const SUN_FRAGMENT = `#version 300 es
precision mediump float;
out vec4 o;
void main(){ o = vec4(1.); }`;
