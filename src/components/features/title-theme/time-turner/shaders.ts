/**
 * GLSL for the Time-Turner (WebGL2). Five small programs, all premultiplied:
 * - HALO: one quad behind it: the soft dark that seats it on the storm sky, its
 *   warm glow, the soft bloom of a turn, and the fine gold chain up out of the hero.
 * - GOLD: the rings, caps, pins and bail. Old gold, soft rather than mirror,
 *   tarnished in the recesses and the engraving, reflecting a storm-lit room
 *   held in view space so a highlight slides over the metal as it turns.
 * - SAND: the sand's shell inside each bulb, cut by a plane level under gravity;
 *   back faces stand in for the flat top of the sand.
 * - STREAM: the thread of sand through the neck (falls, or climbs when time runs
 *   backwards).
 * - GLASS: the bulbs: Fresnel reflections and a thin rim, nearly clear.
 */

const COMMON = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
vec3 toSrgb(vec3 c) {
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
// The room it hangs in, in view space (y up, z toward the viewer): a storm's
// blue-grey sky, a warm lamp high on the left (what makes gold read as gold),
// the castle's amber windows low on the right, a cold rim from behind.
// rough 0 = sharp reflection, 1 = broad and soft.
vec3 env(vec3 r, float rough) {
  float y = r.y;
  vec3 c = mix(vec3(0.02, 0.023, 0.03), vec3(0.05, 0.056, 0.068), smoothstep(-0.1, 0.9, y));
  c *= y < 0.0 ? mix(1.0, 0.3, smoothstep(0.0, 0.5, -y)) : 1.0;
  c += exp(-pow((y - 0.06) / (0.07 + rough * 0.16), 2.0)) * vec3(0.07, 0.075, 0.085) * (1.0 - rough * 0.5);
  vec3 key = normalize(vec3(-0.55, 0.58, 0.6));
  float k = max(dot(r, key), 0.0);
  c += vec3(1.0, 0.82, 0.58) * (pow(k, mix(110.0, 16.0, rough)) * mix(3.4, 1.4, rough) + pow(k, 4.0) * 0.45 + pow(k, 1.5) * 0.16);
  vec3 rim = normalize(vec3(0.78, 0.3, -0.55));
  c += vec3(0.5, 0.66, 0.95) * pow(max(dot(r, rim), 0.0), mix(36.0, 8.0, rough)) * 0.5;
  vec3 fill = normalize(vec3(0.62, -0.22, 0.75));
  c += vec3(1.0, 0.6, 0.25) * pow(max(dot(r, fill), 0.0), 5.0) * 0.3;
  return c;
}
`;

export const MESH_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNor;
uniform mat3 uRot;
uniform vec3 uOff;
uniform mat4 uProj;
uniform float uCamDist;
out vec3 vN;
out vec3 vP;
out vec3 vL;
out vec3 vLN;
void main() {
  vec3 p = uRot * aPos + uOff;
  vN = uRot * aNor;
  vP = p - vec3(0.0, 0.0, uCamDist);
  vL = aPos;
  vLN = aNor;
  gl_Position = uProj * vec4(vP, 1.0);
}`;

export const GOLD_FS = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vP;
in vec3 vL;
in vec3 vLN;
uniform mat3 uRot;
uniform float uKind;     // 0 fitting, 1 outer ring (inscribed band), 2 inner ring (rope-cut), 3 turned cap / collar
uniform float uMajor;
uniform float uHalfW;
uniform float uDashes;   // cells round the ring (glyphs on the outer, cuts on the inner)
uniform float uSeed;
uniform float uGlow;
out vec4 outColor;
${COMMON}

// Our own script (not readable, not the film's words): in a glyph cell, u along
// (0..1) and w across the letter line (-1..1). A handful of hand-cut strokes: a
// stem, a bowl, an arch, a hook and a crossed stem, joined by a hairline at the
// foot like a cursive hand. Returns stroke coverage.
float glyph(float u, float w, float r) {
  float d = 9.0;
  float stem = max(abs(u - 0.42) - 0.035, abs(w) - 0.72);
  if (r < 0.22) d = stem;
  else if (r < 0.42) d = abs(length(vec2((u - 0.5) * 1.5, w * 0.95)) - 0.6);
  else if (r < 0.58) d = max(abs(length(vec2((u - 0.5) * 1.4, (w + 0.6) * 0.8)) - 0.95), -w - 0.55);
  else if (r < 0.74) d = min(stem, max(abs(length(vec2((u - 0.66) * 1.7, (w - 0.25))) - 0.45), w - 0.2));
  else if (r < 0.88) d = min(stem, max(abs(w - 0.1) - 0.05, abs(u - 0.42) - 0.24));
  else d = abs(length(vec2((u - 0.5) * 1.6, w * 1.6 - 0.25)) - 0.2);
  float foot = max(abs(w + 0.72) - 0.035, -0.05);
  d = min(d, r > 0.15 ? foot : 9.0);
  return 1.0 - smoothstep(0.055, 0.11, d);
}

void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vP);
  float rho = length(vL.xy);
  float ang = atan(vL.y, vL.x);
  vec2 radialL = vL.xy / max(rho, 1e-4);
  vec3 radialV = normalize(uRot * vec3(radialL, 0.0));

  // Age: soft tarnish blotches; dark in the recesses (inner faces of the rings).
  float blot = vnoise(vL.xy * 7.0 + vL.z * 3.0 + uSeed);
  float tarnish = smoothstep(0.42, 0.9, blot) * 0.4;
  float inward = uKind > 0.5 && uKind < 2.5 ? clamp(dot(normalize(vLN.xy + 1e-5), -radialL), 0.0, 1.0) : 0.0;
  float ao = 1.0 - smoothstep(0.4, 0.95, inward) * 0.45;
  float engraved = 0.0;
  float polish = 0.0;
  float lip = 0.0;

  float face = smoothstep(0.8, 0.96, abs(vLN.z));
  float t = (rho - uMajor) / max(uHalfW, 1e-4);
  if (uKind > 0.5 && uKind < 1.5) {
    // The outer band: a recessed letter channel between two raised, bevelled rims.
    float channel = 1.0 - smoothstep(0.56, 0.64, abs(t));
    float ledge = exp(-pow((abs(t) - 0.6) / 0.05, 2.0));
    // The rims catch the light on their bevel: lean the normal across the step.
    N = normalize(N + radialV * sign(t) * ledge * face * 0.55);
    ao *= 1.0 - face * (0.35 * ledge + 0.18 * channel * smoothstep(0.3, 0.55, abs(t)));
    polish = face * (1.0 - channel) * 0.6;
    float cell = ang / 6.2831853 * uDashes;
    float id = floor(cell);
    float r = hash12(vec2(id, uSeed));
    // A word break every few letters.
    float gap = step(0.86, hash12(vec2(id + 31.0, uSeed)));
    engraved = face * channel * glyph(fract(cell), t / 0.46, r) * (1.0 - gap);
    lip = face * channel * glyph(fract(cell), t / 0.46 + 0.09, r) * (1.0 - gap) * (1.0 - engraved);
  } else if (uKind > 1.5 && uKind < 2.5) {
    // The inner ring: fine slanting cuts round it, like a twisted wire, and a centre line.
    float cuts = fract(ang / 6.2831853 * uDashes + t * 0.35);
    engraved = (1.0 - smoothstep(0.0, 0.16, abs(cuts - 0.5) - 0.32)) * 0.55;
    engraved = max(engraved, (1.0 - smoothstep(0.06, 0.14, abs(t))) * face * 0.6);
  } else if (uKind > 2.5) {
    // Turned fittings: lathe rings, and the dark where they meet the glass and the ring.
    float rr = length(vL.xy);
    engraved = (1.0 - smoothstep(0.1, 0.3, abs(fract(rr * 60.0) - 0.5) - 0.2)) * 0.25;
    ao *= 0.75 + 0.25 * smoothstep(0.0, 0.6, abs(vLN.z));
  }
  tarnish = clamp(tarnish + engraved * 0.7, 0.0, 1.0);

  float nv = clamp(dot(N, V), 0.0, 1.0);
  vec3 F0 = mix(vec3(0.96, 0.66, 0.24), vec3(0.34, 0.22, 0.09), tarnish);
  float rough = clamp(0.34 + tarnish * 0.4 - polish * 0.2, 0.05, 1.0);
  // A metal tints every reflection by its own colour, grazing ones included (only a
  // little paler there): the sky's reflection is dark gold, never silver-white.
  vec3 F = F0 + (vec3(1.0, 0.86, 0.6) - F0) * pow(1.0 - nv, 5.0) * 0.35;
  vec3 R = reflect(-V, N);
  vec3 col = mix(env(R, 0.1), env(R, 0.72), rough) * F;
  col += F0 * 0.07 * (0.5 + 0.5 * N.y);
  // Fine circular polishing marks (worn, hand-finished).
  if (uKind > 0.5 && uKind < 2.5) col *= 0.93 + 0.14 * vnoise(vec2(rho * 300.0, ang * 3.0 + uSeed));
  col *= ao * (1.0 - 0.5 * engraved);
  col += vec3(1.0, 0.8, 0.5) * lip * 0.1 * ao;
  col += vec3(1.0, 0.74, 0.4) * uGlow * 0.08;
  // Old gold keeps its colour in the mids (the filmic curve greys it).
  vec3 c = toSrgb(col * 1.15);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  outColor = vec4(clamp(mix(vec3(l), c, 1.35), 0.0, 1.0), 1.0);
}`;


export const SAND_FS = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vP;
in vec3 vL;
in vec3 vLN;
uniform vec3 uUp;        // world up, in the glass's frame
uniform vec3 uUpView;    // world up, in view space
uniform vec2 uLevels;    // sand tops of the +y and -y bulbs
out vec4 outColor;
${COMMON}

void main() {
  float level = vL.y >= 0.0 ? uLevels.x : uLevels.y;
  if (dot(vL, uUp) > level) discard;
  vec3 N = gl_FrontFacing ? normalize(vN) : normalize(uUpView);
  vec3 key = normalize(vec3(-0.55, 0.58, 0.6));
  float lam = max(dot(N, key), 0.0);
  float grain = hash13(floor(vL * 420.0));
  // Golden sand, as in the film prop (not white).
  vec3 sand = vec3(0.92, 0.62, 0.27) * (0.85 + 0.3 * grain);
  vec3 col = sand * (0.16 + 0.75 * lam) + vec3(0.08, 0.1, 0.14) * max(N.y, 0.0);
  // Seen through the glass: a touch dimmer and cooler at the sides.
  col *= gl_FrontFacing ? 0.85 : 1.0;
  outColor = vec4(toSrgb(col), 1.0);
}`;

