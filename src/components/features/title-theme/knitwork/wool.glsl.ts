/** Shaders of the wool. Lengths are units of the title; y runs down on the page and up in every light calculation. */

/** The atlas: 4 x 3 cells, all the same size in units, the middle of a cell at (0, LIFT). */
export const COLUMNS = 4;
export const LINES = 3;
export const CELL = { wide: 7.6, high: 9.2, lift: 1.55, px: 128, py: 156 };
/** First cell and number of variants. */
export const STITCH = { first: 0, many: 6 };
export const OPEN = { first: 6, many: 2 };
export const FUZZ = { first: 8, many: 3 };
export const BLOB = 11;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;
/** Three plies laid round each other. s: across the yarn (-1..1), l: along it, r: its radius. Returns tilt (across, along) and shade. */
const PLIES = `
vec3 plies(float s, float l, float r, float seed) {
  float a = asin(clamp(s, -.995, .995));
  float c = a * .4775 + l * .36 / r + seed;
  float f = fract(c) - .5;
  float fibre = noise(vec2(c * 15. + seed * 9., l * 1.7 / r)) * .6 + noise(vec2(c * 34., l * 3.1 / r + 9.)) * .4;
  vec2 g = normalize(vec2(.4775 / max(.3, cos(a)), .36));
  float shade = mix(.42, 1., smoothstep(.5, .2, abs(f))) * (.78 + .44 * fibre);
  return vec3(g * f * 1.55 + (fibre - .5) * .22, shade);
}`;
const COLOURS = `
vec3 lin(vec3 c) { return c * c * (c * .305306 + .682171) + c * .012523; }
vec3 wool(float c) {
  if (c > 3.5) return lin(vec3(.90, .79, .60));
  if (c > 2.5) return lin(vec3(.20, .50, .82));
  if (c > 1.5) return lin(vec3(.84, .27, .11));
  vec3 top = lin(vec3(.55, .87, .20)), mid = lin(vec3(.10, .76, .43)), low = lin(vec3(.08, .64, .64));
  return c < .42 ? mix(top, mid, smoothstep(0., .42, c)) : mix(mid, low, smoothstep(.42, .95, c));
}`;
/** The sun of the still stands high on the right; the evening sky fills the shade. */
const LIGHT = `
const vec3 SUN = vec3(.60, .60, .53);
vec3 lit(vec3 base, vec3 n, float shade, float open) {
  float d = dot(n, SUN);
  float key = clamp((d + .16) / 1.16, 0., 1.);
  // Wool scatters: the edge of the light is soft and a little more coloured than the rest.
  vec3 through = base * vec3(1.05, 1., .92) * smoothstep(-.35, .35, d) * (1. - smoothstep(.1, .7, d)) * .16;
  float sky = .5 + .5 * n.y;
  vec3 c = base * (vec3(2.25, 2.02, 1.62) * key * mix(.55, 1., open) + mix(vec3(.10, .12, .19), vec3(.30, .38, .56), sky) * open) * shade + through * shade;
  // Fine hairs catch the light where the surface turns away.
  float turn = pow(1. - clamp(n.z, 0., 1.), 2.2);
  c += (base * .55 + .08) * vec3(1.1, 1., .85) * turn * smoothstep(-.1, .8, d) * .5 * open;
  return c;
}
vec3 show(vec3 c) { c = max(c, 0.); c = c / (1. + max(0., max(c.r, max(c.g, c.b)) - .72) * .55); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;

export const FULL_VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** Paints the loops once: tilt x, tilt y, shade; premultiplied. */
export const BAKE_FRAGMENT = `${HEAD}
uniform vec2 uCell;   // texels of a cell
uniform vec4 uSize;   // wide, high, lift in units, time (0: keeps the loops loops)
out vec4 color;
${NOISE}${PLIES}
// A point of the loop: x, y, how far in front, its radius there.
vec4 along(int kind, float t, float j) {
  float side = t < .5 ? -1. : 1.;
  if (kind == 0) {
    // Two legs from one foot, plump in the middle; each lies in the V of the stitch below.
    float u = abs(t * 2. - 1.);
    float x = .28 + 1.92 * pow(u, .86) + .22 * sin(3.14159 * u);
    float y = -1.75 + 5.0 * u + j * .15 * side;
    return vec4(side * x * (1. + .05 * j * side) + j * .06, y, .5 * sin(3.14159 * min(1., u * 1.15)) - .75 * smoothstep(.72, 1., u) - .3 * (1. - u), .86 + .42 * sin(3.14159 * clamp(u * .86 + .1, 0., 1.)));
  }
  float u = 1. - abs(t * 2. - 1.);
  // An open loop, as it stands on a needle.
  float w = 1.28 * sin(3.14159 * pow(clamp(u, 0., 1.), .62)) + .34 * (1. - u);
  return vec4(side * w * (1. + j * .12), -1.5 + 4.6 * sin(u * 1.5708), u * .4, .8);
}
void main() {
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  int id = int(cell.x) + ${COLUMNS} * int(cell.y);
  vec2 q = (fract(gl_FragCoord.xy / uCell) - .5) * uSize.xy + vec2(0., uSize.z);
  float seed = float(id) * 1.37 + .21;
  float j = hash(vec2(float(id), 3.)) * 2. - 1.;
  int ZERO = min(int(uSize.w), 0);
  if (id == ${BLOB}) {
    float d = length((q - vec2(0., uSize.z)) / (uSize.xy * .5));
    float a = pow(max(0., 1. - d), 1.6);
    color = vec4(.5 * a, .5 * a, 0., a);
    return;
  }
  if (id >= ${FUZZ.first}) {
    // Loose fibres that stand off the wool: they start along the foot of the cell.
    float a = 0.;
    for (int i = ZERO; i < 13; i++) {
      float k = float(i);
      float r1 = hash(vec2(k, seed)), r2 = hash(vec2(seed, k + 7.)), r3 = hash(vec2(k + 3., seed + 5.));
      vec2 at = vec2((r1 - .5) * 6., -1.6 + r3 * .8), go = vec2((r2 - .5) * 1.5, 1.);
      float far = mix(1.4, 4.6, r3 * r3), bend = (r1 * 7.3 - floor(r1 * 7.3) - .5) * 1.7;
      float best = 9.; float when = 0.;
      for (int s = ZERO; s < 7; s++) {
        float t = float(s) / 6.;
        vec2 c = at + go * far * t + vec2(bend * t * t * 1.6, -abs(bend) * t * t * .5);
        vec2 n = at + go * far * (t + .167) + vec2(bend * (t + .167) * (t + .167) * 1.6, -abs(bend) * (t + .167) * (t + .167) * .5);
        vec2 e = n - c; float m = clamp(dot(q - c, e) / dot(e, e), 0., 1.);
        float d = length(q - c - e * m);
        if (d < best) { best = d; when = t; }
      }
      a = max(a, smoothstep(.30, .05, best) * pow(1. - when, .7) * mix(.55, 1., r2));
    }
    // The nap close to the yarn.
    a = max(a, .34 * smoothstep(1.4, -1.5, q.y) * smoothstep(3.6, 2.2, abs(q.x)) * noise(q * 3.1 + seed));
    a *= smoothstep(-2.6, -1.5, q.y);
    color = vec4(.5 * a, .5 * a, a, a);
    return;
  }
  int kind = id < ${OPEN.first} ? 0 : 1;
  float whole = kind == 0 ? 13. : 12.;
  float best = -9., near = 9., r = 1.; vec2 lie = vec2(0., 1.); float across = 0., len = 0.;
  vec4 a = along(kind, 0., j);
  for (int i = ZERO; i < 30; i++) {
    vec4 b = along(kind, float(i + 1) / 30., j);
    vec2 e = b.xy - a.xy; float l2 = max(1e-4, dot(e, e));
    float m = clamp(dot(q - a.xy, e) / l2, 0., 1.);
    vec2 off = q - a.xy - e * m;
    float d = length(off), w = mix(a.w, b.w, m);
    near = min(near, d / w);
    if (d < w) {
      float z = mix(a.z, b.z, m) + sqrt(w * w - d * d);
      if (z > best) {
        best = z; r = w; lie = e / sqrt(l2);
        across = (off.x * lie.y - off.y * lie.x) / w;
        len = (float(i) + m) / 30. * whole;
      }
    }
    a = b;
  }
  float body = step(near, 1.);
  vec2 side = vec2(lie.y, -lie.x);
  vec3 ply = plies(across, len, r, seed);
  vec2 n = side * across * .95 + side * ply.x * .5 + lie * ply.y * .5;
  float shade = ply.z * mix(.30, 1., pow(max(0., 1. - across * across), .75));
  // Where it goes down into the stitch below, and under the one above, it is dark.
  if (kind == 0) shade *= mix(.10, 1., smoothstep(-2.2, .2, q.y + abs(q.x) * .25)) * mix(1., .38, smoothstep(2.5, 3.9, q.y));
  float alpha = smoothstep(1.02, .9, near + (noise(q * 5.) - .5) * .13) * body;
  // The hollow between the legs is wool in the dark, never a hole.
  float back = kind == 0 ? smoothstep(2.7, 2.2, abs(q.x)) * smoothstep(-1.4, -.2, q.y) * smoothstep(4.6, 3.6, q.y) * .97 : 0.;
  // A few fibres lie across the edge.
  float hair = pow(1. - abs(2. * noise(q * vec2(2.7, 1.3) + seed * 3.) - 1.), 7.) + pow(1. - abs(2. * noise(q.yx * vec2(2.9, 1.1) - seed) - 1.), 7.);
  float stray = clamp(hair, 0., 1.) * .34 * smoothstep(1.75, 1.02, near);
  vec4 under = vec4(0., 0., .05, back);
  vec4 o = vec4(vec3(under.xy * .5 + .5, under.z) * under.a, under.a);
  vec4 s2 = vec4(vec3(.5, .5, .85) * stray, stray);
  o = s2 + o * (1. - s2.a);
  vec4 top = vec4(vec3(clamp(n * .5 + .5, 0., 1.), clamp(shade, 0., 1.)) * alpha, alpha);
  color = top + o * (1. - top.a);
}`;

/** One loop: where its foot and head are now, how the surface leans, what it is made of. */
export const LOOP_FLOATS = 12;
export const LOOP_VERTEX = `${HEAD}
layout(location = 0) in vec4 aAxis;   // foot, head
layout(location = 1) in vec4 aBody;   // width factor, lean x, lean y (up), shade
layout(location = 2) in vec4 aKind;   // colour, cell, alpha, open to the light
uniform vec4 uView;                   // device px per unit, left, foot line, height of a row
uniform vec2 uCanvas;
out vec2 vAt; out vec4 vBody; out vec4 vTurn; flat out vec4 vKind;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 m = (c - .5) * vec2(${CELL.wide.toFixed(2)}, ${CELL.high.toFixed(2)}) + vec2(0., ${CELL.lift.toFixed(2)});
  vec2 up = (aAxis.zw - aAxis.xy) / uView.w;
  vec2 right = normalize(vec2(-up.y, up.x) + vec2(1e-5, 0.)) * aBody.x;
  vec2 p = aAxis.xy + right * m.x + up * m.y;
  vec2 d = p * uView.x + uView.yz;
  gl_Position = vec4(d.x / uCanvas.x * 2. - 1., 1. - d.y / uCanvas.y * 2., 0., 1.);
  float cell = aKind.y;
  vAt = (vec2(mod(cell, ${COLUMNS}.), floor(cell / ${COLUMNS}.)) + c) / vec2(${COLUMNS}., ${LINES}.);
  vBody = aBody;
  vec2 r = normalize(right + vec2(1e-6, 0.)), u = normalize(up + vec2(0., -1e-6));
  vTurn = vec4(r.x, -r.y, u.x, -u.y);
  vKind = aKind;
}`;
export const LOOP_FRAGMENT = `${HEAD}
uniform sampler2D uAtlas;
in vec2 vAt; in vec4 vBody; in vec4 vTurn; flat in vec4 vKind;
out vec4 color;
${COLOURS}${LIGHT}
void main() {
  vec4 t = texture(uAtlas, vAt, -1.1);
  float a = t.a * vKind.z;
  if (a < .004) discard;
  vec3 m = t.rgb / max(t.a, .001);
  if (vKind.x < -.5) { color = vec4(vec3(.004, .010, .030) * a, a); return; }
  vec2 n = m.xy * 2. - 1.;
  vec3 nn = normalize(vec3(vBody.yz * 1.25 + vTurn.xy * n.x * .95 + vTurn.zw * n.y * .95, 1. - .45 * dot(vBody.yz, vBody.yz)));
  vec3 c = lit(wool(vKind.x), nn, m.z * vBody.w, vKind.w);
  color = vec4(show(c) * a, a);
}`;

/** The loose thread: nodes on a texture, drawn as one ribbon. Texel: x, y on the page, height over the ground, colour. */
export const NODE_MAX = 1200;
export const PARTS = 4;
export const YARN_VERTEX = `${HEAD}
uniform sampler2D uNodes;
uniform vec4 uView; uniform vec2 uCanvas;
uniform vec4 uRope;    // row, nodes, rest length, radius
uniform float uShadow;
out float vSide; out float vLen; out float vTint; out vec2 vLie; out float vLift; out float vEnd;
vec4 node(int i) { return texelFetch(uNodes, ivec2(clamp(i, 0, int(uRope.y) - 1), int(uRope.x)), 0); }
vec4 at(float t) {
  int i = int(floor(t)); float f = t - float(i);
  vec4 a = node(i - 1), b = node(i), c = node(i + 1), d = node(i + 2);
  return b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - d + f * (3. * (b - c) + d - a)));
}
// Where the shade of a point falls: down on the ground and away from the sun.
vec2 shadeOf(vec4 n) { return n.xy + vec2(-.42, 1.) * max(0., n.z) + vec2(-1., .7); }
void main() {
  float t = float(gl_VertexID >> 1) / ${PARTS}.;
  vSide = float(gl_VertexID & 1) * 2. - 1.;
  vec4 p = at(t), q = at(t + .3), o = at(t - .3);
  vec2 e = uShadow > .5 ? shadeOf(q) - shadeOf(o) : q.xy - o.xy;
  // Where it runs straight a pull has smoothed it; where it curls it keeps the waves of its stitches.
  float pace = length(at(t + 2.2).xy - at(t - 2.2).xy) / (4.4 * uRope.z);
  vLie = e / max(length(e), 1e-4);
  vec2 side = vec2(-vLie.y, vLie.x);
  vLen = t * uRope.z;
  // Wool that was knitted keeps its waves; a pull straightens them.
  float wave = 1. - smoothstep(.74, .98, pace);
  float ends = smoothstep(0., 3., t) * smoothstep(0., 2., uRope.y - 1. - t);
  p.xy += side * sin(vLen * .62 + sin(vLen * .13) * 1.3) * mix(.16, 1.15, wave) * ends * (1. - uShadow);
  vLift = max(0., p.z);
  vTint = p.w;
  vEnd = t;
  vec2 at2 = p.xy;
  float half_ = uRope.w * 2.;
  if (uShadow > .5) { at2 = shadeOf(p); half_ = uRope.w * (2.6 + vLift * .07); }
  at2 += side * vSide * half_;
  vec2 d = at2 * uView.x + uView.yz;
  gl_Position = vec4(d.x / uCanvas.x * 2. - 1., 1. - d.y / uCanvas.y * 2., 0., 1.);
}`;
export const YARN_FRAGMENT = `${HEAD}
uniform vec4 uRope; uniform float uShadow; uniform vec4 uView;
in float vSide; in float vLen; in float vTint; in vec2 vLie; in float vLift; in float vEnd;
out vec4 color;
${NOISE}${PLIES}${COLOURS}${LIGHT}
void main() {
  if (uShadow > .5) {
    float a = pow(1. - abs(vSide), 1.5) * .6 * exp(-vLift / 22.);
    color = vec4(vec3(.004, .010, .030) * a, a);
    return;
  }
  float s = vSide * 2.;
  float soft = .75 / (uRope.w * uView.x);
  float rough = (noise(vec2(vLen * 2.1, vSide > 0. ? 3. : 9.)) - .5) * .22;
  float body = smoothstep(1. + soft, 1. - soft, abs(s) + rough);
  vec3 ply = plies(clamp(s, -1., 1.), vLen, uRope.w, .3);
  vec2 side = vec2(-vLie.y, vLie.x);
  vec2 flip = vec2(1., -1.);
  float x = clamp(s, -1., 1.);
  vec3 n = normalize(vec3(side * flip * (x * .95 + ply.x * .5) + vLie * flip * ply.y * .5, sqrt(max(.05, 1. - x * x * .9))));
  vec3 c = show(lit(wool(vTint), n, ply.z * mix(.34, 1.06, sqrt(max(0., 1. - x * x))), 1.));
  // Nap round the thread, and the shade it throws on what lies under it.
  float hair = pow(1. - abs(2. * noise(vec2(vLen * 1.9 + s * 1.3, s * 1.1 + 5.)) - 1.), 6.) * smoothstep(2., 1., abs(s)) * .5;
  float under = smoothstep(2., .9, abs(s)) * .5 * exp(-vLift / 9.);
  vec4 o = vec4(vec3(.004, .010, .030) * under, under);
  o = vec4(show(wool(vTint) * .9) * hair, hair) + o * (1. - hair);
  color = vec4(c * body, body) + o * (1. - body);
}`;

/** The ball: yarn wound over yarn. */
export const BALL_VERTEX = `${HEAD}
uniform vec4 uView; uniform vec2 uCanvas; uniform vec4 uBall;   // x, y, radius, flat
out vec2 vAt;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vAt = c * vec2(1.25, -1.25);
  vec2 p = uBall.xy + c * 1.25 * uBall.z * vec2(1. + uBall.w * .5, 1. - uBall.w);
  p.y += uBall.z * uBall.w;
  vec2 d = p * uView.x + uView.yz;
  gl_Position = vec4(d.x / uCanvas.x * 2. - 1., 1. - d.y / uCanvas.y * 2., 0., 1.);
}`;
export const BALL_FRAGMENT = `${HEAD}
uniform vec4 uBall; uniform vec4 uView; uniform mat3 uTurn; uniform float uYarn; uniform float uAlpha; uniform float uTime; uniform float uNew;
in vec2 vAt; out vec4 color;
${NOISE}${PLIES}${COLOURS}${LIGHT}
void main() {
  float d = length(vAt);
  float px = 1. / (uBall.z * uView.x);
  float rough = (noise(vec2(atan(vAt.y, vAt.x) * 9., uBall.z * .2)) - .5) * .05;
  float body = smoothstep(1. + px, 1. - px, d + rough);
  float fuzz = pow(1. - abs(2. * noise(vec2(atan(vAt.y, vAt.x) * 34., d * 5.)) - 1.), 5.) * smoothstep(1.13, .97, d) * .4;
  if (body + fuzz < .004) discard;
  vec2 q = vAt * min(1., .995 / max(d, 1e-3));
  vec3 n = vec3(q, sqrt(max(0., 1. - dot(q, q))));
  vec3 p = n * uTurn;
  // Four windings, each in its own direction; the last one laid lies on top.
  vec3 bump = vec3(0.); float shade = .2, tint = .5; bool found = false;
  int ZERO = min(int(uTime), 0);
  for (int i = ZERO; i < 5 && !found; i++) {
    float k = float(i);
    vec3 pole = normalize(vec3(sin(k * 2.4 + .4), cos(k * 1.7 + .2), sin(k * 3.9 + 1.1)));
    vec3 u = normalize(cross(pole, vec3(.31, .77, .55)));
    vec3 v = cross(pole, u);
    float lat = asin(clamp(dot(p, pole), -1., 1.)), lon = atan(dot(p, v), dot(p, u));
    float w = 1.7 * uYarn / uBall.z;
    float line = lat / w + sin(lon * 2. + k) * .7;
    float id = floor(line), s = (fract(line) - .5) * 2.;
    float there = abs(lat) - .30 - .22 * hash(vec2(id, k)) - .1 * sin(lon * 3. + id);
    if (i < 4 && there > 0.) continue;
    found = true;
    vec3 ply = plies(s * .98, lon * cos(lat) * uBall.z + id * 3., uYarn, hash(vec2(id, k + 2.)));
    vec3 north = normalize(pole - p * dot(pole, p) + 1e-4), east = cross(north, p);
    bump = north * (s * .8 + ply.x * .5) + east * ply.y * .5;
    shade = ply.z * mix(.3, 1., sqrt(max(0., 1. - s * s))) * (i < 4 ? mix(1., .55, smoothstep(-.12, 0., there)) : .7);
    tint = .12 + .8 * hash(vec2(k * 7. + 4., floor(id / 2.)));
    if (hash(vec2(k * 3. + 1., floor(id / 3.))) < uNew) tint = 2. + mod(k + floor(id / 3.), 3.);
  }
  vec3 nn = normalize(n + uTurn * bump * .62);
  vec3 c = show(lit(wool(tint), nn, shade * mix(.6, 1., n.z), mix(.55, 1., smoothstep(-1., .2, vAt.y))));
  vec4 o = vec4(show(wool(.4) * .8) * fuzz, fuzz);
  color = (vec4(c * body, body) + o * (1. - body)) * uAlpha;
}`;
