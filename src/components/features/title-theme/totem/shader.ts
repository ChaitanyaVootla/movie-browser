/**
 * GLSL for the top: one full-canvas triangle; each pixel marches an
 * orthographic ray (camera low over an implied surface at the logo's baseline,
 * like the film's last shot at table height) into a solid of revolution.
 *
 * v2, owner feedback "more realistic, not a shiny perfect thing": a small,
 * worn, machined top. Rough pewter with brass-toned tarnish, uneven lathe
 * rings, dirt in the grooves, worn bright edges on the rim, micro-scratches.
 * No mirror: a broad soft highlight, plus an anisotropic sheen stretched
 * along the profile (circumferential turning marks). The spin shows as that
 * sheen's unevenness turning round the body, motion-blurred in the Fourier
 * domain (each azimuthal harmonic n is attenuated by exp(-(n w)^2 / 2), w =
 * the blur angle), so a fast spin leaves only soft broad bands. Lit in the
 * hero's dim teal/steel grade.
 *
 * Units: one top height = 1. World: x right, y away from the camera, z up;
 * the point of the top is at the origin. Output: premultiplied alpha.
 */

export const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uRes;      // canvas, device px
uniform vec2 uBase;     // the point on the surface, device px from the canvas top-left
uniform float uScale;   // device px per top height
uniform vec3 uAxis;     // the top's axis, unit, world
uniform float uSpin;    // spin angle, rad
uniform float uBlur;    // motion-blur angle of the spin, rad
uniform float uElev;    // camera elevation, rad
uniform vec3 uLight;    // unit, toward the key light
uniform float uFull;    // 1 = soft cast shadow + reflection, 0 = cheap
uniform float uAlpha;   // overall fade
uniform vec2 uSlab;     // the slab's centre relative to the point (world, top heights): it stays put when the top skates

out vec4 frag;

const float PI = 3.14159265;

// ---- the profile: radius at height h (0 = point, 1 = top of the stem) -----------------
float profile(float h) {
  if (h < 0.05) return 0.008 + h * 0.62;                                   // worn rounded point
  if (h < 0.36) { float x = (h - 0.05) / 0.31; return mix(0.039, 0.33, pow(x, 0.9)); } // the cone
  if (h < 0.45) { float x = (h - 0.36) / 0.09; return 0.33 + 0.032 * sin(PI * x); }   // the rim bead
  if (h < 0.58) { float x = (h - 0.45) / 0.13; return 0.075 + 0.255 * pow(max(1.0 - pow(x, 2.4), 0.0), 0.55); } // shoulder
  if (h < 0.625) return 0.066;                                               // the collar
  if (h < 0.935) return 0.046;                                               // the stem
  float x = (h - 0.935) / 0.065;
  return 0.056 * sqrt(max(1.0 - x * x, 0.0));                                // the knob
}

vec3 gAxis;
float sdTop(vec3 p) {
  float h = dot(p, gAxis);
  float r = length(p - h * gAxis);
  float side = (r - profile(clamp(h, 0.0, 1.0))) * 0.62;
  return max(side, max(-h, h - 1.0));
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0015;
  return normalize(k.xyy * sdTop(p + k.xyy * e) + k.yyx * sdTop(p + k.yyx * e) +
                   k.yxy * sdTop(p + k.yxy * e) + k.xxx * sdTop(p + k.xxx * e));
}

vec2 march(vec3 o, vec3 d, float tMax, out float minD, out float tMin) {
  float t = 0.0;
  minD = 1e9;
  tMin = 0.0;
  vec3 c = gAxis * 0.5;
  vec3 oc = o - c;
  float b = dot(oc, d);
  float q = dot(oc, oc) - 0.62 * 0.62;
  float disc = b * b - q;
  if (disc < 0.0) return vec2(-1.0, 0.0);
  float s = sqrt(disc);
  t = max(-b - s, 0.0);
  float tEnd = min(-b + s, tMax);
  for (int i = 0; i < 64; i++) {
    if (t > tEnd) break;
    float dd = sdTop(o + d * t);
    if (dd < minD) { minD = dd; tMin = t; }
    if (dd < 0.0004) return vec2(t, 1.0);
    t += max(dd, 0.0015);
  }
  return vec2(-1.0, 0.0);
}

