/** Leaves, stems and grains: all placed once, moved by the graphics card from the time of what happened to them. */
import { BLADE, JOINT, TILES } from "./bake.glsl";
import { CLEAR, EYE, LIGHT, TOUCHES } from "./scene.glsl";

/** The three directions of a face: across, down, out of the wall. */
const BASIS = `
void basis(float face, out vec3 u, out vec3 v, out vec3 n){
  v = vec3(0, 1, 0);
  if (face < 0.5) { u = vec3(1, 0, 0); n = vec3(0, 0, 1); }
  else if (face < 1.5) { u = vec3(0, 0, -1); n = vec3(1, 0, 0); }
  else { u = vec3(0, 0, 1); n = vec3(-1, 0, 0); }
}`;

export const LEAF_VERT = `#version 300 es
precision highp float;
${EYE}
${CLEAR}
${BASIS}
layout(location=0) in vec4 aSpot; // world place on the wall, size
layout(location=1) in vec4 aPose; // turned in the wall's plane, lifted off it, rolled, fold
layout(location=2) in vec4 aKind; // tile + 16 block + 128 face, light it gets in the thicket, hue, when it comes in the lush season (0: always there)
layout(location=3) in vec4 aLife; // sprouts at, torn at, thrown by
layout(location=4) in vec2 aAt;   // -1..1 across, 0..1 along
out vec2 vUv; out vec2 vShade; out vec3 vAt; flat out vec4 vMood; flat out vec3 vS; flat out vec3 vT; flat out vec3 vN; out float vSide;
float h1(float n){ return fract(sin(n * 91.345) * 47453.545); }
void main(){
  float code = aKind.x, face = floor(code / 128.0), block = floor((code - face * 128.0) / 16.0), tile = code - face * 128.0 - block * 16.0;
  float time = uDeep.z, u = uDeep.y;
  float k = h1(aSpot.x * 0.317 + aSpot.y * 1.713 + aSpot.z), k2 = h1(k * 7.7 + 3.1);
  vec3 U, V, N; basis(face, U, V, N);
  vec3 p = aSpot.xyz;
  vec4 move = uMove[int(block)];
  float torn = aLife.y, born = aLife.x;
  vec2 thrown = aLife.zw;
  // The year: everything falls, then comes again.
  // What covers the title lets go first.
  float fallsAt = aKind.w > 0.6 ? uSeason.z - 0.35 + 0.45 * k2 : uSeason.z + 1.1 * k * k2 + 0.4 * k2;
  float comesAt = aKind.w > 0.0 ? 1e9 : fallsAt + uSeason.w + 1.4 * k;
  if (time > fallsAt && fallsAt < torn) { torn = fallsAt; thrown = vec2((k - 0.5) * 60.0, 20.0 * k2) * u; }
  bool anew = time > comesAt;
  if (anew) { torn = 1e9; born = comesAt; }
  float size = aSpot.w * (aKind.w > 0.0 ? smoothstep(aKind.w - 0.02, aKind.w + 0.22, uSeason.x) : 1.0);
  float age = time - born;
  float grown = age > 2.2 ? 1.0 : age < 0.0 ? 0.0 : 1.0 - exp(-2.4 * age);
  size *= grown;
  float turn = aPose.x, lift = aPose.y * (0.4 + 0.6 * grown), roll = aPose.z;
  vec2 here = onScreen(p + vec3(move.x, 0.0, 0.0));
  // What shakes it: the wall it hangs on, a hand, a breath of wind.
  float shake = move.z * (0.5 + k);
  float push = 0.0;
  for (int i = 0; i < ${TOUCHES}; i++) {
    float t = time - uTouch[i].z;
    if (t < 0.0 || t > 2.2) continue;
    vec2 d = here - uTouch[i].xy;
    float near = exp(-dot(d, d) / (3400.0 * u * u * (1.0 + 5.0 * t)));
    float a = near * abs(uTouch[i].w) * exp(-2.9 * t) * smoothstep(0.0, 0.05, t + 0.02);
    shake += a;
    push += near * uTouch[i].w * exp(-4.5 * t);
  }
  float w = (here.x - uGust.x + 0.25 * here.y + 40.0 * k) / uGust.y;
  shake += uGust.z * exp(-w * w) * (0.4 + 0.8 * k);
  shake = min(shake, 1.7);
  float beat = 13.0 + 7.0 * k2;
  turn += 0.20 * shake * sin(time * beat + k * 40.0) + 0.34 * clamp(push, -1.4, 1.4) + move.y * (0.5 + 0.5 * k);
  lift += 0.30 * shake * (0.5 + 0.5 * sin(time * beat * 0.83 + k2 * 40.0));
  float air = time - torn;
  float shown = 1.0;
  if (air > 0.0) {
    // A leaf does not drop: it sails, swings from side to side and tumbles.
    float slow = 1.0 - exp(-2.3 * air);
    float swing = (2.0 + 2.2 * k), wide = (16.0 + 26.0 * k2) * u * min(1.0, air * 1.4);
    p.x += thrown.x * slow / 2.3 + wide * sin(air * swing + k * 6.28) - wide * sin(k * 6.28);
    p.y += thrown.y * slow / 2.3 + (112.0 + 70.0 * k2) * u * (air - slow / 2.3) + 0.22 * wide * cos(2.0 * (air * swing + k * 6.28)) - 0.22 * wide * cos(2.0 * k * 6.28);
    p.z += (34.0 * slow + 22.0 * k) * u * min(1.0, air * 3.0);
    turn += (k - 0.5) * 5.0 * air + 0.9 * sin(air * swing + k * 6.28 + 0.7);
    lift += air * (1.2 + 2.6 * k2) * (k > 0.5 ? 1.0 : -1.0);
    roll += 0.8 * sin(air * swing * 1.3 + k2 * 6.28);
    shown = 1.0 - smoothstep(4.6, 5.2, air);
    p.x = clearOf(p + vec3(move.x, 0.0, 0.0), here.x < uView.z + uGap.x ? -1.0 : 1.0, 12.0 * u + size) - move.x;
  }
  vec3 s = U * cos(turn) - V * sin(turn), t = U * sin(turn) + V * cos(turn);
  vec3 t2 = t * cos(lift) + N * sin(lift), n = N * cos(lift) - t * sin(lift);
  vec3 s2 = s * cos(roll) + n * sin(roll); n = n * cos(roll) - s * sin(roll);
  // The quad is larger than the blade: room for its shadow.
  float a = aAt.x * 0.80, b = mix(-0.42, 1.18, aAt.y);
  float fold = aPose.w;
  vec3 q = s2 * a * (1.0 - 0.18 * abs(fold)) + t2 * b + n * (-fold * abs(a) * 0.55 - 0.16 * b * b);
  p.x += move.x;
  vec3 w3 = p + N * 1.2 * u + q * size;
  vAt = w3;
  vec2 cell = vec2(mod(tile, ${TILES}.0), floor(tile / ${TILES}.0));
  vUv = (cell + vec2(0.5 + a * ${BLADE}, ${JOINT} + b * ${BLADE})) / ${TILES}.0;
  // Light comes from above and from the gap: shadows fall down and away from it.
  vec3 fall = vec3(face < 0.5 ? -0.07 * sign(uView.z - here.x) : 0.0, 0.12, 0.0) * (1.0 + 2.0 * sin(clamp(lift, 0.0, 1.5)));
  vec2 off = vec2(dot(fall, s2), dot(fall, t2));
  vShade = (cell + clamp(vec2(0.5 + (a - off.x) * ${BLADE}, ${JOINT} + (b - off.y) * ${BLADE}), 0.01, 0.99)) / ${TILES}.0;
  vS = s2; vT = t2; vN = n; vSide = fold * sign(a);
  float autumn = anew ? 0.0 : clamp(uSeason.y * 1.7 - 0.7 * k, 0.0, 1.0);
  vMood = vec4(aKind.y, aKind.z + (1.0 - smoothstep(0.0, 2.2, age)) * 0.7, autumn, (air > 0.0 ? 0.0 : 1.0));
  if (shown <= 0.0 || size < 0.4) { gl_Position = vec4(2, 2, 2, 1); return; }
  gl_Position = seen(w3);
}`;

