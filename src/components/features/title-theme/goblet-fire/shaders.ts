/**
 * The Goblet's one fragment shader: the cup (two baked maps, lit every frame
 * by its own flame), the flame (a teardrop eroded by rising, domain-warped
 * value noise, so it licks upward in slow tongues that part, curl and break
 * up at the top) and the cool halo it puts in the air. Output is
 * premultiplied with a low alpha where it glows, so the page composites it as
 * light (additive) and as a solid object where the cup is.
 *
 * Colour is a spirit-lamp flame, not orange fire tinted blue: near-white with
 * a cold cast at the base, pale azure in the body, deep transparent blue at
 * the tips. The choosing mixes in a separate red ramp (rose-white core,
 * scarlet body, crimson tips).
 */

export const VERTEX_SHADER = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec2 uRes;      // canvas, device px
uniform vec2 uBase;     // flame base (the lip's centre), device px from the top-left
uniform float uFH;      // flame height now, device px
uniform float uFW;      // flame half-width at its base, device px
uniform float uLean;    // radians-ish: tip offset per height
uniform float uTime;
uniform float uAgit;    // 0..1 restlessness
uniform float uRed;     // 0 blue .. 1 red
uniform float uLight;   // brightness of the light it casts
uniform vec4 uCup;      // cup map rect: x, y, w, h (device px, top-left)
uniform vec2 uFoot;     // the foot's bottom centre, device px
uniform float uCupH;    // cup height, device px
uniform float uOct;     // 1 = full detail, 0 = cheaper (governor)
uniform sampler2D uAlb;
uniform sampler2D uNrm;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.5 * vnoise(p);
  p = p * 2.03 + vec2(1.7, 9.2);
  s += 0.25 * vnoise(p);
  if (uOct > 0.5) {
    p = p * 2.01 + vec2(5.3, 2.8);
    s += 0.125 * vnoise(p);
  }
  return s / (uOct > 0.5 ? 0.875 : 0.75);
}

vec3 lightColour() {
  return mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.32, 0.2), uRed);
}

