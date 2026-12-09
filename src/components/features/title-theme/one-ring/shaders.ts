/**
 * GLSL for the One Ring (WebGL2). Two programs:
 * - RING: the modelled band. Polished gold (Schlick Fresnel over a gold F0)
 *   reflecting a soft studio environment that lives in view space, so its
 *   highlights slide across the metal as the Ring turns; ambient occlusion on
 *   the inner face; and the fire-writing, which glows from under the metal and
 *   lights the inner face.
 * - HALO: one quad behind the Ring: the soft dark core that seats it on any
 *   backdrop, the heat's glow round the band, and (mood 1) a thin heat haze
 *   rising above it.
 * Both output premultiplied alpha.
 */

export const RING_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNor;
layout(location = 2) in vec2 aUv;
uniform mat4 uModel;
uniform mat4 uProj;
uniform float uCamDist;
uniform float uScale;
out vec3 vN;
out vec3 vP;
out vec2 vUv;
out float vRad;
void main() {
  vec3 p = mat3(uModel) * (aPos * uScale);
  vN = mat3(uModel) * aNor;
  vP = p - vec3(0.0, 0.0, uCamDist);
  vUv = aUv;
  vRad = dot(aNor.xy, normalize(aPos.xy));
  gl_Position = uProj * vec4(vP, 1.0);
}`;

const COMMON = `
vec3 fireRamp(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 a = vec3(0.22, 0.015, 0.0);
  vec3 b = vec3(1.0, 0.22, 0.02);
  vec3 c = vec3(1.0, 0.55, 0.12);
  vec3 d = vec3(1.0, 0.9, 0.66);
  if (t < 0.4) return mix(a, b, t / 0.4);
  if (t < 0.75) return mix(b, c, (t - 0.4) / 0.35);
  return mix(c, d, (t - 0.75) / 0.25);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
vec3 toSrgb(vec3 c) {
  // ACES-ish filmic curve, then gamma.
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
`;

export const RING_FS = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vP;
in vec2 vUv;
in float vRad;
uniform sampler2D uScript;
uniform float uHeat;
uniform float uFlash;
uniform float uTime;
uniform float uWarmth;
uniform float uBand;
uniform float uExposure;
out vec4 outColor;
${COMMON}

// The studio the Ring reflects, in view space (y up, z toward the viewer). Mostly
// dark, with a few bright shapes: polished gold is its darks (deep amber) and a
// handful of hot highlights, and the shapes are what slide over it as it turns.
vec3 env(vec3 r, float warm) {
  float y = r.y;
  float az = atan(r.x, r.z);
  vec3 tint = mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.82, 0.6), warm);
  // A dim sky, a thin bright horizon, a near-black floor.
  vec3 c = mix(vec3(0.05), vec3(0.11), smoothstep(0.0, 0.8, y)) * tint;
  c += exp(-pow((y - 0.04) / 0.07, 2.0)) * 0.55 * tint;
  c *= y < 0.0 ? mix(1.0, 0.12, smoothstep(0.0, 0.3, -y)) : 1.0;
  // Narrow pillars of light round the horizon (windows of a hall).
  float pillars = pow(0.5 + 0.5 * cos(az * 3.0 + 0.7), 28.0) * smoothstep(0.65, 0.05, abs(y - 0.18));
  c += pillars * 1.6 * tint;
  // The key: a soft box high on the left, with a hot core.
  vec3 key = normalize(vec3(-0.5, 0.74, 0.45));
  float k = max(dot(r, key), 0.0);
  c += (pow(k, 60.0) * 7.0 + pow(k, 9.0) * 0.9 + pow(k, 3.0) * 0.12) * tint;
  // A low fill from the front right, so the faces toward you are not black.
  vec3 fill = normalize(vec3(0.55, -0.1, 0.83));
  c += pow(max(dot(r, fill), 0.0), 5.0) * 0.32 * tint;
  // A cool rim from behind on the right (the river's teal).
  float rim = max(dot(r, normalize(vec3(0.82, 0.18, -0.55))), 0.0);
  c += pow(rim, 14.0) * vec3(0.25, 0.55, 0.6);
  return c;
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(-vP);
  float nv = clamp(dot(N, V), 0.0, 1.0);
  vec3 R = reflect(-V, N);
  float warm = clamp(uWarmth + uHeat * 0.6, 0.0, 1.0);
  vec3 F0 = vec3(1.0, 0.71, 0.29);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - nv, 5.0);
  vec3 col = env(R, warm) * F;

  // The soft dark of the inner face (the band shades its own inside).
  float inner = smoothstep(-0.15, -0.85, vRad);
  col *= mix(1.0, 0.42, inner);

  // The writing, round the outside of the band.
  float u = vUv.x;
  float ty = 0.5 + vUv.y / (2.0 * uBand);
  vec2 m = texture(uScript, vec2(u, ty)).rg;
  // Fire moves under it: slow licks travelling round the band.
  float lick = vnoise(vec2(u * 46.0 - uTime * 0.9, ty * 3.0 + uTime * 0.35));
  float flick = 0.62 + 0.38 * lick;
  float wake = smoothstep(0.0, 0.55, uHeat);
  float temp = uHeat * (0.42 + 0.58 * m.r) * flick;
  vec3 fire = fireRamp(temp) * (m.r * 2.4 + m.g * 1.1) * wake * (0.7 + 2.2 * uHeat);
  // Where the letters burn, the metal over them goes dull: the light is coming from inside.
  col *= 1.0 - 0.55 * m.r * wake;
  col += fire;
  // The heat lights the inner face.
  col += fireRamp(0.2 + uHeat * 0.4) * inner * uHeat * uHeat * 0.75 * (0.55 + 0.45 * lick);
  // A warm cast over the whole band as it heats.
  col += vec3(0.5, 0.12, 0.01) * uHeat * 0.12 * (1.0 - inner);
  // Landing glow (mood 1): a brief red heat through the band and its letters.
  col += vec3(1.0, 0.1, 0.01) * uFlash * (0.35 + m.r * 1.8 + m.g * 0.8);

  outColor = vec4(toSrgb(col * uExposure), 1.0);
}`;

export const HALO_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const HALO_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uC;
uniform vec2 uA;
uniform vec2 uB;
uniform float uTube;
uniform float uHeat;
uniform float uFlash;
uniform float uDark;
uniform float uShimmer;
uniform float uTime;
uniform float uDpr;
out vec4 outColor;
${COMMON}

void main() {
  vec2 p = gl_FragCoord.xy;
  // Position in the frame of the band's projected ellipse (1 = on the band's centre line).
  mat2 E = mat2(uA, uB);
  float det = uA.x * uB.y - uB.x * uA.y;
  if (abs(det) < 1e-3) { outColor = vec4(0.0); return; }
  mat2 inv = mat2(uB.y, -uA.y, -uB.x, uA.x) / det;
  vec2 q = inv * (p - uC);
  float L = length(q);
  vec2 dir = q / max(L, 1e-4);
  float rpx = length(E * dir);
  float d = (L - 1.0) * rpx;
  float ad = max(abs(d) - uTube * 0.5, 0.0);

  // The soft dark core: inside the band and a little round it.
  float dark = uDark * exp(-ad * ad / (uTube * uTube * 2.2)) * (1.0 - 0.6 * uHeat);

  // The heat's glow hugging the band (display space, additive).
  float gw = uTube * (0.9 + 1.1 * uHeat);
  // ...and a little warmth across the hole, so its middle is not a cold spot.
  float g = exp(-ad * ad / (gw * gw)) * 0.8 + 0.25 * exp(-ad * ad / (gw * gw * 9.0)) + 0.3 * (1.0 - smoothstep(0.2, 1.0, L));
  vec3 glow = fireRamp(0.3 + uHeat * 0.4) * g * uHeat * uHeat * 0.6;
  glow += vec3(0.9, 0.08, 0.0) * g * uFlash * 0.8;

  // Mood 1: a thin heat haze rising above it: faint, narrow, wavering threads.
  vec3 haze = vec3(0.0);
  if (uShimmer > 0.0) {
    float above = (p.y - uC.y) / max(rpx, 1.0);
    float side = (p.x - uC.x) / max(length(uA), 1.0);
    float col = exp(-side * side * 2.6);
    float rise = smoothstep(0.75, 1.3, above) * (1.0 - smoothstep(1.3, 2.6, above));
    vec2 hp = vec2(p.x / uDpr, p.y / uDpr);
    float bend = vnoise(vec2(hp.x * 0.03, hp.y * 0.05 - uTime * 0.9)) * 6.0;
    float threads = vnoise(vec2((hp.x + bend) * 0.22, hp.y * 0.012 - uTime * 0.6));
    float wisp = smoothstep(0.62, 0.9, threads);
    haze = vec3(1.0, 0.62, 0.32) * wisp * col * rise * uShimmer * (0.045 + 0.05 * uHeat);
  }

  // Everything fades to nothing well inside the canvas: its edge must never show.
  vec2 e = min(p, uRes - p) / (0.16 * min(uRes.x, uRes.y));
  float win = smoothstep(0.0, 1.0, min(e.x, e.y));
  vec3 rgb = (min(glow, vec3(1.0)) + haze) * win;
  float a = clamp(dark, 0.0, 0.85) * win;
  outColor = vec4(rgb, a);
}`;
