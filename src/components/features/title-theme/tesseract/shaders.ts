/**
 * GLSL for the Tesseract: one full-canvas triangle over a small canvas boxed
 * round the cube. Each pixel casts a perspective ray at a glass cube (edge 2,
 * centred at the origin; the camera at CAM_DIST half-edges, so a point in the
 * cube's middle plane lands `uPx` device px per half-edge from its centre,
 * the same projection the arcs use in `motion.ts`).
 *
 * What a pixel can show, added as light (premultiplied, alpha only where the
 * glass dims what is behind it):
 * - the cool glow the cube casts round itself, about 2.5 cube-widths across;
 * - the glass: a faint blue body, Fresnel reflections of the hero's teal room
 *   with smudges on the faces (handled glass, not a render-perfect block), the
 *   front edges bright and chipped, the back edges seen through it, dimmer;
 * - the energy inside: a white-hot core and a slow cloud of blue-white wisps,
 *   three layers of soft noise turning at different speeds (a 3D noise texture,
 *   one fetch per layer), with a fainter cube inside the cube that turns the
 *   other way (the hypercube the film is named for);
 * - up to four thin arcs of energy, jagged and flickering, drawn as distance
 *   to a displaced segment.
 */

export const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler3D;

uniform vec2 uC;          // cube centre, device px, GL (y up)
uniform float uPx;        // device px per half-edge at the cube's middle plane
uniform float uDpr;
uniform mat3 uRot;        // uploaded row-major object-to-view, so here it is view-to-object
uniform float uGlow;      // energy brightness (1 at rest)
uniform float uSurge;     // 0..1
uniform float uPhase;     // the cloud's clock
uniform float uTime;
uniform float uEnergy;    // authored strength
uniform float uSteps;     // volume samples (14 full, 7 cheap)
uniform sampler3D uNoise;
uniform vec4 uArcA[4];    // x0, y0, x1, y1 (device px, GL)
uniform vec4 uArcB[4];    // grow 0..1, fade 0..1, seed, strength

out vec4 frag;

const float CAM = 7.0;
const float PI = 3.14159265;

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Jagged 1D value noise (linear between random knots: a lightning polyline).
float jag(float x, float seed) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash1(i + seed * 17.0), hash1(i + 1.0 + seed * 17.0), f) * 2.0 - 1.0;
}

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

// 1 - the second largest |component|: 0 on an edge of the cube's surface.
float edgeDist(vec3 p) {
  vec3 a = abs(p);
  float hi = max(a.x, max(a.y, a.z));
  float lo = min(a.x, min(a.y, a.z));
  return 1.0 - (a.x + a.y + a.z - hi - lo);
}

// Distance to the 12 edges of a box of half-size h (the inner cube's frame).
float frameDist(vec3 p, float h) {
  vec3 a = abs(p) - h;
  vec3 q = abs(a);
  // Each edge: two coordinates at the shell, one free within the box.
  float ex = length(max(vec2(q.y, q.z), 0.0)) + max(a.x, 0.0);
  float ey = length(max(vec2(q.x, q.z), 0.0)) + max(a.y, 0.0);
  float ez = length(max(vec2(q.x, q.y), 0.0)) + max(a.z, 0.0);
  return min(ex, min(ey, ez));
}

// The hero's room as the glass sees it: dark teal below, steel above, a warm-white key up and right.
vec3 room(vec3 d) {
  vec3 col = mix(vec3(0.01, 0.04, 0.06), vec3(0.1, 0.22, 0.28), smoothstep(-0.4, 0.9, d.y));
  float key = pow(max(dot(d, normalize(vec3(0.55, 0.65, 0.5))), 0.0), 24.0);
  float fill = pow(max(dot(d, normalize(vec3(-0.7, 0.2, 0.7))), 0.0), 6.0);
  return col + key * vec3(1.6, 1.7, 1.8) + fill * vec3(0.05, 0.16, 0.22);
}

