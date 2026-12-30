/** The pieces of the wall, the crumbs, and the letters in front of it. */

/** Texels a piece takes, and pieces to a row. */
export const TEXELS = 3;
export const PER_ROW = 256;

export const VIEW = `
uniform vec4 uCam;  // eye: x, y, distance; time
uniform vec4 uView; // width, height, size, device pixels to a unit
vec4 seen(vec3 p) {
  float w = max(.05, (uCam.z - p.z) / uCam.z);
  vec2 q = uCam.xy * w + p.xy - uCam.xy;
  return vec4(q.x / uView.x * 2. - w, w - q.y / uView.y * 2., clamp(-p.z / (uCam.z * 1.5), -.98, .98) * w, w);
}
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;

export const PIECE_VERT = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aWhat;
uniform sampler2D uNow;
${VIEW}
out vec3 vP;
out vec3 vN;
out vec3 vRest;
flat out vec4 vWhat; // kind, leak, how far from rest, piece
void main() {
  int id = int(aWhat.y + .5);
  ivec2 c = ivec2((id % ${PER_ROW}) * ${TEXELS}, id / ${PER_ROW});
  vec4 mid = texelFetch(uNow, c, 0), off = texelFetch(uNow, c + ivec2(1, 0), 0), q = texelFetch(uNow, c + ivec2(2, 0), 0);
  vec3 p = aAt;
  vec3 n = aNormal;
  bool still = q.w > .99999 && mid.w == 1. && dot(off.xyz, off.xyz) == 0.;
  if (!still) {
    p = mid.xyz + off.xyz + turn(q, (aAt - mid.xyz) * vec3(mid.w, mid.w, mid.w));
    n = turn(q, aNormal);
  }
  vP = p;
  vN = n;
  vRest = aAt;
  vWhat = vec4(aWhat.x, off.w, still ? 0. : clamp(length(off.xyz) / 30. + (1. - q.w) * 6., 0., 1.), aWhat.y);
  gl_Position = mid.w <= 0. ? vec4(2., 2., 2., 1.) : seen(p);
}`;

/** Only where stone stands in the light's way. */
export const MASK_FRAG = `#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(0., 0., 0., 1.); }`;