float hash11(float x) { return fract(sin(x * 127.1 + 31.7) * 43758.5453); }

// The dim room the hero lives in: steel-teal above, near black below. Rough metal
// sees it blurred, so it is only a gradient.
vec3 env(vec3 d) {
  vec3 above = vec3(0.62, 0.74, 0.76);
  vec3 horizon = vec3(0.30, 0.37, 0.39);
  vec3 below = vec3(0.13, 0.155, 0.17);
  return d.z > 0.0 ? mix(horizon, above, smoothstep(0.0, 0.9, d.z)) : mix(horizon, below, smoothstep(0.0, 0.45, -d.z));
}

// Motion-blurred azimuthal harmonic: sin(n a + ph), attenuated by the spin blur.
float harm(float n, float a, float ph, float w) {
  return sin(n * a + ph) * exp(-0.5 * (n * w) * (n * w));
}

vec3 shade(vec3 p, vec3 n, vec3 d) {
  float h = dot(p, gAxis);
  vec3 radial = p - h * gAxis;
  // Never degenerate: the axis stays within 36 degrees of up.
  vec3 e1 = normalize(cross(gAxis, vec3(0.0, 1.0, 0.0)));
  vec3 e2 = cross(gAxis, e1);
  float az = atan(dot(radial, e2), dot(radial, e1));
  float a = az - uSpin;     // body-fixed angle
  float w = uBlur;

  // Uneven tarnish: low harmonics round the body, slow bands up it.
  float tarnAz = 0.55 * harm(1.0, a, 1.3, w) + 0.3 * harm(2.0, a, 0.4, w) + 0.15 * harm(3.0, a, 2.2, w);
  float tarnH = sin(h * 23.0 + 1.1) * 0.5 + sin(h * 57.0 + 0.3) * 0.25;
  float tarnish = clamp(0.45 + 0.35 * tarnAz + 0.3 * tarnH, 0.0, 1.0);

  // Lathe rings: each ring a slightly different brightness; capped by the pixel size.
  float ringCount = min(110.0, uScale * 0.45);
  float ring = hash11(floor(h * ringCount));
  float ringVar = 0.9 + 0.16 * ring;

  // Micro-scratches: high harmonics, which a spin blurs away into the rings.
  float scratch = harm(9.0, a, 0.7, w) * 0.5 + harm(17.0, a, 2.9, w) * 0.3 + harm(31.0, a, 5.1, w) * 0.2;

  vec3 pewter = vec3(0.64, 0.66, 0.66);
  vec3 brassy = vec3(0.64, 0.54, 0.38);
  vec3 albedo = mix(pewter, brassy, tarnish * 0.6) * ringVar * (1.0 + 0.12 * scratch);

  // Dirt in the grooves, under the collar and in the crease under the rim.
  float dirt = 0.0;
  for (int g = 0; g < 3; g++) {
    float gh = 0.475 + float(g) * 0.03;
    dirt = max(dirt, exp(-pow((h - gh) / max(0.006, 0.9 / uScale), 2.0)));
  }
  dirt = max(dirt, 0.8 * exp(-pow((h - 0.585) / 0.012, 2.0)));
  dirt = max(dirt, 0.6 * exp(-pow((h - 0.36) / 0.015, 2.0)));
  albedo *= 1.0 - 0.5 * dirt;
  // Worn edges: the rim's crest and the stem's knob are rubbed brighter.
  float worn = exp(-pow((h - 0.405) / 0.012, 2.0)) + 0.6 * smoothstep(0.95, 1.0, h);
  albedo = mix(albedo, vec3(0.70, 0.71, 0.70), worn * 0.45);

  vec3 v = -d;
  vec3 L = uLight;
  vec3 H = normalize(L + v);
  float ndl = max(dot(n, L), 0.0);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float ndh = max(dot(n, H), 0.0);
  vec3 keyCol = vec3(0.80, 0.90, 0.92);

  // Rough metal: a broad soft highlight, no mirror.
  float rough = 0.42 - 0.1 * worn;
  float shin = 2.0 / (rough * rough * rough * rough) - 2.0;
  float spec = pow(ndh, shin) * (shin + 2.0) / 8.0 * ndl;

  // Anisotropic sheen of the turning marks: tight across the marks (circumferential
  // tangent), wide along the profile. Its strength wanders round the body = the spin.
  vec3 T = normalize(cross(gAxis, radial + 1e-5));
  vec3 B = normalize(cross(n, T));
  float ht = dot(H, T) / max(ndh, 0.05);
  float hb = dot(H, B) / max(ndh, 0.05);
  float sheen = exp(-(ht * ht) / (0.12 * 0.12) - (hb * hb) / (0.65 * 0.65)) * ndl;
  // One soft streak in the turning marks (a wrapped Gaussian, sigma 0.45 rad, as a Fourier
  // series), smeared by the spin: harmonic n keeps exp(-n^2 (sigma^2 + w^2) / 2).
  float streak = 0.0;
  for (int k = 1; k <= 6; k++) {
    float fn = float(k);
    streak += cos(fn * (a - 0.6)) * exp(-0.5 * fn * fn * (0.2025 + w * w));
  }
  streak = clamp(0.5 + streak / 3.2, 0.0, 1.4);
  sheen *= (0.5 + 0.9 * streak) * (1.0 - 0.6 * dirt);

  float fres = 0.5 + 0.5 * pow(1.0 - ndv, 5.0);
  vec3 col = albedo * env(reflect(d, n)) * fres * 0.9;
  // Rough metal scatters the key broadly: a soft lobe that reads almost like diffuse.
  float broad = pow(max(dot(n, L) * 0.5 + 0.5, 0.0), 2.2);
  col += albedo * keyCol * (broad * 0.42 + spec * 0.5 + sheen * 0.9);
  // A soft cool fill from the viewer's side, so the cone and stem keep their turned shape.
  vec3 camFill = normalize(vec3(0.25, -1.0, 0.55));
  col += albedo * vec3(0.42, 0.52, 0.56) * pow(max(dot(n, camFill) * 0.5 + 0.5, 0.0), 2.0) * 0.38;
  // A little brass from the hero's accent, low from the front-left.
  vec3 fillDir = normalize(vec3(-0.7, -0.6, 0.25));
  col += albedo * vec3(0.85, 0.68, 0.42) * max(dot(n, fillDir), 0.0) * 0.12;
  // Soft bounce from the lit slab below: a dim cool-grey glow on the underside.
  col += albedo * vec3(0.20, 0.24, 0.26) * max(-n.z, 0.0) * 0.32 * (1.0 - smoothstep(0.1, 0.45, p.z));
  // Close to the surface: it sees its own shadow.
  col *= mix(0.45, 1.0, smoothstep(0.0, 0.22, p.z));
  return col;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 s = vec2(px.x - uBase.x, uBase.y - px.y) / uScale;
  float pix = 1.0 / uScale;

  float ce = cos(uElev), se = sin(uElev);
  vec3 R = vec3(1.0, 0.0, 0.0);
  vec3 U = vec3(0.0, se, ce);
  vec3 F = vec3(0.0, ce, -se);
  vec3 o = s.x * R + s.y * U - 3.0 * F;
  gAxis = uAxis;

  float minD, tMin;
  vec2 hit = march(o, F, 8.0, minD, tMin);
  float cover = hit.y > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, pix * 1.1, minD);
  vec3 topCol = vec3(0.0);
  if (cover > 0.0) {
    vec3 p = o + F * (hit.y > 0.5 ? hit.x : tMin);
    topCol = shade(p, normalAt(p), F);
  }

  // The slab under it, on the logo's baseline.
  float tg = -o.z / F.z;
  vec3 g = o + F * tg;
  vec2 gp = g.xy;
  float shadow = 0.75 * exp(-dot(gp, gp) / (0.04 * 0.04));   // contact
  vec2 under = uAxis.xy * 0.42;
  float du = length(gp - under);
  shadow = max(shadow, 0.45 * exp(-du * du / (0.28 * 0.28)));  // occlusion under the disc
  float fade = exp(-length(gp) / 1.1);
  vec3 refl = vec3(0.0);
  if (uFull > 0.5) {
    float res = 1.0;
    float t = 0.02;
    for (int i = 0; i < 40; i++) {
      float dd = sdTop(g + uLight * t);
      res = min(res, 5.0 * dd / t);
      t += clamp(dd, 0.012, 0.12);
      if (res < 0.001 || t > 2.5) break;
    }
    shadow = max(shadow, (1.0 - clamp(res, 0.0, 1.0)) * 0.6 * fade);
    // A dull reflection in the surface (a worn tabletop, not a mirror).
    vec3 fr = vec3(F.xy, -F.z);
    float m2, t2;
    vec2 rh = march(g + fr * 0.001, fr, 3.0, m2, t2);
    float rc = rh.y > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, pix * 2.0, m2);
    if (rc > 0.0) {
      vec3 rp = g + fr * (rh.y > 0.5 ? rh.x : t2);
      refl = shade(rp, normalAt(rp), fr) * rc * 0.2 * exp(-rp.z / 0.18);
    }
  } else {
    vec2 dir = -normalize(uLight.xy);
    float len = length(uLight.xy) / max(uLight.z, 0.2);
    float along = clamp(dot(gp, dir) / len, 0.0, 1.0);
    vec2 nearest = dir * along * len + uAxis.xy * along * 0.8;
    float wd = mix(0.06, 0.2, along);
    float dd = length(gp - nearest);
    shadow = max(shadow, 0.45 * exp(-dd * dd / (wd * wd)) * (1.0 - along * 0.7) * fade);
  }

  // A small slab of dark polished stone (the corner of a table), centred under the top
  // (placement keeps its left edge clear of the logo), a thin front face with a soft lit edge, and every
  // edge but the front dissolving into the hero.
  const float SL = 0.9;   // left of the point (v3b: centred under the top, owner ask)
  const float SR = 0.9;   // right of the point
  const float SF = 0.42;  // in front of the point
  const float SB = 0.95;  // behind the point
  const float ST = 0.09;  // thickness
  vec4 slab = vec4(0.0);
  float yF = uSlab.y - SF;
  float tf = (yF - o.y) / F.y;
  vec3 pf = o + F * tf;
  float xL = uSlab.x - SL, xR = uSlab.x + SR;
  // Sideways fade: soft at both ends (and sooner on the left, toward the logo).
  float sideF = smoothstep(xL, xL + 0.4, pf.x) * (1.0 - smoothstep(xR - 0.55, xR, pf.x));
  if (pf.z <= 0.0 && pf.z >= -ST && sideF > 0.0) {
    // Front face: dark, with the rounded top edge catching the key light.
    float edge = exp(-pow(pf.z / 0.02, 2.0));
    vec3 c = vec3(0.05, 0.056, 0.062) + vec3(0.62, 0.70, 0.72) * edge * 0.8;
    float a = sideF * (0.92 - 0.4 * smoothstep(-ST, 0.0, -pf.z - ST * 0.6));
    slab = vec4(c * a, a);
  } else {
    float sideG = smoothstep(xL, xL + 0.4, g.x) * (1.0 - smoothstep(xR - 0.55, xR, g.x));
    float backG = 1.0 - smoothstep(uSlab.y + SB * 0.55, uSlab.y + SB, g.y);
    float inFront = step(yF, g.y);
    float a = sideG * backG * inFront;
    if (a > 0.0) {
      // Polished at a grazing angle: it mirrors the dim steel room, more toward the back.
      vec3 rv = vec3(F.xy, -F.z);
      float fres = 0.08 + 0.92 * pow(1.0 - clamp(-F.z, 0.0, 1.0), 5.0);
      vec3 c = vec3(0.13, 0.14, 0.15);
      // Faint veining in the stone.
      float vein = sin(g.x * 6.0 + sin(g.y * 9.0 + g.x * 2.0) * 1.6);
      c *= 0.9 + 0.12 * vein;
      c += env(rv) * fres * 0.65 * (0.6 + 0.4 * smoothstep(yF, uSlab.y + SB, g.y));
      c *= 1.0 - shadow * 0.85;
      c += refl;
      slab = vec4(c * a * 0.95, a * 0.95);
    }
  }
  vec4 metal = vec4(topCol * cover, cover);
  frag = (metal + slab * (1.0 - cover)) * uAlpha;
}
`;
