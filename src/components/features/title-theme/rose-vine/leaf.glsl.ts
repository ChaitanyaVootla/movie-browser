/** Rose leaves: folded along the middle, sawn at the edge, waxy on top, with veins that stand out below. */
import { LIGHT, SPACE } from "./light.glsl";

export const TEETH = 13;

export const LEAF_VERTEX = `${SPACE}
layout(location=0) in vec2 aAt;    // across -1..1, along 0..1
layout(location=1) in vec4 aPlace; // foot, length
layout(location=2) in vec4 aTurn;
layout(location=3) in vec4 aForm;  // half width, bend, fold, seed
layout(location=4) in vec4 aLook;  // tint, light, unused, unused
out vec3 vP;
out vec3 vN;
out vec2 vAt;
flat out vec4 vForm;
flat out vec4 vLook;
flat out float vPx;
vec3 leaf(float a, float b){
  float tooth = fract(b * ${TEETH}.0);
  float w = aForm.x * pow(max(0.0, sin(3.14159 * pow(b, 0.80))), 0.82) * (1.0 - 0.30 * b * b * b);
  w *= 1.0 + 0.085 * (tooth - 0.62) * step(0.04, b);
  float x = a * w;
  float l = aForm.y * b;
  // An arc along its length.
  float k = abs(aForm.y) < 0.01 ? 0.01 : aForm.y;
  vec3 mid = vec3(0.0, sin(k * b) / k, -(1.0 - cos(k * b)) / k);
  vec3 up = vec3(0.0, sin(-l) * -1.0, cos(l));
  vec3 p = mid + vec3(x * (1.0 - 0.28 * aForm.z * aForm.z), 0.0, 0.0) + up * (aForm.z * abs(x) * (1.0 - 0.5 * abs(a)));
  // Between the side veins it bulges, and the rim waves.
  p += up * (0.016 * sin(a * a * 5.0 + b * 19.0 + aForm.w * 30.0) * abs(a) + 0.02 * sin(b * 7.0 + aForm.w * 17.0) * a);
  return p;
}
void main(){
  float a = aAt.x, b = aAt.y;
  vec3 p = leaf(a, b);
  // The teeth are only in the outline; the face is smooth.
  vec3 n = normalize(cross(leaf(a * 0.9 + 0.05, b) - leaf(a * 0.9 - 0.05, b), leaf(a * 0.5, min(1.0, b + 0.06)) - leaf(a * 0.5, max(0.0, b - 0.06))));
  vP = aPlace.xyz + turn(aTurn, p) * aPlace.w;
  vN = turn(aTurn, n);
  vAt = vec2(a, b);
  vForm = aForm;
  vLook = aLook;
  vPx = aPlace.w;
  gl_Position = uView * vec4(vP, 1.0);
}`;

export const LEAF_FRAGMENT = `${LIGHT}
in vec3 vP;
in vec3 vN;
in vec2 vAt;
flat in vec4 vForm;
flat in vec4 vLook;
flat in float vPx;
void main(){
  vec3 v = normalize(uEye - vP);
  vec3 n = normalize(vN);
  bool back = dot(n, v) < 0.0;
  if (back) n = -n;
  float a = vAt.x, b = vAt.y, m = abs(a);
  vec4 g1 = texture(uGrain, vec2(a * vForm.x * 1.5, b * 1.5) + vForm.w * 7.0);
  vec4 g2 = texture(uGrain, vec2(a * vForm.x * 5.0, b * 5.0) + vForm.w * 3.0);
  // Side veins leave the middle one in a bow and run forward.
  float q = b * 7.0 - m * (1.35 - 0.35 * m) + sign(a) * 0.22;
  float f = fract(q) - 0.5;
  float wide = max(0.02, fwidth(q));
  float rib = 1.0 - smoothstep(0.035, 0.075 + wide, abs(f) - 0.0);
  rib *= 1.0 - smoothstep(0.75, 0.98, m);
  float mid = 1.0 - smoothstep(0.035, 0.085, m * (0.45 + b));
  float net = smoothstep(0.42, 0.52, g2.r) * (1.0 - smoothstep(0.52, 0.62, g2.r));
  vec3 ax = normalize(dFdx(vP) + vec3(1e-5)), ay = normalize(dFdy(vP) + vec3(0.0, 1e-5, 0.0));
  // Each field between two veins is a small cushion.
  vec3 tilt = ax * (g1.r - 0.5) * 0.35 + ay * ((g1.g - 0.5) * 0.35 + f * 0.32 * (1.0 - m * 0.6)) + ax * (g2.g - 0.5) * 0.12;
  n = normalize(n + (back ? -tilt : tilt));
  float veins = max(mid, rib * 0.75);
  vec3 skin = mix(vec3(0.009, 0.033, 0.013), vec3(0.021, 0.052, 0.017), g1.b);
  skin = mix(skin, vec3(0.105, 0.028, 0.018), clamp(vLook.x, 0.0, 1.0) * (0.35 + 0.65 * smoothstep(0.55, 1.0, max(m, b))));
  skin = mix(skin, vec3(0.075, 0.105, 0.036), veins * 0.6);
  skin *= 1.0 - 0.18 * net;
  if (back) skin = mix(skin, vec3(0.055, 0.078, 0.042), 0.55);
  // The very edge is thin and red, here and there bitten by the sun.
  skin = mix(skin, vec3(0.16, 0.055, 0.02), smoothstep(0.93, 1.0, m) * 0.55 + smoothstep(0.80, 0.9, g1.a * m * 1.25) * 0.4);
  vec3 front, behind;
  lightOn(vP, n, 1.8, front, behind);
  float dk = dot(n, uKeyDir);
  float key = keyLight(vP + n * (dk < 0.0 ? -1.2 : 1.2), 0.0);
  float fall = falloff(vP) * vLook.y;
  vec3 h = normalize(uKeyDir + v);
  float wax = back ? 0.05 : 0.20 * (0.6 + 0.5 * g2.b) * (1.0 - 0.6 * veins);
  vec3 lit = skin * (front + uKeyCol * key * max(0.0, dk));
  lit += wax * uKeyCol * key * pow(max(0.0, dot(n, h)), 22.0) + wax * 0.35 * front * pow(1.0 - max(0.0, dot(n, v)), 2.5);
  lit += vec3(0.085, 0.145, 0.014) * (1.0 - 0.55 * veins) * (behind * 0.55 + uKeyCol * key * max(0.0, -dk) * 0.7) * (0.7 + 0.5 * g1.b);
  lit = dewed(lit, vP, back ? -n : n, v, vec2(a * vForm.x, b) * vPx, vForm.w + vLook.x, key * step(0.0, dk), front);
  lit *= fall;
  vec2 g = gilded(vP, g1.a);
  if (g.x > 0.002) lit = mix(lit, goldOf(vP, n, v, front, key * max(0.0, dk), 0.08) * mix(0.62, 1.0, fall) * (1.0 - 0.35 * veins), g.x);
  lit += vec3(0.85, 0.42, 0.10) * 0.55 * g.y;
  colour = laid(lit, vP);
}`;
