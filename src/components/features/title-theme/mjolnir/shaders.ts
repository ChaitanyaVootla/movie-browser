/**
 * Mjolnir, ray-marched: a chamfered block of dark forged metal with recessed
 * bands of two-strand interlace (our own pattern), a leather-wrapped handle in
 * a metal collar, a pommel cap and a strap loop. One full-canvas triangle; the
 * fragment shader marches a signed distance field in the hammer's own space
 * (unit = the head's width; x = the head's long axis, y = up the handle,
 * z = toward the viewer) under an orthographic camera, then shades it as worn
 * metal: a small procedural studio (cool key softbox upper left, a blue strip,
 * a faint red rim from the right, the white letter's bounce from below),
 * roughness that varies with grime, edges knocked bright, grooves dark.
 */

export const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uRes;      // canvas, device px
uniform float uPx;      // device px per head width
uniform mat3 uR;        // hammer space -> view space (x right, y up, z to the viewer)
uniform vec4 uStrap;    // anchor in view space (xyz), swing angle (w, + = to the right)
uniform float uGround;  // 1 standing on the letter, 0 in the air
uniform vec4 uBolt;     // a point light in hammer space (xyz) and its strength (w)
uniform float uFast;    // 1 = cheaper (governor level 2)

const vec3 HB = vec3(0.494, 0.344, 0.344);
const float Y_TOP = 1.113;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  return 0.5 * noise(p) + 0.3 * noise(p * 2.3 + 7.1) + 0.2 * noise(p * 5.1 + 3.7);
}

