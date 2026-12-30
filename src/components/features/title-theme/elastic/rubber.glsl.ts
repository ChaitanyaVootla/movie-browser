/** The rubber letters, and the small things round them. */
import { SHOULDER } from "./outline";
import { RING } from "./play";

export const LETTERS = 24;
export const RINGS = 3;
export const NODE_ROW = 256;

export const RUBBER_VERTEX = `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec2 aOut;
layout(location = 2) in vec4 aCell;    // place in the cell, side, kind
layout(location = 3) in float aLetter;
layout(location = 4) in uvec4 aNodes;
uniform sampler2D uNodes;
uniform vec4 uPose[${LETTERS}];        // size, middle, feet, rest middle
uniform vec4 uGrid[${LETTERS}];        // cell size; where its distance picture lies
uniform vec4 uRings[${RINGS}];
uniform vec4 uView;                    // px per unit, origin, canvas height
uniform vec2 uCanvas;
uniform float uDeep;
out vec2 vField;
out vec2 vAt;
out vec4 vTurn;
out vec3 vEdge;                        // outward normal of a side, facing
out vec4 vMore;                        // side, kind, thinness, how open
out vec2 vNear;                        // from the middle of the letter as it stands at rest
vec4 texel(int i) { return texelFetch(uNodes, ivec2(i % ${NODE_ROW}, i / ${NODE_ROW}), 0); }
// A curve through two points with a direction at each: the weights, and those of its slope.
vec4 way(float t) { float s = t * t, c = s * t; return vec4(2. * c - 3. * s + 1., 3. * s - 2. * c, c - 2. * s + t, c - s); }
vec4 slope(float t) { float s = t * t; return vec4(6. * s - 6. * t, 6. * t - 6. * s, 3. * s - 4. * t + 1., 3. * s - 2. * t); }
vec2 patch_(vec4 u, vec4 v, vec4 p[4], vec4 g[4]) {
  return v.x * (u.x * p[0].xy + u.y * p[1].xy + u.z * g[0].xy + u.w * g[1].xy) + v.y * (u.x * p[3].xy + u.y * p[2].xy + u.z * g[3].xy + u.w * g[2].xy)
    + v.z * (u.x * g[0].zw + u.y * g[1].zw) + v.w * (u.x * g[3].zw + u.y * g[2].zw);
}
void main() {
  int k = int(aLetter);
  vec4 p[4], g[4];
  p[0] = texel(int(aNodes.x) * 2); g[0] = texel(int(aNodes.x) * 2 + 1);
  p[1] = texel(int(aNodes.y) * 2); g[1] = texel(int(aNodes.y) * 2 + 1);
  p[2] = texel(int(aNodes.z) * 2); g[2] = texel(int(aNodes.z) * 2 + 1);
  p[3] = texel(int(aNodes.w) * 2); g[3] = texel(int(aNodes.w) * 2 + 1);
  vec2 t = clamp(aCell.xy, 0., 1.);
  vec4 u = way(t.x), v = way(t.y);
  vec2 du = patch_(slope(t.x), v, p, g), dv = patch_(u, slope(t.y), p, g);
  // The rim beyond the last cell goes straight on.
  vec2 skin = patch_(u, v, p, g) + du * (aCell.x - t.x) + dv * (aCell.y - t.y);
  float thick = mix(mix(p[0].z, p[1].z, t.x), mix(p[3].z, p[2].z, t.x), t.y);
  vec2 dx = du / uGrid[k].x, dy = dv / uGrid[k].y;
  // How a direction on the skin turns with it.
  vTurn = vec4(dy.y, -dy.x, -dx.y, dx.x);
  vec2 n = aOut.x * vTurn.xy + aOut.y * vTurn.zw;
  n = dot(n, n) > 0. ? normalize(n) : n;
  vec2 back = vec2(6.4, -4.7) * uDeep * clamp(mix(1., thick, .6), .6, 1.15);
  vec2 q = skin;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 r = uRings[i];
    if (r.w <= 0.) continue;
    vec2 v = aAt - r.xy; float l = length(v) + .01;
    float w = exp(-pow((l - r.z * ${RING}.) / 24., 2.)) * exp(-r.z * 1.7) * 3.4 - exp(-l * l / 300.) * exp(-r.z * 11.) * 3.;
    q += v / l * w * r.w;
  }
  vec4 pose = uPose[k];
  vNear = q - vec2(pose.w, -45.);
  q = pose.yz + (q - vec2(pose.w, 0.)) * pose.x + back * aCell.z * pose.x;
  vField = aAt;
  vAt = aAt;
  vEdge = vec3(n, dot(n, normalize(back)));
  vMore = vec4(aCell.z, aCell.w, thick, length(aOut));
  vec2 px = uView.yz + q * uView.x;
  gl_Position = vec4(px.x / uCanvas.x * 2. - 1., 1. - px.y / uCanvas.y * 2., 0., 1.);
  vField = (aAt - uGrid[k].zw);
}`;