export const LEAF_FRAG = `#version 300 es
precision highp float;
${EYE}
${LIGHT}
uniform sampler2D uSheet; uniform sampler2D uBody;
in vec2 vUv; in vec2 vShade; in vec3 vAt; flat in vec4 vMood; flat in vec3 vS; flat in vec3 vT; flat in vec3 vN; in float vSide;
out vec4 colour;
void main(){
  vec4 skin = texture(uSheet, vUv);
  float shape = smoothstep(0.28, 0.72, skin.a);
  vec4 body = texture(uBody, vUv);
  float dark = texture(uBody, vShade).a * vMood.w * 0.72 * (1.0 - shape);
  if (shape + dark < 0.01) discard;
  vec2 at = onScreen(vAt);
  vec2 g = body.xy * 2.0 - 1.0;
  vec3 n = normalize(vN + vS * (vSide * 0.55 - g.x * 1.1) - vT * (g.y * 1.1 - 0.12));
  vec3 eye = normalize(vec3(-vAt.xy, uDeep.x - vAt.z));
  float back = dot(vN, eye) < 0.0 ? 1.0 : 0.0;
  if (back > 0.5) n = -n;
  vec3 c = skin.rgb;
  float lum = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(c, c * vec3(1.7, 1.5, 0.95) + vec3(0.010, 0.014, 0.0), clamp(vMood.y, 0.0, 1.3) * 0.62);
  if (back > 0.5) c = mix(c, vec3(lum) * vec3(1.15, 1.35, 0.85) + 0.02, 0.55);
  // Autumn: yellow first, then red, brown last.
  vec3 gold = vec3(0.52, 0.27, 0.03), red = vec3(0.40, 0.045, 0.02);
  float a = vMood.z, own = fract(vMood.x * 13.7 + vMood.y * 5.3);
  vec3 late = mix(gold, red, clamp(own * 1.5 + (a - 0.5) * 0.8, 0.0, 1.0)) * (0.45 + 6.0 * lum);
  c = mix(c, late, smoothstep(0.0, 0.75, a));
  float reach; vec3 l = dayAt(vAt, reach);
  float sun = dot(n, l);
  float thick = vMood.x;
  float sky = skyAt(at) * calmAt(at);
  vec3 up = normalize(vec3(0.30, -0.74, 0.60));
  float wide = 0.24 + 0.95 * max(0.0, dot(n, up));
  vec3 h = normalize(up + eye), h2 = normalize(l + eye);
  // Waxy: the sky lies on the blades as a cool sheen.
  float gloss = pow(max(0.0, dot(n, h)), 22.0) * 0.50 + 0.05 * pow(1.0 - max(0.0, dot(n, eye)), 3.0);
  gloss *= 1.0 - 0.7 * a;
  vec3 lit = (c * 2.5 * wide * SKY + gloss * SKY * 0.42) * sky * thick;
  float day = reach * uGap.z * (0.35 + 0.65 * thick) * hushAt(at);
  lit += (c * 5.0 + 0.10 * pow(max(0.0, dot(n, h2)), 12.0)) * DAY * max(0.0, sun) * day;
  lit += pow(c, vec3(0.80, 0.78, 1.05)) * vec3(2.5, 2.3, 0.8) * max(0.0, 0.2 - sun) * body.z * day;
  float slit = slitAt(at, vAt.z);
  lit += (c * 4.6 * (0.25 + 0.75 * abs(n.y)) + pow(c, vec3(0.80, 0.78, 1.05)) * vec3(0.9, 0.85, 0.2) * body.z) * DAY * slit * (0.35 + 0.65 * thick);
  float sink = sinkAt(at);
  colour = (vec4(film(lit), 1.0) * shape + vec4(0.0, 0.003, 0.003, 1.0) * dark) * sink;
}`;