float sdHead(vec3 p) {
  vec3 q = abs(p) - HB;
  float box = length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  float longEdge = (q.y + q.z + 0.05) * 0.7071;
  float endEdge = (max(q.y, q.z) + q.x + 0.075) * 0.7071;
  float corner = (q.x + q.y + q.z + 0.125) * 0.57735;
  return max(max(box, longEdge), max(endEdge, corner)) - 0.006;
}
float sdCyl(vec3 p, float r, float h) {
  vec2 d = vec2(length(p.xz) - r, abs(p.y) - h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float sdTear(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(1.0 - b * b);
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
float sdStrap(vec3 pv) {
  vec3 q = pv - uStrap.xyz;
  float c = cos(uStrap.w), s = sin(uStrap.w);
  // Along the hang (down when the angle is 0) and across it.
  vec2 l = vec2(q.x * c + q.y * s, q.x * s - q.y * c);
  float loop2 = abs(sdTear(l, 0.012, 0.062, 0.29));
  return length(vec2(loop2, q.z)) - 0.0135;
}

// x = distance, y = material: 0 head, 1 leather wrap, 2 collar and pommel, 3 strap.
vec2 map(vec3 p) {
  vec2 r = vec2(sdHead(p), 0.0);
  float wrap = sdCyl(p - vec3(0.0, 0.69, 0.0), 0.064, 0.33) - 0.004;
  if (wrap < r.x) r = vec2(wrap, 1.0);
  float collar = sdCyl(p - vec3(0.0, 0.372, 0.0), 0.094, 0.02) - 0.012;
  float pommel = sdCyl(p - vec3(0.0, 1.055, 0.0), 0.084, 0.04) - 0.018;
  float ring = sdCyl(p - vec3(0.0, 0.985, 0.0), 0.076, 0.007) - 0.006;
  float metal = min(collar, min(pommel, ring));
  if (metal < r.x) r = vec2(metal, 2.0);
  float strap = sdStrap(uR * p);
  if (strap < r.x) r = vec2(strap, 3.0);
  return r;
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0025;
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
}

// The two-strand interlace in a recessed channel along a long face: 0 = flush, -1 = the channel's floor.
float braid(float u, float v) {
  float chan = smoothstep(0.0, 0.014, 0.17 - abs(v)) * smoothstep(0.0, 0.014, 0.4 - abs(u));
  const float K = 18.85;
  const float A = 0.092;
  const float W = 0.04;
  float s = sin(K * u), c = cos(K * u);
  float inv = inversesqrt(1.0 + A * K * c * A * K * c);
  float d1 = abs(v - A * s) * inv;
  float d2 = abs(v + A * s) * inv;
  float p1 = sqrt(max(0.0, 1.0 - d1 * d1 / (W * W)));
  float p2 = sqrt(max(0.0, 1.0 - d2 * d2 / (W * W)));
  float over = smoothstep(0.0, 0.5, c);
  float under = smoothstep(0.0, 0.5, -c);
  p2 *= mix(1.0, smoothstep(W, W * 1.6, d1), over);
  p1 *= mix(1.0, smoothstep(W, W * 1.6, d2), under);
  p1 *= 0.8 + 0.2 * c;
  p2 *= 0.8 - 0.2 * c;
  return -chan * (1.0 - max(p1, p2));
}

// The head's surface relief at p on a face with normal n (hammer space).
float relief(vec3 p, vec3 n) {
  vec3 an = abs(n);
  if (an.x > 0.92) {
    // The striking faces: an incised square border.
    float d = max(abs(p.y), abs(p.z));
    return -(1.0 - smoothstep(0.0, 0.014, abs(d - 0.2))) * 0.8;
  }
  if (an.y > 0.92) return braid(p.x, p.z);
  if (an.z > 0.92) return braid(p.x, p.y);
  return 0.0;
}

const vec3 KEY = vec3(-0.3997, 0.7994, 0.4497);
const vec3 STRIP = vec3(-0.9239, 0.1027, 0.3696);
const vec3 RIM = vec3(0.9648, 0.1608, -0.2090);

// The studio around it, in view space; rough 0..1 widens every lobe.
vec3 env(vec3 d, float rough) {
  vec3 c = mix(vec3(0.012, 0.015, 0.022), vec3(0.085, 0.105, 0.14), smoothstep(-0.4, 1.0, d.y));
  float key = pow(max(dot(d, KEY), 0.0), mix(48.0, 5.0, rough));
  c += vec3(0.86, 0.93, 1.0) * key * mix(2.6, 0.75, rough);
  float strip = pow(max(dot(normalize(vec3(d.x, d.y * 0.35, d.z)), STRIP), 0.0), mix(70.0, 8.0, rough));
  c += vec3(0.5, 0.72, 1.0) * strip * mix(1.5, 0.4, rough);
  float rim = pow(max(dot(d, RIM), 0.0), mix(22.0, 5.0, rough));
  c += vec3(1.0, 0.27, 0.2) * rim * mix(0.75, 0.3, rough);
  float below = pow(max(-d.y, 0.0), 1.4);
  c += vec3(0.95, 0.94, 0.9) * below * uGround * mix(0.75, 0.42, rough);
  return c;
}

float shadowTo(vec3 p, vec3 l) {
  float res = 1.0;
  float t = 0.03;
  for (int i = 0; i < 12; i++) {
    float h = map(p + l * t).x;
    res = min(res, 9.0 * h / t);
    t += clamp(h, 0.025, 0.2);
    if (res < 0.02 || t > 1.6) break;
  }
  return clamp(res, 0.0, 1.0);
}

void main() {
  vec2 xy = (gl_FragCoord.xy - 0.5 * uRes) / uPx;
  if (dot(xy, xy) > 2.5) {
    outColor = vec4(0.0);
    return;
  }
  mat3 Rt = transpose(uR);
  vec3 ro = Rt * vec3(xy, 4.0);
  vec3 rd = Rt * vec3(0.0, 0.0, -1.0);
  float px = 1.0 / uPx;
  float t = 2.3;
  float minD = 1e9;
  float tMin = t;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t).x;
    if (d < minD) {
      minD = d;
      tMin = t;
    }
    if (d < 0.0012) {
      hit = true;
      break;
    }
    t += d * 0.92;
    if (t > 5.8) break;
  }
  float alpha = 1.0;
  if (!hit) {
    if (minD > px) {
      outColor = vec4(0.0);
      return;
    }
    alpha = 1.0 - minD / px;
    t = tMin;
  }
  vec3 p = ro + rd * t;
  float id = map(p).y;
  vec3 n = normalAt(p);
  vec3 g = n;

  // Edge wear: how near a convex edge this point is.
  float edge = smoothstep(0.002, 0.013, map(p - n * 0.03).x + 0.03);
  float grain = fbm(p * 9.0);
  float fine = noise(p * 46.0);
  float cavity = 0.0;
  vec3 col;
  vec3 pv = uR * p;
  vec3 v = normalize(vec3(-pv.xy * 0.3, 1.0));

  if (id < 0.5) {
    // Relief (the interlace bands, the incised ends), as a bump of the face normal.
    float h0 = relief(p, g);
    if (h0 != 0.0 || abs(g.x) < 0.92) {
      vec3 t1 = abs(g.x) > 0.92 ? vec3(0, 1, 0) : vec3(1, 0, 0);
      vec3 t2 = normalize(cross(g, t1));
      const float e = 0.005;
      float h1 = relief(p + t1 * e, g);
      float h2 = relief(p + t2 * e, g);
      n = normalize(n - (0.016 / e) * ((h1 - h0) * t1 + (h2 - h0) * t2));
    }
    cavity = -h0;
    // A forged, hand-dressed surface: the faces are not optically flat.
    vec3 q = p * 4.0;
    n = normalize(n + 0.07 * (vec3(noise(q + 11.0), noise(q + 23.0), noise(q + 37.0)) - 0.5));
  } else if (id < 1.5) {
    // The leather wrap: a spiral of overlapping turns.
    float f = fract(p.y * 13.0 + atan(p.z, p.x) / 6.2832);
    float seam = smoothstep(0.8, 0.97, f);
    n = normalize(n + vec3(0.0, 0.16 - 1.1 * seam, 0.0));
    cavity = seam * 0.8;
  }
  vec3 nv = uR * n;
  vec3 r = reflect(-v, nv);
  float ndv = max(dot(nv, v), 0.0);

  // Occlusion: the field itself, the grooves, and the letter under the head.
  float ao = 1.0;
  for (int i = 1; i <= 4; i++) {
    float hh = 0.035 * float(i);
    ao -= (hh - map(p + g * hh).x) * (0.9 / float(i));
  }
  ao = clamp(ao, 0.25, 1.0) * (1.0 - 0.6 * cavity);
  float floorDark = (1.0 - smoothstep(0.0, 0.2, p.y + 0.35)) * uGround;
  ao *= 1.0 - 0.5 * floorDark;
  float sh = uFast > 0.5 ? 1.0 : mix(0.35, 1.0, shadowTo(p + g * 0.01, Rt * KEY));

  // The key is near: it falls off across the hammer, brightest at its upper left.
  float nearKey = clamp(1.0 + 0.42 * dot(pv.xy, vec2(-0.55, 0.6)), 0.55, 1.6);
  vec3 diffuse = env(nv, 1.0) * 0.5 + vec3(0.6, 0.7, 0.85) * max(dot(nv, vec3(-0.35, 0.1, 0.93)), 0.0) * 0.32 + vec3(0.86, 0.93, 1.0) * pow(max(dot(nv, KEY), 0.0), 1.3) * 1.5 * sh * nearKey;
  if (id < 0.5 || (id > 1.5 && id < 2.5)) {
    // Uru: dark grey, a little blue, dull where grime sits and bright where it has been knocked.
    float wear = clamp(edge * (0.5 + 1.1 * grain) + smoothstep(0.86, 0.92, fine) * 0.3, 0.0, 1.0) * (1.0 - cavity);
    float grime = 0.62 + 0.76 * fbm(p * 2.7 + 13.0);
    float scratch = smoothstep(0.83, 0.9, noise(vec3(p.x * 6.0 + p.y * 31.0, p.y * 4.0 - p.z * 27.0, p.z * 5.0 + p.x * 29.0)));
    float pit = smoothstep(0.7, 0.86, noise(p * 23.0 + 5.0)) * (1.0 - wear);
    float rough = clamp(0.5 + 0.3 * (grain - 0.5) - 0.3 * wear - 0.12 * scratch + 0.25 * cavity + 0.15 * pit, 0.14, 0.9);
    vec3 f0 = mix(vec3(0.2, 0.215, 0.25) * grime, vec3(0.88, 0.91, 0.96), wear);
    f0 *= 1.0 - 0.45 * cavity - 0.35 * pit;
    f0 *= 0.86 + 0.28 * grain;
    vec3 fres = f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0) * (1.0 - rough);
    vec3 spec = env(r, rough) * fres * mix(1.0, sh, 0.55);
    col = spec * vec3(0.94, 0.98, 1.06) * mix(0.55, 1.2, wear) + diffuse * f0 * mix(0.7, 1.0, wear);
    col += vec3(0.7, 0.72, 0.76) * scratch * 0.05 * (0.4 + diffuse);
  } else {
    // Leather: dark, dry, a little sheen on the turns.
    vec3 base = (id < 1.5 ? vec3(0.105, 0.058, 0.032) : vec3(0.09, 0.05, 0.03)) * (0.7 + 0.6 * grain) * (1.0 - 0.6 * cavity);
    col = base * diffuse * 1.5 + env(r, 0.62) * 0.05 * (0.5 + fine);
  }
  col *= ao;

  // Lightning on the head: a point light just off the surface.
  if (uBolt.w > 0.001) {
    vec3 lp = uBolt.xyz - p;
    float dist2 = dot(lp, lp);
    vec3 l = lp * inversesqrt(dist2);
    vec3 hv = normalize(uR * l + v);
    float lit = max(dot(n, l), 0.0) * 0.5 + pow(max(dot(nv, hv), 0.0), 36.0) * 1.6;
    col += vec3(0.55, 0.78, 1.0) * uBolt.w * lit / (1.0 + 22.0 * dist2) * (1.0 - 0.5 * cavity);
  }

  col = col / (1.0 + 0.35 * col);
  col = pow(max(col, 0.0), vec3(0.4545));
  outColor = vec4(col * alpha, alpha);
}`;