// The flame at p: rgb premultiplied, a = coverage.
vec4 flame(vec2 p) {
  vec2 q = (p - uBase) / uFH;
  float y = -q.y;
  if (y < -0.14 || y > 1.55) return vec4(0.0);
  float yc = max(y, 0.0);
  float t = uTime * (0.5 + 0.55 * uAgit);
  // The body bends with the lean (the tips more than the base); a slow sway climbs it.
  float sway = (vnoise(vec2(yc * 1.4 - t * 0.6, 3.1)) - 0.5) * 0.2 * yc;
  float x = q.x - uLean * pow(yc, 1.45) - sway;
  // Two layers of rising noise, the second warped by the first: tongues that curl.
  float w1 = fbm(vec2(x * 3.0, yc * 2.2 - t * 1.25));
  float w2 = fbm(vec2(x * 5.2 + w1 * 1.5, yc * 3.4 - t * 1.9));
  float wide = uFW / uFH;
  float hw = wide * smoothstep(-0.14, 0.12, y) * pow(clamp(1.0 - y / 1.08, 0.0, 1.0), 0.7);
  hw *= (1.0 + 0.4 * exp(-pow((y - 0.2) / 0.17, 2.0))) * (1.0 + 0.2 * sin(yc * 3.2 - t * 1.3) * yc);
  float body = 1.0 - abs(x + (w1 - 0.5) * 0.16 * (0.25 + yc)) / max(hw, 1e-3);
  float f = body - yc * yc * 0.3 + (w2 - 0.5) * (0.3 + 2.0 * yc) * (0.65 + 0.55 * uAgit);
  float a = smoothstep(0.0, 0.32, f);
  if (a <= 0.0) return vec4(0.0);
  float base = 1.0 - smoothstep(0.02, 0.42, yc);
  float temp = clamp(f * 1.15 + base * 0.45 - yc * 0.35, 0.0, 1.0);
  vec3 blue = mix(vec3(0.07, 0.18, 0.8), vec3(0.5, 0.74, 1.0), smoothstep(0.05, 0.45, temp));
  blue = mix(blue, vec3(0.86, 0.95, 1.0), smoothstep(0.5, 0.95, temp) * (0.35 + 0.65 * base));
  vec3 red = mix(vec3(0.45, 0.0, 0.06), vec3(0.98, 0.1, 0.1), smoothstep(0.08, 0.55, temp));
  red = mix(red, vec3(1.0, 0.78, 0.74), smoothstep(0.5, 0.95, temp) * (0.35 + 0.65 * base));
  vec3 col = mix(blue, red, uRed);
  // Halfway between the two it would pass through magenta: let it pass through pale fire instead.
  float mid = 1.0 - abs(2.0 * uRed - 1.0);
  col = mix(col, vec3(dot(col, vec3(0.3, 0.45, 0.25))) * vec3(1.05, 0.95, 0.95), mid * 0.55);
  // Transparent tips; a denser, paler base.
  float op = a * mix(0.9, 0.1, smoothstep(0.12, 1.05, yc));
  float glow = a * (1.25 - 0.55 * smoothstep(0.3, 1.2, yc));
  return vec4(col * glow, op * 0.62);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 lc = lightColour();
  vec4 c = vec4(0.0);

  // The contact shadow where the foot stands.
  vec2 sd = (p - uFoot) / vec2(uCup.z * 0.46, max(2.0, uCupH * 0.06));
  float sh = (1.0 - smoothstep(0.35, 1.0, length(sd))) * 0.6;
  c = vec4(0.0, 0.0, 0.0, sh);

  // The cup, lit by its flame.
  float occlude = 0.0;
  vec2 uv = (p - uCup.xy) / uCup.zw;
  if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0) {
    vec4 alb = texture(uAlb, uv);
    vec4 nr = texture(uNrm, uv);
    if (alb.a > 0.0) {
      float kind = nr.a;
      vec3 n = normalize(nr.rgb * 2.0 - 1.0);
      // The flame's heart: above the lip, leaning with it, at the cup's axis.
      vec2 heart = uBase + vec2(uLean * 0.25 * uFH, -0.28 * uFH);
      float R = uCup.z * 0.5;
      vec3 sp = vec3(p.x, -p.y, n.z * R * 0.9);
      vec3 lp = vec3(heart.x, -heart.y, 0.0);
      vec3 L = lp - sp;
      float dist = length(L);
      L /= dist;
      float att = 1.0 / (1.0 + pow(dist / (uCupH * 0.85), 2.0));
      float dif = max(dot(n, L), 0.0);
      vec3 V = vec3(0.0, 0.0, 1.0);
      float spec = pow(max(dot(n, normalize(L + V)), 0.0), 18.0) * 0.18;
      // The lake's dim teal round it, and a thin rim of the backlight on the right.
      vec3 amb = vec3(0.09, 0.13, 0.15);
      float rimBack = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * smoothstep(-0.1, 0.6, n.x) * 0.22;
      vec3 col = alb.rgb * (amb + lc * dif * att * 2.6 * uLight) + lc * spec * att * uLight + vec3(0.75, 0.78, 0.8) * rimBack * alb.rgb * 2.0;
      if (kind < 0.6) {
        // The cavity: dark wood inside, filled with the fire's glow.
        vec2 e = (p - uBase) / vec2(R, R * 0.22);
        float g = 1.0 - smoothstep(0.0, 1.0, length(e));
        col = alb.rgb * 0.25 + lc * (0.25 + 0.75 * g) * 0.9 * uLight;
      }
      if (kind > 0.9) occlude = alb.a;
      c = vec4(col * alb.a, alb.a) + c * (1.0 - alb.a);
    }
  }

  // The flame, behind the cup's front wall, over its rim and cavity.
  vec4 f = flame(p) * (1.0 - occlude);
  f.rgb *= uLight > 0.0 ? clamp(0.85 + 0.25 * uLight, 0.7, 1.15) : 1.0;
  c = f + c * (1.0 - f.a);

  // Its light in the air: additive, fading out before the canvas's edges.
  vec2 hc = uBase + vec2(uLean * 0.3 * uFH, -0.4 * uFH);
  vec2 hd = (p - hc) / vec2(uFH * 0.75, uFH * 0.95);
  float halo = exp(-dot(hd, hd) * 2.2) * 0.2 * uLight;
  vec2 edge = min(p, uRes - p) / (uRes * 0.12);
  halo *= smoothstep(0.0, 1.0, min(edge.x, edge.y));
  c.rgb += lc * halo * (1.0 - occlude * 0.6);
  outColor = c;
}
`;
