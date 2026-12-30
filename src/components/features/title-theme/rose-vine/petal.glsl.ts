/** Petals: every one its own curved sheet, bent in the vertex shader so that buds open and rims roll while one watches. */
import { LIGHT, SPACE } from "./light.glsl";

export const PETAL_VERTEX = `${SPACE}
layout(location=0) in vec2 aAt;    // across -1..1, along 0..1
layout(location=1) in vec4 aSeat;  // row of its flower, azimuth, seat, rise
layout(location=2) in vec4 aForm;  // length, half width, lean open, lean in the bud
layout(location=3) in vec4 aBend;  // cup, roll, side, round
layout(location=4) in vec4 aLook;  // seed, ruffle, tint, order
layout(location=5) in vec4 aLife;  // how grown, kind, lost (its own way through the air), unused
uniform sampler2D uRows;
out vec3 vP;
out vec3 vN;
out vec2 vAt;
flat out vec4 vLook;
flat out vec4 vLife;
flat out float vOpen;
flat out float vWidth;
flat out float vPx;

float gOpen;
float gLoose; // a petal that has let go unrolls into a shallow bowl
float seated(float b){
  float rim = smoothstep(0.6, 1.0, b);
  float o = gOpen;
  return mix(aForm.w, aForm.z, o) + aBend.x * mix(0.75, 1.0, o) * (1.0 - 2.0 * b) + aBend.y * pow(rim, 1.3) * max(0.0, o * 1.15 - 0.15) - (1.0 - min(1.0, o)) * 0.55 * smoothstep(0.45, 1.0, b);
}
float gMean;
float lean(float b){
  float s = seated(b);
  return gLoose > 0.0 ? mix(s, gMean + 0.95 * (1.0 - 2.0 * b) + 0.55 * smoothstep(0.7, 1.0, b), gLoose) : s;
}
/** The petal at \`a\` across, given its middle line there. */
vec3 across(float a, float b, vec2 c, float al){
  vec3 along = vec3(0.0, cos(al), sin(al));
  vec3 up = vec3(0.0, sin(al), -cos(al));
  float w, round;
  if (aLife.y > 0.5) {
    w = aForm.y * (1.0 - b * b) * (0.8 + 0.7 * b);
    round = aBend.w;
  } else {
    float top = max(0.0, (b - 0.58) / 0.42);
    w = aForm.y * mix(0.36, 1.0, smoothstep(0.0, 0.58, b)) * sqrt(max(0.0, 1.0 - pow(top, 2.5)));
    round = mix(mix(0.09, 0.27, aLook.w), aBend.w, gOpen) * mix(0.62, 1.0, smoothstep(0.0, 0.6, b));
  }
  round = mix(round, 0.40, gLoose);
  float s = a * w;
  float t = clamp(s / round, -2.5, 2.5);
  vec3 p = vec3(0.0, c.y, c.x) + vec3(1.0, 0.0, 0.0) * round * sin(t) + up * round * (1.0 - cos(t));
  vec3 n = up * cos(t) - vec3(1.0, 0.0, 0.0) * sin(t);
  float edge = smoothstep(0.35, 1.0, abs(a)) * smoothstep(0.3, 0.85, b);
  p -= n * edge * edge * aBend.z * gOpen * (1.0 - 0.6 * gLoose);
  float seed = aLook.x * 40.0;
  p += n * aLook.y * gOpen * b * b * (sin(a * 3.7 + seed + b * 3.0) + 0.32 * sin(a * 7.3 + seed * 1.7) * edge + 0.4 * sin(b * 7.0 + seed * 0.7));
  p += along * 0.03 * exp(-a * a * 20.0) * smoothstep(0.8, 1.0, b);
  return p;
}
void main(){
  int row = int(aSeat.x + 0.5);
  vec4 place = texelFetch(uRows, ivec2(0, row), 0);
  vec4 q = texelFetch(uRows, ivec2(1, row), 0);
  vec4 state = texelFetch(uRows, ivec2(2, row), 0); // open, loose, light, unused
  float lost = aLife.z;
  float o = clamp(state.x * 1.7 - 0.7 * (1.0 - aLook.w), 0.0, 1.15);
  if (lost > 0.5) o = state.x;
  gOpen = o;
  gLoose = state.y;
  gMean = seated(0.5);
  float b = 1.0 - pow(1.0 - aAt.y, 1.65);
  b = min(b, 0.992);
  float a = aAt.x;
  vec2 c = lost > 0.5 ? vec2(0.0) : aSeat.zw;
  const int N = 10;
  float h = b / float(N);
  vec2 mid = vec2(0.0);
  for (int i = 0; i < N; i++) {
    float l = lean((float(i) + 0.5) * h);
    c += vec2(sin(l), cos(l)) * h * aForm.x;
  }
  if (lost > 0.5) {
    // A lost petal turns about its own middle.
    for (int i = 0; i < N; i++) { float l = lean((float(i) + 0.5) * 0.055); mid += vec2(sin(l), cos(l)) * 0.055 * aForm.x; }
    c -= mid;
  }
  float al = lean(b);
  const float E = 0.012;
  vec3 p = across(a, b, c, al);
  vec3 pa = across(a + E, b, c, al);
  float l2 = lean(b + E * 0.5);
  vec3 pb = across(a, b + E, c + vec2(sin(l2), cos(l2)) * E * aForm.x, lean(b + E));
  vec3 n = normalize(cross(pb - p, pa - p) * (1.0 + 0.0));
  float az = lost > 0.5 ? 0.0 : aSeat.y;
  float ca = cos(az), sa = sin(az);
  mat3 m = mat3(ca, 0.0, -sa, 0.0, 1.0, 0.0, sa, 0.0, ca);
  float grown = aLife.x;
  vP = place.xyz + turn(q, m * p) * place.w * grown;
  vN = turn(q, m * n);
  vAt = vec2(a, b);
  vLook = aLook;
  vLife = aLife;
  vLife.w = state.z;
  vOpen = o;
  vWidth = aForm.y;
  vPx = place.w * aForm.x;
  gl_Position = uView * vec4(vP, 1.0);
}`;

