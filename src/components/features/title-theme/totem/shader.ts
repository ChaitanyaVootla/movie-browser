/**
 * GLSL for the top: one full-canvas triangle; each pixel marches an
 * orthographic ray (camera looking down at the roof at `uElev`) into a solid
 * of revolution (the turned-metal top) and, where it misses, shades the roof
 * under it: a tight contact shadow, ambient occlusion under the disc, the cast
 * shadow from the low sun behind the city (the team's shadows in the still
 * fall forward and left), and a faint reflection.
 *
 * Units: one top height = 1. World: x right, y away from the camera, z up;
 * the point of the top is at the origin. The output is premultiplied alpha
 * over the backdrop (transparent where nothing is drawn).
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
uniform vec2 uBase;     // the point on the roof, device px from the canvas top-left
uniform float uScale;   // device px per top height
uniform vec3 uAxis;     // the top's axis, unit, world
uniform float uSpin;    // spin angle, rad
uniform float uBlur;    // streak half-width, rad (wider = faster)
uniform float uElev;    // camera elevation, rad
uniform vec3 uLight;    // unit, toward the sun
uniform float uFull;    // 1 = soft cast shadow + reflection, 0 = cheap
uniform float uAlpha;   // overall fade

out vec4 frag;

const float PI = 3.14159265;

// ---- the profile: radius at height h (0 = point, 1 = top of the stem) -----------------
float profile(float h) {
  if (h < 0.05) return 0.008 + h * 0.62;                                   // rounded point
  if (h < 0.36) { float x = (h - 0.05) / 0.31; return mix(0.039, 0.33, pow(x, 0.9)); } // the cone
  if (h < 0.45) { float x = (h - 0.36) / 0.09; return 0.33 + 0.034 * sin(PI * x); }   // the rim bead
  if (h < 0.58) { float x = (h - 0.45) / 0.13; return 0.075 + 0.255 * pow(max(1.0 - pow(x, 2.4), 0.0), 0.55); } // the shoulder
  if (h < 0.625) return 0.066;                                               // the collar
  if (h < 0.935) return 0.046;                                               // the stem
  float x = (h - 0.935) / 0.065;
  return 0.056 * sqrt(max(1.0 - x * x, 0.0)) + 0.0;                          // the knob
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

// March from o along d; returns t of the hit (or -1) and the closest approach.
vec2 march(vec3 o, vec3 d, float tMax, out float minD, out float tMin) {
  float t = 0.0;
  minD = 1e9;
  tMin = 0.0;
  // Bounding sphere around the top (centre at half height, radius 0.62).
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

// The world around the top, as its metal would mirror it: the pale smoky sky of
// the still, the folding grey city at the horizon, the dark roof below.
vec3 env(vec3 d) {
  float z = d.z;
  vec3 zenith = vec3(0.78, 0.81, 0.82);
  vec3 horizon = vec3(0.34, 0.40, 0.44);
  vec3 floorC = vec3(0.20, 0.22, 0.29);
  vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.85, z));
  // The city's broken blocks: a dark ragged band just above the horizon.
  float city = smoothstep(0.32, 0.05, z) * smoothstep(-0.02, 0.06, z);
  float az = atan(d.y, d.x);
  float blocks = 0.55 + 0.45 * step(0.5, fract(az * 3.1 + floor(az * 7.0) * 0.37));
  sky = mix(sky, horizon * 0.6 * blocks + vec3(0.03), city * 0.5);
  vec3 ground = mix(floorC, horizon * 0.75, smoothstep(-0.5, 0.0, z));
  vec3 c = z > 0.0 ? sky : ground;
  // The low sun behind the city: warm, and a broad glow round it.
  float sd = max(dot(d, uLight), 0.0);
  c += vec3(1.0, 0.86, 0.58) * (pow(sd, 6.0) * 0.35 + pow(sd, 90.0) * 2.4);
  return c;
}

// Shade the metal at p (normal n) seen along d.
vec3 shade(vec3 p, vec3 n, vec3 d) {
  float h = dot(p, gAxis);
  vec3 rv = reflect(d, n);
  float ndv = clamp(dot(n, -d), 0.0, 1.0);
  vec3 pewter = vec3(0.84, 0.86, 0.88);
  float fres = 0.58 + 0.42 * pow(1.0 - ndv, 5.0);
  vec3 col = env(rv) * pewter * fres;

  // Turned on a lathe: fine rings across the body, a few deeper grooves on the shoulder.
  // Ring frequency capped by the pixel size, so the rings never alias into moire.
  float rings = 0.97 + 0.03 * sin(h * min(300.0, uScale * 1.3));
  float grooves = 1.0;
  for (int g = 0; g < 3; g++) {
    float gh = 0.475 + float(g) * 0.03;
    grooves -= 0.22 * exp(-pow((h - gh) / max(0.006, 0.9 / uScale), 2.0));
  }
  col *= rings * grooves;

  // The streak: a polished facet round the body catches the sky and the sun once a turn.
  vec3 radial = p - h * gAxis;
  // Never degenerate: the axis stays within 36 degrees of up.
  vec3 e1 = normalize(cross(gAxis, vec3(0.0, 1.0, 0.0)));
  vec3 e2 = cross(gAxis, e1);
  float az = atan(dot(radial, e2), dot(radial, e1));
  float streak = 0.0;
  for (int k = 0; k < 2; k++) {
    float a = az - uSpin - float(k) * PI;
    a = mod(a + PI, 2.0 * PI) - PI;
    float w = uBlur * (k == 0 ? 1.0 : 1.4);
    streak += exp(-(a * a) / (w * w)) * (k == 0 ? 1.0 : 0.45) * (0.34 / (0.05 + w));
  }
  float body = smoothstep(0.03, 0.08, h) * (1.0 - smoothstep(0.6, 0.64, h));
  float facing = smoothstep(-0.1, 0.5, ndv);
  col += streak * body * facing * (env(rv) * 0.8 + vec3(0.95, 0.85, 0.62) * 0.55);

  // Key light from the sun behind: a brass rim on the far edges.
  float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.2) * max(dot(n, uLight) + 0.25, 0.0);
  col += vec3(1.0, 0.84, 0.58) * rim * 0.45;
  float spec = pow(max(dot(rv, uLight), 0.0), 70.0);
  col += vec3(1.0, 0.82, 0.52) * spec * 1.6;

  // Close to the roof the metal sees the roof's shadow: darker underneath.
  float wz = p.z;
  col *= mix(0.55, 1.0, smoothstep(0.0, 0.25, wz));
  return col;
}

void main() {
  // Pixel -> top units, y up, origin at the point.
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

  // Coverage of the top on this pixel (analytic edge AA from the closest approach).
  float cover = hit.y > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, pix * 1.1, minD);
  vec3 topCol = vec3(0.0);
  if (cover > 0.0) {
    vec3 p = o + F * (hit.y > 0.5 ? hit.x : tMin);
    topCol = shade(p, normalAt(p), F);
  }

  // The roof under it.
  float tg = -o.z / F.z;
  vec3 g = o + F * tg;
  vec2 gp = g.xy;
  float shadow = 0.0;
  vec3 refl = vec3(0.0);
  // Contact: the point's own dark dot (a soft ~2px ellipse at desktop size).
  shadow = max(shadow, 0.6 * exp(-dot(gp, gp) / (0.045 * 0.045)));
  // Occlusion under the disc: it follows the lean.
  vec2 under = uAxis.xy * 0.42;
  float du = length(gp - under);
  shadow = max(shadow, 0.34 * exp(-du * du / (0.30 * 0.30)));
  float fade = exp(-length(gp) / 1.5);
  if (uFull > 0.5) {
    // Soft cast shadow toward the sun-opposite side, marched through the solid.
    float res = 1.0;
    float t = 0.02;
    for (int i = 0; i < 40; i++) {
      float dd = sdTop(g + uLight * t);
      res = min(res, 9.0 * dd / t);
      t += clamp(dd, 0.012, 0.12);
      if (res < 0.001 || t > 3.0) break;
    }
    shadow = max(shadow, (1.0 - clamp(res, 0.0, 1.0)) * 0.62 * fade);
    // A faint mirror image in the concrete, close to the point only.
    vec3 fr = vec3(F.xy, -F.z);
    float m2, t2;
    vec2 rh = march(g + fr * 0.001, fr, 3.0, m2, t2);
    float rc = rh.y > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, pix * 1.5, m2);
    if (rc > 0.0) {
      vec3 rp = g + fr * (rh.y > 0.5 ? rh.x : t2);
      refl = shade(rp, normalAt(rp), fr) * rc * 0.085 * exp(-rp.z / 0.22);
    }
  } else {
    // Cheap: an analytic smear along the shadow's direction.
    vec2 dir = -normalize(uLight.xy);
    float len = 1.0 / max(uLight.z, 0.2) * length(uLight.xy) * 0.9;
    float along = clamp(dot(gp, dir) / len, 0.0, 1.0);
    vec2 nearest = dir * along * len + uAxis.xy * along * 0.8;
    float w = mix(0.06, 0.2, along);
    float dd = length(gp - nearest);
    shadow = max(shadow, 0.4 * exp(-dd * dd / (w * w)) * (1.0 - along * 0.7) * fade);
  }

  // Premultiplied: the roof's darkening + reflection under the metal.
  vec4 ground = vec4(refl + vec3(0.005, 0.008, 0.02) * shadow, shadow);
  vec4 metal = vec4(topCol * cover, cover);
  vec4 o4 = metal + ground * (1.0 - cover);
  frag = o4 * uAlpha;
}
`;