export const STREAM_VS = `#version 300 es
uniform vec3 uP0;
uniform vec3 uP1;
uniform vec3 uSide;
uniform mat4 uProj;
uniform float uCamDist;
out vec2 vUv;
void main() {
  int id = gl_VertexID;
  float along = (id == 0 || id == 1) ? 0.0 : 1.0;
  float across = (id == 0 || id == 2) ? -1.0 : 1.0;
  vec3 p = mix(uP0, uP1, along) + uSide * across - vec3(0.0, 0.0, uCamDist);
  vUv = vec2(along, across);
  gl_Position = uProj * vec4(p, 1.0);
}`;

export const STREAM_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uLen;
uniform float uPhase;
uniform float uAlpha;
out vec4 outColor;
${COMMON}

void main() {
  float core = 1.0 - smoothstep(0.35, 1.0, abs(vUv.y));
  float grains = vnoise(vec2(vUv.x * uLen * 90.0 - uPhase, vUv.y * 2.0));
  float body = 0.55 + 0.45 * smoothstep(0.3, 0.8, grains);
  float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.9, 1.0, vUv.x));
  float a = core * body * ends * uAlpha;
  outColor = vec4(toSrgb(vec3(0.92, 0.62, 0.27) * 0.85) * a, a);
}`;

export const GLASS_FS = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vP;
in vec3 vL;
in vec3 vLN;
out vec4 outColor;
${COMMON}

void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vP);
  float nv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  vec3 refl = env(reflect(-V, N), 0.05);
  // The thin rim where the glass is seen edge-on, and a faint cool body.
  float rim = pow(1.0 - nv, 3.0);
  // Thick blown glass: a second, inner edge where the light bends through the wall,
  // and a long vertical streak of the lamp down each bulb.
  float inner = exp(-pow((nv - 0.32) / 0.07, 2.0));
  vec3 key = normalize(vec3(-0.55, 0.58, 0.6));
  vec3 H = normalize(key + V);
  float streak = pow(max(dot(N, H), 0.0), 60.0) * 1.6;
  vec3 col = refl * F * 1.4 + vec3(0.62, 0.72, 0.82) * rim * 0.3 + vec3(0.95, 0.88, 0.72) * (inner * 0.12 + streak);
  float a = clamp(F * 0.9 + rim * 0.35 + inner * 0.1 + streak * 0.5 + 0.03, 0.0, 0.9);
  float back = gl_FrontFacing ? 1.0 : 0.45;
  outColor = vec4(toSrgb(col) * a * back, a * back);
}`;