export const PETAL_FRAGMENT = `${LIGHT}
in vec3 vP;
in vec3 vN;
in vec2 vAt;
flat in vec4 vLook;
flat in vec4 vLife;
flat in float vOpen;
flat in float vWidth;
flat in float vPx;
void main(){
  vec3 v = normalize(uEye - vP);
  vec3 n = normalize(vN);
  bool back = dot(n, v) < 0.0;
  if (back) n = -n;
  float a = vAt.x, b = vAt.y;
  vec2 sheet = vec2(a * vWidth, b) * 1.0 + vLook.x * vec2(7.1, 3.7);
  vec4 fine = texture(uGrain, sheet * 3.1);
  vec4 broad = texture(uGrain, sheet * 0.42);
  bool green = vLife.y > 0.5;
  // Veins fan out from the foot of the petal; one feels them more than one sees them.
  float fan = a * (0.55 + 0.45 * b) * 9.0 + (broad.r - 0.5) * 1.6;
  float vein = abs(fract(fan) - 0.5) * 2.0;
  float ridge = smoothstep(0.55, 1.0, vein) * smoothstep(0.03, 0.3, b) * (1.0 - smoothstep(0.7, 1.0, b));
  vec3 side = normalize(dFdx(vP) * 1.0 + vec3(1e-5));
  n = normalize(n + (fine.g - 0.5) * 0.16 * side + (fine.r - 0.5) * 0.12 * vec3(0.0, 1.0, 0.0) - side * (fract(fan) - 0.5) * 0.10 * smoothstep(0.03, 0.3, b));
  float rim = smoothstep(0.86, 1.0, max(b, abs(a) * smoothstep(0.2, 0.7, b)));

  vec3 skin = mix(vec3(0.070, 0.0008, 0.0046), vec3(0.106, 0.0013, 0.0050), 0.5 + 0.5 * vLook.z);
  skin *= mix(0.62, 1.30, broad.g) * (1.0 - 0.24 * ridge) * mix(0.82, 1.14, fine.r);
  // Deep in the flower the red is nearly black.
  skin *= mix(0.5, 1.0, smoothstep(0.1, 0.72, b));
  skin = mix(skin, skin * vec3(0.42, 0.35, 0.5), 0.75 * rim * (0.4 + 0.6 * fine.b));
  skin = mix(skin, vec3(0.09, 0.005, 0.003), 0.5 * (1.0 - smoothstep(0.0, 0.3, b)));
  // The outside of a petal is duller and a little blue.
  if (back) skin = mix(skin, vec3(dot(skin, vec3(0.6))) * vec3(1.15, 0.12, 0.22), 0.55) * 0.92;
  vec3 through = vec3(1.0, 0.045, 0.02);
  float thin = 0.62;
  if (green) {
    skin = mix(vec3(0.052, 0.095, 0.022), vec3(0.13, 0.05, 0.02), smoothstep(0.3, 1.0, broad.b) * 0.8);
    through = vec3(0.35, 0.5, 0.05); thin = 0.3;
  }
  vec3 front, behind;
  lightOn(vP, n, 2.2, front, behind);
  float dk = dot(n, uKeyDir);
  float key = keyLight(vP + n * (dk < 0.0 ? -1.4 : 1.4), 0.0);
  float fall = falloff(vP);
  vec3 lit = skin * (front + uKeyCol * key * max(0.0, dk * 0.9 + 0.1));
  // Light that comes through from the other side.
  lit += skin * through * thin * 2.5 * (behind + uKeyCol * key * max(0.0, -dk) * 0.8);
  // Velvet: the fine nap catches light where one looks along it.
  float graze = 1.0 - max(0.0, dot(n, v));
  float nap = pow(graze, 2.6) * (0.35 + 1.25 * fine.a);
  vec3 sheen = green ? vec3(0.05, 0.06, 0.03) : vec3(0.17, 0.034, 0.036);
  lit += sheen * nap * (front * 1.1 + uKeyCol * key * (0.25 + 0.75 * max(0.0, dk)));
  if (!green && vLook.w > 0.35) lit = dewed(lit, vP, n, v, vec2(a * vWidth, b) * vPx, vLook.x, key * step(0.0, dk), front);
  // The cut edge of a petal is thin and lets the light in.
  float cut = smoothstep(0.965, 0.995, max(abs(a), b / 0.992)) * smoothstep(0.25, 0.6, b);
  if (!green) lit += vec3(0.20, 0.018, 0.022) * cut * smoothstep(0.35, 0.75, broad.b) * (front * 0.7 + uKeyCol * key * 0.22);
  lit *= fall * vLife.w;

  vec2 g = vLife.z > 1.5 ? vec2(1.0, 0.0) : vLife.z > 0.5 ? vec2(0.0) : gilded(vP, broad.a);
  if (g.x > 0.002) {
    vec3 metal = goldOf(vP, normalize(n + (broad.rgb - 0.5) * 0.25), v, front, key * max(0.0, dk), 0.1 * fine.r) * mix(0.62, 1.0, fall);
    lit = mix(lit, metal, g.x);
  }
  lit += vec3(0.85, 0.42, 0.10) * 0.55 * g.y;
  colour = laid(lit, vP);
}`;