export const STEM_VERT = `#version 300 es
precision highp float;
${EYE}
${BASIS}
layout(location=0) in vec4 aA; // world place, thickness
layout(location=1) in vec4 aB;
layout(location=2) in vec4 aC; // block + 16 face, seed, hue, lush
layout(location=4) in vec2 aAt;
out vec3 vAt; out float vOver; flat out vec3 vOut; flat out vec3 vSide; flat out vec3 vMood; out float vLong;
void main(){
  float face = floor(aC.x / 16.0), block = aC.x - face * 16.0;
  vec3 U, V, N; basis(face, U, V, N);
  vec4 move = uMove[int(block)];
  vec3 a = aA.xyz, b = aB.xyz;
  vec3 d = normalize(b - a + vec3(1e-4, 0, 0)), s = normalize(cross(d, N));
  float along = aAt.y, thick = mix(aA.w, aB.w, along);
  if (aC.w > 0.0) thick *= smoothstep(aC.w - 0.02, aC.w + 0.1, uSeason.x);
  // The quad carries its own shadow beside it.
  vec3 p = mix(a, b, along) + d * (along * 2.0 - 1.0) * thick * 0.35 + s * aAt.x * thick * 2.2 + N * thick;
  p.x += move.x;
  vAt = p; vOver = aAt.x * 2.2; vOut = N; vSide = s; vMood = aC.yzw; vLong = length(b - a) * along / max(thick, 0.1);
  gl_Position = seen(p);
}`;

