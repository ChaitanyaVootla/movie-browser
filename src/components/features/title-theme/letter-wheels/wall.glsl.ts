/**
 * The wall of drums. Every pixel looks past the camera into rows of turned bodies: a Bakelite ring with cut letters, a
 * worn brass rim, a scalloped thumb wheel, the shaft between them. All lengths in css px.
 */
import { CAPITAL, PLACE, SHEET, SPREAD } from "./alphabet";

export const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;

/** Turn from one letter of the ring to the next: five faces go round. */
export const STEP = (Math.PI * 2) / 5;
/** Radius of the drum over half the row, and the height of a capital along it over that radius. */
export const RADIUS = 0.915;
export const TALLNESS = 1.09;

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uView;    // size of the sheet
uniform float uPx;     // device px per css px
uniform vec4 uCell;    // corner of the title's first drum, width and height of a drum's place
uniform vec3 uEye;     // where the camera stands
uniform ivec4 uGrid;   // first column and row, how many
uniform float uLamp;
uniform int uZero;     // 0: loops that start here are not unrolled, the shader links in a third of the time
uniform sampler2D uLetters;
uniform sampler2D uDrums; // upper half: place, blur, lamp, warmth; lower half: base letter, seed, colour, in front
uniform sampler2D uMask;
uniform sampler2D uLight;
out vec4 outColor;

const float STEP = ${STEP.toFixed(6)};
const float SPOKES = 22.0;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec4 drum(ivec2 c, int half_) {
  ivec2 g = clamp(c - uGrid.xy, ivec2(0), uGrid.zw - 1);
  return texelFetch(uDrums, ivec2(g.x, g.y + half_ * uGrid.w), 0);
}
float slab(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }

float R, W;
// Distance to one drum: x along the shaft from the middle of its place, r from the shaft; scallop = radius of the thumb wheel here.
float body(float x, float r, float wheel) {
  float d = slab(vec2(x + 0.035 * W, r), vec2(0.36 * W, R), 0.03 * R);
  d = min(d, slab(vec2(x + 0.437 * W, r), vec2(0.03 * W, 1.035 * R), 0.018 * W));
  d = min(d, slab(vec2(x - 0.387 * W, r), vec2(0.044 * W, wheel), 0.016 * W));
  return min(d, r - 0.55 * R);
}
float wheelAt(float a, float soft) { return R * (1.075 - 0.045 * mix(0.5 + 0.5 * cos(a * SPOKES), 0.5, soft)); }

// Signed distance to the letters on the ring: s in letters round the drum, x along the shaft.
float letter(float s, float x, float base) {
  float i = floor(s + 0.5);
  float k = mod(base + i, 27.0);
  vec2 uv = vec2(x, (i - s) * STEP * R) / (R * ${TALLNESS.toFixed(3)}) * ${(CAPITAL / PLACE).toFixed(5)} + 0.5;
  if (abs(uv.x - 0.5) > 0.49 || abs(uv.y - 0.5) > 0.49) return 0.2 * R;
  float t = textureLod(uLetters, (vec2(mod(k, 8.0), floor(k / 8.0)) + uv) / vec2(${SHEET.cols}.0, ${SHEET.rows}.0), 0.0).r;
  return (t - 0.5) * ${((2 * SPREAD) / CAPITAL).toFixed(5)} * R * ${TALLNESS.toFixed(3)};
}
// What a polished thing sees of the hut: a tall window high on the left, the red of the machine low down.
vec3 room(vec3 d, float rough) {
  // Overhead, a little in front: a row of shaded bulbs; a reflection of them lies along every drum above its letter.
  float a = atan(d.y, d.z);
  float band = exp(-pow((a - 1.27) / (0.085 + 0.9 * rough), 2.0)) * 0.12 / (0.12 + rough);
  float bulbs = 0.55 + 0.45 * smoothstep(-0.25 - rough, 0.35 + rough, sin(d.x * 21.0 + 1.0));
  vec3 c = vec3(1.0, 0.80, 0.56) * band * bulbs * 15.0;
  c += vec3(0.60, 0.42, 0.30) * exp(-pow((a - 0.80) / 0.34, 2.0)) * 0.22;
  c += vec3(0.42, 0.07, 0.035) * exp(-pow((a + 1.25) / 0.40, 2.0)) * 0.7;
  return c + vec3(0.030, 0.022, 0.020);
}

