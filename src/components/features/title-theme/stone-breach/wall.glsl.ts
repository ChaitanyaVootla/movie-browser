/**
 * The face of the wall, worked out once per size at the screen's own resolution: first how high the stone stands at
 * every point (rock-faced blocks, broken planes, bedding, pits, mortar), then that relief in the raking light of the still.
 */

export const NOISE = `
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + 1.), f.x), f.y);
}
const mat2 TURN = mat2(.8, .6, -.6, .8);
float fbm(vec2 p, int n) {
  float s = 0., a = .5;
  for (int i = 0; i < n; i++) { s += a * noise(p); p = TURN * p * 2.03 + 17.1; a *= .5; }
  return s;
}`;

/** A full picture. */
export const FULL_VERT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** One rectangle a block. */
export const HEIGHT_VERT = `#version 300 es
layout(location = 0) in vec4 aBox;
layout(location = 1) in vec4 aSeed;
uniform vec4 uView; // width, height, size, device pixels to a unit
flat out vec4 vBox;
flat out vec4 vSeed;
void main() {
  vec2 p = mix(aBox.xy, aBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  vBox = aBox;
  vSeed = aSeed;
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);
}`;

/** Height in two bytes (0..1 is -10..38 units), then mortar, then the block's own number. */
export const HEIGHT_FRAG = `#version 300 es
precision highp float;
uniform vec4 uView;
flat in vec4 vBox;
flat in vec4 vSeed;
out vec4 color;
${NOISE}
// Broken stone: planes that meet in edges, each leaning its own way.
float planes(vec2 p, float lean, out float edge) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9., d2 = 9.;
  float h1 = 0., h2 = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), r = hash2(i + g + 7.7), o = g + r - f;
    float d = dot(o, o);
    vec2 t = (hash2(i + g + 31.3) - .5) * lean;
    float h = hash1(i + g + 3.1) - .5 - dot(o, t);
    if (d < d1) { d2 = d1; h2 = h1; d1 = d; h1 = h; } else if (d < d2) { d2 = d; h2 = h; }
  }
  edge = sqrt(d2) - sqrt(d1);
  return mix((h1 + h2) * .5, h1, smoothstep(0., .16, edge));
}
void main() {
  float u = uView.z;
  vec2 p = vec2(gl_FragCoord.x, uView.y * uView.w - gl_FragCoord.y) / uView.w;
  vec2 q = p / u, lo = vBox.xy / u, hi = vBox.zw / u;
  float s = vSeed.x * 311.;
  vec2 r = q + s * vec2(3.1, 7.7);
  vec2 bend = vec2(fbm(r * .023, 3), fbm(r * .023 + 40., 3)) - .47;
  // Corners knocked round, arrises broken away here and there.
  vec2 in2 = min(q - lo, hi - q);
  float d = min(in2.x, in2.y);
  float round2 = 13. - length(max(13. - in2, 0.));
  d = min(d, round2);
  d += (noise(r * .055) - .5) * 5. + (noise(r * .19) - .5) * 2.6 - 6.5 * smoothstep(.62, .85, noise(r * .031 + 9.));
  float joint = 3.1 + vSeed.y;
  float e = max(d - joint, 0.);
  float stone = smoothstep(-.6, 1.1, d - joint);
  float edge1, edge2, edge3;
  vec2 w = r + bend * 34.;
  float a = planes(w * vec2(.0165, .021), 1.7, edge1);
  float b = planes(w * .047 + 5., 1.5, edge2);
  float c = planes((r + bend * 12.) * .125 + 11., 1.3, edge3);
  float broad = fbm(r * .012 + 3., 4) - .47;
  float bed = fbm(vec2(r.x * .012 + bend.x * 2., r.y * .16 + bend.y * 5.), 4) - .47;
  float rough = fbm(r * .11, 5) - .48;
  float grain = noise(r * 1.15) * .5 + noise(r * 2.3) * .5 - .5;
  float in1 = 1. - exp(-e / 7.);
  float h = 15. * (1. - exp(-e / 11.)) + in1 * (a * 13. + b * 5.4 * (.45 + noise(r * .02 + 60.)) + c * 2.1 + broad * 15. + bed * 7. * (.3 + vSeed.z)) + rough * 5.6 + grain * .75;
  // Pits.
  float pit = fbm(r * .21 + 90., 3);
  h -= 3.4 * smoothstep(.62, .74, pit) * in1;
  float sand = -2.2 + (fbm(q * .11, 5) - .48) * 7. + (noise(q * .8) - .5) * 1.3 + (noise(q * 1.9) - .5) * .9;
  h = mix(sand, max(h, sand - 1.), stone);
  float t = clamp((h + 10.) / 48., 0., 1.) * 255.;
  color = vec4(floor(t) / 255., fract(t), 1. - stone, vSeed.x);
}`;

