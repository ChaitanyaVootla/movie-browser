/** The two materials, painted once by the graphics card: a sheet of ivy leaves and a piece of old poured concrete. */

export const BAKE_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** `uBake.w` is always 0: loop ends the compiler cannot know, so that it does not write every loop out (seconds of compiling). */
const NOISE = `
uniform vec4 uBake; // size of the picture, pass, 0, 0
float hash(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768) * uvec2(1597334673U, 3812015801U); uint n = (q.x ^ q.y) * 1597334673U; n ^= n >> 15; n *= 2246822519U; n ^= n >> 13; return float(n) * (1.0 / 4294967295.0); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + vec2(311.0, 97.0))); }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p, int n){ float s = 0.0, a = 0.5; n += int(uBake.w); for (int i = 0; i < n; i++) { s += a * noise(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 17.3; a *= 0.5; } return s; }
`;

/** Tiles along one side of the sheet. */
export const TILES = 4;
/** Where in a tile (0..1 from its top) the stalk meets the blade, and how long the blade is in tiles. */
export const JOINT = 0.27;
export const BLADE = 0.6;

/** uPass 0: colour and shape. uPass 1: relief, how much light comes through, a soft copy of the shape for its shadow. */
export const LEAF_FRAG = `#version 300 es
precision highp float; precision highp int;
out vec4 colour;
${NOISE}
vec4 seed;
/** Reach of the blade in the direction t (0 = the tip): five pointed lobes with round bays between them. */
float reach(float t, out float lobe, out float len){
  float a = abs(t), side = t < 0.0 ? 1.0 : 0.0;
  float j = hash(vec2(seed.x * 91.0 + side, 7.0)) - 0.5, k = hash(vec2(seed.x * 57.0 + side, 3.0)) - 0.5;
  float a1 = 0.95 + 0.16 * j, a2 = 1.98 + 0.2 * k;
  float l0 = 1.0, l1 = 0.70 + 0.14 * k, l2 = 0.42 + 0.14 * seed.y;
  float b0 = 0.46 + 0.08 * j, b1 = 1.52 + 0.1 * k, b2 = 2.76;
  float r0 = 0.57 + 0.11 * seed.z, r1 = 0.43 + 0.06 * j, r2 = 0.16;
  float from, to, tip, bay;
  if (a < b0) { from = 0.0; to = b0; tip = l0; bay = r0; lobe = 0.0; }
  else if (a < a1) { from = a1; to = b0; tip = l1; bay = r0; lobe = a1; }
  else if (a < b1) { from = a1; to = b1; tip = l1; bay = r1; lobe = a1; }
  else if (a < a2) { from = a2; to = b1; tip = l2; bay = r1; lobe = a2; }
  else { from = a2; to = b2; tip = l2; bay = r2; lobe = a2; }
  float x = clamp(abs(a - from) / abs(to - from), 0.0, 1.0);
  len = tip;
  lobe *= t < 0.0 ? -1.0 : 1.0;
  return bay + (tip - bay) * pow(1.0 - x, 1.32);
}
float relief(vec2 p, float d, out float vein){
  float lobe, len; float t = atan(p.x, p.y); reach(t, lobe, len);
  vein = 0.0;
  float h = 0.0;
  // A main vein down every lobe, side veins off it.
  for (int i = 0; i < 5 + int(uBake.w); i++) {
    float l2, n2; float g = float(i) - 2.0;
    float at = g == 0.0 ? 0.0 : sign(g) * (abs(g) < 1.5 ? 0.95 : 1.98);
    reach(at + 0.001, l2, n2);
    vec2 dir = vec2(sin(l2), cos(l2));
    float along = dot(p, dir), off = abs(dot(p, vec2(dir.y, -dir.x)));
    float w = mix(0.026, 0.006, clamp(along / n2, 0.0, 1.0));
    float on = smoothstep(-0.02, 0.03, along) * smoothstep(n2, n2 * 0.86, along);
    vein = max(vein, on * smoothstep(w * 1.7, w * 0.35, off));
  }
  vec2 dir = vec2(sin(lobe), cos(lobe));
  float along = dot(p, dir), off = abs(dot(p, vec2(dir.y, -dir.x)));
  float line = abs(fract((along - 0.62 * off) * 6.5 + seed.w) - 0.5);
  float side = smoothstep(0.10, 0.015, line) * smoothstep(0.02, 0.06, off) * smoothstep(0.36, 0.1, off) * smoothstep(0.0, 0.10, -d);
  float net = smoothstep(0.35, 0.5, noise(p * 26.0 + seed.x * 40.0));
  h = -0.42 * off + 0.30 * smoothstep(0.0, 0.12, -d) - 0.05 * vein + 0.05 * (1.0 - side) * smoothstep(0.02, 0.1, off) + 0.012 * net + 0.05 * noise(p * 5.0 + seed.x * 9.0);
  vein = max(vein, side * 0.42);
  return h;
}
float shape(vec2 p){ float lobe, len; float r = reach(atan(p.x, p.y), lobe, len); return (length(p) - r); }
void main(){
  vec2 at = gl_FragCoord.xy / uBake.x * ${TILES}.0;
  vec2 cell = floor(at);
  float id = cell.x + cell.y * ${TILES}.0;
  seed = vec4(hash(vec2(id, 1.0)), hash(vec2(id, 2.0)), hash(vec2(id, 3.0)), hash(vec2(id, 4.0)));
  // From the joint of the stalk, the tip up the tile; one unit is the length of the blade.
  vec2 p = (at - cell - vec2(0.5, ${JOINT})) / ${BLADE};
  p.x += 0.05 * (seed.z - 0.5) * sin(p.y * 4.0) + 0.012 * sin(p.y * 17.0 + seed.x * 9.0);
  p.y += 0.014 * sin(p.x * 13.0 + seed.y * 9.0);
  float d = shape(p);
  float e = 0.004;
  float slope = max(0.6, length(vec2(shape(p + vec2(e, 0)) - shape(p - vec2(e, 0)), shape(p + vec2(0, e)) - shape(p - vec2(0, e)))) / (2.0 * e));
  d /= slope;
  float px = 1.0 / (uBake.x / ${TILES}.0 * ${BLADE});
  // The stalk, from the joint back.
  float bow = p.x - 0.10 * (seed.y - 0.5) * p.y * p.y * 8.0;
  float stalk = max(abs(bow) - 0.02, max(p.y - 0.05, -p.y - 0.42));
  float body = smoothstep(px, -px, d), stem = smoothstep(px, -px, stalk);
  float vein; float h = relief(p, d, vein);
  if (uBake.y < 0.5) {
    float mottle = fbm(p * 3.4 + seed.x * 30.0, 4), fine = noise(p * 42.0);
    vec3 deep = vec3(0.020, 0.041, 0.016), fresh = vec3(0.080, 0.112, 0.032);
    vec3 c = mix(deep, fresh, clamp(0.18 + 0.9 * (mottle - 0.3) + 0.34 * (seed.y - 0.5), 0.0, 1.0));
    c *= 0.86 + 0.28 * fine;
    // Pale veins, a dry rim, a few old spots.
    c = mix(c, vec3(0.17, 0.21, 0.10), vein * 0.66);
    c = mix(c, vec3(0.15, 0.10, 0.035), smoothstep(-0.03, 0.0, d) * (0.12 + 0.5 * step(0.86, seed.w)));
    c = mix(c, vec3(0.09, 0.052, 0.022), smoothstep(0.71, 0.78, noise(p * 7.0 + seed.z * 60.0)) * step(0.45, seed.w));
    c = mix(vec3(0.16, 0.10, 0.045), c, smoothstep(px, -px, d));
    colour = vec4(c, max(body, stem));
  } else {
    vec2 n = clamp(vec2(dFdx(h), dFdy(h)) / px * 0.55, -1.0, 1.0);
    colour = vec4(n * 0.5 + 0.5, (1.0 - 0.75 * vein) * body, smoothstep(0.13, -0.15, d) * 0.95);
  }
}`;

