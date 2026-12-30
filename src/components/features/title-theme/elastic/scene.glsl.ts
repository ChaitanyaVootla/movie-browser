/** The still's earth, carried on to the feet of the letters and round the text. Painted once, then kept as a picture. */
export const BOX_VERTEX = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner * 2. - 1., 0., 1.); }`;

export const EARTH_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uStill;
uniform vec2 uSize;      // css px of the sheet
uniform float uDpr;
uniform vec3 uPhoto;     // left, top, scale
uniform vec4 uEdge;      // far, near, from, to
uniform vec4 uQuiet;     // left, top, right, feet of the letters
uniform float uAbove;
uniform vec3 uBase;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float swing(float x, float n) { x = mod(x, 2. * n); return n - abs(n - x); }
vec3 still(vec2 q) { return textureLod(uStill, clamp(q, vec2(1.), vec2(1279., 719.)) / vec2(1280., 720.), 0.).rgb; }

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  float s = uPhoto.z;
  float x = (p.x - uPhoto.x) / s;
  float edge = mix(uEdge.y, uEdge.x, smoothstep(uEdge.w, uEdge.z, p.x));
  edge += (noise(vec2(p.x * .035, 3.)) - .5) * 5. * smoothstep(20., -120., x);
  float y = 510. + (p.y - edge) / s;
  // Below the picture's foot the nearest rows come again, larger.
  float down = max(0., y - 690.);
  float row = y - down + (down > 0. ? -swing(down * .62, 118.) : 0.);
  float wide = 1. + down * .0012;
  // Above its top edge the leaves are turned over.
  row = abs(row);
  // Left and right of the picture its own edge goes on: near the grass only the part without the four in it.
  float out1 = x < 0. ? -x : max(0., x - 1280.);
  bool off = out1 > 0.;
  vec3 c;
  if (!off && down <= 0.) c = still(vec2(x, row));
  else {
    float t = off ? out1 / wide : x;
    float side = noise(p * vec2(.021, .05) + 7.);
    vec2 a = vec2(4. + swing(t, 218.), row), b = vec2(4. + swing(t * .93 + 131., 218.), row + 2.);
    vec3 fringe = mix(still(a), still(b), off ? smoothstep(.42, .58, side) * smoothstep(0., 60., out1) : 0.);
    vec3 plain = mix(still(vec2(swing(t + 9., 1270.), row)), still(vec2(swing(t * .9 + 517., 1270.), row - 4.)), smoothstep(.4, .6, side));
    c = mix(fringe, plain, smoothstep(562., 588., row));
    if (!off) c = plain;
  }
  float earth = smoothstep(503., 514., y);
  // The jungle goes dark to the left; close to the ground a little of it is still to be made out.
  float wood = uAbove > .5 ? smoothstep(-150., 60., x) * smoothstep(1430., 1220., x) : smoothstep(-70., 205., x);
  wood = max(wood, (uAbove > .5 ? 0. : .2) * exp(-max(0., edge - p.y) / 24.) * smoothstep(-20., 90., p.x));
  float open = uAbove > .5 ? .84 : mix(.6, 1., smoothstep(-620., 160., x));
  // Behind the text the earth lies in the shade.
  vec2 gap = vec2(max(max(uQuiet.x - 300. - p.x, p.x - uQuiet.z + 50.), 0.) / 300., max(uQuiet.y - p.y, 0.) / max(12., (uQuiet.y - uQuiet.w) * .95));
  float clear = smoothstep(0., 1., length(gap));
  float light = mix(wood, mix(.14, open, clear), earth);
  c = mix(uBase, c, light);
  float a;
  if (uAbove > .5) a = max(max(smoothstep(552., 566., y), off ? 1. : 0.), 1. - wood) * (1. - smoothstep(uQuiet.y + 4., uQuiet.y + 70., p.y));
  else {
    float low = smoothstep(552., 564., y);
    float last = mix(uPhoto.x + 226. * s, max(uPhoto.x + 226. * s, uQuiet.z + 260.), low);
    a = max(1. - smoothstep(last - 26. * s, last, p.x), smoothstep(700., 716., y));
  }
  a = clamp(max(a, 1. - smoothstep(uPhoto.y, uPhoto.y + 2., p.y)), 0., 1.);
  color = vec4(c * a, a);
}`;
