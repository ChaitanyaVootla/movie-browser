/** The hanging cloth: its shape (shared by the velvet and the fringe) and how velvet takes the light. Css px, y down, z towards the eye. */
import { ROWS } from "./folds";
import { ROUND } from "./stage";

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
#define ROWS ${ROWS}
`;
export const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;
/** `cloth(s, v)`: fold s (0..uN) at the height v (0 above, 1 the hem). */
export const CLOTH = `
uniform highp sampler2D uFolds;
uniform int uN;
uniform vec4 uSheet;    // left, top, width, height of the canvas
uniform vec4 uHang;     // top, hem, rail radius, height of the eye
uniform vec4 uUp;       // how far it is raised, hem when open, how much deeper it hangs between the lines, folds between two lines
uniform vec4 uHits[3];  // x, y, age, force
uniform vec4 uHand;     // x, y, depth, radius
uniform vec2 uEye;      // x of the eye
struct Cloth { vec3 p; vec2 rest; float ridge; float high; float lag; };

void valley(int i, ivec4 r, vec4 w, out vec4 a, out vec4 b) {
  a = w.x * texelFetch(uFolds, ivec2(i, r.x), 0) + w.y * texelFetch(uFolds, ivec2(i, r.y), 0) + w.z * texelFetch(uFolds, ivec2(i, r.z), 0) + w.w * texelFetch(uFolds, ivec2(i, r.w), 0);
  b = w.x * texelFetch(uFolds, ivec2(i, r.x + ROWS), 0) + w.y * texelFetch(uFolds, ivec2(i, r.y + ROWS), 0) + w.z * texelFetch(uFolds, ivec2(i, r.z + ROWS), 0) + w.w * texelFetch(uFolds, ivec2(i, r.w + ROWS), 0);
}
Cloth cloth(float s, float v) {
  float f = clamp(v, 0., 1.) * float(ROWS - 1);
  float r0 = min(floor(f), float(ROWS - 2)), u = f - r0;
  ivec4 r = clamp(ivec4(int(r0)) + ivec4(-1, 0, 1, 2), 0, ROWS - 1);
  vec4 w = vec4(((-.5 * u + 1.) * u - .5) * u, (1.5 * u - 2.5) * u * u + 1., ((-1.5 * u + 2.) * u + .5) * u, (.5 * u - .5) * u * u);
  int i = clamp(int(floor(s)), 0, uN - 1);
  float t = s - float(i);
  vec4 a0, b0, a1, b1;
  valley(i, r, w, a0, b0);
  valley(i + 1, r, w, a1, b1);
  // Across a fold: a narrow valley, steep sides, a broad round crest.
  float q = t + b0.y * sin(12.566 * t) / 12.566;
  float g = sin(3.1416 * t); g *= g;
  float ridge = pow(max(g, 1e-5), .82);
  float size = 1.;
  // Down the cloth: round the rail first, if there is one.
  float len = uHang.y - uHang.x, back = 0.;
  float a, y;
  if (uHang.z > 0.) {
    float bend = ${ROUND.toFixed(1)} * uHang.z;
    float yEnd = uHang.z * (1. - cos(${ROUND.toFixed(1)}));
    a = v * (len - yEnd + bend);
    if (a < bend) { float o = a / uHang.z; y = uHang.x + uHang.z * (1. - cos(o)); back = uHang.z * sin(o) * 1.25; }
    else { y = uHang.x + yEnd + a - bend; back = uHang.z * (.3 + .84 * exp(-(a - bend) / (uHang.z * 1.4))); }
    size = .10 + .90 * smoothstep(-.1, 5.5, (a - bend) / uHang.z);
  } else { a = v * len; y = uHang.x + a; }
  float restY = y;
  // Raised: the lines pull the hem up, the cloth between them hangs in swags and lies over itself.
  float z = 0.;
  if (uUp.x > .0005) {
    float line = .5 + .5 * cos(6.2832 * (s / uUp.w - .22));
    float e = clamp(uUp.x * 1.09 - .09 * (1. - line), 0., max(1., uUp.x));
    float hem = mix(uHang.y, uUp.y + (1. - line) * uUp.z, e);
    float up = uHang.y - hem, low = min(up * .26, (uUp.y - uHang.x) * .62), from = hem - low;
    float at = y - from;
    float all = uHang.y - from;
    if (at > 0.) {
      float k = at / all, on = smoothstep(0., .14, k);
      // A few heavy swags, none like the next, deepest between the lines.
      float turns = all / 118., own = noise(vec2(s * .55, 5.)) - .5;
      float ph = 6.2832 * (turns * k + own * .55 * k + .16 * sin(k * 9. + s * .35));
      float each = low / turns, fat = .62 + .76 * noise(vec2(turns * k * 1.3 + 7., s * .42));
      y = from + low * k - each * .30 * sin(ph) * on;
      z += each * 1.05 * fat * pow(.5 - .5 * cos(ph), .8) * on * (.55 + .75 * (1. - line));
      size *= 1. - .55 * on;
    }
  }
  float high = a0.z * size;
  float x = a0.x + (a1.x - a0.x) * q + a0.w * ridge;
  z += back + mix(a0.y, a1.y, smoothstep(0., 1., t)) * size + high * ridge;
  // Smaller folds and creases lie over the large ones.
  float c = s * 1.7;
  z += (noise(vec2(c * 1.9 + 3., v * 2.6)) - .5) * 9. * size * (.35 + .9 * v) + (noise(vec2(c * 4.6, v * 6.5 + s * .8)) - .5) * 3.2 * size;
  for (int h = 0; h < 3; h++) {
    vec4 o = uHits[h];
    if (o.w <= 0.) continue;
    vec2 to = vec2(x, y) - o.xy;
    float d = length(to), run = d - 290. * o.z;
    float ring = exp(-o.z * 1.7 - run * run / 3000.) * cos(run / 17.) * 19. * o.w * size;
    z += ring - 52. * o.w * exp(-d * d / 1900.) * exp(-o.z * 3.6) * cos(o.z * 8.5);
    x += to.x / (d + 8.) * ring * .3;
  }
  vec2 hand = (vec2(x, y) - uHand.xy) / uHand.w;
  z -= uHand.z * exp(-dot(hand, hand)) * (.45 + .55 * ridge);
  Cloth o;
  vec2 eye = vec2(uEye.x, uHang.w);
  o.p = vec3(eye + (vec2(x, y) - eye) * (1. + z / 1300.), z);
  o.rest = vec2(b0.x + (b1.x - b0.x) * q, restY);
  o.ridge = ridge;
  o.high = high;
  o.lag = mix(b0.w, b1.w, t);
  return o;
}
vec4 seen(vec3 p) {
  vec2 q = (p.xy - uSheet.xy) / uSheet.zw * 2. - 1.;
  return vec4(q.x, -q.y, -p.z / 900., 1.);
}
`;
/** The lights of the house, the same on velvet, gold and silk. */
export const LIGHT = `
uniform float uFoot;     // the footlights
uniform vec4 uGlow;      // the light that follows the hand: x, y, strength, how far the night reaches in
uniform vec3 uSide;      // the cloth's free edge, the hem, 1 = the night is above (rail)
vec3 footDir(vec3 p) { return normalize(vec3(sin(p.x * .021) * 26., uSide.y + 54. - p.y, 74.)); }
vec3 footLight(vec3 p) {
  float d = max(uSide.y + 40. - p.y, 0.);
  float lamps = 1. + .30 * cos(p.x * .083) * exp(-d / 60.);
  return vec3(1., .56, .27) * uFoot * lamps * (1.25 / (1. + pow(d / 104., 1.7)) + .12);
}
vec3 skyDir() { return uSide.z > .5 ? normalize(vec3(.22, -.85, .45)) : normalize(vec3(.90, -.20, .38)); }
vec3 skyLight(vec3 p) {
  float d = uSide.z > .5 ? p.y - uSide.x : uSide.x - p.x;
  return vec3(.24, .42, 1.) * (1.35 * exp(-max(d, 0.) / uGlow.w) + .06);
}
vec3 shown(vec3 c) { c = 1. - exp(-c * 1.35); return pow(c, vec3(1. / 2.2)); }
`;

/** How a hand has laid the pile along one piece of its way: the direction times how much, how much. */
export const LAID = `
vec3 laid(vec2 at, vec4 line, vec4 dirs, vec4 how, float along) {
  float a = dot(at - line.xy, dirs.xy), b = dot(line.zw - at, dirs.zw);
  if (a < 0. || b <= 0.) return vec3(0.);
  float k = a / (a + b);
  vec2 dir = normalize(mix(dirs.xy, dirs.zw, k)), side = vec2(-dir.y, dir.x);
  float off = dot(at - mix(line.xy, line.zw, k), side), r = mix(how.x, how.y, k), x = off / r, rim = abs(x);
  if (rim > 1.2) return vec3(0.);
  float s = along + k * distance(line.xy, line.zw), way = x < 0. ? -1. : 1.;
  // Single hairs: in the middle they lie along the stroke, at its rims they are pushed forwards and out.
  float mid = noise(vec2(off * .95 + 40., s * .035)) * .6 + noise(vec2(off * .33, s * .012 + 9.)) * .4;
  float c = abs(off) - s * .62;
  float out1 = noise(vec2(c * .85 + way * 57., s * .075)) * .62 + noise(vec2(c * .31 + way * 23., s * .05)) * .38;
  float edge = smoothstep(.30, .95, rim);
  // Pressed most in the middle: a dome, so that it thins from its rims inwards.
  float high = 1. - x * x + (out1 - .5) * .95 * edge + (mid - .5) * .16 * (1. - edge);
  float much = clamp(high * mix(how.z, how.w, k), 0., 1.);
  vec2 lean = normalize(dir + side * (way * 1.15 * edge * (.6 + .8 * out1) + (mid - .5) * .8));
  return vec3(lean * (.66 + .62 * mid) * much, much);
}
`;

export const VELVET_VERTEX = `${HEAD}${NOISE}${CLOTH}
layout(location = 0) in vec2 at;
out vec3 vP; out vec3 vN; out vec3 vT; out vec2 vRest; out vec4 vFold;
void main() {
  float s = at.x * float(uN);
  Cloth c = cloth(s, at.y);
  float es = at.x > .5 ? -.022 : .022, ev = at.y > .5 ? -.005 : .005;
  vec3 ds = (cloth(s + es, at.y).p - c.p) / es, dv = (cloth(s, at.y + ev).p - c.p) / ev;
  vP = c.p; vRest = c.rest;
  vN = normalize(cross(ds, dv)); vT = normalize(ds);
  vFold = vec4(c.ridge, c.high, s, at.y);
  gl_Position = seen(c.p);
}`;

export const VELVET_FRAGMENT = `${HEAD}${NOISE}${LIGHT}${LAID}
uniform sampler2D uNap;    // direction the pile lies in (times how much), until when (times), how much
uniform sampler2D uPile;   // fine grain, tufts, crushed places, lint
uniform sampler2D uTitle;
uniform vec4 uNapBox;      // left, top, 1 / width, 1 / height of the map
uniform vec4 uTitleBox;    // left, top, width, height
uniform vec4 uText;        // the text: left, top, right, bottom
uniform float uNow;
uniform float uDpr;
uniform vec4 uLive[3];     // the piece under the hand: from and to, directions, width and force
uniform vec2 uLiveAt;      // how far along the stroke it starts, until when it stays
uniform vec2 uFront;       // the breath that smooths the pile: how far down, how long it takes
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vRest; in vec4 vFold;
out vec4 color;