vec3 energyColor(float hot) {
  return mix(vec3(0.12, 0.42, 1.0), vec3(0.78, 0.94, 1.0), clamp(hot, 0.0, 1.0));
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 s = (px - uC) / uPx;               // half-edges in the middle plane
  float rho = length(s);
  vec3 light = vec3(0.0);
  float alpha = 0.0;
  float g = uGlow * uEnergy;

  // ---- the glow it casts (about 2.5 cube-widths across) ----------------------------
  float halo = 0.34 * exp(-rho * rho * 0.33) + 0.12 * exp(-rho * 0.75);
  halo *= g * (0.85 + 0.15 * sin(uPhase * 1.7)) * (1.0 + 1.1 * uSurge);
  light += halo * vec3(0.22, 0.55, 1.0);

  // ---- the glass cube ----------------------------------------------------------------
  vec3 roV = vec3(0.0, 0.0, CAM);
  vec3 rdV = normalize(vec3(s, -CAM));
  vec3 ro = uRot * roV;
  vec3 rd = uRot * rdV;
  vec3 inv = 1.0 / rd;
  vec3 t1 = (-1.0 - ro) * inv;
  vec3 t2 = (1.0 - ro) * inv;
  vec3 tn = min(t1, t2);
  vec3 tf = max(t1, t2);
  float tNear = max(tn.x, max(tn.y, tn.z));
  float tFar = min(tf.x, min(tf.y, tf.z));
  // Coverage, antialiased over about a device pixel at the silhouette.
  float aa = 1.6 / uPx;
  float cover = smoothstep(-aa, aa, tFar - tNear);

  if (tFar > tNear - aa * 2.0 && tFar > 0.0) {
    vec3 pe = ro + rd * tNear;
    vec3 px2 = ro + rd * tFar;
    vec3 ae = abs(pe);
    vec3 n = ae.x > ae.y && ae.x > ae.z ? vec3(sign(pe.x), 0.0, 0.0)
           : ae.y > ae.z ? vec3(0.0, sign(pe.y), 0.0) : vec3(0.0, 0.0, sign(pe.z));
    vec3 nV = n * uRot;                    // back to view space (transpose)
    float cosi = clamp(dot(-rdV, nV), 0.0, 1.0);
    float fres = 0.04 + 0.96 * pow(1.0 - cosi, 5.0);

    // Face coordinates for the wear: the two free axes of the hit face.
    vec2 fc = abs(n.x) > 0.5 ? pe.yz : abs(n.y) > 0.5 ? pe.xz : pe.xy;
    vec3 wear = texture(uNoise, vec3(fc * 0.42 + n.xy * 0.31, 0.17 + n.z * 0.23)).rgb;
    float smudge = 0.55 + 0.9 * wear.r * wear.g;

    // ---- the energy inside ------------------------------------------------------
    float len = max(tFar - max(tNear, 0.0), 0.0);
    float steps = uSteps;
    float dt = len / steps;
    float trans = 1.0;
    vec3 inner = vec3(0.0);
    mat3 r1 = rotY(uPhase * 0.31) * rotX(uPhase * 0.11);
    mat3 r2 = rotX(-uPhase * 0.23) * rotZ(uPhase * 0.17);
    mat3 rc = rotY(-uPhase * 0.09 - 0.6) * rotX(0.5);
    float jitter = hash1(dot(px, vec2(0.0137, 0.0731))) * dt;
    for (int i = 0; i < 16; i++) {
      if (float(i) >= steps) break;
      vec3 q = pe + rd * (jitter + dt * float(i));
      float r = length(q);
      // Three layers of soft noise turning at their own speeds, the finer ones warped by the coarse.
      vec4 a = texture(uNoise, r1 * q * 0.1 + vec3(0.0, uPhase * 0.008, 0.0));
      vec4 b = texture(uNoise, r2 * q * 0.2 + a.xyz * 0.07 + vec3(uPhase * 0.006, 0.0, 0.31));
      vec4 c = texture(uNoise, q * 0.38 + b.zxy * 0.05 + vec3(0.47, uPhase * 0.014, 0.0));
      float cloud = a.w * 0.5 + b.w * 0.33 + c.w * 0.17;
      float wisp = pow(1.0 - abs(b.x * 2.0 - 1.0), 9.0) * 1.4 + pow(1.0 - abs(c.y * 2.0 - 1.0), 12.0) * 0.8;
      float body = smoothstep(1.85, 0.2, r);
      float core = exp(-r * r * 9.0);
      float dens = (smoothstep(0.45, 0.8, cloud) * 0.8 + wisp) * body;
      float hyper = exp(-frameDist(rc * q, 0.5) / 0.035) * 0.9 * smoothstep(1.3, 0.35, r);
      vec3 em = vec3(0.03, 0.13, 0.5) * body * 0.8
              + energyColor(core * 1.6 + wisp * 0.5) * (dens * 1.1 + core * 3.2)
              + vec3(0.5, 0.82, 1.0) * hyper;
      em *= 1.0 + uSurge * (0.8 + core * 1.5);
      inner += em * trans * dt;
      trans *= exp(-dens * dt * 0.9);
    }
    inner *= g * 1.15;

    // ---- the edges: front bright and a little chipped, back through the glass ----
    float w = max(0.022, 1.1 / uPx);
    float ef = edgeDist(pe);
    float eb = edgeDist(px2);
    float chip = 0.65 + 0.7 * texture(uNoise, pe * 0.9 + 0.2).b;
    float frontEdge = (exp(-ef / w) * 1.0 + exp(-ef / (w * 5.0)) * 0.22) * chip;
    float backEdge = exp(-eb / (w * 1.2)) * 0.42 + exp(-eb / (w * 6.0)) * 0.1;
    vec3 edgeCol = vec3(0.62, 0.86, 1.0) * (0.55 + 0.45 * g + 0.9 * uSurge) + vec3(0.2) * fres;

    vec3 refl = room(reflect(rdV, nV)) * fres * smudge * 1.4;
    vec3 sheen = vec3(0.08, 0.2, 0.3) * smudge * 0.25 * (1.0 - cosi);

    vec3 cubeLight = inner + frontEdge * edgeCol + backEdge * vec3(0.4, 0.7, 1.0) * g + refl + sheen;
    light = light * (1.0 - cover * 0.6) + cubeLight * cover;
    // The glass body dims what is behind it a little (and tints it blue through the light above).
    alpha = cover * (0.3 + fres * 0.25);
  }

  // ---- arcs of energy ------------------------------------------------------------------
  float flick = floor(uTime * 24.0);
  for (int i = 0; i < 4; i++) {
    vec4 A = uArcA[i];
    vec4 B = uArcB[i];
    if (B.w <= 0.0) continue;
    vec2 a = A.xy;
    vec2 ab = A.zw - A.xy;
    float L = length(ab);
    if (L < 1.0) continue;
    vec2 dir = ab / L;
    vec2 nrm = vec2(-dir.y, dir.x);
    vec2 rel = px - a;
    float t = dot(rel, dir) / L;
    if (t < -0.05 || t > B.x + 0.02) continue;
    float tc = clamp(t, 0.0, 1.0);
    float env = sin(PI * tc);
    float seed = B.z + flick * 0.37;
    float off = (jag(tc * 5.0, seed) * 0.55 + jag(tc * 13.0, seed + 3.1) * 0.3 + jag(tc * 31.0, seed + 7.7) * 0.12) * L * 0.15 * (0.3 + env);
    float d = abs(dot(rel, nrm) - off) + max(-t, 0.0) * L;
    float wid = (0.55 + 0.6 * (1.0 - tc)) * uDpr;
    float core = exp(-d * d / (wid * wid));
    float glow = exp(-d / (3.5 * uDpr)) * 0.35;
    float tip = smoothstep(B.x + 0.02, B.x - 0.06, t);
    light += (core * vec3(0.85, 0.95, 1.0) + glow * vec3(0.3, 0.6, 1.0)) * B.y * B.w * tip * 1.5;
  }

  // Soft shoulder: the core goes white instead of clipping to a flat blue.
  light = vec3(1.0) - exp(-light * 1.35);
  frag = vec4(max(light, vec3(0.0)), alpha);
}
`;
