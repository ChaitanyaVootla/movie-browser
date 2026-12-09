/**
 * Fragment shader: a Schwarzschild black hole with a thin accretion disk,
 * lensed exactly by reading pre-integrated photon orbits (geodesic-table.ts).
 *
 * Physics per pixel (units rs = 1, M = 1/2):
 * - The camera ray fixes the orbit plane (camera position e1, sideways
 *   direction e2) and the impact parameter b = r0 sin(α) / sqrt(1 - 1/r0).
 * - The ray crosses the disk plane at φ_k = φ* + kπ; r(φ_k) comes from the
 *   table. k = 0 is the direct image, k = 1 the lensed far side that arcs over
 *   and under the shadow, k ≥ 2 the thin photon-ring images.
 * - Frequency shift of a disk element on a circular orbit, seen from a static
 *   camera at r0:  g = sqrt(1 - 3M/r) / (1 - Ω λ) / sqrt(1 - 2M/r0),
 *   Ω = sqrt(M / r³), λ = L_z / E = b (L̂ · ẑ_disk). This carries Doppler
 *   beaming and gravitational redshift together (the a = 0 limit of the
 *   Kerr redshift James et al. 2015 use for Gargantua's disk).
 * - Observed intensity ∝ g^p · emissivity (p softened from the physical 4,
 *   as the film's own render was), colour from the shifted temperature g·T.
 * - Rays with b < b_crit fall in: the shadow, drawn opaque black.
 * - Escaping rays leave along φ_esc(b) and read the sky there: point stars,
 *   so the lens shows as arcs, the Einstein ring and secondary images.
 *
 * Written from the papers' equations; no shader code copied from anywhere.
 */

export const VERTEX_SHADER = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uTable;
uniform sampler2D uEsc;
uniform sampler2D uNoise;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uRsPerPx;
uniform float uTime;
uniform vec3 uBrand;
uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uFwd;
uniform float uR0;
uniform float uLapse;
uniform float uBMax;
uniform float uPhiMax;
uniform vec2 uTableSize;
uniform float uRIn;
uniform float uROut;
uniform float uSpin;
uniform float uExposure;
uniform float uStars;
uniform float uBeam;
uniform vec4 uBand;
uniform float uSamples;
// Where space is: x ramp (full .. zero, device px from the left) and, if
// .w > 0, a radial ramp round the hole (full .. zero radius, device px).
uniform vec4 uSky;
// The sky's slow turn: about the Milky Way band's own axis (uBandN), so the
// band stays put while its stars flow along it. (cos, sin) of the angle.
uniform vec3 uBandN;
uniform vec2 uSkyRot;
uniform float uStarDensity;
// Live explainer switches (setParams): disk on/off, the colour-shift exponent,
// gravitational redshift on/off, and "looped light only" (the photon ring:
// disk images of order k >= 1, the halo, and the far-side star twins).
uniform float uDisk;
uniform float uShift;
uniform float uGrav;
uniform float uLooped;

// The title's box (+ a margin), where stars and disk are held to 60%:
// uBand = centre (device px, GL y-up) and half extents.
float bandMask(vec2 frag) {
  if (uBand.w <= 0.0) return 0.0;
  vec2 d = abs(frag - uBand.xy) / uBand.zw;
  return (1.0 - smoothstep(0.82, 1.0, d.x)) * (1.0 - smoothstep(0.7, 1.0, d.y));
}

out vec4 fragColor;

const float PI = 3.14159265358979;
const float B_CRIT = 2.598076211353316;

float bToS(float b) {
  if (b < B_CRIT) return 0.5 - 0.5 * sqrt(max(0.0, 1.0 - b / B_CRIT));
  return 0.5 + 0.5 * sqrt(min(1.0, (b - B_CRIT) / (uBMax - B_CRIT)));
}