export const HALO_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const HALO_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uC;        // pendant centre, device px (GL y up)
uniform float uR;       // outer ring radius, device px
uniform float uGlow;
uniform float uRipple;  // 0..1 through a turn's bloom, < 0 none
uniform vec2 uChainA;   // the bail's top
uniform vec2 uChainB;   // the chain's top (above the canvas)
uniform float uLink;    // link pitch, device px
uniform float uDpr;
out vec4 outColor;
${COMMON}

// One link of the chain at offset (along, across) from its centre: face-on ovals
// alternate with edge-on bars. Returns coverage and a shade across the wire.
vec2 link(float lt, float s, float P, float faceOn) {
  float aa = 0.6 * uDpr;
  if (faceOn > 0.5) {
    float a = 0.66 * P;
    float b = 0.36 * P;
    float w = max(0.55 * uDpr, 0.12 * P);
    float od = length(vec2(lt / a, s / b));
    float d = abs(od - 1.0) * b;
    float cov = 1.0 - smoothstep(w - aa, w + aa, d);
    float shade = clamp(0.5 - 0.5 * (od - 1.0) * b / w + 0.35 * (-s / b), 0.0, 1.0);
    return vec2(cov, shade);
  }
  float w = max(0.5 * uDpr, 0.11 * P);
  float d = length(vec2(max(abs(lt) - 0.5 * P, 0.0), s)) - w;
  float cov = 1.0 - smoothstep(-aa, aa, d);
  float shade = clamp(0.5 - 0.5 * s / w, 0.0, 1.0);
  return vec2(cov, shade);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  float d = length(p - uC);

  // Seat it on the sky: a soft dark round the pendant.
  float dark = 0.2 * exp(-pow(d / (uR * 1.05), 2.0));
  // Its warm light.
  vec3 glow = vec3(1.0, 0.72, 0.38) * exp(-pow(d / (uR * 1.25), 2.0)) * uGlow * 0.2;
  // A turn: a soft warm bloom swells out of it and fades (no edge; 0.6 s).
  if (uRipple >= 0.0) {
    float r = uRipple;
    float rad = uR * mix(0.8, 1.8, r);
    float env = smoothstep(0.0, 0.18, r) * (1.0 - r) * (1.0 - r) / 0.672;
    glow += vec3(1.0, 0.74, 0.4) * exp(-pow(d / rad, 2.0)) * env * 0.25;
  }
  vec2 e = min(p, uRes - p) / (0.14 * min(uRes.x, uRes.y));
  float win = smoothstep(0.0, 1.0, min(e.x, e.y));
  vec3 rgb = min(glow, vec3(1.0)) * win;
  float alpha = dark * win;

  // The chain: from the bail straight up toward its pivot above the hero.
  vec2 ab = uChainB - uChainA;
  float L = length(ab);
  vec2 dir = ab / max(L, 1e-3);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 q = p - uChainA;
  float t = dot(q, dir);
  float s = dot(q, nrm);
  float P = uLink;
  if (t > -0.2 * P && t < L && abs(s) < P) {
    float k0 = floor(t / P);
    vec2 best = vec2(0.0);
    for (int i = 0; i < 2; i++) {
      float k = k0 + float(i);
      vec2 l = link(t - k * P, s, P, mod(k, 2.0));
      if (l.x > best.x) best = l;
    }
    if (best.x > 0.0) {
      float g = best.y;
      vec3 gold = vec3(0.62, 0.45, 0.22) * (0.35 + 0.9 * g * g) + vec3(1.0, 0.9, 0.7) * smoothstep(0.82, 1.0, g) * 0.5;
      // A little darker up toward the top of the hero.
      gold *= 0.6 + 0.4 * smoothstep(uRes.y, uRes.y - 140.0 * uDpr, p.y);
      float ca = best.x * 0.95;
      rgb = gold * ca + rgb * (1.0 - ca);
      alpha = ca + alpha * (1.0 - ca);
    }
  }
  outColor = vec4(rgb, alpha);
}`;