/** One lamp on a pile that stands along P: dark looked straight into, bright along its flanks, brighter where it leans away from the lamp. */
float pile(vec3 P, vec3 N, vec3 L, vec2 lie, vec3 T, vec3 B) {
  float along = 1. - P.z * P.z;
  float lp = dot(L, P);
  float face = smoothstep(-.30, .85, dot(N, L));
  float away = clamp(.42 - .75 * dot(lie, vec2(dot(L, T), dot(L, B))), .03, 1.6);
  return pow(along, 1.6) * sqrt(max(0., 1. - lp * lp)) * face * (.25 + 1.5 * away * away);
}
/** One lamp on pile that a hand has laid along d: where it leans away from the eye and the lamp one sees the hairs' sides, a silky sheen; where it leans towards them one looks between the hairs, into the deep. */
float laidPile(vec2 d, vec3 N, vec3 L, vec3 T, vec3 B, vec2 key) {
  float turn = .54 - .40 * dot(d, vec2(T.z, B.z)) - .46 * dot(d, key);
  turn = clamp(turn, 0., 1.5);
  return smoothstep(-.30, .85, dot(N, L)) * turn * turn;
}
void main() {
  vec3 N = normalize(vN);
  vec3 B = normalize(vec3(0., 1., 0.) - N * N.y);
  vec3 T = cross(B, N);
  float across = vFold.z * 84.;
  vec2 q = vec2(across, vRest.y);
  vec4 fine = texture(uPile, q / 256.);
  vec4 wide = texture(uPile, q.yx / 910. + .37);
  float body = fine.r - .5;
  // The hem band, woven of gold thread, and the seam above it.
  float under = vRest.y - (uSide.y - 9.);
  // Deep in the folds little light arrives, and no hand.
  float deep = clamp(vFold.y / 26., 0., 1.);
  float sink = deep * (1. - vFold.x);
  // The pile as the hand left it. Its way bends down into the valleys and thins there, for the hand only touches the crests; air raises it again from the rims inwards.
  vec2 at = vRest - vec2(0., 12. * sink);
  vec4 nap = texture(uNap, (at - uNapBox.xy) * uNapBox.zw);
  if (uLive[2].x > 0.) {
    vec3 o = laid(at, uLive[0], uLive[1], uLive[2], uLiveAt.x);
    nap = nap * (1. - o.z) + vec4(o.xy, uLiveAt.y * o.z, o.z);
  }
  float much = 0.;
  vec2 drawn = vec2(0.);
  if (nap.a > .004) {
    float until = nap.b / nap.a;
    float gone = smoothstep(until - 1.7, until, uNow) + clamp((uFront.x - vRest.y) / uFront.y, 0., 1.);
    much = clamp((nap.a + (fine.r - .5) * .12 - .27 * sink - 1.1 * gone) / mix(.62, .26, min(gone * 1.6, 1.)), 0., 1.);
    drawn = nap.rg / nap.a;
  }
  // At rest it leans down a little, here and there it was crushed.
  float crushed = smoothstep(.60, .84, wide.b) * .6 + smoothstep(.66, .90, texture(uPile, q / vec2(610., 1300.) + .6).b) * .4;
  vec2 lie = vec2((wide.g - .5) * .20 + (fine.g - .5) * .16, .16 + (wide.r - .5) * .07 + (fine.b - .5) * .08 - crushed * .17);
  float panel = vFold.z < 4.46 ? 0. : vFold.z < 9.4 ? 1. : 2.;
  lie.x += panel == 1. ? .04 : -.03;
  vec3 P = normalize(N + T * lie.x + B * lie.y);
  // (A crease narrower than a px counts as the px it lies in, or it would break up into dots.)
  float lit1 = clamp(max(vFold.x, fwidth(vFold.x) * 1.3), 0., 1.);
  float open = mix(1., .07 + .93 * pow(lit1, .95), deep);
  vec3 Lf = footDir(vP), Ls = skyDir();
  vec3 toGlow = vec3(uGlow.xy - vP.xy, 150.);
  float near = exp(-dot(toGlow.xy, toGlow.xy) / 42000.) * uGlow.z;
  vec3 Lh = normalize(vec3(-.55, -.42, .62));
  float text = (1. - smoothstep(0., 46., max(max(uText.x - vP.x, vP.x - uText.z), max(uText.y - vP.y, vP.y - uText.w))));
  float quiet = 1. - .50 * text;
  float f = pile(P, N, Lf, lie, T, B), k = pile(P, N, Ls, lie, T, B), h = pile(P, N, Lh, lie, T, B), g = near > .002 ? pile(P, N, normalize(toGlow), lie, T, B) : 0.;
  vec3 dye = vec3(.045, .078, .50), silk = vec3(.44, .36, .95);
  vec3 lit = footLight(vP) * f * 7. + skyLight(vP) * k * 6.6 + vec3(.46, .58, 1.) * h * (.70 + 1.1 * smoothstep(-40., 620., vP.x)) + vec3(.80, .82, 1.) * g * near * 1.6;
  if (much > 0.) {
    vec2 d = drawn * (.45 + .55 * much) + (fine.gb - .5) * .14;
    vec3 sheen = footLight(vP) * laidPile(d, N, Lf, T, B, vec2(0., 1.)) * 2.6 + skyLight(vP) * laidPile(d, N, Ls, T, B, vec2(.8, .3)) * 2.4
      + vec3(.46, .58, 1.) * laidPile(d, N, Lh, T, B, vec2(-.84, .34)) * (.70 + 1.1 * smoothstep(-40., 620., vP.x)) * .85
      + vec3(.80, .82, 1.) * near * laidPile(d, N, normalize(toGlow), T, B, vec2(0.)) * .5;
    lit = mix(lit, sheen, much);
  }
  float bright = dot(lit, vec3(.33));
  vec3 c = lit * mix(dye, silk, smoothstep(.02, 1.5, bright)) * mix(open, 1., .16 * much);
  // What the ground of the cloth gives back, looked straight into: hardly anything.
  c += vec3(.0012, .0022, .0135) * (.35 + .65 * open);
  c *= 1. + body * (.54 - .24 * much) + (fine.g - .5) * .16;
  // Lint and dust that only shows in the light.
  c += lit * smoothstep(.80, .98, fine.a) * .10;
  // Where two breadths are sewn together.
  float seam = min(abs(vFold.z - 4.46), abs(vFold.z - 9.4)) * 50.;
  c *= 1. - .55 * exp(-seam * seam * 1.4) + .12 * exp(-(seam - 2.6) * (seam - 2.6));
  c *= 1. - .30 * exp(-pow((under + 15.) / 1.3, 2.));
  c *= quiet;
  // Under the words nothing shines much.
  c /= 1. + text * (5. + much * 6.) * dot(c, vec3(.30, .50, .20));
  // The letters stand a little off the cloth: their shade lies above them, for the light comes from below.
  vec2 l = (vP.xy + vec2(3.5, 7.) + (20. - vP.z) * vec2(.08, .16) - uTitleBox.xy) / uTitleBox.zw;
  c *= 1. - .80 * textureLod(uTitle, l, 2.2 + log2(uDpr)).a;
  if (under > 0.) {
    vec2 w = vec2(across * .52, under);
    float rib = abs(fract((w.x + abs(w.y - 4.5) * .8) * .5) - .5) * 2.;
    float cord = exp(-pow((under - 1.2) / 1.1, 2.)) + exp(-pow((under - 7.8) / 1.1, 2.));
    float thread = .35 + .65 * smoothstep(.1, .8, rib) + cord * .5;
    float worn = .72 + .5 * wide.r - .5 * smoothstep(.62, .8, wide.b);
    vec3 gold = vec3(.74, .43, .115) * worn;
    float shine = pow(max(0., dot(N, normalize(Lf + vec3(0., 0., 1.)))), 14.);
    vec3 light = footLight(vP) * (.25 + .8 * max(0., dot(N, Lf))) + skyLight(vP) * .7 * max(0., dot(N, Ls)) + vec3(.05, .05, .07);
    c = mix(c, gold * light * thread * open * 1.25 + footLight(vP) * shine * thread * .35, smoothstep(0., .8, under)) * (1. - .30 * text);
  }
  color = vec4(shown(max(c, 0.)), 1.);
}`;