export const PIECE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uFace;
uniform sampler2D uTile;
uniform sampler2D uLogo;
uniform sampler2D uRays;
${VIEW}
uniform vec4 uSun;   // the light behind the wall: x, y, z, strength
uniform vec4 uGlow;  // the still's light, reach, rake
uniform vec4 uTitle; // the title's box
uniform vec4 uLook;  // wall thickness, how open it all is, logo there
in vec3 vP;
in vec3 vN;
in vec3 vRest;
flat in vec4 vWhat;
out vec4 color;
float near(vec2 p) { float far = length(uGlow.xy - p), k = uGlow.z / (uGlow.z + far); return k * k * smoothstep(1.5, .25, far / uGlow.z) + .02; }
vec4 rough(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.));
  w /= w.x + w.y + w.z;
  return texture(uTile, p.zy) * w.x + texture(uTile, p.xz) * w.y + texture(uTile, p.xy) * w.z;
}
void main() {
  float u = uView.z;
  vec3 n = normalize(vN);
  vec3 lin;
  vec3 m = n;
  vec3 to = uSun.xyz - vP;
  vec3 l = normalize(to);
  float reach = uGlow.z / (uGlow.z + length(uGlow.xy - vP.xy));
  if (vWhat.x < .5) {
    // The weathered face, as it was worked out.
    lin = pow(texture(uFace, vec2(vRest.x / uView.x, 1. - vRest.y / uView.y)).rgb, vec3(2.2));
    vec3 rake = normalize(vec3(uGlow.xy - vP.xy, 240. * u));
    lin *= mix(1., min(near(vP.xy) / near(vRest.xy), 1.6), vWhat.z);
    lin *= mix(1., clamp(.35 + 1.7 * dot(n, rake) / max(rake.z * 2.2, .3), .15, 2.4), vWhat.z);
    // The letters stand before the wall and throw their shadow on it.
    vec2 away = normalize(uTitle.xy + uTitle.zw * .5 - uGlow.xy);
    vec2 a = (vRest.xy - away * 11. * u - uTitle.xy) / uTitle.zw;
    vec2 b = (vRest.xy - away * 4. * u - uTitle.xy) / uTitle.zw;
    float shade = max(textureLod(uLogo, a, 1.7).a, .8 * textureLod(uLogo, b, 1.).a);
    float round2 = textureLod(uLogo, (vRest.xy - uTitle.xy) / uTitle.zw, 4.).a;
    lin *= 1. - (.80 * shade + .35 * round2 * (1. - shade)) * uLook.z * (1. - vWhat.z);
  } else {
    // The facet itself, before it was worn: it carries the grain, and gives the planes their edges.
    vec3 flat0 = normalize(cross(dFdx(vRest), dFdy(vRest)) + 1e-6);
    vec3 turned = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-6);
    n = normalize(n + turned * (dot(turned, n) < 0. ? -.8 : .8) * (vWhat.x > 2.5 ? .4 : 1.));
    float size = 190. * u;
    vec4 t = rough(vRest / size, flat0);
    vec4 t2 = rough(vRest / size * 2.3 + .31, flat0);
    vec2 s = (t.xy - .5) * 1.5 + (t2.xy - .5) * 1.2;
    vec3 side = normalize(cross(abs(n.z) > .7 ? vec3(0., 1., 0.) : vec3(0., 0., 1.), n));
    vec3 up = cross(n, side);
    m = normalize(n + side * s.x * 2.3 + up * s.y * 2.3);
    // Fresh stone is a little lighter and warmer than the face.
    float low = smoothstep(.25, .62, t.z) * (.5 + .5 * smoothstep(.3, .6, t2.z));
    vec3 stone = mix(vec3(.235, .18, .13), vec3(.40, .31, .225), t.w) * (.30 + .90 * low) * (.6 + .8 * t2.w);
    float deep = clamp(-vRest.z / uLook.x, 0., 1.);
    float inside = smoothstep(-uLook.x * 1.7, 0., vP.z);
    // Light from outside comes round the back edge and dies towards the room.
    float lit = max(dot(m, l), 0.);
    float behind = mix(.22, 1., vWhat.x > .5 && vWhat.x < 1.5 ? pow(deep, .8) : mix(.35, 1., vWhat.z));
    vec3 gold = vec3(1., .66, .31);
    lin = stone * gold * pow(lit, 1.4) * behind * uSun.w * (.40 + 1.05 * reach);
    // What the raking light finds in the hole.
    vec3 rake = normalize(vec3(uGlow.xy - vP.xy, 190. * u));
    lin += stone * vec3(1., .60, .28) * max(dot(m, rake), 0.) * reach * reach * (vWhat.x > 2.5 ? 1.7 : 1.15) * mix(.75, 1., vWhat.z);
    lin += stone * vec3(.05, .036, .03) * (.4 + max(m.z, 0.));
    vec3 hv = normalize(l + vec3(0., 0., 1.));
    lin += gold * pow(max(dot(m, hv), 0.), 34.) * .28 * reach * behind;
    // The edge is knocked blunt and catches light; further in it lies in its own shade.
    if (vWhat.x < 1.5) lin *= mix(1.25, .58, smoothstep(.0, .36, deep)) + .7 * smoothstep(.86, 1., deep);
    vec2 q = max(max(uTitle.xy - vP.xy, vP.xy - uTitle.xy - uTitle.zw), 0.);
    lin *= 1. - .66 * (1. - smoothstep(0., 50. * u, length(q)));
    if (vWhat.x < 1.5 && vWhat.x > .5) lin += vec3(1., .52, .16) * vWhat.y * (.2 + 2.6 * deep) * smoothstep(.36, .66, textureLod(uTile, vRest.xy / (150. * u), 1.5).w) * 1.35;
  }
  // The shaft lights what flies through it.
  if (vWhat.z > 0.) lin *= (1. + 1.7 * vWhat.z * texture(uRays, gl_FragCoord.xy / (uView.xy * uView.w)).r) * mix(1., .10 + 1.1 * pow(max(dot(m, normalize(l + vec3(0., -.5, 0.))), 0.), 1.4), uLook.y * vWhat.z);
  lin *= smoothstep(uView.y, uView.y - 34. * u, vP.y) * .999 + .001;
  float far = smoothstep(0., -uLook.x * 3., vP.z + uLook.x);
  lin = lin / (1. + max(lin.r, max(lin.g, lin.b)) * .35);
  color = vec4(pow(max(lin, 0.), vec3(1. / 2.2)), 1.);
}`;

/** A crumb: a small stone with flat sides, each one cut differently. */
export const CRUMB_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aAt;   // place, radius
layout(location = 1) in vec4 aTurn; // axis angle (3), seed
${VIEW}
uniform vec4 uGlow;
out vec3 vN;
out vec3 vP;
flat out float vSeed;
const vec3 V[6] = vec3[6](vec3(1, 0, 0), vec3(-1, 0, 0), vec3(0, 1, 0), vec3(0, -1, 0), vec3(0, 0, 1), vec3(0, 0, -1));
const int F[24] = int[24](0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5);
float rnd(float a) { return fract(sin(a * 127.1 + aTurn.w * 311.7) * 43758.5453); }
vec3 corner(int i) { return V[i] * (.55 + .75 * rnd(float(i))) + (vec3(rnd(float(i) + 7.), rnd(float(i) + 13.), rnd(float(i) + 19.)) - .5) * .6; }
vec3 spin(vec3 v) { float a = length(aTurn.xyz) + 1e-4; vec3 k = aTurn.xyz / a; return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
void main() {
  int f = gl_VertexID / 3 * 3;
  vec3 a = corner(F[f]), b = corner(F[f + 1]), c = corner(F[f + 2]);
  vec3 n = normalize(cross(b - a, c - a));
  if (dot(n, a + b + c) < 0.) n = -n;
  vec3 p = gl_VertexID % 3 == 0 ? a : gl_VertexID % 3 == 1 ? b : c;
  vN = spin(n);
  vP = aAt.xyz + spin(p) * aAt.w;
  vSeed = aTurn.w;
  gl_Position = seen(vP);
}`;
export const CRUMB_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTile;
uniform sampler2D uRays;
uniform vec4 uGlow;
uniform vec4 uLook;
${VIEW}
in vec3 vN;
in vec3 vP;
flat in float vSeed;
out vec4 color;
void main() {
  vec3 n = normalize(vN);
  float reach = uGlow.z / (uGlow.z + length(uGlow.xy - vP.xy));
  float ray = texture(uRays, gl_FragCoord.xy / (uView.xy * uView.w)).r;
  vec3 l = normalize(vec3(uGlow.xy - vP.xy, 150. * uView.z));
  float lit = max(dot(n, l), 0.);
  vec3 stone = mix(vec3(.42, .33, .24), vec3(.58, .48, .36), fract(vSeed * 7.3)) * (.6 + .8 * texture(uTile, vP.xy / 60. + vSeed).z);
  vec3 lin = stone * (vec3(1., .63, .30) * lit * (reach * reach * 1.9 + ray * 2.4 * (1. - .7 * uLook.y)) + vec3(.045, .033, .028));
  lin *= smoothstep(uView.y, uView.y - 30. * uView.z, vP.y);
  color = vec4(pow(lin / (1. + lin.r * .35), vec3(1. / 2.2)), 1.);
}`;

/** The title: pale and thick, lit by the still from the right and by whatever comes through the wall. */
export const LETTER_VERT = `#version 300 es
uniform vec4 uView;
uniform vec4 uTitle;
out vec2 vAt;
void main() {
  vec2 v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 1.08 - .04;
  vAt = v;
  vec2 p = uTitle.xy + v * uTitle.zw;
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);
}`;
export const LETTER_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uLogo;
uniform sampler2D uRays;
uniform vec4 uView;
uniform vec4 uTitle;
uniform vec4 uGlow;
uniform vec4 uLook;
in vec2 vAt;
out vec4 color;
float ink(vec2 at) { return texture(uLogo, at).a; }
void main() {
  float u = uView.z;
  vec2 p = uTitle.xy + vAt * uTitle.zw;
  vec2 dir = normalize(uGlow.xy - p);
  vec2 one = 1. / uTitle.zw;
  float a = ink(vAt);
  // Its thickness, turned away from the light.
  float body = 0.;
  for (int i = 1; i <= 4; i++) body = max(body, ink(vAt + dir * float(i) * .8 * u * one));
  float edge = clamp((a - ink(vAt + dir * 1.5 * u * one)) * 1.2, -1., 1.);
  float ray = texture(uRays, gl_FragCoord.xy / (uView.xy * uView.w)).r;
  float reach = uGlow.z / (uGlow.z + length(uGlow.xy - p));
  vec3 base = vec3(.80, .765, .72) * mix(.94, 1.12, smoothstep(.25, .8, reach));
  vec3 lit = mix(base, vec3(1., .93, .80), clamp(ray * 2.2, 0., 1.));
  lit += vec3(1., .72, .38) * max(edge, 0.) * (.10 + .5 * ray + .3 * reach);
  lit *= 1. - .16 * max(-edge, 0.);
  vec3 side = mix(vec3(.13, .095, .07), vec3(.42, .25, .11), clamp(ray * 1.6, 0., 1.));
  float all = max(a, body * .92);
  // Where light stands behind them they keep a breath of shade round them.
  float shade = smoothstep(.0, .42, textureLod(uLogo, vAt, 2.6).a) * .62 * clamp(ray * 1.8 + uLook.y, 0., 1.);
  color = vec4(mix(side * all, min(lit, 1.) * a, a), all + (1. - all) * shade) * uLook.z;
}`;