// The wall as seen through the point "at", covering nothing where it is dark; "seam" says whether metal edges are near.
vec4 look(vec2 at, out float seam) {
  float light = textureLod(uLight, at / uView, 0.0).r;
  light = light * light * (0.75 + 0.25 * light);
  seam = 0.0;
  float people = textureLod(uMask, at / uView, 0.0).r;
  float far = max(1.12 * R, 1.0);
  vec3 dir = vec3((at - uEye.xy) / uEye.z, -1.0);
  float stretch = length(dir);
  // The first possible depth: the shell of the row in front.
  float row = floor((at.y - uCell.y) / uCell.w);
  float off = at.y - uCell.y - (row + 0.5) * uCell.w;
  float z = sqrt(max(far * far - off * off, 0.0)) + 0.6;
  vec3 p = vec3(at, 0.0) - dir * z;
  p.z = z;
  float d = 0.0, x = 0.0, y = 0.0, r = 0.0, ang = 0.0;
  ivec2 cell = ivec2(0);
  vec4 now = vec4(0.0);
  bool hit = false;
  for (int i = uZero; i < 26; i++) {
    vec2 g = (p.xy - uCell.xy) / uCell.zw;
    cell = ivec2(floor(g));
    x = (fract(g.x) - 0.5) * uCell.z;
    y = -(fract(g.y) - 0.5) * uCell.w;
    r = length(vec2(y, p.z));
    now = drum(cell, 0);
    ang = atan(y, p.z);
    d = body(x, r, wheelAt(ang + now.x * STEP, smoothstep(0.1, 0.5, abs(now.y))));
    if (d < 0.12) { hit = true; break; }
    if (p.z < -0.35 * R) break;
    p += dir * (d * 0.92 / stretch);
  }
  vec4 more = drum(cell, 1);
  float front = more.w;
  float hidden = people * (1.0 - front);
  if (light < 0.0004 && front < 0.5 || hidden > 0.996) return vec4(0.0);
  seam = step(0.335 * W, abs(x + 0.035 * W));
  float seed = more.y;
  float blur = abs(now.y);
  float fast = smoothstep(0.1, 0.5, blur);
  float turned = ang + now.x * STEP;
  vec3 col = vec3(0.0);
  // A filament that only glows is red.
  vec3 amber = mix(vec3(1.0, 0.17, 0.03), vec3(1.0, 0.50, 0.085), smoothstep(0.2, 0.8, now.z));
  float lamp = now.z * uLamp;
  if (hit) {
    float wheel = wheelAt(turned, fast);
    vec2 slope = vec2(0.0);
    for (int i = uZero; i < 4; i++) {
      vec2 o = vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1);
      slope += o * body(x + 0.25 * o.x, r + 0.25 * o.y, wheel);
    }
    slope /= max(length(slope), 1e-4);
    vec3 er = vec3(0.0, y, p.z) / max(r, 1e-3), et = vec3(0.0, er.z, -er.y), n = vec3(slope.x, 0.0, 0.0) + er * slope.y;
    bool ring = abs(x + 0.035 * W) < 0.364 * W && r > 0.9 * R;
    bool thumb = x > 0.33 * W && r > 0.6 * R;
    bool rim = x < -0.40 * W && r > 0.6 * R;
    float facing = exp(-pow(abs(ang) / 0.64, 6.0));
    // How close the next bodies stand: little light gets down between them.
    float deep = smoothstep(0.55 * R, 1.0 * R, r);
    float over = 1.0 - 0.75 * smoothstep(0.55, 1.0, abs(er.y));
    vec3 glow = vec3(0.0);
    vec3 base = vec3(0.02), shine = vec3(0.04);
    float rough = 0.10, gloss = 1.0;
    if (ring) {
      vec2 skin = vec2(x + seed * 91.0, turned * R);
      float s = ang / STEP + now.x;
      float lx = x + 0.035 * W;
      // Polish: fine rings from years of turning, dull patches where fingers were, dust in the pores.
      float rings = noise(vec2(skin.x * 2.3, skin.y * 0.06)) * 0.6 + noise(vec2(skin.x * 6.0, skin.y * 0.11 + 7.0)) * 0.4;
      float dull = noise(skin * 0.055 + 3.0) * 0.6 + noise(skin * 0.16) * 0.4;
      float swirl = noise(skin * vec2(0.05, 0.09) + 11.0 * seed) * 0.6 + noise(skin * vec2(0.17, 0.3)) * 0.4;
      base = mix(vec3(0.0085, 0.0062, 0.0056), vec3(0.085, 0.0095, 0.0065), more.z) * (0.6 + 0.8 * swirl);
      rough = 0.015 + 0.10 * dull * dull;
      gloss = 0.7 + 0.6 * rings;
      n = normalize(n + vec3((rings - 0.5) * 0.04, 0.0, 0.0) + et * (dull - 0.5) * 0.035);
      // Standing: the letter and which way its edge falls. Running: twelve looks along the way of this frame.
      bool still = blur < 0.03;
      float cover = 0.0, sd = -3.0, near = 0.0;
      vec2 fall = vec2(0.0);
      float edge = uPx * max(0.45, cos(ang));
      float jitter = hash(gl_FragCoord.xy + 0.37 * now.x) - 0.5;
      for (int i = uZero; i < (still ? 5 : 12); i++) {
        vec2 o = !still || i == 0 ? vec2(0.0) : i < 3 ? vec2(float(i) * 2.0 - 3.0, 0.0) : vec2(0.0, float(i) * 2.0 - 7.0);
        float way = still ? 0.5 * o.y / (STEP * R) : (float(i) + jitter - 5.5) / 12.0 * blur;
        float t = letter(s + way, lx + 0.5 * o.x, more.x);
        fall += o * t;
        if (!still) {
          cover += clamp(0.5 - t * uPx, 0.0, 1.0) / 12.0;
          near += 0.7 * exp(-max(t, 0.0) / (0.1 * W)) / 12.0;
        } else if (i == 0) {
          sd = t;
          cover = clamp(0.5 - t * edge, 0.0, 1.0);
          near = exp(-max(t, 0.0) / (0.05 * W)) * 0.5 + exp(-max(t, 0.0) / (0.15 * W)) * 0.32;
        }
      }
      // The cut: a steep wall of 1.5 px, then the enamel a little lower.
      float wall = smoothstep(-1.9, -0.9, sd) * (1.0 - smoothstep(0.0, 0.5, sd));
      n = normalize(n - (vec3(fall.x, 0.0, 0.0) + et * fall.y) * wall * 1.15);
      // Old ivory enamel, dirt along the cut; behind the lit ones a lamp.
      float grime = noise(skin * 0.33 + 5.0) * 0.6 + noise(skin * 1.1) * 0.4;
      vec3 ivory = vec3(0.36, 0.285, 0.18) * (0.5 + 0.65 * grime) * mix(0.35, 1.0, smoothstep(-0.7, -2.6, sd));
      base = mix(base, ivory, cover);
      gloss *= mix(1.0, 0.45, cover);
      rough = mix(rough, 0.24, cover);
      float core = smoothstep(-0.4, -0.085 * R, sd);
      vec3 burning = mix(amber * 0.75, amber + vec3(0.0, 0.16, 0.115), core) * (0.86 + 0.28 * grime);
      glow = facing * lamp * (burning * cover * 1.25 + amber * near * (1.0 - cover) * 0.20);
    } else if (thumb || rim) {
      vec2 skin = vec2((x + seed * 53.0) * 1.0, turned * R);
      float wear = noise(skin * vec2(0.30, 0.07)) * 0.7 + noise(skin * vec2(1.2, 0.22)) * 0.3;
      float side = abs(slope.x);
      base = mix(vec3(0.040, 0.022, 0.011), vec3(0.17, 0.095, 0.036), smoothstep(0.2, 0.8, wear));
      shine = mix(vec3(0.16, 0.095, 0.045), vec3(0.62, 0.42, 0.19), smoothstep(0.15, 0.8, wear + 0.3 * side));
      rough = 0.07 + 0.16 * (1.0 - wear);
      gloss = 0.8;
      if (thumb) n = normalize(n - et * 0.75 * sin(turned * SPOKES) * slope.y * (1.0 - fast));
      // It catches the light of the lamp beside it.
      float reach = exp(-pow(abs(ang) / 0.75, 2.0)) * (thumb ? 1.0 : 0.6);
      glow = amber * lamp * reach * (0.05 + 0.22 * max(0.0, thumb ? -n.x : n.x)) * (0.4 + wear);
    } else {
      base = vec3(0.022, 0.017, 0.014);
      shine = vec3(0.16, 0.12, 0.08);
      gloss = 0.5;
      rough = 0.3;
      glow = amber * lamp * 0.03;
    }
    vec3 key = normalize(vec3(-0.36, 0.52, 0.78));
    float lit = max(dot(n, key), 0.0);
    vec3 view = normalize(vec3((uEye.xy - at) * vec2(1, -1), uEye.z));
    vec3 seen = reflect(-view, n);
    float rise = pow(1.0 - max(dot(n, view), 0.0), 5.0);
    vec3 f = shine + (1.0 - shine) * rise * 0.55;
    col = base * (vec3(1.0, 0.80, 0.62) * lit * 2.3 + vec3(0.13, 0.07, 0.055) * (0.6 + 0.4 * n.y));
    col += room(seen, rough) * f * gloss * 1.5;
    col *= deep * over * light * (1.0 + 0.55 * now.w);
    col += glow * mix(0.35, 1.0, deep);
  } else col = vec3(0.004, 0.0028, 0.0025) * light;
  // Lamps leave a little light in the air before them.
  vec2 c = at - uCell.xy - (vec2(cell) + vec2(0.465, 0.5)) * uCell.zw;
  col += amber * lamp * 0.018 * exp(-dot(c, c) / (0.16 * W * W));
  col = col * (1.0 + col * 0.12) / (1.0 + col * 0.42);
  vec3 shown = pow(max(col, 0.0), vec3(1.0 / 2.2));
  shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), 0.4);
  shown += (hash(gl_FragCoord.xy + 0.5) - 0.5) / 255.0;
  float solid = front > 0.5 ? smoothstep(0.0, 0.25, max(light, front)) : max(shown.r, max(shown.g, shown.b));
  float keep = 1.0 - hidden;
  vec4 c4 = vec4(clamp(shown, 0.0, 1.0), clamp(solid, 0.0, 1.0)) * keep;
  c4.a = max(c4.a, max(c4.r, max(c4.g, c4.b)));
  return c4;
}

void main() {
  W = uCell.z;
  R = 0.5 * uCell.w * ${RADIUS.toFixed(3)};
  vec2 f = vec2(gl_FragCoord.x, uView.y * uPx - gl_FragCoord.y);
  float seam = 1.0;
  float looks = 0.0;
  outColor = vec4(0.0);
  // Letters have clean edges of their own; turned metal gets three looks a pixel.
  for (int i = uZero; i < 3 && seam > 0.5; i++) {
    float more;
    outColor += look((f + (i == 0 ? vec2(-0.12, -0.33) : i == 1 ? vec2(0.34, 0.02) : vec2(-0.24, 0.32))) / uPx, more);
    looks += 1.0;
    if (i == 0) seam = more;
  }
  outColor /= looks;
}`;
