/** Stems, twigs, leaf stalks, hips and thorns: round things that follow a line of points. */
import { LIGHT, SPACE } from "./light.glsl";

/** Points along one stem, in the picture they are handed over in. */
export const NODES = 64;

export const WOOD_VERTEX = `${SPACE}
layout(location=0) in vec2 aAt;   // round 0..1, along 0..1
layout(location=1) in vec4 aStem; // its row, how many points, young 0..1, seed
layout(location=2) in vec4 aThorn; // where on it (-1: this is the stem), direction round it, size, hook
uniform sampler2D uStems;
out vec3 vP;
out vec3 vN;
out vec3 vAlong;
out vec4 vAt;       // round, along in px, height on a thorn, how thick
flat out vec4 vStem;

vec4 node(int i, int row, int n){ return texelFetch(uStems, ivec2(clamp(i, 0, n - 1), row), 0); }
void stem(float t, int row, int n, out vec4 at, out vec3 way){
  float x = t * float(n - 1);
  int i = int(min(floor(x), float(n - 2)));
  float f = x - float(i);
  vec4 a = node(i - 1, row, n), b = node(i, row, n), c = node(i + 1, row, n), d = node(i + 2, row, n);
  at = 0.5 * ((2.0 * b) + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (3.0 * b - a - 3.0 * c + d) * f * f * f);
  way = normalize(((c - a) + (4.0 * a - 10.0 * b + 8.0 * c - 2.0 * d) * f + (9.0 * b - 3.0 * a - 9.0 * c + 3.0 * d) * f * f).xyz + vec3(1e-5, 0.0, 0.0));
}
void main(){
  int row = int(aStem.x + 0.5), n = int(aStem.y + 0.5);
  bool thorn = aThorn.x >= 0.0;
  vec4 c; vec3 way;
  stem(thorn ? aThorn.x : aAt.y, row, n, c, way);
  vec3 one = normalize(cross(way, abs(way.z) > 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0)));
  vec3 two = cross(one, way);
  float turnBy = aAt.x * 6.2831853;
  float r = max(0.0, c.w);
  if (!thorn) {
    float px = aAt.y * float(n) * 8.0;
    // Old wood is not quite round.
    float knob = 1.0 + (1.0 - aStem.z) * (0.10 * sin(turnBy * 3.0 + px * 0.06 + aStem.w * 9.0) + 0.05 * sin(turnBy * 5.0 - px * 0.13)) ;
    vec3 out1 = one * cos(turnBy) + two * sin(turnBy);
    vP = c.xyz + out1 * r * knob;
    vN = out1;
    vAt = vec4(aAt.x, aAt.y, 0.0, r);
  } else {
    vec3 up = one * cos(aThorn.y) + two * sin(aThorn.y);
    vec3 sideways = cross(way, up);
    float h = 1.0 - aAt.y, s = aThorn.z * clamp(r * 0.4, 0.0, 1.0);
    // A broad foot along the stem, a slim hooked tip that points down it.
    float wide = pow(h, 1.5);
    vec3 round = way * cos(turnBy) * (0.62 * wide + 0.02) + sideways * sin(turnBy) * (0.24 * wide + 0.015);
    float y = aAt.y;
    vP = c.xyz + up * (r * 0.8 + s * y) + round * s - way * aThorn.w * s * y * y * 0.7;
    vN = normalize(way * cos(turnBy) * 0.55 + sideways * sin(turnBy) + up * (0.35 + 0.5 * h * h));
    vAt = vec4(aAt.x, aAt.y, max(0.02, y), s);
  }
  vAlong = way;
  vStem = aStem;
  gl_Position = uView * vec4(vP, 1.0);
}`;

export const WOOD_FRAGMENT = `${LIGHT}
in vec3 vP;
in vec3 vN;
in vec3 vAlong;
in vec4 vAt;
flat in vec4 vStem;
void main(){
  vec3 v = normalize(uEye - vP);
  vec3 n = normalize(vN);
  bool thorn = vAt.z > 0.0;
  float young = vStem.z;
  // Bark: long grey-brown ridges on the old wood, smooth green skin on the young, red where the sun gets to it.
  vec2 u = vec2(vAt.x * 2.0 + vStem.w * 5.0, vAt.y * (young > 0.5 ? 1.6 : 9.0) + vStem.w * 3.0);
  vec4 g1 = texture(uGrain, u * vec2(1.0, 0.32));
  vec4 g2 = texture(uGrain, u * vec2(3.0, 0.9) + 0.37);
  vec3 across = normalize(cross(vAlong, n));
  float rough = mix(1.0, 0.22, young);
  if (!thorn) n = normalize(n + across * ((g1.r - 0.5) * 2.1 + (g2.g - 0.5) * 0.9) * rough + vAlong * (g2.r - 0.5) * 0.9 * rough);
  float crack = smoothstep(0.56, 0.36, g1.r) * (1.0 - young);
  vec3 old = mix(vec3(0.105, 0.062, 0.036), vec3(0.24, 0.165, 0.105), g1.g) * (0.38 + 1.0 * g2.g) * (1.0 - 0.85 * crack);
  old = mix(old, vec3(0.085, 0.105, 0.045), 0.5 * smoothstep(0.55, 0.8, g1.b));
  vec3 fresh = mix(vec3(0.060, 0.115, 0.026), vec3(0.17, 0.045, 0.026), smoothstep(-0.2, 0.9, dot(n, uKeyDir) + (g1.b - 0.5)));
  fresh *= 0.8 + 0.4 * g2.g;
  vec3 skin = mix(old, fresh, young);
  if (thorn) skin = mix(mix(vec3(0.085, 0.018, 0.012), vec3(0.13, 0.042, 0.02), g2.g), vec3(0.25, 0.15, 0.08), smoothstep(0.45, 1.0, vAt.y));
  vec3 front, behind;
  lightOn(vP, n, 1.6, front, behind);
  float key = keyLight(vP + n * 1.2, 0.0);
  float d = max(0.0, dot(n, uKeyDir));
  float fall = falloff(vP);
  vec3 h = normalize(uKeyDir + v);
  float wax = (thorn ? 0.34 : mix(0.05, 0.22, young)) * (0.5 + g2.b);
  vec3 lit = skin * (front + uKeyCol * key * d) + wax * uKeyCol * key * pow(max(0.0, dot(n, h)), thorn ? 38.0 : 16.0);
  // A thorn is horn: a little light goes through its tip.
  if (thorn) lit += vec3(0.5, 0.09, 0.02) * (behind + uKeyCol * key * 0.25) * 0.35 * vAt.y;
  float graze = pow(1.0 - max(0.0, dot(n, v)), 3.0);
  lit += graze * front * vec3(0.10, 0.075, 0.05);
  lit *= fall;
  vec2 g = gilded(vP, g1.a);
  if (g.x > 0.002) lit = mix(lit, goldOf(vP, n, v, front, key * d, 0.12 * g2.r) * mix(0.62, 1.0, fall), g.x);
  lit += vec3(0.85, 0.42, 0.10) * 0.55 * g.y;
  colour = laid(lit, vP);
}`;