/** World px (at a still of 540) that one side of the piece of concrete covers. */
export const SLAB = 600;

/** uPass 0: colour, height. uPass 1: slope of the surface, hollows, cracks. The piece is laid mirrored, so it need not repeat. */
export const WALL_FRAG = `#version 300 es
precision highp float; precision highp int;
out vec4 colour;
${NOISE}
struct Skin { float h; float crack; float lost; float pore; float seam; };
/** Distance to the nearest border between cells, for cracks. */
float border(vec2 p, out float who){
  int one = 1 + int(uBake.w); vec2 n = floor(p), f = p - n, mr; vec2 mg; float md = 8.0;
  for (int j = -1; j <= one; j++) for (int i = -1; i <= one; i++) { vec2 g = vec2(i, j), o = hash2(n + g), r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  who = hash(n + mg + 5.0);
  md = 8.0;
  for (int j = -1; j <= one; j++) for (int i = -1; i <= one; i++) { vec2 g = mg + vec2(i, j), o = hash2(n + g), r = g + o - f; if (dot(mr - r, mr - r) > 0.0001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
  return md;
}
float holes(vec2 p, float share){ int one = 1 + int(uBake.w); vec2 n = floor(p), f = p - n; float s = 0.0; for (int j = -1; j <= one; j++) for (int i = -1; i <= one; i++) { vec2 g = vec2(i, j); float k = hash(n + g + 41.0); if (k > share) continue; vec2 r = g + 0.2 + 0.6 * hash2(n + g) - f; float size = 0.06 + 0.24 * pow(hash(n + g + 77.0), 3.0); s = max(s, smoothstep(size, size * 0.45, length(r * vec2(1.0, 0.85 + 0.3 * k)))); } return s; }
Skin skin(vec2 p){
  Skin s;
  vec2 warp = vec2(fbm(p * 0.055, 4), fbm(p * 0.055 + 40.0, 4)) - 0.47;
  float broad = fbm(p * 0.012 + 3.0, 4), mid = fbm(p * 0.075, 4), grain = noise(p * 1.7) * 0.6 + noise(p * 0.85 + 9.0) * 0.4;
  // Where the skin of the pour broke off and the gravel shows.
  float gone = fbm(p * 0.021 + warp * 0.5 + 11.0, 5);
  s.lost = smoothstep(0.585, 0.60, gone + 0.035 * (mid - 0.5));
  float who, who2;
  float big = border(p * 0.0105 + warp * 0.33, who), small = border(p * 0.031 + warp * 0.5 + 7.0, who2);
  float where = smoothstep(0.40, 0.56, fbm(p * 0.0085 + 21.0, 3));
  float w = 0.0030 + 0.0095 * noise(p * 0.09 + 5.0) * noise(p * 0.02);
  s.crack = smoothstep(w, w * 0.25, big) * smoothstep(0.30, 0.42, noise(p * 0.018 + 60.0));
  s.crack = max(s.crack, 0.75 * where * smoothstep(0.02, 0.006, small) * smoothstep(0.42, 0.6, noise(p * 0.03 + 13.0)));
  s.pore = max(holes(p * 0.30, 0.22) * smoothstep(0.38, 0.62, mid + 0.08), 0.75 * holes(p * 0.78 + 9.0, 0.30));
  // Joints of the shuttering, and the holes of its ties.
  vec2 board = vec2(200.0, 106.0), q = abs(fract((p - vec2(66.0, 34.0) + warp * 0.7) / board + 0.5) - 0.5) * board;
  s.seam = max(smoothstep(0.9, 0.25, q.y), smoothstep(0.8, 0.2, q.x));
  vec2 t = abs(fract((p - vec2(16.0, -12.0)) / vec2(100.0, 53.0) + 0.5) - 0.5) * vec2(100.0, 53.0);
  float tie = smoothstep(2.5, 2.0, length(t)) * step(0.32, hash(floor((p - vec2(16.0, -12.0)) / vec2(100.0, 53.0) + 0.5)));
  s.pore = max(s.pore, tie);
  float gravel = noise(p * 0.42) * 0.6 + noise(p * 0.95) * 0.4;
  float smoothSkin = 0.5 + 0.55 * (broad - 0.47) + 0.55 * (mid - 0.47) + 0.17 * (grain - 0.5) + 0.05 * noise(vec2(p.x * 0.04, p.y * 1.1));
  s.h = mix(smoothSkin, 0.18 + 0.36 * gravel + 0.14 * grain, s.lost);
  s.h -= 0.62 * s.crack + 0.42 * s.pore * (1.0 - s.lost) + 0.22 * s.seam;
  return s;
}
void main(){
  vec2 p = gl_FragCoord.xy / uBake.x * ${SLAB}.0;
  Skin s = skin(p);
  if (uBake.y < 0.5) {
    float cloud = fbm(p * 0.016 + 30.0, 5), fine = noise(p * 1.1 + 3.0), speck = noise(p * 2.6);
    vec3 c = mix(vec3(0.17, 0.165, 0.15), vec3(0.40, 0.39, 0.355), clamp(0.5 + 1.7 * (cloud - 0.47), 0.0, 1.0));
    c *= 0.84 + 0.2 * fine + 0.14 * speck;
    // Rain has run down it for years: dark veils from the joints, pale lime under the cracks.
    float run = fbm(vec2(p.x * 0.085, p.y * 0.0065) + 4.0, 5), streak = fbm(vec2(p.x * 0.33, p.y * 0.012) + 8.0, 4);
    c *= 1.0 - 0.62 * smoothstep(0.46, 0.66, run) * (0.55 + 0.7 * streak);
    c = mix(c, vec3(0.50, 0.49, 0.43), 0.42 * smoothstep(0.60, 0.74, fbm(vec2(p.x * 0.16, p.y * 0.014) + 71.0, 4)));
    // Algae in the damp.
    float damp = smoothstep(0.44, 0.68, fbm(p * 0.02 + 90.0, 5) + 0.10 * s.lost);
    c = mix(c, c * vec3(0.62, 0.78, 0.40), damp * 0.8);
    c = mix(c, mix(vec3(0.20, 0.175, 0.14), vec3(0.40, 0.36, 0.30), noise(p * 0.55)) * (0.7 + 0.5 * speck), s.lost * 0.85);
    c = mix(c, vec3(0.018, 0.018, 0.014), max(s.crack, 0.82 * s.pore * (1.0 - s.lost)));
    c = mix(c, c * 0.42, s.seam * 0.8);
    colour = vec4(clamp(c, 0.0, 1.0), clamp(s.h, 0.0, 1.0));
  } else {
    float e = ${SLAB}.0 / uBake.x;
    vec2 n = clamp(vec2(dFdx(s.h), dFdy(s.h)) / e * 1.15, -1.0, 1.0);
    colour = vec4(n * 0.5 + 0.5, clamp(1.0 - s.h, 0.0, 1.0), max(s.crack, s.lost * 0.5));
  }
}`;