export const STEM_FRAG = `#version 300 es
precision highp float;
${EYE}
${LIGHT}
in vec3 vAt; in float vOver; flat in vec3 vOut; flat in vec3 vSide; flat in vec3 vMood; in float vLong;
out vec4 colour;
void main(){
  float w = fwidth(vOver) + 1e-4, o = abs(vOver);
  float shape = smoothstep(1.0 + w * 0.5, 1.0 - w * 0.5, o);
  vec2 at = onScreen(vAt);
  float down = vSide.y > 0.0 ? 1.0 : -1.0;
  float dark = 0.62 * smoothstep(2.1, 0.7, abs(vOver - 0.55 * down)) * (1.0 - shape);
  vec3 n = normalize(vSide * clamp(vOver, -1.0, 1.0) + vOut * sqrt(max(0.0, 1.0 - o * o)) + 0.0001);
  float bark = 0.75 + 0.5 * fract(sin(floor(vLong * 1.3) * 17.0 + vMood.x * 50.0) * 437.5);
  vec3 c = mix(vec3(0.115, 0.080, 0.052), vec3(0.10, 0.13, 0.045), vMood.y) * bark;
  float reach; vec3 l = dayAt(vAt, reach);
  vec3 lit = c * SKY * 2.0 * (0.25 + max(0.0, dot(n, normalize(vec3(0.3, -0.75, 0.55))))) * skyAt(at) * calmAt(at) + c * DAY * 4.5 * max(0.0, dot(n, l)) * reach * uGap.z;
  colour = (vec4(film(lit), 1.0) * shape + vec4(0.0, 0.002, 0.002, 1.0) * dark) * sinkAt(at);
}`;