export const RUBBER_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform vec2 uFieldSize;
uniform vec4 uRings[${RINGS}];
uniform float uFine;
in vec2 vField;
in vec2 vAt;
in vec4 vTurn;
in vec3 vEdge;
in vec4 vMore;
in vec2 vNear;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 field(vec2 p) { return texture(uField, p * uFine / uFieldSize).rg; }
const vec3 EARTH = vec3(.60, .345, .215);
const vec3 SUN = vec3(-.42, -.66, .62);
void main() {
  float high = -vAt.y;
  float thin = clamp((1. - vMore.z) * 1.7, 0., 1.);
  float grain = noise(vAt * 1.4) * .6 + noise(vAt * .5 + 9.) * .4;
  // Red dust: rubbed in at the very foot, a breath of it higher up.
  float dust = smoothstep(15., 0., high + (noise(vAt * .21) - .5) * 15.) * (.3 + .5 * grain) * .5;
  dust = max(dust, smoothstep(3.6, 0., high) * .55);
  if (vMore.y > .5) {
    if (vEdge.z < .02) discard;
    vec2 n = normalize(vEdge.xy);
    float sky = smoothstep(.1, .95, -n.y);
    // White rubber in the shade: day from above, the red ground from below.
    vec3 c = mix(vec3(.37, .35, .34), vec3(.87, .865, .845), sky);
    c += EARTH * .16 * exp(-high / 26.) * (1. - sky);
    // It starts as light as the round edge of the face ends, and turns away from us at the back.
    c = mix(c, mix(vec3(.60, .588, .575), vec3(.93, .925, .91), sky), pow(1. - clamp(vMore.x, 0., 1.), 1.5));
    c *= 1. - .30 * vMore.x * vMore.x;
    // Little light comes between two arms.
    c *= mix(.52, 1., smoothstep(.3, 1., vMore.w));
    // Where the two halves of the mould met: a fine raised line.
    c += .07 * exp(-pow((vMore.x - .52) * 9., 2.)) * mix(1., .5, sky);
    c = mix(c, EARTH * (.42 + .5 * sky), dust * .8);
    // Stretched thin it lets some of the day through, and stays white.
    c += vec3(.10, .092, .082) * thin * (1. - sky);
    color = vec4(c, 1.);
    return;
  }
  vec2 dd = field(vField);
  float d = dd.x;
  float w = max(fwidth(d), .0001);
  float a = clamp(d / w + .5, 0., 1.);
  if (a <= 0.) discard;
  float e = .8;
  vec4 s = vec4(field(vField + vec2(e, 0.)).g, field(vField - vec2(e, 0.)).g, field(vField + vec2(0., e)).g, field(vField - vec2(0., e)).g);
  vec2 g = vec2(s.x - s.y, s.z - s.w) / (2. * e);
  float nook = clamp((s.x + s.y + s.z + s.w - 4. * dd.g) * 1.6, 0., 1.);
  vec2 o = -(g.x * vTurn.xy + g.y * vTurn.zw);
  float fall = clamp(1. - dd.g / ${SHOULDER.toFixed(1)}, 0., 1.);
  o = dot(o, o) > .0001 ? normalize(o) * min(1., length(g)) : vec2(0.);
  vec2 tilt = o * pow(fall, 1.2) * 1.05;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 r = uRings[i];
    if (r.w <= 0.) continue;
    vec2 v = vAt - r.xy; float l = length(v) + .01;
    float x = (l - r.z * ${RING}.) / 24.;
    float slope = -2. * x * exp(-x * x) * exp(-r.z * 1.7) * .62 + l / 17. * exp(-l * l / 300.) * exp(-r.z * 11.) * 1.1;
    tilt -= v / l * slope * r.w;
  }
  tilt *= min(1., .97 / max(.0001, length(tilt)));
  vec3 n = vec3(tilt, sqrt(max(0., 1. - dot(tilt, tilt))));
  float lit = dot(n, normalize(SUN)) - normalize(SUN).z;
  float shade = .915 + (lit > 0. ? lit * .16 : lit * .40) + .018 * smoothstep(0., 90., high);
  // A satin sheen from a light close by: it slides over the skin when the letter moves.
  vec3 h = normalize(normalize(vec3(-44., -58., 62.) - vec3(vNear, 0.)) + vec3(0., 0., 1.));
  shade += .17 * pow(max(0., dot(n, h)), 16.);
  shade *= 1. - .17 * nook * fall;
  vec3 c = vec3(1., .994, .98) * shade;
  c += EARTH * .22 * max(0., n.y) * (.3 + .7 * exp(-high / 34.));
  c *= 1. - .012 * (grain - .5) - .02 * noise(vAt * .1);
  c = mix(c, EARTH * (.55 + .6 * shade), dust * .8);
  // Thin skin is a little lighter; only its very rim, with the lit ground behind it, glows warm.
  c *= 1. + .035 * thin;
  c += vec3(.10, .045, .015) * thin * smoothstep(2.6, 0., d) * exp(-high / 45.);
  color = vec4(clamp(c, 0., 1.) * a, a);
}`;

/** Shadows, dust, seeds and drops: soft or round things on cards. */
export const MOTE_FLOATS = 8;
export const SHADOW_KIND = 0;
export const DUST_KIND = 1;
export const SEED_KIND = 2;
export const DROP_KIND = 3;
export const MOTE_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aPlace;   // middle, half size
layout(location = 2) in vec4 aLook;    // kind, strength, turn, own number
uniform vec4 uView;
uniform vec2 uCanvas;
out vec2 vAt;
out vec4 vLook;
void main() {
  vec2 c = aCorner * 2. - 1.;
  vAt = c;
  vLook = aLook;
  float s = sin(aLook.z), o = cos(aLook.z);
  vec2 q = c * aPlace.zw;
  if (aLook.x > .5) q = vec2(o * q.x - s * q.y, s * q.x + o * q.y);
  vec2 px = uView.yz + (aPlace.xy + q) * uView.x;
  gl_Position = vec4(px.x / uCanvas.x * 2. - 1., 1. - px.y / uCanvas.y * 2., 0., 1.);
}`;
export const MOTE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
in vec4 vLook;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float r = length(vAt);
  if (vLook.x < .5) {
    float a = smoothstep(1., .1, r);
    color = vec4(vec3(.055, .02, .008) * a * vLook.y, a * vLook.y);
    return;
  }
  if (vLook.x < 1.5) {
    float a = smoothstep(1., .15, r + (noise(vAt * 2.2 + vLook.w) - .5) * .7) * vLook.y;
    color = vec4(vec3(.70, .44, .29) * a, a);
    return;
  }
  float edge = max(fwidth(r), .001);
  float a = clamp((1. - r) / edge, 0., 1.) * vLook.y;
  // Lit from above whatever way it turns.
  float s = sin(vLook.z), o = cos(vLook.z);
  vec2 n = vec2(o * vAt.x - s * vAt.y, s * vAt.x + o * vAt.y);
  float z = sqrt(max(0., 1. - r * r));
  float lit = dot(vec3(n, z), normalize(vec3(-.42, -.7, .58)));
  vec3 c;
  if (vLook.x < 2.5) {
    // A hard brown seed with a pale scar where it hung.
    c = mix(vec3(.10, .045, .02), vec3(.42, .20, .09), smoothstep(-.3, 1., lit)) * (.8 + .4 * noise(vAt * vec2(9., 2.5) + vLook.w));
    c = mix(c, vec3(.60, .45, .30), smoothstep(.42, .3, length(vAt - vec2(.62, 0.))) * .8);
    c += .35 * pow(max(0., lit), 22.);
  } else {
    c = mix(vec3(.16, .20, .15), vec3(.62, .68, .60), smoothstep(.2, 1., r) * smoothstep(-.6, .7, -n.y + .3));
    c += .9 * smoothstep(.93, .99, lit);
    a *= .82;
  }
  color = vec4(c * a, a);
}`;