export const FACE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uHeight;
uniform vec4 uView;  // width, height, size, device pixels to a unit
uniform vec4 uGlow;  // the still's light: place, reach, how flat it rakes
uniform vec4 uWords; // the text's box
uniform vec4 uTitle; // the title's box
uniform float uQuiet; // how dark it is behind the title
out vec4 color;
${NOISE}
float high(ivec2 c) { vec4 t = texelFetch(uHeight, clamp(c, ivec2(0), textureSize(uHeight, 0) - 1), 0); return (t.x * 255. + t.y) / 255. * 48. - 10.; }
float highAt(vec2 c) { vec2 f = fract(c - .5); ivec2 i = ivec2(floor(c - .5)); return mix(mix(high(i), high(i + ivec2(1, 0)), f.x), mix(high(i + ivec2(0, 1)), high(i + 1), f.x), f.y); }
float boxed(vec2 p, vec4 b, float soft) { vec2 d = max(b.xy - p, p - b.zw); return 1. - smoothstep(0., soft, length(max(d, 0.))); }
void main() {
  float u = uView.z, k = uView.w * u; // device pixels to a unit of the stone
  vec2 px = gl_FragCoord.xy;
  vec2 p = vec2(px.x, uView.y * uView.w - px.y) / uView.w;
  vec2 q = p / u;
  ivec2 c = ivec2(px);
  vec4 here = texelFetch(uHeight, c, 0);
  float h = high(c), mortar = here.z, seed = here.w * 255.;
  // Slopes at the pixel and a little wider: grain and form.
  int e = max(1, int(k * 1.1 + .5)), g = max(2, int(k * 3.2 + .5));
  vec2 n1 = vec2(high(c + ivec2(e, 0)) - high(c - ivec2(e, 0)), high(c + ivec2(0, e)) - high(c - ivec2(0, e))) * k / float(2 * e);
  vec2 n2 = vec2(high(c + ivec2(g, 0)) - high(c - ivec2(g, 0)), high(c + ivec2(0, g)) - high(c - ivec2(0, g))) * k / float(2 * g);
  vec2 slope = n1 * .55 + n2 * .45; // y up, as in the picture
  vec3 n = normalize(vec3(-slope, 1.));
  vec2 to = uGlow.xy - p;
  float far = length(to);
  vec2 dir = normalize(vec2(to.x, -to.y) + vec2(0., 60.));
  vec3 l = normalize(vec3(dir, uGlow.w));
  // What stands in the light's way.
  float dark = 0.;
  float turn = hash1(px) * .6;
  for (int i = 0; i < 15; i++) {
    float t = (1.4 + turn) * pow(1.29, float(i)) - 1.;
    float over = highAt(px + dir * t * k) - h - t * uGlow.w * .92;
    dark = max(dark, over / (1. + t * .16));
  }
  float sun = 1. - smoothstep(0., 1.5, dark);
  float shut = 0.;
  for (int i = 0; i < 8; i++) {
    float an = (float(i) + turn) * .7854;
    vec2 o = vec2(cos(an), sin(an));
    shut += clamp((highAt(px + o * 3.5 * k) - h) / 4.5, 0., 1.) * .5 + clamp((highAt(px + o * 12. * k) - h) / 15., 0., 1.);
  }
  float ao = exp(-shut * .26);
  // Sandstone of many years: warm grey, some blocks greener, some browner, soot and wet that ran down.
  float tone = hash1(vec2(seed, 3.)), kind = hash1(vec2(seed, 8.));
  vec3 stone = mix(vec3(.36, .315, .26), vec3(.31, .315, .27), kind);
  stone = mix(stone, vec3(.40, .30, .215), smoothstep(.7, 1., tone));
  stone *= .74 + .5 * tone;
  float spots = fbm(q * .035 + seed, 5);
  stone *= .72 + .62 * spots;
  stone = mix(stone, stone * vec3(.8, .92, .72), smoothstep(.5, .68, fbm(q * .022 + 50. + seed, 4)) * .7);
  float run = fbm(vec2(q.x * .06, q.y * .0045) + 20., 4);
  float wet = smoothstep(.44, .66, run + .18 * (fbm(q * .05, 3) - .5));
  stone *= 1. - .42 * wet;
  stone *= .86 + .28 * noise(q * 1.7) ;
  stone = mix(stone, vec3(.40, .375, .335) * (.72 + .5 * fbm(q * .3, 3)), mortar);
  // The light: gold, near to its place, fading along the wall.
  float near = uGlow.z / (uGlow.z + far);
  near = near * near * 3.1 * smoothstep(1.5, .25, far / uGlow.z);
  float lit = max(dot(n, l), 0.) * sun;
  vec3 gold = mix(vec3(1., .47, .17), vec3(1., .70, .38), clamp(near * .8, 0., 1.));
  vec3 lin = stone * gold * lit * near * 3.4;
  // Little comes from the front: enough to see that the wall goes on.
  float fill = max(dot(n, normalize(vec3(.25, .75, .6))), 0.);
  lin += stone * vec3(.085, .068, .062) * (.25 + fill) * ao * (.55 + .7 * near);
  lin *= .35 + .65 * ao;
  // Wet stone glints where it leans half way between the light and the eye.
  vec3 hv = normalize(l + vec3(0., 0., 1.));
  float gloss = pow(max(dot(normalize(vec3(-(n1 * .8 + n2 * .2), 1.)), hv), 0.), mix(26., 90., wet));
  lin += gold * gloss * sun * near * (.10 + .75 * wet) * (1. - .7 * mortar);
  // Calm where people read.
  float words = boxed(p, uWords, 90. * u), title = boxed(p, uTitle, 85. * u);
  lin *= (1. - .74 * words) * (1. - uQuiet * title);
  // It ends in the page's own dark.
  lin *= smoothstep(uView.y, uView.y - 34. * u, p.y);
  lin = lin / (1. + max(lin.r, max(lin.g, lin.b)) * .42);
  color = vec4(pow(lin, vec3(1. / 2.2)) + (hash1(px + 9.) - .5) / 255., 1.);
}`;

/** Broken stone as a tile that repeats: slope across, slope along, height, stains. */
export const TILE = 512;
export const TILE_FRAG = `#version 300 es
precision highp float;
out vec4 color;
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p, float m) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash1(mod(i, m)), hash1(mod(i + vec2(1, 0), m)), f.x), mix(hash1(mod(i + vec2(0, 1), m)), hash1(mod(i + 1., m)), f.x), f.y);
}
float planes(vec2 p, float m, float lean) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9., d2 = 9., h1 = 0., h2 = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), id = mod(i + g, m), o = g + hash2(id + 7.7) - f;
    float d = dot(o, o), h = hash1(id + 3.1) - .5 - dot(o, (hash2(id + 31.3) - .5) * lean);
    if (d < d1) { d2 = d1; h2 = h1; d1 = d; h1 = h; } else if (d < d2) { d2 = d; h2 = h; }
  }
  return mix((h1 + h2) * .5, h1, smoothstep(0., .14, sqrt(d2) - sqrt(d1)));
}
float high(vec2 v) {
  v = fract(v);
  vec2 w = v + .02 * vec2(noise(v * 8., 8.), noise(v * 8. + 3., 8.));
  // Sandstone: grains and small pits more than planes.
  float h = planes(w * 9., 9., 1.4) * .16 + planes(w * 23., 23., 1.5) * .15 + planes(v * 47., 47., 1.4) * .10;
  h += (noise(v * 12., 12.) - .5) * .22 + (noise(v * 32., 32.) - .5) * .17 + (noise(v * 64., 64.) - .5) * .13 + (noise(v * 128., 128.) - .5) * .09 + (noise(v * 256., 256.) - .5) * .05;
  h -= .16 * smoothstep(.62, .82, noise(w * 40., 40.));
  return h;
}
void main() {
  vec2 v = gl_FragCoord.xy / ${TILE}.;
  float d = 1. / ${TILE}.;
  float h = high(v);
  vec2 s = vec2(high(v + vec2(d, 0.)) - high(v - vec2(d, 0.)), high(v + vec2(0., d)) - high(v - vec2(0., d)));
  color = vec4(.5 - s * 3.4, .5 + h * .6, noise(v * 9., 9.) * .5 + noise(v * 23., 23.) * .3 + noise(v * 71., 71.) * .2);
}`;