/** The title, standing off the wall. */
export const LETTER_VERT = `#version 300 es
precision highp float;
${EYE}
uniform vec4 uBox; // css px
uniform vec4 uRide;// moved by, block it stands on
out vec2 vUv; out vec2 vAt;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), grow = vec2(6.0) / uBox.zw;
  q = q * (1.0 + 2.0 * grow) - grow;
  vUv = q; vAt = uBox.xy + uBox.zw * q + uRide.xy;
  gl_Position = vec4(vAt / uView.xy * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;
export const LETTER_FRAG = `#version 300 es
precision highp float;
${EYE}
${LIGHT}
uniform vec4 uBox;
uniform sampler2D uLogo; uniform sampler2D uStone;
in vec2 vUv; in vec2 vAt;
out vec4 colour;
vec4 ink(vec2 uv){ vec4 c = texture(uLogo, uv, -0.6); vec2 o = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return c * o.x * o.y; }
void main(){
  vec4 c = ink(vUv);
  // Their thickness, seen from the passage: a dark flank to the left and below.
  float flank = 0.0;
  for (int i = 1; i <= 4; i++) flank = max(flank, ink(vUv - vec2(-0.55, 0.62) * float(i) / uBox.zw).a);
  vec3 stone = texture(uStone, vAt / 420.0).rgb;
  float near = smoothstep(uView.z - 700.0 * uDeep.y, uView.z - 260.0 * uDeep.y, vAt.x);
  vec3 lit = c.rgb * (0.86 + 0.42 * dot(stone, vec3(0.4))) * mix(vec3(0.92, 0.96, 0.96), vec3(1.04, 1.02, 0.95), near * uGap.z);
  vec4 body = vec4(film(stone * SKY * 0.20), 1.0) * flank;
  colour = vec4(min(lit, vec3(1.0)), c.a) + body * (1.0 - c.a);
}`;

/** Dust and crumbs of concrete: sharp grains, each on its own way down. */
export const GRAIN_VERT = `#version 300 es
precision highp float;
${EYE}
${CLEAR}
layout(location=0) in vec4 aSpot; // world place, size in css px
layout(location=1) in vec4 aWay;  // speed x, speed y, starts at, how heavy (0 dust, 1 crumb)
layout(location=4) in vec2 aAt;
out vec3 vAt; out vec2 vOn; flat out vec3 vMood;
void main(){
  float t = uDeep.z - aWay.z, u = uDeep.y;
  float last = mix(1.9, 2.6, aWay.w);
  if (t < 0.0 || t > last || aSpot.w <= 0.0) { gl_Position = vec4(2, 2, 2, 1); return; }
  float k = fract(sin(aSpot.x * 12.9 + aSpot.y * 78.2 + aWay.x) * 43758.5);
  // The air holds dust back, crumbs simply fall.
  float drag = mix(3.4, 0.25, aWay.w), slow = (1.0 - exp(-drag * t)) / drag;
  float g = mix(300.0, 620.0, aWay.w) * u;
  vec2 v = aWay.xy * exp(-drag * t) + vec2(0.0, g) * slow;
  vec3 p = aSpot.xyz + vec3(aWay.xy * slow + vec2(0.0, g) * (t - slow) / drag, 0.0);
  p.x += (1.0 - aWay.w) * 5.0 * u * sin(t * (2.0 + 3.0 * k) + k * 6.0) * t;
  p.x = clearOf(p, onScreen(aSpot.xyz).x < uView.z + uGap.x ? -1.0 : 1.0, 5.0 * u);
  vec2 dir = normalize(v + vec2(0.0, 1e-3)), side = vec2(dir.y, -dir.x);
  float w = 1.0 - p.z / uDeep.x;
  float want = aSpot.w * w * mix(0.62, 1.0, smoothstep(0.2, 0.9, aWay.w));
  float size = max(want, 0.55 / uDeep.w);
  float far = size + mix(0.011, 0.010, aWay.w) * length(v);
  p.xy += side * aAt.x * size + dir * aAt.y * far;
  vAt = p; vOn = aAt; vMood = vec3(aWay.w, k, min(1.0, 0.35 + 0.65 * want / size) * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(last * 0.55, last, t)));
  gl_Position = seen(p);
}`;
export const GRAIN_FRAG = `#version 300 es
precision highp float;
${EYE}
${LIGHT}
in vec3 vAt; in vec2 vOn; flat in vec3 vMood;
out vec4 colour;
void main(){
  float r = length(vOn);
  float a = smoothstep(1.0, 0.55, r) * vMood.z * mix(0.75, 1.0, vMood.x);
  if (a < 0.01) discard;
  vec2 at = onScreen(vAt);
  float reach; vec3 l = dayAt(vAt, reach);
  vec3 c = mix(vec3(0.64, 0.58, 0.47), vec3(0.36, 0.34, 0.29), vMood.x) * (0.45 + 0.75 * vMood.y);
  vec3 lit = c * (vec3(0.80, 0.72, 0.58) * 1.25 * skyAt(at) * (0.7 - 0.5 * vOn.y * vMood.x) * calmAt(at) + DAY * 2.6 * reach * reach * uGap.z);
  colour = vec4(film(lit), 1.0) * a * sinkAt(at);
}`;