float tableU(float phi, float s) {
  vec2 st = vec2(phi / uPhiMax, s) * (uTableSize - 1.0) + 0.5;
  return texture(uTable, st / uTableSize).r;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Warm blackbody-like ramp, kept inside gold/cream (no saturated blue end).
vec3 tempColor(float t) {
  t = clamp(t, 0.0, 2.4);
  vec3 c0 = vec3(0.30, 0.05, 0.01);
  vec3 c1 = vec3(0.90, 0.24, 0.035);
  vec3 c2 = vec3(1.00, 0.50, 0.12);
  vec3 c3 = vec3(1.00, 0.72, 0.34);
  vec3 c4 = vec3(1.00, 0.88, 0.62);
  vec3 c5 = vec3(1.00, 0.97, 0.90);
  if (t < 0.45) return mix(c0, c1, smoothstep(0.0, 0.45, t));
  if (t < 0.85) return mix(c1, c2, smoothstep(0.45, 0.85, t));
  if (t < 1.35) return mix(c2, c3, smoothstep(0.85, 1.35, t));
  if (t < 1.7) return mix(c3, c4, smoothstep(1.35, 1.7, t));
  return mix(c4, c5, smoothstep(1.7, 2.2, t));
}

// Turbulence carried round at the local Kepler rate. Two time-staggered phases
// cross-fade so the differential shear never winds the pattern to noise.
float diskNoise(float r, float psi) {
  float omega = 0.32 * pow(uRIn / r, 1.5);
  const float T = 18.0;
  float acc = 0.0;
  for (int i = 0; i < 2; i++) {
    float ph = fract(uTime / T + float(i) * 0.5);
    float w = 1.0 - abs(2.0 * ph - 1.0);
    float ang = psi + uSpin * omega * ph * T;
    vec2 uv = vec2(ang / (2.0 * PI) * 2.0 + float(i) * 0.37, r * 0.31 + float(i) * 0.53);
    float n = texture(uNoise, uv).r;
    float n2 = texture(uNoise, uv * vec2(3.0, 2.3) + 0.21).r;
    acc += w * (0.65 * n + 0.35 * n2);
  }
  return acc;
}

// The sky: point stars on a cube-face grid (no pole pinch), at most one per
// cell, kept off the cell's edges so none is ever cut. D is the direction a
// ray leaves towards after the lens, so every star is seen where the hole
// bends it: pushed out and stretched into arcs near the ring, with a fainter
// twin on the far side. pxAng = radians per device pixel, unlensed.
const float STAR_GRID = 70.0; // cells per unit of face coordinate (140 across a face)

vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

// muT = the lens's tangential stretch at this pixel (sin θ / sin β). Every
// image keeps its true place (arcs, the ring, the far-side twin); only how
// long it is drawn along the tangent is compressed, so the field reads as
// point stars with short arcs near the ring.
vec3 stars(vec3 D, vec3 tang, float muT, float muR, float pxAng) {
  // Slow turn about the band's axis (Rodrigues), applied to the tangent too.
  vec3 k = uBandN;
  float c0 = uSkyRot.x;
  float s0 = uSkyRot.y;
  vec3 Ds = D * c0 + cross(k, D) * s0 + k * dot(k, D) * (1.0 - c0);
  vec3 Ts = tang * c0 + cross(k, tang) * s0 + k * dot(k, tang) * (1.0 - c0);
  vec3 a = abs(Ds);
  vec2 uv;
  float face;
  if (a.x >= a.y && a.x >= a.z) { uv = Ds.yz / a.x; face = Ds.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.z) { uv = Ds.xz / a.y; face = Ds.y > 0.0 ? 2.0 : 3.0; }
  else { uv = Ds.xy / a.z; face = Ds.z > 0.0 ? 4.0 : 5.0; }
  vec2 g = uv * STAR_GRID;
  vec2 cell = floor(g);
  vec2 seed = cell + face * 517.0;
  vec3 h = hash32(seed);
  // A loose slice of the Milky Way: denser within a thin great-circle band.
  float bandD = dot(Ds, k) / 0.065;
  float p = uStarDensity * (0.085 + 0.32 * exp(-bandD * bandD));
  if (h.x > p) return vec3(0.0);
  vec3 h2 = hash32(seed + 91.7);
  float cls = h2.z;
  float margin = cls > 0.965 ? 0.36 : 0.2;
  vec2 pos = (cell + margin + (1.0 - 2.0 * margin) * h2.xy) / STAR_GRID;
  float sg = face == 0.0 || face == 2.0 || face == 4.0 ? 1.0 : -1.0;
  vec3 S = face < 1.5 ? vec3(sg, pos) : face < 3.5 ? vec3(pos.x, sg, pos.y) : vec3(pos, sg);
  vec3 dlt = normalize(S) - Ds;
  // Screen offsets: sky offset times the lens's magnification on each axis.
  // Drawn length along the tangent = sqrt(muT), at most 4 (a point where the
  // lens is mild, a short arc near the Einstein ring); across it, one star width.
  float stretch = clamp(sqrt(muT), 1.0, 4.0);
  float tOff = dot(dlt, Ts);
  float dt = tOff * muT / stretch;
  float dr2 = max(dot(dlt, dlt) - tOff * tOff, 0.0) * muR * muR;
  float dPx2 = (dr2 + dt * dt) / (pxAng * pxAng);
  // Brightness follows the image's real flux (muT * muR) over the drawn area:
  // images near the ring brighten, the far-side twins are fainter.
  float flux = clamp(muT * muR / stretch, 0.12, 1.8);
  // A real sky's steep count: many faint, some medium, a few bright.
  float amp;
  float sigma;
  float glow = 0.0;
  if (cls > 0.965) {
    amp = 1.0 + 0.06 * sin(uTime * 0.31 + h.y * 40.0); // the only drift
    sigma = 1.05;
    glow = 0.09 * exp(-dPx2 / 18.0);
  } else if (cls > 0.77) {
    amp = 0.6 + 0.2 * h.y;
    sigma = 0.72;
  } else {
    amp = 0.25 + 0.2 * h.y;
    sigma = 0.55;
  }
  float core = exp(-dPx2 / (2.0 * sigma * sigma));
  // Mostly cool white, some warm, a few blue; never gold (gold is the disk's).
  vec3 tint = h.z < 0.05 ? vec3(0.663, 0.769, 1.0) : h.z < 0.2 ? vec3(1.0, 0.886, 0.722) : vec3(0.875, 0.91, 1.0);
  return (pow(tint * amp, vec3(2.2)) * core * 1.4 + tint * glow) * flux;
}

// The dark side of the hero where space shows (device px, GL coords). lead
// moves the edge in by half the ramp: the stars stop before the black does, so
// none sits on the still's own fade (the ice).
float skyMask(vec2 frag, float lead) {
  float shift = lead * 0.5 * (uSky.y - uSky.x);
  float m = 1.0 - smoothstep(uSky.x - shift, uSky.y - shift, frag.x);
  if (uSky.w > 0.0) m *= 1.0 - smoothstep(uSky.z * (1.0 - 0.25 * lead), uSky.w * (1.0 - 0.25 * lead), length(frag - uCenter));
  return m;
}

vec4 shade(vec2 frag) {
  vec2 p = (frag - uCenter) * uRsPerPx;
  vec3 d = normalize(uFwd * uR0 + p.x * uRight + p.y * uUp);
  vec3 e1 = uCamPos / uR0;
  float cosA = -dot(d, e1);
  vec3 t = d + cosA * e1;
  float sinA = length(t);
  vec3 e2 = sinA > 1e-6 ? t / sinA : uRight;
  float b = uR0 * sinA * uLapse;
  float s = bToS(b);

  float A = e1.y;
  float B = e2.y;
  float phi0 = atan(-A, B);
  if (phi0 < 0.0) phi0 += PI;
  float lz = uSpin * cross(e1, e2).y;

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float dPhi = uPhiMax / (uTableSize.x - 1.0);

  for (int k = 0; k < 5; k++) {
    float phi = phi0 + float(k) * PI;
    if (phi > uPhiMax - dPhi || alpha > 0.995) break;
    if (uDisk < 0.5 || (uLooped > 0.5 && k == 0)) continue;
    float u = tableU(phi, s);
    if (u >= 1.0 || u <= 0.0) break;
    float r = 1.0 / u;
    if (r < uRIn * 0.9 || r > uROut) continue;

    // Direction of travel at the crossing -> path length through the slab.
    float du = (tableU(phi + dPhi, s) - tableU(max(phi - dPhi, 0.0), s)) / (2.0 * dPhi);
    float dr = -du * r * r;
    vec3 radial = cos(phi) * e1 + sin(phi) * e2;
    vec3 tang = -sin(phi) * e1 + cos(phi) * e2;
    vec3 dir = normalize(dr * radial + r * tang);
    float mu = max(abs(dir.y), 0.07);

    vec3 P = r * radial;
    float psi = atan(P.z, P.x);

    float omega = sqrt(0.5 / (r * r * r));
    float g = sqrt(max(1.0 - 1.5 / r, 0.02)) / max(1.0 - omega * b * lz, 0.05) * uLapse;
    // Without gravity's part: divide out sqrt(1 - rs/r) / sqrt(1 - rs/r0), the
    // static-observer redshift; what is left is the orbit's Doppler (1/γ)/(1-Ωλ).
    if (uGrav < 0.5) g /= sqrt(max(1.0 - 1.0 / r, 0.02)) * uLapse;

    float inner = smoothstep(uRIn * 0.92, uRIn * 1.12, r);
    float outer = 1.0 - smoothstep(uROut * 0.45, uROut, r);
    float n = diskNoise(r, psi);
    float clump = smoothstep(0.2, 0.85, n);
    float dens = inner * outer * mix(0.18, 1.5, clump);

    float a = 1.0 - exp(-0.6 * dens / mu);
    // Emissivity falls with radius (thin-disk flux ~ r^-3 near the edge, softened).
    float emiss = pow(uRIn / r, 2.1);
    // White-hot at the inner edge, gold, deep amber at the rim. Colour follows
    // radius; Doppler only changes brightness (the film left the colour split out).
    float temp = pow(g, uShift) * pow(uRIn / r, 0.9) * 1.6;
    vec3 c = tempColor(temp);
    c = mix(c, c * uBrand * 1.5, 0.15);
    vec3 S = c * emiss * pow(g, uBeam) * (0.55 + 0.9 * clump) * outer;

    col += (1.0 - alpha) * a * S;
    alpha += (1.0 - alpha) * a;
  }

  // Shadow coverage, anti-aliased over about one pixel of impact parameter.
  float bPx = uRsPerPx * uLapse;
  float shadow = 1.0 - smoothstep(B_CRIT - 0.6 * bPx, B_CRIT + 0.6 * bPx, b);
  vec2 q = (frag - 0.5 * uRes) / (0.5 * uRes);

  // Photon-ring halo: light that skimmed the photon sphere (b just above b_c).
  {
    float x = max(b - B_CRIT, 0.0);
    vec3 warm = mix(vec3(1.0, 0.62, 0.25), uBrand, 0.3);
    float ring = 0.6 * exp(-x / (1.2 * bPx)) + 0.025 * exp(-x * 2.0);
    col += (1.0 - alpha) * (1.0 - shadow) * warm * ring * uDisk;
  }

  float sky = skyMask(frag, 0.0);
  float starSky = skyMask(frag, 1.0);
  float band = bandMask(frag);
  vec3 bg = vec3(0.0);
  float defl = texture(uEsc, vec2((s * (uTableSize.y - 1.0) + 0.5) / uTableSize.y, 0.5)).r;
  if (defl > -5.0 && starSky > 0.0) {
    float phiE = PI - asin(clamp(sinA, 0.0, 1.0)) + defl;
    vec3 D = cos(phiE) * e1 + sin(phiE) * e2;
    // Lens magnification: tangential = image angle θ over source angle β;
    // radial from the point-lens relation (weak field), separately for the
    // primary image (sin β > 0) and the far-side twin inside the ring.
    float sinB = sin(phiE);
    float muT = sinA / max(abs(sinB), 1e-4);
    float muR = 1.0 / (sinB > 0.0 ? 2.0 - 1.0 / muT : 2.0 + 1.0 / muT);
    float looped = uLooped > 0.5 && sinB > 0.0 ? 0.0 : 1.0;
    bg = stars(D, normalize(cross(e1, e2)), muT, muR, uRsPerPx / uR0) * uStars * starSky * (1.0 - shadow) * looped;
  }
  // Space: near-black over the dark side of the hero, so the still's snow and
  // haze never read as stray specks round the hole.
  float bgA = max(0.94 * sky, shadow);
  col *= 1.0 - 0.4 * band;
  bg *= 1.0 - 0.4 * band;

  col = 1.0 - exp(-col * uExposure);
  col += (1.0 - alpha) * bg;
  alpha = alpha + (1.0 - alpha) * bgA;

  // Soft rectangular edge so nothing ever cuts off at the canvas border.
  vec2 aq = abs(q);
  float edge = (1.0 - smoothstep(0.82, 1.0, aq.x)) * (1.0 - smoothstep(0.78, 1.0, aq.y));
  col *= edge;
  alpha *= edge;
  return vec4(col, alpha);
}

// Output: premultiplied, gamma-encoded (8-bit target), bloomed by the composite pass.
void main() {
  vec2 f = gl_FragCoord.xy;
  vec4 acc;
  if (uSamples > 1.5) {
    acc = 0.5 * (shade(f + vec2(0.25, -0.25)) + shade(f + vec2(-0.25, 0.25)));
  } else {
    acc = shade(f);
  }
  fragColor = vec4(pow(clamp(acc.rgb, 0.0, 1.0), vec3(1.0 / 2.2)), clamp(acc.a, 0.0, 1.0));
}
`;

/**
 * Composite: the scene plus a soft bloom read from its mip chain (a few taps per
 * level), so the disk and photon ring glow like a filmed light source.
 */
export const COMPOSITE_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uTime;
uniform float uBloom;
uniform vec4 uBand;
uniform float uFade;

// The title's box (+ a margin): uBand = centre (device px, GL y-up), half extents.
float bandMask(vec2 frag) {
  if (uBand.w <= 0.0) return 0.0;
  vec2 d = abs(frag - uBand.xy) / uBand.zw;
  return (1.0 - smoothstep(0.82, 1.0, d.x)) * (1.0 - smoothstep(0.7, 1.0, d.y));
}
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 base = texture(uScene, uv);
  vec3 lin = pow(base.rgb, vec3(2.2));
  vec3 glow = vec3(0.0);
  float wsum = 0.0;
  for (int l = 0; l < 4; l++) {
    float lod = 1.6 + float(l) * 1.15;
    vec2 px = exp2(lod) / uRes;
    float w = 1.0 / (1.0 + 0.6 * float(l));
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.0471976 + float(l) * 0.55;
      vec2 o = vec2(cos(a), sin(a)) * px * 1.25;
      glow += w * pow(textureLod(uScene, uv + o, lod).rgb, vec3(2.2));
    }
    wsum += w * 6.0;
  }
  glow /= wsum;
  glow *= 1.0 - 0.4 * bandMask(gl_FragCoord.xy);
  vec3 c = lin + glow * uBloom;
  c = min(c, vec3(1.0));
  c = pow(c, vec3(1.0 / 2.2));
  c += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
  float a = clamp(max(base.a, max(c.r, max(c.g, c.b))), 0.0, 1.0);
  fragColor = vec4(clamp(c, 0.0, a), a) * uFade;
}
`;
